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
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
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
  const flies = new THREE.Points(fgeo, new THREE.PointsMaterial({ color: '#d6ff6a', size: 0.5, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); flies.frustumCulled = false; group.add(flies);

  // ---- trees: palms, mangoes and banana plants, instanced ----
  const trees = { palm: [], mango: [], banana: [] };
  for (const t of D.TREES) (trees[t.kind] || trees.mango).push(t);
  const dummy = new THREE.Object3D(), H = (x, y) => ctx.terrain.heightAt(x, y);
  const inst = (geo, material, list, place, cast = true) => {
    const im = new THREE.InstancedMesh(geo, material, Math.max(1, list.length)); im.castShadow = cast; im.receiveShadow = true;
    list.forEach((t, i) => { place(dummy, t, i); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); });
    im.count = list.length; im.instanceMatrix.needsUpdate = true; group.add(im); return im;
  };
  const rnd = (t, k) => { const s = Math.sin(t.x * 12.9898 + t.y * 78.233 + k * 37.1) * 43758.5453; return s - Math.floor(s); };
  // palms: a leaning trunk and a crown of drooping fronds
  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.45, 10, 7); trunkGeo.translate(0, 5, 0);
  inst(trunkGeo, mat('#8a6a44'), trees.palm, (d, t) => { const s = 0.8 + rnd(t, 1) * 0.55; d.position.set(t.x * K, H(t.x, t.y), t.y * K); d.rotation.set((rnd(t, 2) - 0.5) * 0.2, rnd(t, 3) * 6.28, (rnd(t, 4) - 0.5) * 0.2); d.scale.set(s, s, s); });
  const frond = new THREE.ConeGeometry(0.7, 7, 4); frond.rotateZ(Math.PI / 2); frond.translate(3.4, 0, 0); frond.scale(1, 0.25, 1);
  const frondList = []; for (const t of trees.palm) for (let k = 0; k < 7; k++) frondList.push({ t, k });
  inst(frond, mat('#3f8f3a'), frondList, (d, { t, k }) => { const s = 0.8 + rnd(t, 1) * 0.55; d.position.set(t.x * K, H(t.x, t.y) + 9.6 * s, t.y * K); d.rotation.set(0, (k / 7) * 6.28 + rnd(t, 5), -0.55 - rnd(t, 6) * 0.2); d.scale.set(s, s, s); });
  inst(new THREE.SphereGeometry(0.5, 6, 5), mat('#6b4a1a'), trees.palm, (d, t) => { const s = 0.8 + rnd(t, 1) * 0.55; d.position.set(t.x * K + 0.3, H(t.x, t.y) + 9.3 * s, t.y * K); d.scale.set(1, 1, 1); });
  // mangoes: a thick trunk and a big round dark-green crown made of two blobs
  const mt = new THREE.CylinderGeometry(0.5, 0.75, 4, 7); mt.translate(0, 2, 0);
  inst(mt, mat('#6a4a2a'), trees.mango, (d, t) => { const s = 0.85 + rnd(t, 1) * 0.5; d.position.set(t.x * K, H(t.x, t.y), t.y * K); d.rotation.set(0, rnd(t, 3) * 6.28, 0); d.scale.set(s, s, s); });
  const crown = new THREE.IcosahedronGeometry(3.4, 1);
  const crownMat = mat('#3d7a35', { flatShading: true });
  inst(crown, crownMat, trees.mango, (d, t) => { const s = 0.85 + rnd(t, 1) * 0.5; d.position.set(t.x * K, H(t.x, t.y) + 6 * s, t.y * K); d.rotation.set(rnd(t, 7), rnd(t, 8) * 6, 0); d.scale.set(s * 1.15, s * (0.85 + rnd(t, 9) * 0.3), s * 1.15); });
  inst(new THREE.IcosahedronGeometry(2.3, 1), mat('#4a8d3b', { flatShading: true }), trees.mango, (d, t) => { const s = 0.85 + rnd(t, 1) * 0.5; d.position.set(t.x * K + 1.5 * s, H(t.x, t.y) + 8.2 * s, t.y * K - 1 * s); d.scale.set(s, s, s); });
  // bananas: a short stem and a few big arching leaves
  const bs = new THREE.CylinderGeometry(0.22, 0.32, 3.4, 6); bs.translate(0, 1.7, 0);
  inst(bs, mat('#7a9a3a'), trees.banana, (d, t) => { const s = 0.85 + rnd(t, 1) * 0.4; d.position.set(t.x * K, H(t.x, t.y), t.y * K); d.scale.set(s, s, s); });
  const leaf = new THREE.PlaneGeometry(4.2, 1.4, 4, 1); leaf.translate(2.1, 0, 0);
  const lp = leaf.attributes.position; for (let v = 0; v < lp.count; v++) lp.setY(v, lp.getY(v) - Math.pow(lp.getX(v) / 4.2, 2) * 1.6); leaf.computeVertexNormals();
  const leafList = []; for (const t of trees.banana) for (let k = 0; k < 5; k++) leafList.push({ t, k });
  inst(leaf, new THREE.MeshStandardMaterial({ color: '#58a843', side: THREE.DoubleSide, roughness: 0.9 }), leafList, (d, { t, k }) => { const s = 0.85 + rnd(t, 1) * 0.4; d.position.set(t.x * K, H(t.x, t.y) + 3.2 * s, t.y * K); d.rotation.set(0, (k / 5) * 6.28 + rnd(t, 2), 0.35); d.scale.set(s, s, s); }, false);

  let flashT = 0;
  const update = (f) => {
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
    const q = 140 / 2048; sun.position.x = Math.round(sun.position.x / q) * q; sun.target.position.x = Math.round(px / q) * q;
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
