// terrain.js: the ground of the whole map as one heightfield: the sea to the west, the rivers, the beach, paddy fields, the
// Western Ghats rising in the east; plus the water surface, the roads laid on top and the bridges.
import * as THREE from 'three';
import { K, mat, box, cyl, clamp, smooth } from './util.js';

const HILL_H = 42; // height of the highest ground, in units

export function build(ctx) {
  const D = ctx.data, W = D.WORLD.w, H = D.WORLD.h;
  const group = new THREE.Group();

  // ---- the height of the ground (three y) at a world pixel ----
  const landAt = (x, y) => 0.45 + Math.pow(D.elevation(x, y), 1.15) * HILL_H;
  function heightRaw(x, y) {
    const wd = D.waterDist(x, y); // pixels to the water's edge, negative inside the water
    if (wd < 0) return Math.max(-6, -0.15 + wd * 0.012);
    return 0.05 + (landAt(x, y) - 0.05) * smooth(0, 70, wd);
  }
  // sampled on a grid and interpolated, so asking for the height is cheap for every character and prop
  const CELL = 20, NX = Math.ceil(W / CELL) + 1, NY = Math.ceil(H / CELL) + 1;
  const hs = new Float32Array(NX * NY);
  for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) hs[j * NX + i] = heightRaw(i * CELL, j * CELL);
  function heightAt(x, y) {
    const fx = clamp(x / CELL, 0, NX - 1.001), fy = clamp(y / CELL, 0, NY - 1.001), i = Math.floor(fx), j = Math.floor(fy), tx = fx - i, ty = fy - j;
    const a = hs[j * NX + i], b = hs[j * NX + i + 1], c = hs[(j + 1) * NX + i], d = hs[(j + 1) * NX + i + 1];
    return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
  }
  ctx.terrain = { heightAt, landAt, bridgeY: 0.7 };

  // ---- the ground mesh, coloured by what it is ----
  const SEG = 2; // sample every other grid cell: 40 px per quad is plenty with vertex colours
  const gx = Math.floor((NX - 1) / SEG), gy = Math.floor((NY - 1) / SEG);
  const geo = new THREE.PlaneGeometry(gx * CELL * SEG * K, gy * CELL * SEG * K, gx, gy);
  geo.rotateX(-Math.PI / 2);
  geo.translate(gx * CELL * SEG * K / 2, 0, gy * CELL * SEG * K / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), depth = new Float32Array(pos.count);
  const C = (h) => new THREE.Color(h);
  const cGrass = C('#6f9a4a'), cGrass2 = C('#5c8a3e'), cSand = C('#e6d3a3'), cWet = C('#bfae84'), cPaddy = C('#8cc152'), cForest = C('#3f6b34'), cRock = C('#8a8478'), cDirt = C('#a08a5a'), tmp = new THREE.Color();
  for (let v = 0; v < pos.count; v++) {
    const x = pos.getX(v) / K, y = pos.getZ(v) / K, h = heightAt(x, y);
    pos.setY(v, h);
    const wd = D.waterDist(x, y), e = D.elevation(x, y), n = Math.sin(x / 90) * Math.sin(y / 110);
    depth[v] = Math.max(0, -h);
    if (h < 0) tmp.copy(cWet).lerp(C('#6d8a8c'), clamp(-h / 3, 0, 1));
    else if (wd < 45) tmp.copy(cSand).lerp(cWet, clamp(1 - wd / 20, 0, 0.5));
    else if (e > 0.62) tmp.copy(cRock).lerp(cForest, clamp((0.8 - e) * 4, 0, 1));
    else if (e > 0.22) tmp.copy(cForest).lerp(cGrass2, clamp((0.38 - e) * 5, 0, 1));
    else tmp.copy(cGrass).lerp(cGrass2, 0.5 + n * 0.5);
    col[v * 3] = tmp.r; col[v * 3 + 1] = tmp.g; col[v * 3 + 2] = tmp.b;
  }
  // paddy fields (flat bright green with a darker bund)
  for (const p of D.PADDY) {
    for (let v = 0; v < pos.count; v++) {
      const x = pos.getX(v) / K, y = pos.getZ(v) / K;
      if (x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h) { const edge = Math.min(x - p.x, p.x + p.w - x, y - p.y, p.y + p.h - y) < 14; tmp.copy(edge ? cDirt : cPaddy); col[v * 3] = tmp.r; col[v * 3 + 1] = tmp.g; col[v * 3 + 2] = tmp.b; }
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 }));
  ground.receiveShadow = true;
  group.add(ground);

  // ---- the water: sea, rivers and tanks as one surface at y = 0 ----
  // Gerstner-style swell in the vertex shader (calm in the shallows, bigger in deep water), micro ripples and a fresnel reflection
  // of the sky and sun in the fragment shader, depth-tinted water, foam on the crests and rolling foam lines on the shore.
  const wmat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: {
      uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) }, uSun: { value: new THREE.Color('#fff4d6') }, uSunI: { value: 1 },
      uSky: { value: new THREE.Color('#5aa0e6') }, uHorizon: { value: new THREE.Color('#cfe6f7') },
      uShallow: { value: new THREE.Color('#58c6c0') }, uDeep: { value: new THREE.Color('#0f4f86') }, uNight: { value: 0 }, ...THREE.UniformsLib.fog,
    },
    vertexShader: `
      attribute float depth; varying float vDepth; varying vec3 vW; varying vec3 vN; varying float vCrest;
      uniform float uTime;
      #include <fog_pars_vertex>
      // four travelling waves: direction, wavelength (units), amplitude, steepness, speed
      void wave(vec2 p, vec2 d, float wl, float amp, float q, float sp, float k, inout vec3 disp, inout vec2 grad, inout float crest){
        d = normalize(d); float w = 6.2831853 / wl; float ph = dot(d, p) * w + uTime * sp * w;
        float s = sin(ph), c = cos(ph);
        disp.xz += d * q * amp * c * k; disp.y += amp * s * k;
        grad += d * amp * w * c * k; crest += max(s, 0.) * amp * k;
      }
      void main(){
        vDepth = depth; vec3 p = position; vec3 disp = vec3(0.); vec2 grad = vec2(0.); float crest = 0.;
        float k = smoothstep(0.05, 2.6, depth);   // the swell only builds up in deeper water
        wave(p.xz, vec2(1.0, 0.25), 78., 0.42, 0.55, 9.0, k, disp, grad, crest);
        wave(p.xz, vec2(0.8, -0.6), 46., 0.26, 0.5, 7.0, k, disp, grad, crest);
        wave(p.xz, vec2(-0.3, 1.0), 27., 0.14, 0.45, 5.5, k, disp, grad, crest);
        wave(p.xz, vec2(1.0, 0.9), 15., 0.07, 0.4, 4.2, k, disp, grad, crest);
        p += disp; vCrest = crest;
        vN = normalize(vec3(-grad.x, 1.0, -grad.y));
        vW = (modelMatrix * vec4(p, 1.)).xyz; vec4 mvPosition = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying float vDepth; varying vec3 vW; varying vec3 vN; varying float vCrest;
      uniform float uTime; uniform vec3 uSunDir; uniform vec3 uSun; uniform float uSunI; uniform vec3 uSky; uniform vec3 uHorizon; uniform vec3 uShallow; uniform vec3 uDeep; uniform float uNight;
      #include <fog_pars_fragment>
      float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      void main(){
        vec3 V = normalize(cameraPosition - vW);
        // micro ripples: two scrolling noise layers perturb the normal
        vec2 q = vW.xz;
        vec2 r1 = vec2(vnoise(q*1.3 + vec2(uTime*0.6, uTime*0.35)), vnoise(q*1.3 + vec2(-uTime*0.4, uTime*0.5) + 7.3)) - 0.5;
        vec2 r2 = vec2(vnoise(q*3.1 + vec2(-uTime*0.9, uTime*0.7)), vnoise(q*3.1 + vec2(uTime*0.8, -uTime*0.6) + 3.1)) - 0.5;
        float calm = smoothstep(0.05, 1.2, vDepth);
        vec3 N = normalize(vN + vec3(r1.x + r2.x*0.5, 0., r1.y + r2.y*0.5) * (0.28 + 0.2*calm));
        float ndv = max(dot(N, V), 0.);
        float fres = 0.04 + 0.96 * pow(1. - ndv, 4.5);
        vec3 refl = mix(uHorizon, uSky, clamp(reflect(-V, N).y * 1.6, 0., 1.));
        float dn = clamp(vDepth / 3.6, 0., 1.);
        vec3 body = mix(uShallow, uDeep, pow(dn, 0.6));
        body = mix(body, body * vec3(0.8, 1.0, 0.9), 0.4 * (1. - dn));
        vec3 col = mix(body, refl, clamp(fres * 1.1, 0., 0.92));
        // the sun on the water: a tight glint plus a broad glow
        vec3 L = normalize(uSunDir); vec3 Hh = normalize(L + V);
        float spec = pow(max(dot(N, Hh), 0.), 260.) * 2.2 + pow(max(dot(N, Hh), 0.), 28.) * 0.22;
        col += uSun * spec * uSunI * (1. - uNight * 0.85);
        // foam: on the highest crests in deep water, and rolling lines coming ashore in the shallows
        float breaker = smoothstep(0.55, 0.9, vCrest) * smoothstep(1.0, 3.0, vDepth) * (0.4 + 0.6 * vnoise(q * 0.9 + uTime * 0.3));
        float shore = smoothstep(0.9, 0.0, vDepth);
        float lines = smoothstep(0.55, 0.95, sin(vDepth * 7.0 - uTime * 1.7 + vnoise(q * 0.5) * 3.0) * 0.5 + 0.5) * smoothstep(1.0, 0.1, vDepth);
        float lace = vnoise(q * 2.4 + uTime * 0.25);
        float foam = clamp(breaker * 0.8 + (shore * 0.55 + lines * 0.55) * (0.55 + 0.6 * lace), 0., 1.);
        col = mix(col, vec3(0.96, 0.98, 1.0), foam);
        col *= mix(1., 0.3, uNight);
        float alpha = mix(0.5, 0.97, pow(dn, 0.5)) + fres * 0.15 + foam * 0.3;
        gl_FragColor = vec4(col, clamp(alpha, 0., 1.));
        #include <fog_fragment>
      }`,
  });
  const mkWater = (geo) => { const m = new THREE.Mesh(geo, wmat); m.renderOrder = 1; m.frustumCulled = false; group.add(m); return m; };
  const wgeo = geo.clone(); const wp = wgeo.attributes.position; for (let v = 0; v < wp.count; v++) wp.setY(v, 0);
  wgeo.setAttribute('depth', new THREE.BufferAttribute(depth, 1)); wgeo.deleteAttribute('color');
  mkWater(wgeo);
  // the open sea beyond the map: strips round the edge, deep water all the way to the horizon
  const strip = (x0, z0, wd, hd, sx, sz) => {
    const g = new THREE.PlaneGeometry(wd, hd, sx, sz); g.rotateX(-Math.PI / 2); g.translate(x0 + wd / 2, 0, z0 + hd / 2);
    g.setAttribute('depth', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(6), 1)); mkWater(g);
  };
  const WU = W * K, HU = H * K;
  strip(-2600, -2600, 2600, HU + 5200, 52, 160); // west
  strip(0, -2600, WU + 2600, 2600, 100, 52);       // north
  strip(0, HU, WU + 2600, 2600, 100, 52);          // south
  const water = { material: wmat };

  // ---- roads: ribbons laid on the ground, rising onto bridges ----
  const roadMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide });
  const bridgeLift = (x, y) => {
    let best = 0;
    for (const b of D.BRIDGES) {
      const dx = Math.max(b.x - x, 0, x - (b.x + b.w)), dy = Math.max(b.y - y, 0, y - (b.y + b.h)), d = Math.hypot(dx, dy);
      best = Math.max(best, 1 - smooth(0, 55, d));
    }
    return best;
  };
  const roadY = (x, y) => { const g = heightAt(x, y), l = bridgeLift(x, y); return Math.max(g + 0.07, 0.07 + (0.7 - 0.07) * l + g * (1 - l)); };
  ctx.terrain.roadY = roadY;
  const rpos = [], rcol = [], ridx = [];
  const roadCol = C('#d5c196'), edgeCol = C('#b9a578');
  for (const road of D.ROADS) {
    // resample the polyline every 3 units
    const pts = []; for (let i = 1; i < road.pts.length; i++) {
      const [x1, y1] = road.pts[i - 1], [x2, y2] = road.pts[i], len = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.ceil(len / 30));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) pts.push([x1 + (x2 - x1) * k / n, y1 + (y2 - y1) * k / n]);
    }
    const base = rpos.length / 3;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const nx = -dy, ny = dx, hw = 38;
      for (const [s, c] of [[-1, edgeCol], [-0.7, roadCol], [0.7, roadCol], [1, edgeCol]]) {
        const x = pts[i][0] + nx * hw * s, y = pts[i][1] + ny * hw * s;
        rpos.push(x * K, roadY(x, y) - 0.14 * bridgeLift(x, y), y * K); rcol.push(c.r, c.g, c.b);
      }
      if (i > 0) { const p = base + (i - 1) * 4, q = base + i * 4; for (let k = 0; k < 3; k++) ridx.push(p + k, q + k, p + k + 1, p + k + 1, q + k, q + k + 1); }
    }
  }
  const rgeo = new THREE.BufferGeometry();
  rgeo.setAttribute('position', new THREE.Float32BufferAttribute(rpos, 3)); rgeo.setAttribute('color', new THREE.Float32BufferAttribute(rcol, 3)); rgeo.setIndex(ridx); rgeo.computeVertexNormals();
  const roads = new THREE.Mesh(rgeo, roadMat); roads.receiveShadow = true; roads.renderOrder = 0;
  roads.material.polygonOffset = true; roads.material.polygonOffsetFactor = -2; roads.material.polygonOffsetUnits = -2;
  group.add(roads);

  // ---- bridges: a wider plank deck on stone piers, with rails and posts. The deck top is at the height people walk at (0.7). ----
  const plank = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#a57d4b'; g.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#b08855' : '#9a7343'; g.fillRect(0, i * 8, 64, 7); g.fillStyle = 'rgba(40,25,10,.55)'; g.fillRect(0, i * 8 + 7, 64, 1); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();
  for (const b of D.BRIDGES) {
    const horizontal = b.w > b.h, len = (horizontal ? b.w : b.h) * K, wid = 8.6;
    const g = new THREE.Group(); g.position.set((b.x + b.w / 2) * K, 0.7, (b.y + b.h / 2) * K);
    if (horizontal) g.rotation.y = Math.PI / 2; // build along z, then turn
    const pm = new THREE.MeshStandardMaterial({ map: plank.clone(), roughness: 0.9 }); pm.map.needsUpdate = true; pm.map.repeat.set(wid / 3.2, len / 3.2);
    const deck = new THREE.Mesh(new THREE.BoxGeometry(wid, 0.34, len + 1.2), [mat('#7a5a34'), mat('#7a5a34'), pm, mat('#6a4c2a'), mat('#7a5a34'), mat('#7a5a34')]); deck.position.y = -0.17; deck.castShadow = deck.receiveShadow = true; g.add(deck);
    // beams under the deck, then piers down into the river bed
    for (const s of [-1, 1]) { const beam = box(0.4, 0.4, len, '#5c4326'); beam.position.set(s * (wid / 2 - 0.9), -0.55, 0); g.add(beam); }
    const piers = Math.max(2, Math.round(len / 7));
    for (let k = 0; k < piers; k++) {
      const z = (k / (piers - 1) - 0.5) * (len - 3);
      for (const s of [-1, 1]) { const pile = cyl(0.32, 0.4, 6, '#5c4326', 8); pile.position.set(s * (wid / 2 - 0.9), -3.3, z); g.add(pile); }
    }
    // rails and posts
    for (const s of [-1, 1]) {
      const rail = box(0.22, 0.2, len + 0.6, '#6b4a2a'); rail.position.set(s * (wid / 2 - 0.15), 1.25, 0); g.add(rail);
      const rail2 = box(0.18, 0.16, len + 0.6, '#6b4a2a'); rail2.position.set(s * (wid / 2 - 0.15), 0.65, 0); g.add(rail2);
      const n = Math.max(4, Math.round(len / 2.4));
      for (let k = 0; k <= n; k++) { const post = box(0.26, 1.45, 0.26, '#5c4326'); post.position.set(s * (wid / 2 - 0.15), 0.72, (k / n - 0.5) * (len + 0.4)); g.add(post); }
    }
    group.add(g);
  }

  const update = (f) => {
    const u = wmat.uniforms; u.uTime.value = f.t; u.uNight.value = f.dark;
    const si = ctx.skyInfo;
    if (si) { u.uSunDir.value.copy(si.sunDir); u.uSun.value.copy(si.sunColor); u.uSunI.value = si.sunI; u.uSky.value.copy(si.top); u.uHorizon.value.copy(si.horizon); }
  };
  return { group, update };
}
