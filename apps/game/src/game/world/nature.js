// nature.js: the sky, the sun and moon, fog, clouds, rain, lightning, fireflies and every tree on the map.
import * as THREE from 'three';
import { K, mat, clamp, smooth } from './util.js';

// Light colour through the day: [hour, r, g, b] (0-1), same palette as the 2D game's sky.
const KEYS = [[0, 70, 85, 140], [4.5, 75, 90, 150], [5.5, 190, 150, 170], [6.5, 255, 205, 170], [8, 255, 240, 225], [11, 255, 255, 255], [15, 255, 250, 240], [17, 255, 225, 180], [18.2, 255, 175, 120], [19, 150, 110, 150], [20, 90, 95, 150], [24, 70, 85, 140]];
const WEATHER_MUL = { clear: [1, 1, 1], cloudy: [0.88, 0.9, 0.94], rain: [0.74, 0.79, 0.86], storm: [0.58, 0.62, 0.74], fog: [0.9, 0.91, 0.93] };
function skyColor(hour, kind) {
  let a = KEYS[0], b = KEYS.at(-1);
  for (let i = 0; i < KEYS.length - 1; i++) if (hour >= KEYS[i][0] && hour <= KEYS[i + 1][0]) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  const f = (hour - a[0]) / (b[0] - a[0] || 1), m = WEATHER_MUL[kind] || WEATHER_MUL.clear;
  return new THREE.Color([1, 2, 3].map((k, i) => (a[k] + (b[k] - a[k]) * f) * m[i] / 255).reduce((c, v, i) => (c[['r', 'g', 'b'][i]] = v, c), new THREE.Color()));
}

export function build(ctx) {
  const D = ctx.data, scene = ctx.scene, group = new THREE.Group();
  scene.fog = new THREE.Fog('#bcd8f0', 150, 520);

  // ---- lights ----
  const hemi = new THREE.HemisphereLight('#cfe6ff', '#6b7a4a', 0.75); group.add(hemi);
  const sun = new THREE.DirectionalLight('#fff4d6', 2.2);
  sun.castShadow = true; sun.shadow.mapSize.set(ctx.quality === 'low' ? 1024 : 2048, ctx.quality === 'low' ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
  const sc = sun.shadow.camera; sc.left = -70; sc.right = 70; sc.top = 70; sc.bottom = -70; sc.near = 1; sc.far = 400;
  group.add(sun); group.add(sun.target);

  // ---- the sky: a big gradient dome that follows the camera, with stars, a sun and a moon ----
  const domeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color('#5aa0e6') }, uHor: { value: new THREE.Color('#cfe6f7') } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: 'varying vec3 vP; uniform vec3 uTop; uniform vec3 uHor; void main(){ float h = clamp(vP.y, 0., 1.); gl_FragColor = vec4(mix(uHor, uTop, pow(h, 0.55)), 1.); }',
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 24, 12), domeMat); dome.renderOrder = -10; dome.frustumCulled = false; group.add(dome);
  const starGeo = new THREE.BufferGeometry(), sp = [];
  for (let i = 0; i < 700; i++) { const a = Math.random() * Math.PI * 2, e = Math.random() * 1.3 + 0.08, r = 850; sp.push(Math.cos(a) * Math.cos(e) * r, Math.sin(e) * r, Math.sin(a) * Math.cos(e) * r); }
  starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: '#ffffff', size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false })); stars.frustumCulled = false; group.add(stars);
  const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(26, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff1c0', fog: false })); group.add(sunDisc);
  const moonDisc = new THREE.Mesh(new THREE.SphereGeometry(18, 16, 12), new THREE.MeshBasicMaterial({ color: '#e8eefc', fog: false })); group.add(moonDisc);

  // ---- clouds: clusters of soft white spheres drifting over the map ----
  const clouds = new THREE.Group(), cmat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, transparent: true, opacity: 0.92, fog: true });
  for (let i = 0; i < 26; i++) {
    const c = new THREE.Group(), n = 4 + Math.floor(Math.random() * 4);
    for (let k = 0; k < n; k++) { const s = new THREE.Mesh(new THREE.SphereGeometry(7 + Math.random() * 6, 10, 8), cmat); s.position.set((k - n / 2) * 9 + Math.random() * 4, Math.random() * 3, Math.random() * 6); s.scale.y = 0.55; c.add(s); }
    c.position.set(Math.random() * 640 - 20, 95 + Math.random() * 40, Math.random() * 440 - 20); c.userData.v = 1.5 + Math.random() * 2.5; clouds.add(c);
  }
  group.add(clouds);

  // ---- rain: streaks that fall around the camera ----
  const RAIN = 2600, rp = new Float32Array(RAIN * 6), rv = new Float32Array(RAIN);
  for (let i = 0; i < RAIN; i++) { rv[i] = 0.7 + Math.random() * 0.5; rp[i * 6] = (Math.random() - 0.5) * 120; rp[i * 6 + 1] = Math.random() * 60; rp[i * 6 + 2] = (Math.random() - 0.5) * 120; }
  const rgeo = new THREE.BufferGeometry(); rgeo.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  const rain = new THREE.LineSegments(rgeo, new THREE.LineBasicMaterial({ color: '#cfe0f0', transparent: true, opacity: 0.55, fog: false })); rain.frustumCulled = false; rain.visible = false; group.add(rain);

  // ---- fireflies at night, drifting low over the grass near you ----
  const FF = 140, fgeo = new THREE.BufferGeometry(), fpos = new Float32Array(FF * 3), fph = [];
  for (let i = 0; i < FF; i++) { fph.push(Math.random() * 6.28, 0.4 + Math.random()); fpos[i * 3] = (Math.random() - 0.5) * 120; fpos[i * 3 + 1] = 0.6 + Math.random() * 3; fpos[i * 3 + 2] = (Math.random() - 0.5) * 120; }
  fgeo.setAttribute('position', new THREE.BufferAttribute(fpos, 3));
  const dotTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g2 = c.getContext('2d'), gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(); // a soft round glow, not a square
  const flies = new THREE.Points(fgeo, new THREE.PointsMaterial({ color: '#d6ff6a', size: 0.9, map: dotTex, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); flies.frustumCulled = false; group.add(flies);

  // ---- trees: palms, mangoes and banana plants, instanced ----
  // The map is far too big to hold every tree at once, so the trees are a window around the camera: the pure per-square tree function
  // (room-core treesNear, the same one collision uses) is asked for the squares near you, and the instanced meshes are refilled when
  // you have moved a few hundred px. Each mesh is made once with room for CAP trees.
  let trees = { palm: [], mango: [], banana: [] };
  const CAP = 1100, WIN = { x: 2300, y: 1900 }, REFILL = 500;
  const dummy = new THREE.Object3D(), H = (x, y) => ctx.terrain.heightAt(x, y), insts = [];
  const inst = (geo, material, listFn, per, place) => {
    const im = new THREE.InstancedMesh(geo, material, CAP * per); im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false; im.count = 0;
    insts.push({ im, listFn, place }); group.add(im); return im;
  };
  const refill = () => { for (const { im, listFn, place } of insts) { const list = listFn(), n = Math.min(list.length, im.instanceMatrix.count); for (let i = 0; i < n; i++) { place(dummy, list[i], i); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); } im.count = n; im.instanceMatrix.needsUpdate = true; } };
  let winX = -1e9, winY = -1e9;
  const moveWindow = (x, y) => {
    if (Math.abs(x - winX) < REFILL && Math.abs(y - winY) < REFILL) return;
    winX = x; winY = y; trees = { palm: [], mango: [], banana: [] };
    for (const t of D.treesNear(x - WIN.x, y - WIN.y, x + WIN.x, y + WIN.y)) (trees[t.kind] || trees.mango).push(t);
    for (const k in trees) if (trees[k].length > CAP) trees[k].length = CAP;
    refill();
  };
  const rnd = (t, k) => { const s = Math.sin(t.x * 12.9898 + t.y * 78.233 + k * 37.1) * 43758.5453; return s - Math.floor(s); };
  // ---- coconut palms: a tall tapering trunk with a slight curve and growth rings, a flared base, a crown of long arching
  // pinnate fronds (each with two rows of leaflets) and a cluster of coconuts. Four trunk shapes; fronds sway in the wind. ----
  const palmTime = { value: 0 };
  const TV = 4, trunkVar = [];
  for (let v = 0; v < TV; v++) {
    const hgt = 11 + v * 1.3, bx = (v % 2 ? 1 : -1) * (1.2 + v * 0.55), bz = (v < 2 ? 0.6 : -0.9) * (1 + v * 0.2);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(bx * 0.12, hgt * 0.32, bz * 0.1), new THREE.Vector3(bx * 0.55, hgt * 0.68, bz * 0.5), new THREE.Vector3(bx, hgt, bz)]);
    const SEG = 18, RAD = 9, tg = new THREE.TubeGeometry(curve, SEG, 1, RAD, false), pa = tg.attributes.position, cols = new Float32Array(pa.count * 3);
    for (let i = 0; i < pa.count; i++) {
      const ring = Math.floor(i / (RAD + 1)), t = ring / SEG, c = curve.getPointAt(Math.min(1, t));
      const r = 0.6 - 0.27 * t + 0.42 * Math.max(0, 1 - t / 0.07) + 0.04 * Math.sin(ring * 2.4); // taper, a flared base, growth-ring ripple
      pa.setXYZ(i, c.x + (pa.getX(i) - c.x) * r, c.y + (pa.getY(i) - c.y) * r, c.z + (pa.getZ(i) - c.z) * r);
      const band = ring % 2 ? 0.8 : 1, shade = (0.78 + 0.3 * t) * band;
      cols[i * 3] = 0.5 * shade; cols[i * 3 + 1] = 0.4 * shade; cols[i * 3 + 2] = 0.3 * shade;
    }
    tg.setAttribute('color', new THREE.BufferAttribute(cols, 3)); tg.computeVertexNormals();
    trunkVar.push({ geo: tg, top: curve.getPointAt(1), tan: curve.getTangentAt(1), list: [] });
  }
    const trunkMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  trunkVar.forEach((tv, vi) => inst(tv.geo, trunkMat, () => trees.palm.filter((t) => t.v % TV === vi), 1, (d, t) => { const s = 0.85 + rnd(t, 1) * 0.4; d.position.set(t.x * K, H(t.x, t.y) - 0.1, t.y * K); d.rotation.set(0, rnd(t, 3) * 6.28, 0); d.scale.set(s, s, s); }));
  // one frond: a curved rib with a row of leaflets down each side, thinning towards the tip
  const makeFrond = () => {
    const P = [], C = [], I = [], N = 16, L = 5.3;
    const rib = (u) => [u * L, Math.sin(u * 1.5) * 1.9 - u * u * 1.5, 0];
    const col = (u, dark) => { const c1 = new THREE.Color('#2c6d26'), c2 = new THREE.Color('#7cc04a'); c1.lerp(c2, Math.pow(u, 0.8)); if (dark) c1.multiplyScalar(0.78); return c1; };
    const quad = (a, b, c, d, ca, cb) => { const o = P.length / 3; P.push(...a, ...b, ...c, ...d); for (const q of [ca, ca, cb, cb]) C.push(q.r, q.g, q.b); I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); };
    for (let k = 0; k < N; k++) {
      const u0 = k / N, u1 = (k + 1) / N, p0 = rib(u0), p1 = rib(u1);
      quad([p0[0], p0[1] + 0.05, -0.07], [p0[0], p0[1] + 0.05, 0.07], [p1[0], p1[1] + 0.05, -0.05], [p1[0], p1[1] + 0.05, 0.05], col(u0, true), col(u1, true)); // the rib
      if (k < 2) continue;
      const um = (u0 + u1) / 2, pm = rib(um), len = 2.4 * Math.pow(1 - um, 0.55) + 0.25, wdt = (L / N) * 1.25;
      for (const sd of [-1, 1]) { // a leaflet: out sideways, drooping, slightly swept forward
        const tipx = pm[0] + 0.45 * len, tipy = pm[1] - 0.6 * len, tipz = sd * len * 0.85;
        quad([pm[0] - wdt / 2, pm[1], 0], [pm[0] + wdt / 2, pm[1], 0], [tipx - wdt * 0.15, tipy, tipz], [tipx + wdt * 0.25, tipy - 0.05, tipz], col(um, false), col(Math.min(1, um + 0.12), false));
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  const frondMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8 });
  frondMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = palmTime;
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'uniform float uTime;\nvoid main() {').replace('#include <begin_vertex>', `#include <begin_vertex>
      float ph = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.29;
      float sw = sin(uTime * 1.3 + ph) * 0.1 + sin(uTime * 2.2 + ph * 1.7) * 0.05;
      transformed.y += sw * position.x * 0.22; transformed.z += sw * position.x * 0.16;`);
  };
  const topAt = (t, tv, s, yAdd = 0) => { const r = rnd(t, 3) * 6.28, c = Math.cos(r), sn = Math.sin(r); return [t.x * K + (tv.top.x * c + tv.top.z * sn) * s, H(t.x, t.y) + tv.top.y * s - 0.1 + yAdd, t.y * K + (-tv.top.x * sn + tv.top.z * c) * s]; };
  const FR = ctx.quality === 'low' ? 6 : 9;
  inst(makeFrond(), frondMat, () => trees.palm.flatMap((t) => Array.from({ length: FR }, (_, k) => ({ t, k, tv: trunkVar[t.v % TV] }))), FR, (d, { t, k, tv }) => {
    const s = 0.85 + rnd(t, 1) * 0.4, ring = k < 3 ? 0 : k < 6 ? 1 : 2; // young upright fronds, spreading ones, old drooping ones
    const tilt = ring === 0 ? 0.62 : ring === 1 ? 0.12 : -0.45, yaw = (k / FR) * 6.283 * 1.0 + rnd(t, 5) * 6.28 + (k % 2) * 0.25;
    d.position.set(...topAt(t, tv, s, -ring * 0.1));
    d.rotation.set(0, yaw, tilt + (rnd(t, 6 + k) - 0.5) * 0.18, 'YZX'); const fs = s * (ring === 0 ? 0.8 : 1) * (0.9 + rnd(t, 20 + k) * 0.2); d.scale.set(fs, fs, fs * (k % 2 ? 1 : 1.1));
  });
  // the crown shaft: a thick green-brown bulge where the fronds join the trunk
  inst(new THREE.SphereGeometry(0.62, 8, 6), mat('#6f7a3a'), () => trees.palm, 1, (d, t) => { const tv = trunkVar[t.v % TV], s = 0.85 + rnd(t, 1) * 0.4, p0 = topAt(t, tv, s, -0.1); d.position.set(...p0); d.scale.set(s * 1.1, s * 1.3, s * 1.1); });
  // a cluster of coconuts hanging under the crown
    inst(new THREE.SphereGeometry(0.42, 8, 6), mat('#6e5a1f'), () => trees.palm.flatMap((t) => [0, 1, 2, 3].map((k) => ({ t, k, tv: trunkVar[t.v % TV] }))), 4, (d, { t, k, tv }) => {
    const s = 0.85 + rnd(t, 1) * 0.4, a = k * 1.6 + rnd(t, 4) * 3, p0 = topAt(t, tv, s, -0.7);
    d.position.set(p0[0] + Math.cos(a) * 0.55, p0[1], p0[2] + Math.sin(a) * 0.55); d.scale.setScalar(s);
  });
  // mangoes: a thick trunk and a big round dark-green crown made of two blobs
  const mt = new THREE.CylinderGeometry(0.5, 0.75, 4, 7); mt.translate(0, 2, 0);
  inst(mt, mat('#6a4a2a'), () => trees.mango, 1, (d, t) => { const s = 0.85 + rnd(t, 1) * 0.5; d.position.set(t.x * K, H(t.x, t.y), t.y * K); d.rotation.set(0, rnd(t, 3) * 6.28, 0); d.scale.set(s, s, s); });
  const crown = new THREE.IcosahedronGeometry(2.7, 1);
  const crownMat = mat('#3d7a35', { flatShading: true });
  inst(crown, crownMat, () => trees.mango, 1, (d, t) => { const s = 0.85 + rnd(t, 1) * 0.5; d.position.set(t.x * K, H(t.x, t.y) + 5.4 * s, t.y * K); d.rotation.set(rnd(t, 7), rnd(t, 8) * 6, 0); d.scale.set(s * 1.05, s * (0.85 + rnd(t, 9) * 0.3), s * 1.05); });
  inst(new THREE.IcosahedronGeometry(1.8, 1), mat('#4a8d3b', { flatShading: true }), () => trees.mango, 1, (d, t) => { const s = 0.85 + rnd(t, 1) * 0.5; d.position.set(t.x * K + 1.1 * s, H(t.x, t.y) + 7.1 * s, t.y * K - 0.8 * s); d.scale.set(s, s, s); });
  // ---- bananas: a thick pseudostem, and leaves that each have a curved stalk running down into the stem top, a midrib and a
  // drooping blade; a hanging bunch under the crown ----
  const bs = new THREE.CylinderGeometry(0.28, 0.5, 4.4, 8); bs.translate(0, 2.2, 0);
  { const pa = bs.attributes.position, cl = new Float32Array(pa.count * 3); for (let i = 0; i < pa.count; i++) { const y = pa.getY(i) / 4.4, band = Math.sin(y * 26) > 0.5 ? 0.88 : 1; cl[i * 3] = 0.62 * band; cl[i * 3 + 1] = 0.74 * band; cl[i * 3 + 2] = 0.34 * band; } bs.setAttribute('color', new THREE.BufferAttribute(cl, 3)); }
  inst(bs, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), () => trees.banana, 1, (d, t) => { const s = 0.85 + rnd(t, 1) * 0.35; d.position.set(t.x * K, H(t.x, t.y) - 0.05, t.y * K); d.rotation.set(0, rnd(t, 2) * 6.28, 0); d.scale.set(s, s, s); });
  const makeBananaLeaf = () => {
    const P = [], C = [], I = [], N = 12, L = 4.6;
    const rib = (u) => [u * L, Math.sin(u * 1.2) * 1.5 - u * u * 1.7, 0];
    const quad = (a, b, c, d, ca, cb) => { const o = P.length / 3; P.push(...a, ...b, ...c, ...d); for (const q of [ca, ca, cb, cb]) C.push(q.r, q.g, q.b); I.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); };
    const g1 = new THREE.Color('#2f7d2a'), g2 = new THREE.Color('#6fbf45'), rb = new THREE.Color('#b9d982');
    for (let k = 0; k < N; k++) {
      const u0 = k / N, u1 = (k + 1) / N, p0 = rib(u0), p1 = rib(u1), c0 = g1.clone().lerp(g2, u0), c1 = g1.clone().lerp(g2, u1);
      const w0 = k < 2 ? 0.06 : 0.62 * Math.sin(Math.min(1, u0 * 1.15 + 0.06) * Math.PI * 0.95) + 0.05, w1 = k < 2 ? 0.06 : 0.62 * Math.sin(Math.min(1, u1 * 1.15 + 0.06) * Math.PI * 0.95) + 0.05;
      const droop0 = (k < 2 ? 0 : w0 * 0.55), droop1 = (k < 2 ? 0 : w1 * 0.55); // the blade folds down along the rib
      quad([p0[0], p0[1] - droop0, -w0], [p0[0], p0[1], 0], [p1[0], p1[1] - droop1, -w1], [p1[0], p1[1], 0], c0, c1);   // left half
      quad([p0[0], p0[1], 0], [p0[0], p0[1] - droop0, w0], [p1[0], p1[1], 0], [p1[0], p1[1] - droop1, w1], c0, c1);     // right half
      quad([p0[0], p0[1] + 0.03, -0.05], [p0[0], p0[1] + 0.03, 0.05], [p1[0], p1[1] + 0.03, -0.05], [p1[0], p1[1] + 0.03, 0.05], rb, rb); // the pale midrib
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
    inst(makeBananaLeaf(), new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 }), () => trees.banana.flatMap((t) => Array.from({ length: 7 }, (_, k) => ({ t, k }))), 7, (d, { t, k }) => {
    const s = 0.85 + rnd(t, 1) * 0.35, young = k < 2, tilt = young ? 1.0 : k < 5 ? 0.45 : 0.05, yaw = (k / 7) * 6.28 + rnd(t, 2) * 6.28;
    d.position.set(t.x * K, H(t.x, t.y) + 4.35 * s, t.y * K); d.rotation.set(0, yaw, tilt, 'YZX'); const ls = s * (young ? 0.8 : 1) * (0.92 + rnd(t, 30 + k) * 0.16); d.scale.set(ls, ls, ls);
  });
  // a hanging bunch of bananas under the crown
  inst(new THREE.CylinderGeometry(0.16, 0.12, 1.1, 6), mat('#9bb83a'), () => trees.banana.flatMap((t) => [0, 1, 2, 3].map((k) => ({ t, k }))), 4, (d, { t, k }) => {
    const s = 0.85 + rnd(t, 1) * 0.35, a = (k / 4) * 6.28 + rnd(t, 4) * 3;
    d.position.set(t.x * K + Math.cos(a) * 0.45 * s, H(t.x, t.y) + 3.7 * s, t.y * K + Math.sin(a) * 0.45 * s); d.rotation.set(Math.sin(a) * 0.25, 0, Math.cos(a) * 0.25); d.scale.setScalar(s);
  });

  let flashT = 0;
  const update = (f) => {
    palmTime.value = f.t; moveWindow(f.S.cam.x, f.S.cam.y);
    const hour = f.hour ?? 12, kind = f.weather?.kind || 'clear', cam = f.camera.position;
    const col = skyColor(hour, kind), night = clamp(f.dark / 0.3, 0, 1);
    // sun path: east at 6, overhead at noon, west at 18; the moon takes over at night
    const ang = ((hour - 6) / 12) * Math.PI, sx = Math.cos(ang), sy = Math.sin(ang), dayAmt = smooth(-0.05, 0.25, sy);
    const px = f.focus.x, pz = f.focus.z;
    sun.position.set(px - sx * 160 + 40, Math.max(35, sy * 170 + 10) * (dayAmt > 0.02 ? 1 : 0.5), pz + 55);
    sun.target.position.set(px, 0, pz);
    sun.color.copy(col).lerp(new THREE.Color('#fff0cf'), 0.4 * dayAmt).lerp(new THREE.Color('#9db5ff'), 1 - dayAmt);
    sun.intensity = (0.5 + 1.9 * dayAmt) * (kind === 'storm' ? 0.4 : kind === 'rain' ? 0.55 : kind === 'cloudy' ? 0.7 : kind === 'fog' ? 0.6 : 1) + 0.25 * night;
    hemi.intensity = 0.4 + 0.45 * dayAmt + 0.12 * (1 - dayAmt); hemi.color.copy(col).lerp(new THREE.Color('#bcd4ff'), 0.4); hemi.groundColor.set('#506040').multiplyScalar(0.5 + 0.5 * dayAmt);
    // snap the shadow window to the texel grid so shadows do not swim as you walk
    const q = 140 / (ctx.quality === 'low' ? 1024 : 2048); sun.position.x = Math.round(sun.position.x / q) * q; sun.target.position.x = Math.round(px / q) * q;
    const top = col.clone().multiplyScalar(0.55 + 0.45 * dayAmt).lerp(new THREE.Color('#2a4a8a'), 0.35 * dayAmt);
    domeMat.uniforms.uHor.value.copy(col).lerp(new THREE.Color(kind === 'fog' ? '#c9d0d6' : '#d7e6f4'), 0.35); domeMat.uniforms.uTop.value.copy(top);
    if (kind === 'storm' || kind === 'rain') { domeMat.uniforms.uTop.value.lerp(new THREE.Color('#59616d'), 0.55); domeMat.uniforms.uHor.value.lerp(new THREE.Color('#7b838c'), 0.5); }
    scene.background = domeMat.uniforms.uHor.value;
    const fogCol = domeMat.uniforms.uHor.value.clone(); scene.fog.color.copy(fogCol);
    scene.fog.near = kind === 'fog' ? 20 : kind === 'storm' || kind === 'rain' ? 90 : 160; scene.fog.far = kind === 'fog' ? 190 : kind === 'storm' ? 330 : kind === 'rain' ? 380 : 560;
    // what the water needs to know about the sky
    ctx.skyInfo = ctx.skyInfo || { sunDir: new THREE.Vector3(), sunColor: new THREE.Color(), top: new THREE.Color(), horizon: new THREE.Color(), sunI: 1 };
    ctx.skyInfo.sunDir.set(-sx * 160, Math.max(0.2, sy) * 170 + 10, 55).normalize(); ctx.skyInfo.sunColor.copy(sun.color);
    ctx.skyInfo.top.copy(domeMat.uniforms.uTop.value); ctx.skyInfo.horizon.copy(domeMat.uniforms.uHor.value);
    ctx.skyInfo.sunI = dayAmt * (kind === 'storm' ? 0.2 : kind === 'rain' ? 0.35 : kind === 'cloudy' ? 0.5 : 1);
    dome.position.copy(cam);
    stars.position.copy(cam); stars.material.opacity = clamp(night * 1.2 - (kind === 'cloudy' ? 0.5 : 0) - (kind === 'storm' || kind === 'rain' ? 0.9 : 0), 0, 0.9);
    sunDisc.position.set(cam.x - sx * 520, sy * 470, cam.z + 120); sunDisc.visible = sy > -0.1 && kind !== 'storm' && kind !== 'rain';
    moonDisc.position.set(cam.x + sx * 520, Math.max(0.15, -sy) * 470 + 40, cam.z - 120); moonDisc.visible = night > 0.3 && kind !== 'storm';
    // clouds: more of them, and darker, in poor weather
    const cover = kind === 'clear' ? 0.3 : kind === 'cloudy' ? 0.8 : 1;
    clouds.children.forEach((c, i) => { c.position.x += c.userData.v * f.dt; if (c.position.x > 660) c.position.x = -40; c.visible = i / clouds.children.length < cover; });
    cmat.color.set(kind === 'storm' ? '#5d6570' : kind === 'rain' ? '#8a929c' : '#ffffff').multiplyScalar(0.55 + 0.45 * dayAmt);
    // rain falls around the camera
    const raining = kind === 'rain' || kind === 'storm' || (f.weather?.rain || 0) > 0 && kind !== 'clear';
    rain.visible = raining; rain.position.set(cam.x, 0, cam.z);
    if (raining) {
      const a = rgeo.attributes.position, sp = (kind === 'storm' ? 70 : 52), len = kind === 'storm' ? 1.9 : 1.3;
      for (let i = 0; i < RAIN; i++) {
        let y = a.array[i * 6 + 1] - sp * rv[i] * f.dt; if (y < 0) { y += 60; a.array[i * 6] = (Math.random() - 0.5) * 120; a.array[i * 6 + 2] = (Math.random() - 0.5) * 120; }
        a.array[i * 6 + 1] = y; a.array[i * 6 + 3] = a.array[i * 6] - 0.18; a.array[i * 6 + 4] = y + len; a.array[i * 6 + 5] = a.array[i * 6 + 2];
      }
      a.needsUpdate = true; rain.material.opacity = kind === 'storm' ? 0.65 : 0.5;
    }
    // lightning in a storm
    if (kind === 'storm') { if (flashT <= 0 && Math.random() < f.dt * 0.12) flashT = 0.35; }
    if (flashT > 0) { flashT -= f.dt; const fl = Math.max(0, Math.sin(flashT * 40)) * (flashT / 0.35); hemi.intensity += fl * 2.5; scene.background = scene.background.clone().lerp(new THREE.Color('#ffffff'), fl * 0.6); }
    // fireflies
    flies.material.opacity = clamp(night * 1.1 - (raining ? 1 : 0), 0, 0.95); flies.visible = flies.material.opacity > 0.02;
    if (flies.visible) {
      const a = fgeo.attributes.position;
      for (let i = 0; i < FF; i++) {
        const wx = a.array[i * 3] + Math.sin(f.t * fph[i * 2 + 1] + fph[i * 2]) * 0.02, wz = a.array[i * 3 + 2] + Math.cos(f.t * 0.7 * fph[i * 2 + 1] + fph[i * 2]) * 0.02;
        const x = cam.x + (((wx - cam.x + 60) % 120) + 120) % 120 - 60, z = cam.z + (((wz - cam.z + 60) % 120) + 120) % 120 - 60;
        a.array[i * 3] = x; a.array[i * 3 + 2] = z; a.array[i * 3 + 1] = ctx.terrain.heightAt(x / K, z / K) + 1 + Math.sin(f.t * 1.3 + fph[i * 2]) * 0.6 + 0.6;
      }
      a.needsUpdate = true;
    }
  };
  return { group, update };
}
