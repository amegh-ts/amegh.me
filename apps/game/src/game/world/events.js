// events.js: the timed events of the lobby, drawn in 3D from room-core's schedules (all pure functions of the shared clock):
//   the pooram at Thali Temple (elephants with riders and parasols, drummers, kombu horns, flag bearers),
//   the ATM chase (thief on a bicycle, two police jeeps, alarm glow), road works (barricades, cones, trench, JCB, burst pipe),
//   and the ghosts, mist and candles in the churchyard.
// Everything is built lazily, pooled, and hidden when idle. Nothing here throws: missing data or optional modules are skipped.
import * as THREE from 'three';
import { K, mat, mesh, box, cyl, sph, signPlane, clamp, lerp, smooth } from './util.js';

const TAU = Math.PI * 2;
const PAL = [0xd92d20, 0xf5c542, 0x1f4d9c, 0x16a34a, 0xe879b9, 0xf08a24, 0x7c3aed, 0xffffff];
const gold = () => mat(0xf5c542, { metalness: 0.35, roughness: 0.45 });
const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();
const add = (parent, obj, x = 0, y = 0, z = 0) => { obj.position.set(x, y, z); parent.add(obj); return obj; };
const pivot = (parent, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); parent?.add(g); return g; };
const basic = (color, opacity = 1, extra = {}) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, depthWrite: opacity >= 1, ...extra });
const glowMat = (color, opacity) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending });
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---- a plain low-poly person (used for riders and the road worker, and as a fallback when characters.js is not there) ----
function simpleHuman({ shirt = 0xf4f4ee, skin = 0xc68a5c, pants = 0xf4f4ee, hair = 0x1a1410, seated = false, hat = null } = {}) {
  const root = new THREE.Group(), upper = pivot(root);
  add(upper, box(0.85, 2.0, 1.5, shirt), 0, 1.0, 0);
  const head = add(upper, sph(0.62, skin, { seg: 12 }), 0, 2.55, 0);
  const cap = sph(0.66, hair, { seg: 10 }); cap.scale.set(1, 0.6, 1); add(upper, cap, -0.02, 2.78, 0);
  if (hat) {
    const h = sph(0.7, hat, { seg: 10 }); h.scale.set(1, 0.75, 1); add(upper, h, 0, 2.85, 0);
    add(upper, cyl(0.95, 0.95, 0.07, hat, 14), 0.1, 2.68, 0);
  }
  const arms = [-1, 1].map((s) => {
    const p = pivot(upper, 0, 1.85, s * 1.0);
    add(p, cyl(0.2, 0.17, 1.8, shirt, 8), 0, -0.9, 0); add(p, sph(0.22, skin, { seg: 8 }), 0, -1.85, 0);
    return p;
  });
  const legs = [-1, 1].map((s) => {
    const p = pivot(root, 0, 2.5, s * 0.4);
    add(p, cyl(0.28, 0.24, 2.5, pants, 8), 0, -1.25, 0); add(p, box(0.7, 0.25, 0.4, 0x2a2a2a), 0.15, -2.5, 0);
    return p;
  });
  let sit = null;
  const setSeated = (b) => { if (sit === b) return; sit = b; upper.position.y = b ? 0.45 : 2.5; legs.forEach((p) => { p.position.y = b ? 0.45 : 2.5; p.rotation.z = b ? 1.15 : 0; }); };
  setSeated(seated);
  return {
    group: root, upper, head, arms, legs, setSeated,
    pose(moving, t, phase = 0, extra = {}) {
      if (extra && extra.sit !== undefined) setSeated(!!extra.sit);
      if (sit) { arms[0].rotation.z = 0.5 + Math.sin(t * 2 + phase) * 0.05; arms[1].rotation.z = 0.5; return; }
      if (moving) { const s = Math.sin(t * 9 + phase); legs[0].rotation.z = s * 0.7; legs[1].rotation.z = -s * 0.7; arms[0].rotation.z = -s * 0.5; arms[1].rotation.z = s * 0.5; }
      else { legs[0].rotation.z = legs[1].rotation.z = 0; arms[0].rotation.z = Math.sin(t * 1.3 + phase) * 0.05; arms[1].rotation.z = -Math.sin(t * 1.3 + phase) * 0.05; }
    },
  };
}

// ---- a flat-ish ribbon over the elephant's back, for the caparison (an ellipsoid patch in body coordinates) ----
function clothPatch(u0, u1, p0, p1, rs, nx = 14, nm = 14) {
  const pos = [], idx = [];
  for (let i = 0; i <= nx; i++) {
    const u = lerp(u0, u1, i / nx), xx = u * 2.8, ell = Math.sqrt(Math.max(0, 1 - Math.pow(xx / 3.9, 2)));
    for (let j = 0; j <= nm; j++) {
      const ph = lerp(p0, p1, j / nm);
      pos.push(xx, 2.95 * ell * rs * Math.cos(ph), 2.78 * ell * rs * Math.sin(ph));
    }
  }
  for (let i = 0; i < nx; i++) for (let j = 0; j < nm; j++) { const a = i * (nm + 1) + j, b = a + nm + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
let clothGeos = null;
function getClothGeos() {
  if (clothGeos) return clothGeos;
  const A = 1.75; // half-angle (radians) the cloth wraps either side of the spine
  clothGeos = {
    cloth: clothPatch(-1, 1, -A, A, 1.06),
    edgeL: clothPatch(-1, 1, -A, -A + 0.16, 1.075, 14, 1), edgeR: clothPatch(-1, 1, A - 0.16, A, 1.075, 14, 1),
    endF: clothPatch(0.88, 1, -A, A, 1.075, 1, 14), endB: clothPatch(-1, -0.88, -A, A, 1.075, 1, 14),
    stripe: clothPatch(-1, 1, -0.07, 0.07, 1.075, 14, 1),
  };
  return clothGeos;
}

// ---- a parasol (muthukuda): dome with gold ribs and scalloped rim, tiered, finial on top. Origin at the foot of the handle. ----
const domeGeo = new THREE.SphereGeometry(1, 18, 8, 0, TAU, 0, Math.PI / 2);
const ribGeo = new THREE.SphereGeometry(1.012, 9, 3, 0, TAU, 0, Math.PI / 2);
const scallopGeo = new THREE.SphereGeometry(0.3, 8, 6);
function makeParasol(color = 0xd92d20) {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color, roughness: 0.7, side: THREE.DoubleSide });
  add(g, cyl(0.06, 0.06, 3.1, 0x8a5a2b, 6), 0, 1.5, 0);
  const d1 = new THREE.Mesh(domeGeo, body); d1.scale.set(2.2, 1.05, 2.2); d1.castShadow = true; add(g, d1, 0, 2.7, 0);
  const d2 = new THREE.Mesh(domeGeo, body); d2.scale.set(1.35, 0.8, 1.35); d2.castShadow = true; add(g, d2, 0, 3.55, 0);
  const r1 = new THREE.Mesh(ribGeo, new THREE.MeshBasicMaterial({ color: 0xf5c542, wireframe: true })); r1.scale.set(2.2, 1.05, 2.2); add(g, r1, 0, 2.7, 0);
  const scal = new THREE.InstancedMesh(scallopGeo, gold(), 16);
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; dummy.position.set(Math.cos(a) * 2.2, 2.7, Math.sin(a) * 2.2); dummy.scale.set(1, 0.75, 1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); scal.setMatrixAt(i, dummy.matrix); }
  g.add(scal);
  add(g, sph(0.2, gold(), { seg: 8 }), 0, 4.45, 0);
  add(g, cyl(0.02, 0.1, 0.5, gold(), 6), 0, 4.2, 0);
  return { group: g, setColor(c) { body.color.setHex(c); } };
}

// ---- the elephant ----
function makeElephant(k, seed) {
  const root = new THREE.Group();
  const [clothHex, goldHex] = [[0xb3122a, 0xf5c542], [0x1f4d9c, 0xf5c542], [0x0f6b4a, 0xf0c040]][k % 3];
  const skinM = mat(0x7b808c), darkM = mat(0x666b77), earM = mat(0x6a6f7a), earIn = mat(0x9b8c93), ivory = mat(0xf4efe2);
  const goldM = new THREE.MeshStandardMaterial({ color: goldHex, metalness: 0.4, roughness: 0.4 });
  const body = pivot(root);
  // body, belly, a hump of the back
  const trunkBody = sph(1, skinM, { seg: 20 }); trunkBody.scale.set(3.9, 2.9, 2.7); add(body, trunkBody, -0.4, 5.4, 0);
  const rump = sph(1, skinM, { seg: 14 }); rump.scale.set(2.2, 2.4, 2.4); add(body, rump, -2.4, 5.9, 0);
  // legs: pivot at the hip, cylinder to the ground, gold anklet and toenails
  const legs = [];
  for (const [lx, lz, ph, fore] of [[-2.7, -1.55, Math.PI * 0.5, 0], [2.4, -1.55, 0, 1], [-2.7, 1.55, Math.PI * 1.5, 0], [2.4, 1.55, Math.PI, 1]]) {
    const p = pivot(root, lx, 4.3, lz), m = lz < 0 ? darkM : skinM;
    add(p, cyl(0.85, 0.98, 4.3, m, 12), 0, -2.15, 0);
    add(p, cyl(1.02, 1.02, 0.32, goldM, 12), 0, -3.35, 0);
    add(p, cyl(1.0, 1.04, 0.45, m, 12), 0, -4.05, 0);
    for (const nz of [-0.5, 0, 0.5]) add(p, box(0.2, 0.28, 0.32, ivory), 0.95, -4.12, nz);
    legs.push({ p, ph, fore, far: lz < 0, base: new THREE.Vector3(lx, 4.3, lz) });
  }
  // tail: three hanging segments
  const tail = []; let tp = pivot(body, -4.1, 6.5, 0);
  for (let i = 0; i < 3; i++) { add(tp, cyl(0.2 - i * 0.04, 0.17 - i * 0.04, 1.2, darkM, 6), 0, -0.6, 0); const nx = pivot(tp, 0, -1.2, 0); tail.push(tp); tp = nx; }
  add(tp, sph(0.28, 0x3d4049, { seg: 8 }), 0, -0.2, 0); tail.push(tp);
  // head with ears, tusks, eyes, trunk, nettipattam
  const head = pivot(body, 3.4, 6.4, 0);
  const skull = sph(1, skinM, { seg: 18 }); skull.scale.set(2.0, 2.2, 1.7); add(head, skull, 1.3, 0.1, 0);
  const ears = [-1, 1].map((s) => {
    const hinge = pivot(head, 0.9, 1.0, s * 1.55);
    const e = sph(1, earM, { seg: 12 }); e.scale.set(1.4, 1.75, 0.14); add(hinge, e, -1.2, -0.9, 0);
    const ei = sph(1, earIn, { seg: 10 }); ei.scale.set(1.0, 1.35, 0.15); add(hinge, ei, -1.2, -1.0, s * 0.03);
    return { hinge, s };
  });
  for (const s of [-1, 1]) {
    const tusk = mesh(new THREE.TorusGeometry(1.25, 0.16, 8, 16, Math.PI / 2), ivory); tusk.rotation.set(0, s * 0.18, -Math.PI / 2);
    add(head, tusk, 1.8, 0.0, s * 0.85);
    add(head, sph(0.06, 0x111114, { seg: 6 }), 0, 0, 0).visible = false;
    add(head, sph(0.2, 0x16161a, { seg: 8 }), 2.62, 0.55, s * 1.12);
  }
  const plate = box(0.16, 2.7, 1.15, goldM); plate.rotation.z = 0.485; add(head, plate, 3.1, 1.25, 0);
  for (let i = 0; i < 3; i++) add(head, sph(0.16, i === 1 ? 0xd92d20 : 0x2f6fd0, { seg: 6 }), 3.2 - i * 0.18 + 0.1, 0.5 + i * 0.75 + 0.6, 0);
  add(head, cyl(0.1, 0.1, 1.2, goldM, 6), 2.3, 2.1, 0).rotation.z = 0.5;
  const crown = sph(1, goldM, { seg: 10 }); crown.scale.set(0.55, 0.3, 0.9); add(head, crown, 2.15, 2.28, 0);
  // trunk: seven tapered segments, curling
  const SEG = 7, tlen = 0.72, trunk = []; let jp = pivot(head, 2.0, -0.75, 0);
  for (let i = 0; i < SEG; i++) {
    const r0 = lerp(1.0, 0.3, i / SEG), r1 = lerp(1.0, 0.3, (i + 1) / SEG);
    add(jp, cyl(r0, r1, tlen, i % 2 ? darkM : skinM, 12), 0, -tlen / 2, 0);
    add(jp, sph(r1, skinM, { seg: 10 }), 0, -tlen, 0);
    trunk.push(jp); jp = pivot(jp, 0, -tlen, 0);
  }
  add(jp, sph(0.3, 0x9c8a92, { seg: 8 }), 0, -0.1, 0);
  // caparison cloth with gold borders and tassels
  const cg = getClothGeos(), clothM = new THREE.MeshStandardMaterial({ color: clothHex, roughness: 0.8, side: THREE.DoubleSide });
  const dressed = pivot(body, -0.4, 5.4, 0);
  const clothMesh = new THREE.Mesh(cg.cloth, clothM); clothMesh.castShadow = true; dressed.add(clothMesh);
  const goldDS = new THREE.MeshStandardMaterial({ color: goldHex, metalness: 0.4, roughness: 0.4, side: THREE.DoubleSide });
  for (const gk of ['edgeL', 'edgeR', 'endF', 'endB', 'stripe']) dressed.add(new THREE.Mesh(cg[gk], goldDS));
  const tass = new THREE.InstancedMesh(new THREE.ConeGeometry(0.2, 0.7, 6), goldM, 14); let ti = 0;
  for (let i = 0; i < 7; i++) {
    const u = lerp(-0.85, 0.85, i / 6), xx = u * 2.8, ell = Math.sqrt(1 - Math.pow(xx / 3.9, 2)), y = 5.4 + 2.95 * ell * 1.075 * Math.cos(1.75), z = 2.78 * ell * 1.075 * Math.sin(1.75);
    for (const s of [-1, 1]) { dummy.position.set(-0.4 + xx, y - 0.35, s * z); dummy.rotation.set(0, 0, Math.PI); dummy.scale.set(1, 1, 1); dummy.updateMatrix(); tass.setMatrixAt(ti++, dummy.matrix); }
  }
  body.add(tass);
  // neck rope and bells
  const rope = mesh(new THREE.TorusGeometry(1.55, 0.09, 6, 24), goldM); rope.rotation.y = Math.PI / 2; add(body, rope, 3.15, 5.7, 0);
  for (let i = 0; i < 6; i++) { const a = Math.PI + (i + 0.5) / 6 * Math.PI; add(body, sph(0.24, goldM, { seg: 8 }), 3.15, 5.7 + Math.sin(a) * 1.55, Math.cos(a) * 1.55); }
  // riders: mahout at the neck, three on the back
  const riders = [];
  const seatY = (x) => 5.4 + 2.95 * 1.06 * Math.sqrt(Math.max(0, 1 - Math.pow((x + 0.4) / 3.9, 2))) - 0.15;
  const specs = [{ x: 3.1, role: 'mahout', skin: 0x9b6a45, shirt: 0xe9e4d6 }, { x: -2.3, role: 'cham', skin: 0xc68a5c, shirt: 0xf4f4ee }, { x: -0.2, role: 'mid', skin: 0xb07a50, shirt: 0xf7f1e0 }, { x: 1.8, role: 'ala', skin: 0xc68a5c, shirt: 0xf4f4ee }];
  specs.forEach((sp, i) => {
    const h = simpleHuman({ shirt: sp.shirt, skin: sp.skin, pants: 0xf4f4ee, hair: i % 2 ? 0x1a1410 : 0x2a1d14, seated: true });
    h.group.scale.setScalar(sp.role === 'mahout' ? 0.7 : 0.85);
    add(body, h.group, sp.x, sp.role === 'mahout' ? seatY(sp.x) + 0.1 : seatY(sp.x), 0);
    const r = { ...sp, h, i };
    // sash across the chest in the cloth colour
    add(h.upper, box(0.9, 0.35, 1.55, clothHex), 0, 1.3, 0).rotation.x = 0;
    if (sp.role === 'mahout') {
      const hook = cyl(0.05, 0.05, 2.2, 0x6a4a1a, 5); const hp = pivot(h.arms[1], 0, -1.8, 0); add(hp, hook, 0, 0.3, 0).rotation.z = 0.8;
    } else {
      r.parasol = makeParasol(PAL[(k * 2 + i) % PAL.length]); r.parasol.group.scale.setScalar(1.15);
      add(h.upper, r.parasol.group, 0.05, 3.1, 1.0);
      if (sp.role === 'cham') {
        const fan = pivot(h.arms[1], 0, -1.85, 0); add(fan, cyl(0.07, 0.07, 0.9, 0x6a4a1a, 6), 0, -0.2, 0);
        const tuft = sph(1, 0xfafafa, { seg: 10 }); tuft.scale.set(0.45, 1.1, 0.45); add(fan, tuft, 0, -1.2, 0);
        const tuft2 = sph(0.4, 0xeeeeee, { seg: 8 }); add(fan, tuft2, 0, -0.6, 0);
        r.fan = fan;
      }
      if (sp.role === 'ala') {
        const fan = pivot(h.arms[0], 0, -1.85, 0); add(fan, cyl(0.06, 0.06, 1.2, 0x6a4a1a, 6), 0, -0.4, 0);
        const disc = cyl(1.0, 1.0, 0.09, 0x141418, 20); disc.rotation.x = Math.PI / 2; add(fan, disc, 0, -1.4, 0);
        const rim = mesh(new THREE.TorusGeometry(1.0, 0.07, 6, 24), goldM); add(fan, rim, 0, -1.4, 0);
        add(fan, sph(0.28, goldM, { seg: 8 }), 0, -1.4, 0.07);
        r.fan = fan;
      }
    }
    riders.push(r);
    body.add(h.group);
  });

  const w = { moving: true };
  function update(t, nowMs, moving, dt) {
    const sd = seed * 2.7 + 1.3, walk = moving ? t * 3 + sd : 0;
    const cyc = (t + sd * 5) % 15, lift = moving ? 0 : smooth(8.5, 9.5, cyc) * (1 - smooth(11.5, 12.5, cyc));
    const bob = moving ? Math.abs(Math.sin(walk)) * 0.28 : Math.sin(t * 0.9 + sd) * 0.09;
    const shift = moving ? 0 : Math.sin(t * 0.33 + sd) * 0.22;
    const footUp = moving ? 0 : Math.max(0, Math.sin(t * 0.37 + sd * 2) - 0.86) / 0.14;
    body.position.set(0, bob, shift); body.rotation.x = moving ? Math.sin(walk) * 0.035 : Math.sin(t * 0.33 + sd) * 0.012; body.rotation.z = moving ? Math.sin(walk * 2) * 0.012 : 0;
    trunkBody.scale.y = 2.9 * (1 + (moving ? 0 : Math.sin(t * 1.1 + sd) * 0.012));
    // legs: hind-left, fore-left, hind-right, fore-right, one at a time
    for (const l of legs) {
      let sw = 0, up = 0;
      if (moving) { sw = Math.sin(walk + l.ph) * 0.34; up = Math.max(0, Math.cos(walk + l.ph)); }
      else if (l.fore && !l.far) { sw = footUp * 0.5; up = footUp; }
      l.p.rotation.z = sw; l.p.position.set(l.base.x, l.base.y + up * 0.65 - (moving ? 0 : 0), l.base.z);
    }
    // ears flap in bursts
    const burst = smooth(0.35, 0.7, Math.sin(t * 0.5 + sd)), fl = Math.sin(t * 3.4 + sd) * (0.2 + 0.8 * burst);
    for (const e of ears) e.hinge.rotation.y = e.s * (0.42 + fl * 0.3);
    head.rotation.z = moving ? Math.sin(walk) * 0.02 : lift * 0.12;
    // tail swish
    const swish = Math.sin(t * 2.1 + sd) * 0.4 + Math.sin(t * 5.3 + sd) * 0.1;
    tail.forEach((j, i) => { j.rotation.x = swish * (0.5 + i * 0.25); j.rotation.z = i === 0 ? -0.3 : -0.12 + Math.sin(t * 1.3 + sd + i) * 0.08; });
    // trunk
    const sway = moving ? Math.sin(walk * 0.5) * 0.14 : Math.sin(t * 0.8 + sd) * 0.12 + Math.sin(t * 2.1 + sd) * 0.025;
    const curl = [0.7, 0.55, 0.5, 0.5, 0.45, 0.45, 0.4];
    for (let i = 0; i < SEG; i++) {
      const rest = (i === 0 ? 0.32 : 0.06) + sway * (0.4 + i * 0.12);
      trunk[i].rotation.z = rest * (1 - lift) + curl[i] * lift;
      trunk[i].rotation.x = (1 - lift) * Math.sin(t * 0.6 + sd + i * 0.5) * 0.03;
    }
    // riders and parasols
    const u = (nowMs / 1000) % 20, kuda = moving ? 0 : smooth(12, 13, u) * (1 - smooth(19.2, 19.9, u));
    for (const r of riders) {
      const h = r.h, ph = r.i * 1.7 + sd;
      h.pose(false, t, ph, { sit: true });
      if (r.role === 'mahout') { h.arms[1].rotation.z = 0.9 + Math.sin(t * 1.1 + ph) * 0.2; h.upper.rotation.z = Math.sin(t * 0.9 + ph) * 0.03; continue; }
      const sideRole = r.role !== 'mid';
      // the parasol: raised and spinning in kudamattam, otherwise only the middle rider holds one, turning slowly
      const show = sideRole ? kuda : 1, spin = r.role === 'mid' ? (0.6 + kuda * 7) : 6;
      r.parasol.group.visible = show > 0.02;
      if (r.parasol.group.visible) {
        r.parasol.group.scale.setScalar(1.15 * (0.25 + 0.75 * show)); r.parasol.group.position.y = 3.1 + (r.role === 'mid' ? kuda * 0.4 : 0) - (1 - show) * 1.6;
        r.parasol.group.rotation.y += spin * (dt || 0.016); r.parasol.group.rotation.z = Math.sin(t * 2 + ph) * 0.05 * (0.3 + kuda);
        if (kuda > 0.02) r.parasol.setColor(PAL[(Math.floor(t * 1.6) + r.i * 3 + seed) % PAL.length]);
        else r.parasol.setColor(PAL[(r.i * 2 + k) % PAL.length]);
      }
      if (r.role === 'mid') { h.arms[1].rotation.z = Math.PI - 0.12 + Math.sin(t * 1.5) * 0.04; h.arms[0].rotation.z = 0.3; }
      else if (kuda > 0.02) {
        h.arms[1].rotation.z = lerp(1.9, Math.PI - 0.1, kuda) + Math.sin(t * 5 + ph) * 0.05 * kuda; h.arms[0].rotation.z = lerp(0.5, 2.7, kuda);
        r.fan.visible = kuda < 0.5;
      } else {
        r.fan.visible = true;
        if (r.role === 'cham') { h.arms[1].rotation.z = 2.0 + Math.sin(t * 2.6 + ph) * 0.4; r.fan.rotation.z = Math.sin(t * 5 + ph) * 0.35; h.arms[0].rotation.z = 0.4; }
        else { h.arms[0].rotation.z = 1.7 + Math.sin(t * 1.8 + ph) * 0.3; r.fan.rotation.x = Math.sin(t * 1.8 + ph) * 0.4; h.arms[1].rotation.z = 0.4; }
      }
      h.head.rotation.y = Math.sin(t * 0.7 + ph) * 0.2;
    }
  }
  return { group: root, update, w };
}

// ---- drummers and flag bearers ----
let CH = null, VEH = null, modsDone = false;
const chP = import('./characters.js').then((m) => { CH = m; }).catch(() => {});
const vhP = import('./vehicles.js').then((m) => { VEH = m; }).catch(() => {});
Promise.all([chP, vhP]).then(() => { modsDone = true; });
function human(o = {}) {
  if (CH && CH.makeHuman) {
    try { const h = CH.makeHuman({ skin: o.skin ?? 0, hair: o.hair ?? 0, hc: o.hc ?? 0, color: o.color ?? 0, gear: 0, scale: o.scale ?? 1 }); if (h && h.group && h.group.children.length) return h; } catch (e) { /* fall through */ }
  }
  const sk = [0xf2c9a0, 0xd9a577, 0xb97c50, 0x8d5a3a, 0x6b4128];
  return simpleHuman({ shirt: o.shirt ?? 0xf4f4ee, skin: sk[(o.skin ?? 2) % sk.length], hat: o.hat ?? null, seated: !!o.seated });
}
const brass = () => new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.7, roughness: 0.3 });
// A Kerala melam player: bare-chested, a white mundu with a gold border, a red cloth round the waist, a red headband, and a white
// sash over one shoulder. The chenda is a tall cylinder slung from the neck and hung across the body, right face outward; it is struck
// on that face with one curved stick in the right hand while the left hand beats the rim. Kombu players blow a C-shaped brass horn.
const SKIN_HEX = ['#f2d1b3', '#e0ac85', '#c68642', '#a16a3f', '#7a4a2a', '#5a3720'];
const RED = 0xb3122a;
// a thin rod from point a to point b (in the parent's space)
function link(parent, a, b, r, color) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), len = d.length();
  const rod = cyl(r, r, len, color, 6); rod.position.copy(A).add(B).multiplyScalar(0.5);
  rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); parent.add(rod); return rod;
}
function makeDrummer(m, i) {
  const sk = (i * 3 + 1) % 5;
  const h = human({ skin: sk, hair: 0, hc: i % 3, color: SKIN_HEX[sk], shirt: 0xe0b48a }); // the outfit colour is the skin: a bare chest
  const root = new THREE.Group(); root.add(h.group);
  const o = { h, inst: m.inst, root, ph: i * 0.9 };
  const dark = mat(0x3a2a22);
  // clothes on the person (positions follow characters.js: facing +x, torso at y 3.2, head at y 4.65, arms at z = -1 and +1)
  try {
    const body = h.group.children.find((c) => c.isGroup && c.children.length > 4) || h.group;
    const head = body.children.find((c) => c.isGroup && Math.abs(c.position.y - 4.65) < 0.2);
    const band = cyl(1.0, 1.0, 0.62, RED, 18); band.scale.set(0.8, 1, 1.12); band.position.y = 2.85; body.add(band);                   // red cloth at the waist
    const knot = sph(0.3, RED, { seg: 8 }); knot.position.set(0.75, 2.8, 0.55); body.add(knot);
    const border = cyl(1.02, 1.02, 0.16, 0xd9a82a, 18); border.scale.set(0.8, 1, 1.1); border.position.y = 1.75; body.add(border);      // the gold border of the mundu
    link(body, [-0.1, 4.2, 0.95], [0.1, 2.9, -0.8], 0.13, 0xfaf7ee);                                                                     // a white sash across the chest
    if (head) { const hb = new THREE.Mesh(new THREE.TorusGeometry(0.93, 0.15, 6, 18), mat(RED)); hb.rotation.x = Math.PI / 2; hb.position.y = 0.35; head.add(hb); }
  } catch (e) { /* the person stays plain */ }
  if (m.inst === 'kombu') {
    const horn = pivot(root, 0, 0, 0); o.horn = horn;
    const arc = mesh(new THREE.TorusGeometry(1.6, 0.15, 8, 20, Math.PI), brass()); arc.rotation.z = Math.PI; add(horn, arc, 1.9, 4.5, 0);
    const bell = mesh(new THREE.ConeGeometry(0.75, 1.3, 14, 1, true), brass()); bell.rotation.x = Math.PI; bell.material.side = THREE.DoubleSide; add(horn, bell, 3.5, 5.0, 0);
    add(horn, sph(0.2, brass(), { seg: 8 }), 0.25, 4.5, 0);
  } else {
    // the chenda: a hollow jackfruit-wood barrel with a slight waist, a cane hoop wrapped in cloth at each end holding a skin head, the
    // two hoops laced together with a zig-zag of dark cord, a black spot on the right head and a red cloth tied on. Hung across the front
    // of the body on a strap over the shoulder, right head turned forward-right, tilted a little.
    const drum = pivot(root, 1.15, 2.7, 0); o.drum = drum; drum.rotation.set(-0.22, 0.4, 0, 'YXZ');
    const prof = []; for (let k = 0; k <= 10; k++) { const u = k / 10; prof.push(new THREE.Vector2(0.44 - 0.07 * Math.sin(u * Math.PI), (u - 0.5) * 1.9)); } // narrower in the middle
    const barrelGeo = new THREE.LatheGeometry(prof, 20); barrelGeo.rotateX(Math.PI / 2);
    add(drum, mesh(barrelGeo, 0x7b4a24), 0, 0, 0);
    for (const sd of [-1, 1]) {
      const z = sd * 0.97, hoop = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.12, 8, 22), mat(0xd9c49a)); hoop.position.z = z; hoop.castShadow = true; drum.add(hoop); // the cloth-wrapped hoop
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.125, 5, 22), mat(0x8a1f1f, { wireframe: true })); wrap.position.z = z; drum.add(wrap);                        // its binding
      const head = cyl(0.58, 0.58, 0.05, sd > 0 ? 0xf3ead2 : 0xe8dcc0, 22); head.rotation.x = Math.PI / 2; add(drum, head, 0, 0, sd * 1.0);                                  // the skin
      if (sd > 0) { const spot = cyl(0.2, 0.2, 0.06, 0x1d1713, 16); spot.rotation.x = Math.PI / 2; add(drum, spot, 0, 0, 1.025); }                                               // the black centre
    }
    for (let k = 0; k < 18; k++) { // zig-zag lacing between the hoops
      const a0 = (k / 18) * TAU, a1 = a0 + TAU / 36 * (k % 2 ? 1 : -1), r = 0.46;
      link(drum, [Math.cos(a0) * r, Math.sin(a0) * r, 0.92], [Math.cos(a1) * r, Math.sin(a1) * r, -0.92], 0.028, 0x2b1b10);
    }
    add(drum, cyl(0.07, 0.07, 0.9, RED, 6), 0.5, -0.5, 0.97).rotation.z = 0.2; // a red cloth hanging from the hoop
    link(root, [0.5, 4.4, -0.9], [1.15, 3.1, -1.05], 0.07, RED);                                                                                  // the strap over the left shoulder
    // two thin curved sticks, one in each hand, both brought down on the right head
    const mkStick = (zz, len) => { const st = pivot(root, 1.2, 3.75, zz); link(st, [0, 0, 0], [0.3, -len * 0.7, 0], 0.04, 0xe3c48a); link(st, [0.3, -len * 0.7, 0], [0.75, -len, 0], 0.04, 0xe3c48a); add(st, sph(0.07, 0xd9b87a, { seg: 6 }), 0.75, -len, 0); return st; };
    o.stick = mkStick(1.4, 1.45); o.stick2 = mkStick(0.7, 1.15);
  }
  return o;
}
function updateDrummer(o, t, moving) {
  const ph = o.ph;
  try { o.h.pose(moving, t, ph, { drum: o.inst !== 'kombu' }); } catch (e) { /* ignore */ }
  if (o.stick) {
    // a steady roll with the two hands alternating, harder on every fourth beat
    const beat = moving ? 0.6 : 1.0, ph2 = t * 9.5 * beat + ph, a = Math.sin(ph2), c = Math.sin(ph2 + Math.PI), acc = Math.floor(ph2 / Math.PI) % 4 === 0 ? 1.25 : 1;
    o.stick.rotation.z = -0.15 - Math.max(0, a) * 0.95 * acc; o.stick.rotation.x = Math.sin(t * 4 + ph) * 0.08;
    o.stick2.rotation.z = -0.15 - Math.max(0, c) * 0.8; o.stick2.rotation.x = Math.sin(t * 3.3 + ph) * 0.06;
    o.drum.position.y = 2.7 + Math.max(0, -a) * 0.04;
  }
  if (o.horn) { o.horn.rotation.z = Math.sin(t * 1.7 + ph) * 0.05 + (moving ? 0 : 0.03); o.horn.position.y = Math.abs(Math.sin(t * 2.2 + ph)) * 0.05; }
}
function makeFlagBearer(m, i) {
  const h = human({ skin: 2 + i, hair: i, hc: i, color: i, shirt: 0xf4f4ee });
  const root = new THREE.Group(); root.add(h.group);
  add(root, cyl(0.07, 0.07, 12.2, 0x6a4a1a, 6), 0.9, 6.0, 0.85);
  add(root, sph(0.2, gold(), { seg: 8 }), 0.9, 12.3, 0.85);
  const geo = new THREE.PlaneGeometry(3.6, 2.4, 10, 4), base = geo.attributes.position.array.slice();
  const flag = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: m.k ? 0x16a34a : 0xd92d20, side: THREE.DoubleSide, roughness: 0.8 }));
  flag.castShadow = true; add(root, flag, 0.9 - 1.8, 10.9, 0.85);
  const trim = box(3.6, 0.12, 0.04, 0xf5c542); add(flag, trim, 0, 1.2, 0);
  return { h, root, flag, geo, base, k: m.k, ph: i * 0.8 };
}
function updateFlag(o, t, moving) {
  try { o.h.pose(moving, t, o.ph, { flag: true }); } catch (e) { /* ignore */ }
  const p = o.geo.attributes.position.array, b = o.base;
  for (let i = 0; i < p.length; i += 3) {
    const u = (b[i] + 1.8) / 3.6; // 0 at the pole .. 1 free edge (the flag trails behind the pole, towards -x)
    p[i + 2] = Math.sin((1 - u) * 6 - t * 5 + o.k) * 0.32 * (1 - u + 0.0) + 0; p[i] = b[i]; p[i + 1] = b[i + 1] - (1 - u) * 0 + Math.sin(t * 3 + u * 4) * 0.05 * (1 - u);
  }
  o.geo.attributes.position.needsUpdate = true; o.geo.computeVertexNormals();
}

// ---- the pooram system ----
function buildPooram(ctx) {
  const root = new THREE.Group(); root.visible = false;
  const data = ctx.data, cast = data.POORAM_CAST || [], acts = [];
  let built = false;
  const gh = (x, y) => ctx.terrain?.heightAt?.(x, y) ?? 0;
  function ensure() {
    if (built || !modsDone) return;
    built = true;
    let ei = 0;
    cast.forEach((m, idx) => {
      try {
        let o;
        if (m.kind === 'elephant') { o = { kind: 'elephant', ...makeElephant(m.k || 0, ei++) }; }
        else if (m.kind === 'drummer') { o = { kind: 'drummer', ...makeDrummer(m, idx) }; o.group = o.root; }
        else if (m.kind === 'flag') { o = { kind: 'flag', ...makeFlagBearer(m, idx) }; o.group = o.root; }
        else return;
        o.m = m; root.add(o.group); acts.push(o);
      } catch (e) { console.warn('[lobby3d/events] pooram actor failed', e); }
    });
  }
  return {
    group: root,
    update(f) {
      const p = f.pooram;
      if (!p || !p.active) { root.visible = false; return; }
      ensure();
      if (!acts.length) { root.visible = false; return; }
      root.visible = true;
      for (const o of acts) {
        const s = data.pooramAt(p.into, o.m);
        // walking, they face along the road; standing, a member with a place in a formation turns to face its centre (eased, so it is a turn and not a snap)
        o.group.visible = !s.hidden; if (s.hidden) continue; // not out of the temple yet
        const target = s.moving ? s.ang : s.face !== undefined ? s.face : s.dir > 0 ? 0 : Math.PI; // walking: the way they are going
        o.yaw = o.yaw === undefined ? target : o.yaw + angDiff(o.yaw, target) * (1 - Math.exp(-Math.min(f.dt || 0.016, 0.1) * 4));
        o.group.position.set(s.x * K, gh(s.x, s.y), s.y * K); o.group.rotation.y = -o.yaw;
        if (o.kind === 'elephant') o.update(f.t, f.nowMs, !!s.moving, f.dt);
        else if (o.kind === 'drummer') updateDrummer(o, f.t, !!s.moving);
        else updateFlag(o, f.t, !!s.moving);
      }
    },
  };
}

// ---- vehicles for the chase (with fallbacks if vehicles.js is not ready) ----
function fallbackBike() {
  const g = new THREE.Group(), wheels = [];
  for (const x of [-1.3, 1.3]) { const w = mesh(new THREE.TorusGeometry(0.85, 0.09, 6, 16), 0x1a1a1a); add(g, w, x, 0.95, 0); wheels.push(w); }
  add(g, box(2.7, 0.14, 0.14, 0xd92d20), 0, 1.5, 0); add(g, box(0.14, 1.2, 0.14, 0xd92d20), 0.9, 1.5, 0); add(g, box(0.9, 0.12, 0.4, 0x222222), -0.6, 2.2, 0);
  return { group: g, tick(moving, t) { wheels.forEach((w) => { w.rotation.z = moving ? -t * 14 : 0; }); } };
}
function fallbackJeep() {
  const g = new THREE.Group();
  add(g, box(6, 1.6, 2.8, 0x2f5fa8), 0, 1.6, 0); add(g, box(3, 1.4, 2.6, 0x2f5fa8), -0.6, 3.0, 0); add(g, box(2.4, 0.9, 2.62, 0xbfe3f5), -0.6, 3.1, 0);
  for (const x of [-2, 2]) for (const z of [-1.5, 1.5]) { const w = cyl(0.85, 0.85, 0.5, 0x1a1a1a, 12); w.rotation.x = Math.PI / 2; add(g, w, x, 0.85, z); }
  return { group: g, tick() {} };
}
const safe = (fn, fb) => { try { const r = fn(); if (r && r.group) return r; } catch (e) { /* use the fallback */ } return fb(); };

function buildChase(ctx) {
  const root = new THREE.Group(); root.visible = false;
  const data = ctx.data;
  let built = false, thief, jeeps = [], alarm, ring, bag;
  const gh = (x, y) => ctx.terrain?.roadY?.(x, y) ?? ctx.terrain?.heightAt?.(x, y) ?? 0;
  const smoothAng = new Map();
  function ease(key, target, dt, x, y) {
    let s = smoothAng.get(key);
    if (!s || Math.hypot(s.x - x, s.y - y) > 400) { s = { a: target, x, y }; smoothAng.set(key, s); }
    s.a += angDiff(s.a, target) * (1 - Math.exp(-Math.min(dt, 0.1) * 7)); s.x = x; s.y = y;
    return s.a;
  }
  function lightBar() {
    const g = new THREE.Group();
    add(g, box(0.5, 0.18, 2.0, 0x222222), 0, 0, 0);
    const r = new THREE.MeshBasicMaterial({ color: 0xff2a2a }), b = new THREE.MeshBasicMaterial({ color: 0x2a6bff });
    add(g, new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.85), r), 0, 0.22, -0.5);
    add(g, new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.32, 0.85), b), 0, 0.22, 0.5);
    const gr = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8), glowMat(0xff2a2a, 0.0)), gb = new THREE.Mesh(new THREE.SphereGeometry(1.5, 12, 8), glowMat(0x2a6bff, 0.0));
    add(g, gr, 0, 0.5, -0.5); add(g, gb, 0, 0.5, 0.5);
    return { group: g, r, b, gr, gb };
  }
  function ensure() {
    if (built || !modsDone) return;
    built = true;
    const bike = safe(() => VEH.makeBike(), fallbackBike);
    const cont = new THREE.Group(); cont.add(bike.group);
    const hm = human({ skin: 3, hair: 2, hc: 0, color: 4, shirt: 0x2b2f3a });
    cont.add(hm.group);
    bag = new THREE.Group(); add(bag, box(1.0, 0.9, 0.9, 0x1f6b3a), 0, 0, 0); add(bag, sph(0.2, 0x143f23, { seg: 6 }), 0, 0.55, 0);
    add(bike.group, bag, -1.5, 1.7, 0);
    thief = { cont, bike, hm, riding: null };
    root.add(cont);
    for (let i = 0; i < 2; i++) {
      const j = safe(() => VEH.makeJeep(), fallbackJeep), lb = lightBar();
      add(j.group, lb.group, 0.3, 3.9, 0); root.add(j.group);
      jeeps.push({ j, lb });
    }
    alarm = new THREE.Group();
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.7, 12, 8), basic(0xff2020));
    const halo = new THREE.Mesh(new THREE.SphereGeometry(2.6, 14, 10), glowMat(0xff2020, 0.3));
    alarm.add(core, halo); alarm.userData = { core, halo };
    ring = new THREE.Mesh(new THREE.RingGeometry(1, 1.25, 40), new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2;
    root.add(alarm, ring);
  }
  return {
    group: root,
    update(f) {
      let a = null;
      try {
        const cs = data.chaseState(f.nowMs);
        a = data.chaseActors(f.forced?.chase ? (f.nowMs / 1000) % 45 : cs.t, null);
      } catch (e) { a = null; }
      if (!a || a.phase === 'idle') { root.visible = false; smoothAng.clear(); return; }
      ensure();
      if (!built || !thief) { root.visible = false; return; }
      root.visible = true;
      const t = f.t, dt = f.dt || 0.016, running = a.state === 'run';
      // thief
      const th = a.thief, ang = ease('thief', th.ang ?? 0, dt, th.x, th.y);
      thief.cont.position.set(th.x * K, gh(th.x, th.y), th.y * K); thief.cont.rotation.y = -ang;
      if (thief.riding !== running) {
        thief.riding = running;
        if (running) { thief.bike.group.add(thief.hm.group); thief.hm.group.position.set(-0.2, 1.0, 0); thief.hm.group.rotation.set(0, 0, 0); }
        else { thief.cont.add(thief.hm.group); thief.hm.group.position.set(0.2, 0, 2.2); thief.hm.group.rotation.set(0, 0.4, 0); }
      }
      try { thief.hm.pose(running, t, 0, { sit: running }); } catch (e) { /* ignore */ }
      try { thief.bike.tick(running, t); } catch (e) { /* ignore */ }
      if (!running) { thief.bike.group.rotation.x = 0.0; }
      bag.visible = true;
      // police jeeps, lights alternating red and blue
      const flash = Math.floor(t * 5) % 2;
      jeeps.forEach(({ j, lb }, i) => {
        const p = a.police?.[i]; if (!p) { j.group.visible = false; return; }
        j.group.visible = true;
        const pa = ease('jeep' + i, p.ang ?? 0, dt, p.x, p.y);
        j.group.position.set(p.x * K, gh(p.x, p.y), p.y * K); j.group.rotation.y = -pa;
        try { j.tick(a.phase === 'run' || a.phase === 'alarm', t); } catch (e) { /* ignore */ }
        const rOn = (flash + i) % 2 === 0;
        lb.r.color.setHex(rOn ? 0xff2a2a : 0x4a0d0d); lb.b.color.setHex(rOn ? 0x0d1a4a : 0x2a6bff);
        lb.gr.material.opacity = rOn ? 0.45 : 0; lb.gb.material.opacity = rOn ? 0 : 0.45;
      });
      // the alarm at the ATM
      const al = a.phase === 'alarm' || (a.phase === 'run' && f.nowMs >= 0 && a.thief && Math.hypot(a.thief.x - data.ATM.x, a.thief.y - data.ATM.y) < 120);
      alarm.visible = ring.visible = !!al;
      if (al) {
        const pu = 0.5 + 0.5 * Math.sin(t * 9), ax = data.ATM.x, ay = data.ATM.y, y0 = (ctx.terrain?.heightAt?.(ax, ay) ?? 0);
        alarm.position.set(ax * K, y0 + 6.2, ay * K); alarm.userData.halo.scale.setScalar(0.7 + pu * 0.9); alarm.userData.halo.material.opacity = 0.12 + pu * 0.3;
        alarm.userData.core.material.color.setHex(pu > 0.5 ? 0xff3030 : 0x7a1010);
        ring.position.set(ax * K, y0 + 0.12, ay * K); ring.scale.setScalar(2 + ((t * 2.2) % 1) * 7); ring.material.opacity = 0.7 * (1 - ((t * 2.2) % 1));
      }
    },
  };
}

// ---- road works ----
let barricadeColors = null;
function buildRig(ctx) {
  const g = new THREE.Group(), r = { group: g };
  const flatMat = (c, o = 1) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, transparent: o < 1, opacity: o, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, depthWrite: o >= 1 });
  const decal = (geo, m, x, z, y = 0.05) => { const d = new THREE.Mesh(geo, m); d.rotation.x = -Math.PI / 2; d.position.set(x, y, z); d.receiveShadow = true; g.add(d); return d; };
  // barricades: red-and-white striped planks, two sections either side of the work, an amber lamp on each
  const sections = []; for (const e of [-1, 1]) for (const [z0, z1] of [[-4.3, -0.9], [0.9, 4.3]]) sections.push({ x: e * 10, z0, z1 });
  const N = sections.length * 2 * 6, planks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.34, 0.6), mat(0xffffff), N); let pi = 0;
  const cR = new THREE.Color(0xd92d20), cW = new THREE.Color(0xf6f6f2);
  r.lamps = [];
  sections.forEach((s, si) => {
    for (const z of [s.z0 + 0.1, s.z1 - 0.1]) add(g, box(0.2, 1.8, 0.2, 0x555555), s.x, 0.9, z);
    const len = s.z1 - s.z0;
    for (const y of [1.0, 1.55]) for (let i = 0; i < 6; i++) {
      dummy.position.set(s.x, y, s.z0 + (i + 0.5) / 6 * len); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, len / 6 / 0.6 * 1.0); dummy.updateMatrix();
      planks.setMatrixAt(pi, dummy.matrix); planks.setColorAt(pi, (i + (y > 1.2 ? 1 : 0)) % 2 ? cR : cW); pi++;
    }
    const lm = new THREE.MeshBasicMaterial({ color: 0xffb020 }), lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), lm), halo = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), glowMat(0xffb020, 0));
    add(g, lamp, s.x, 2.0, (s.z0 + s.z1) / 2); add(g, halo, s.x, 2.0, (s.z0 + s.z1) / 2); r.lamps.push({ lm, halo, i: si });
  });
  planks.castShadow = true; g.add(planks);
  // cones leading in from both sides
  const cones = new THREE.InstancedMesh(new THREE.ConeGeometry(0.42, 1.4, 10), mat(0xff6a1a), 12), bands = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.28, 0.33, 0.22, 10), mat(0xf6f6f2), 12), bases = new THREE.InstancedMesh(new THREE.BoxGeometry(0.95, 0.07, 0.95), mat(0x2a2a2a), 12); let ci = 0;
  for (const e of [-1, 1]) for (let i = 0; i < 6; i++) {
    const x = e * (17 - 1.4 * i), z = lerp(3.4, 0.7, i / 5) * (i % 2 ? 1 : 1);
    dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1);
    dummy.position.set(x, 0.8, z); dummy.updateMatrix(); cones.setMatrixAt(ci, dummy.matrix);
    dummy.position.set(x, 0.75, z); dummy.updateMatrix(); bands.setMatrixAt(ci, dummy.matrix);
    dummy.position.set(x, 0.04, z); dummy.updateMatrix(); bases.setMatrixAt(ci, dummy.matrix); ci++;
  }
  cones.castShadow = bands.castShadow = true; g.add(cones, bands, bases);
  // boards on posts
  const board = (text, w, bg, fg) => {
    const b = new THREE.Group(); add(b, cyl(0.1, 0.1, 3.0, 0x444444, 6), -1.3, 1.5, 0); add(b, cyl(0.1, 0.1, 3.0, 0x444444, 6), 1.3, 1.5, 0);
    let face; try { face = signPlane(text, 3.8, 2.3, { bg, fg, font: '800 54px ui-sans-serif,system-ui,sans-serif', pad: 2 }); } catch (e) { face = null; }
    if (!face) face = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.3), basic(bg === '#1d4ed8' ? 0x1d4ed8 : 0xf2c200, 1, { side: THREE.DoubleSide }));
    add(b, face, 0, 2.6, 0.05); const back = box(3.8, 2.3, 0.08, bg === '#1d4ed8' ? 0x1d4ed8 : 0xf2c200); add(b, back, 0, 2.6, -0.04);
    return b;
  };
  r.pwd = board('PWD\nROAD WORK', 3.8, '#f2c200', '#111'); add(g, r.pwd, -13, 0, -5.8); r.pwd.rotation.y = 0;
  r.kwa = board('KWA\nBURST PIPE', 3.8, '#1d4ed8', '#fff'); add(g, r.kwa, -13, 0, -5.8);
  // potholes: dark decals with a bit of rain water
  r.potholes = new THREE.Group(); g.add(r.potholes);
  for (const [x, z, rad] of [[-7, -2.4, 0.9], [-5.5, 2.8, 0.6], [6.5, -1.6, 0.8], [8, 3.0, 0.55], [-11, 1.4, 0.5]]) {
    const hole = new THREE.Mesh(new THREE.CircleGeometry(rad, 16), flatMat(0x23201d)); hole.rotation.x = -Math.PI / 2; hole.position.set(x, 0.05, z); r.potholes.add(hole);
    const wat = new THREE.Mesh(new THREE.CircleGeometry(rad * 0.65, 14), flatMat(0x4d7fa0, 0.7)); wat.rotation.x = -Math.PI / 2; wat.position.set(x + rad * 0.1, 0.06, z); r.potholes.add(wat);
  }
  // trench with soil mounds (dig, leak)
  r.trench = new THREE.Group(); g.add(r.trench);
  const tr = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.4), flatMat(0x2a1d14)); tr.rotation.x = -Math.PI / 2; tr.position.set(0, 0.06, 1.5); r.trench.add(tr);
  const tr2 = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 1.7), flatMat(0x161009)); tr2.rotation.x = -Math.PI / 2; tr2.position.set(0, 0.07, 1.5); r.trench.add(tr2);
  r.trenchWater = new THREE.Mesh(new THREE.PlaneGeometry(8.0, 1.6), flatMat(0x4a86b0, 0.75)); r.trenchWater.rotation.x = -Math.PI / 2; r.trenchWater.position.set(0, 0.08, 1.5); r.trench.add(r.trenchWater);
  for (let i = 0; i < 8; i++) {
    const m = sph(1, 0x6b4a2e, { seg: 8 }); m.scale.set(1.0 + hash(i) * 0.6, 0.45 + hash(i + 9) * 0.3, 0.8 + hash(i + 3) * 0.4);
    add(r.trench, m, -4 + i * 1.15, 0.25, i % 2 ? 0.05 : 3.1);
  }
  // fresh tar patches with steam (patch)
  r.patch = new THREE.Group(); g.add(r.patch);
  for (const [x, z, w, d] of [[0, 1.2, 6, 3], [-3.6, -1.8, 2.2, 1.6], [3.8, -1.2, 2.6, 1.8]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, d), flatMat(0x15151a)); p.rotation.x = -Math.PI / 2; p.position.set(x, 0.07, z); r.patch.add(p);
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.9, d * 0.9), flatMat(0x2a2a31, 0.6)); sh.rotation.x = -Math.PI / 2; sh.position.set(x, 0.08, z); r.patch.add(sh);
  }
  r.steam = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 8, 6), new THREE.MeshBasicMaterial({ color: 0xf0f0f0, transparent: true, opacity: 0.28, depthWrite: false }), 14); r.patch.add(r.steam);
  // worker with a hard hat and a shovel
  r.worker = simpleHuman({ shirt: 0xff7a1a, pants: 0x34495e, skin: 0xb07a50, hat: 0xffd21a });
  r.workerRoot = new THREE.Group(); r.workerRoot.add(r.worker.group); g.add(r.workerRoot);
  r.shovel = pivot(r.worker.upper, 0.55, 1.85, 0); add(r.shovel, cyl(0.07, 0.07, 3.4, 0x8a5a2b, 6), 0, -1.6, 0); add(r.shovel, box(0.5, 0.9, 0.08, 0xaab0b8), 0, -3.5, 0);
  // JCB
  r.jcb = new THREE.Group(); g.add(r.jcb);
  const Y = 0xf2b705, jb = pivot(r.jcb); jb.position.set(0, 0, 0);
  add(jb, box(4.6, 1.2, 2.4, Y), 0, 1.6, 0); add(jb, box(2.0, 2.0, 2.1, Y), -0.8, 3.1, 0);
  add(jb, box(1.7, 0.95, 2.14, 0x9ad0ea, { transparent: true, opacity: 0.75 }), -0.8, 3.3, 0);
  add(jb, box(2.4, 0.18, 2.4, 0x2a2a30), -0.8, 4.2, 0); add(jb, box(1.7, 1.0, 1.9, Y), 1.6, 2.4, 0);
  for (const [x, rad, z] of [[-1.3, 1.15, 1.5], [1.7, 0.8, 1.45]]) for (const s of [-1, 1]) { const w = cyl(rad, rad, 0.75, 0x1b1b1f, 14); w.rotation.x = Math.PI / 2; add(jb, w, x, rad, s * z); add(jb, cyl(rad * 0.45, rad * 0.45, 0.8, 0x777777, 8), x, rad, s * z).rotation.x = Math.PI / 2; }
  add(jb, box(1.1, 0.9, 2.5, 0x2a2a30), 3.2, 0.8, 0); add(jb, box(0.25, 1.9, 0.3, Y), 3.0, 1.6, 1.0); add(jb, box(0.25, 1.9, 0.3, Y), 3.0, 1.6, -1.0);
  r.beacon = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffb020 })); add(jb, r.beacon, -1.4, 4.5, 0);
  // the backhoe arm: boom, stick, bucket (each pivots about z and extends towards -x)
  r.boom = pivot(jb, -2.5, 2.6, 0); add(r.boom, box(3.4, 0.55, 0.55, Y), -1.7, 0, 0);
  r.stick = pivot(r.boom, -3.4, 0, 0); add(r.stick, box(2.6, 0.45, 0.45, Y), -1.3, 0, 0);
  r.bucket = pivot(r.stick, -2.6, 0, 0); add(r.bucket, box(0.9, 0.9, 1.0, 0x2a2a30), -0.4, -0.2, 0); add(r.bucket, box(0.3, 0.2, 1.0, 0x9aa0a8), -0.9, -0.7, 0);
  r.jcb.position.set(0, 0, -3.3); r.jcb.rotation.y = Math.PI / 2;
  // the burst pipe: spray, column, puddle and ripples
  r.leak = new THREE.Group(); g.add(r.leak);
  r.jet = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 6, 5), new THREE.MeshBasicMaterial({ color: 0xcfe9ff, transparent: true, opacity: 0.85, depthWrite: false }), 44); r.leak.add(r.jet);
  r.column = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.5, 4.2, 10), new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.5, depthWrite: false })); add(r.leak, r.column, 0, 2.1, 1.5);
  r.puddle = new THREE.Mesh(new THREE.CircleGeometry(1, 24), flatMat(0x4a86b0, 0.55)); r.puddle.rotation.x = -Math.PI / 2; r.puddle.position.set(0, 0.075, 1.5); r.leak.add(r.puddle);
  r.rings = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(0.9, 1, 32), new THREE.MeshBasicMaterial({ color: 0xcfe9ff, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.set(0, 0.09, 1.5); r.leak.add(m); return m; });
  return r;
}
function updateRig(r, kind, t, dt) {
  const dig = kind === 'dig', leak = kind === 'leak', patch = kind === 'patch';
  r.pwd.visible = !leak; r.kwa.visible = leak;
  r.potholes.visible = true; r.trench.visible = dig || leak; r.patch.visible = patch; r.jcb.visible = dig || leak; r.leak.visible = leak;
  r.trenchWater.visible = leak;
  // lamps blink alternately
  for (const l of r.lamps) { const on = (Math.floor(t * 2.2) + l.i) % 2 === 0; l.lm.color.setHex(on ? 0xffc040 : 0x6a4a10); l.halo.material.opacity = on ? 0.35 : 0; }
  r.beacon.material.color.setHex(Math.floor(t * 3) % 2 ? 0xffb020 : 0x6a4a10);
  // worker
  const w = r.worker, ph = t * 2.2;
  if (dig || leak) {
    r.workerRoot.position.set(-2.8, 0, 4.2); r.workerRoot.rotation.y = Math.PI / 2; // faces the trench (-z)
    const s = Math.sin(ph), a = 0.55 + (s * 0.5 + 0.5) * 0.7;
    r.shovel.rotation.z = a; w.arms[0].rotation.z = a + 0.15; w.arms[1].rotation.z = a + 0.15; w.upper.rotation.z = -0.15 - (s * 0.5 + 0.5) * 0.25;
    w.legs[0].rotation.z = 0.1; w.legs[1].rotation.z = -0.1;
  } else {
    r.workerRoot.position.set(2.8, 0, 3.2); r.workerRoot.rotation.y = Math.PI / 2;
    const s = Math.sin(t * 1.6), a = 0.9 + s * 0.35;
    r.shovel.rotation.z = a; w.arms[0].rotation.z = w.arms[1].rotation.z = a + 0.15; w.upper.rotation.z = -0.2 - (s * 0.5 + 0.5) * 0.12;
  }
  // JCB dig cycle
  if (r.jcb.visible) {
    const s = 0.5 + 0.5 * Math.sin(t * 1.3), c = Math.sin(t * 2.6);
    r.boom.rotation.z = -0.8 + 0.5 * s; r.stick.rotation.z = 1.9 - 0.2 - 0.65 * s - r.boom.rotation.z * 0 + 0.0; r.bucket.rotation.z = 0.3 + 0.7 * (1 - s) + c * 0.1;
    r.jcb.position.y = Math.sin(t * 9) * 0.01;
  }
  if (patch) {
    for (let i = 0; i < 14; i++) {
      const ph2 = (t * 0.35 + i / 14) % 1, px = (hash(i) - 0.5) * 6.5, pz = 1.2 + (hash(i + 20) - 0.5) * 2.4;
      dummy.position.set(px + Math.sin(t * 0.7 + i) * 0.4, 0.4 + ph2 * 3.2, pz); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(0.5 + ph2 * 1.3 * (1 - ph2 * 0.35)); dummy.updateMatrix(); r.steam.setMatrixAt(i, dummy.matrix);
    }
    r.steam.instanceMatrix.needsUpdate = true;
  }
  if (leak) {
    for (let i = 0; i < 44; i++) {
      const ph2 = (t * 0.75 + i / 44 + hash(i) * 0.08) % 1, tau = ph2 * 1.8, a = i * 2.399, vh = 0.8 + (i % 5) * 0.55, vy = 12 + (i % 3) * 0.8;
      const y = vy * tau - 0.5 * 13.5 * tau * tau;
      dummy.position.set(Math.cos(a) * vh * tau, Math.max(0.05, y) + 0.1, 1.5 + Math.sin(a) * vh * tau); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(y < 0 ? 0.0001 : 1); dummy.updateMatrix(); r.jet.setMatrixAt(i, dummy.matrix);
    }
    r.jet.instanceMatrix.needsUpdate = true;
    r.column.scale.set(1 + Math.sin(t * 17) * 0.15, 1 + Math.sin(t * 11) * 0.1, 1 + Math.sin(t * 17) * 0.15);
    r.puddle.scale.setScalar(2.6 + Math.sin(t * 0.7) * 0.2 + Math.min(2, t % 1000 * 0));
    r.rings.forEach((m, i) => { const q = (t * 0.7 + i / 3) % 1; m.scale.setScalar(0.5 + q * 5.2); m.material.opacity = 0.55 * (1 - q); });
  }
}
function buildRoadworks(ctx) {
  const root = new THREE.Group(), rigs = [], data = ctx.data;
  const ry = (x, y) => ctx.terrain?.roadY?.(x, y) ?? ctx.terrain?.heightAt?.(x, y) ?? 0;
  const pool = new Map();
  return {
    group: root,
    update(f) {
      let list = [];
      try {
        if (f.forced?.work) list = [{ n: 'forced', x: 3600, y: 2027, ang: Math.PI / 2, kind: String(f.forced.work), w0: -1e9, w1: 1e9 }];
        else list = data.activeRoadworks(f.nowMs) || [];
      } catch (e) { list = []; }
      const used = new Set(), t = f.nowMs / 1000;
      for (const w of list) {
        let rig = pool.get(w.n);
        if (!rig) {
          rig = rigs.find((q) => !used.has(q) && !q.taken);
          if (!rig) { rig = buildRig(ctx); rigs.push(rig); root.add(rig.group); }
          rig.taken = true; pool.set(w.n, rig);
        }
        used.add(rig);
        const s = clamp(Math.min(t - (w.w0 - 8), (w.w1 + 8) - t) / 4, 0, 1), e = s * s * (3 - 2 * s);
        rig.group.visible = e > 0.02;
        if (!rig.group.visible) continue;
        rig.group.position.set(w.x * K, ry(w.x, w.y), w.y * K); rig.group.rotation.y = -w.ang;
        rig.workerRoot.scale.setScalar(e); rig.jcb.scale.setScalar(e);
        rig.group.scale.set(1, 1, 1);
        rig.potholes.scale.setScalar(1); rig.trench.scale.set(e, 1, e); rig.patch.scale.set(e, 1, e);
        updateRig(rig, w.kind, f.t, f.dt);
        rig.jcb.visible = rig.jcb.visible && e > 0.05;
      }
      for (const [id, rig] of pool) if (!used.has(rig)) { rig.group.visible = false; rig.taken = false; pool.delete(id); }
    },
  };
}

// ---- ghosts, mist and candles in the churchyard ----
function buildGhostGeo() {
  const prof = [[0, 5.65], [0.7, 5.55], [1.1, 5.15], [1.25, 4.6], [1.12, 4.05], [1.3, 3.5], [1.6, 2.6], [1.95, 1.6], [2.25, 0.7], [2.3, 0.0]].map(([x, y]) => new THREE.Vector2(x, y));
  const geo = new THREE.LatheGeometry(prof, 26), p = geo.attributes.position, base = p.array.slice(), th = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) th[i] = Math.atan2(base[i * 3 + 2], base[i * 3]);
  return { geo, base, th };
}
function buildGhosts(ctx) {
  const root = new THREE.Group(), data = ctx.data, G = data.GRAVEYARD || { x: 3940, y: 3205, w: 360, h: 185 }, graves = data.GRAVES || [];
  const gh = (x, y) => ctx.terrain?.heightAt?.(x, y) ?? 0;
  const gg = buildGhostGeo(), slots = [];
  const tints = [0xdfe9ff, 0xe3ffe9, 0xffeedd];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.Group(), bm = new THREE.MeshBasicMaterial({ color: tints[i], transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
    const geo = gg.geo.clone(), body = new THREE.Mesh(geo, bm); g.add(body);
    const em = new THREE.MeshBasicMaterial({ color: 0x07070c, transparent: true, opacity: 0, depthWrite: false });
    const eyes = [-1, 1].map((s) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), em); e.scale.set(0.6, 1.0, 0.35); e.position.set(s * 0.46, 4.95, 1.12); g.add(e); return e; });
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), em); mouth.scale.set(0.8, 1.2, 0.35); mouth.position.set(0, 4.15, 1.16); g.add(mouth);
    const arms = [-1, 1].map((s) => { const a = new THREE.Mesh(new THREE.SphereGeometry(0.42, 8, 6), bm); a.scale.set(0.55, 1.5, 0.55); a.position.set(s * 1.5, 3.3, 0.5); a.rotation.z = -s * 0.7; g.add(a); return a; });
    const glow = new THREE.Mesh(new THREE.SphereGeometry(3.6, 14, 10), glowMat(0x9ab8ff, 0)); glow.position.y = 3; g.add(glow);
    g.visible = false; root.add(g);
    slots.push({ g, bm, em, geo, glow, arms, id: null });
  }
  // mist patches
  let mistTex = null;
  try {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const gr = x.createRadialGradient(32, 32, 2, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
    mistTex = new THREE.CanvasTexture(c);
  } catch (e) { mistTex = null; }
  const mist = new THREE.Group(), cx = (G.x + G.w / 2) * K, cz = (G.y + G.h / 2) * K, gy = gh(G.x + G.w / 2, G.y + G.h / 2);
  const patches = [];
  for (let i = 0; i < 9; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0xd8e4f2, map: mistTex, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }));
    m.rotation.x = -Math.PI / 2; mist.add(m); patches.push({ m, a: hash(i) * TAU, rx: 3 + hash(i + 5) * 14, rz: 2 + hash(i + 8) * 7, sp: 0.04 + hash(i + 2) * 0.05, s: 12 + hash(i + 4) * 10, h: 0.7 + hash(i + 7) * 0.9 });
  }
  root.add(mist);
  // candles on some graves
  const candles = [];
  graves.forEach((gr, i) => {
    if (i % 5 !== 2) return;
    const g = new THREE.Group(), px = gr.x * K, pz = gr.y * K + 1.1;
    g.position.set(px, gh(gr.x, gr.y + 11), pz);
    add(g, cyl(0.1, 0.1, 0.5, 0xf2ead2, 6), 0, 0.25, 0);
    const fm = new THREE.MeshBasicMaterial({ color: 0xffb347 }), fl = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 5), fm); fl.scale.set(0.8, 1.6, 0.8); add(g, fl, 0, 0.65, 0);
    const gl = new THREE.Mesh(new THREE.SphereGeometry(0.9, 10, 8), glowMat(0xffa030, 0.2)); add(g, gl, 0, 0.7, 0);
    mist.add(g); // candles share the mist group's visibility
    candles.push({ g, fl, gl, i });
  });
  return {
    group: root,
    update(f) {
      const near = Math.hypot((f.focus?.x ?? cx) - cx, (f.focus?.z ?? cz) - cz) < 160;
      const dark = f.dark || 0, kind = String(f.weather?.kind || ''), fog = /fog|mist/.test(kind), rain = /rain|storm|drizzle|thunder/.test(kind);
      const bias = f.forced?.ghost ? 1 : Math.min(1, dark / 0.3 + (fog ? 0.35 : 0) + (rain ? 0.15 : 0));
      mist.visible = near;
      if (near) {
        const mo = 0.05 + 0.2 * dark + (fog ? 0.12 : 0) + (f.forced?.ghost ? 0.12 : 0);
        patches.forEach((p, i) => {
          p.m.position.set(cx + Math.cos(p.a + f.t * p.sp) * p.rx, gy + p.h, cz + Math.sin(p.a * 1.3 + f.t * p.sp * 0.8) * p.rz);
          p.m.scale.set(p.s * (1 + Math.sin(f.t * 0.2 + i) * 0.08), p.s * 0.7, 1);
          p.m.material.opacity = mo * (0.7 + 0.3 * Math.sin(f.t * 0.3 + i * 2));
        });
        for (const c of candles) {
          const fk = 0.85 + Math.sin(f.t * 13 + c.i * 3) * 0.12 + Math.sin(f.t * 31 + c.i) * 0.06;
          c.fl.scale.set(0.8 * fk, 1.6 * fk, 0.8 * fk); c.gl.material.opacity = (0.08 + 0.4 * dark) * fk; c.gl.scale.setScalar(0.8 + 0.4 * dark);
        }
      }
      let list = [];
      try { list = data.ghostsAt(f.nowMs, bias) || []; } catch (e) { list = []; }
      slots.forEach((s) => { s.used = false; });
      for (const gst of list.slice(0, slots.length)) {
        const s = slots.find((q) => q.id === gst.id) || slots.find((q) => !q.used && q.id === null) || slots.find((q) => !q.used);
        s.used = true; s.id = gst.id;
        const p = gst.p, fade = Math.sin(Math.PI * p), tt = f.t, flick = 0.82 + Math.sin(tt * 17 + gst.seed * 30) * 0.1 + Math.sin(tt * 5 + gst.seed * 9) * 0.08;
        const ox = Math.sin(p * 5 + gst.seed * 6) * 3, oz = Math.cos(p * 4 + gst.seed * 5) * 3;
        s.g.visible = fade > 0.01;
        const hy = gh(gst.x, gst.y) + 0.6 + p * 3.0 + Math.sin(tt * 1.4 + gst.seed * 9) * 0.45;
        s.g.position.set(gst.x * K + ox, hy, gst.y * K + oz);
        const sc = 0.95 + (gst.kind % 3) * 0.07; s.g.scale.setScalar(sc);
        // face the camera (yaw only), lean a little with the drift
        const cam = f.camera?.position; if (cam) s.g.rotation.y = Math.atan2(cam.x - s.g.position.x, cam.z - s.g.position.z);
        s.g.rotation.z = Math.sin(tt * 0.9 + gst.seed * 7) * 0.06;
        s.bm.opacity = 0.62 * fade * flick; s.em.opacity = 0.95 * fade; s.glow.material.opacity = 0.16 * fade * flick;
        s.glow.scale.setScalar(0.9 + Math.sin(tt * 2 + gst.seed) * 0.06);
        // the wavy hem
        const pos = s.geo.attributes.position, hem = 2.6;
        for (let i = 0; i < pos.count; i++) {
          const by = gg.base[i * 3 + 1], x0 = gg.base[i * 3], z0 = gg.base[i * 3 + 2];
          if (by < hem) {
            const w = 1 - by / hem, wave = Math.sin(gg.th[i] * 5 + tt * 3 + gst.seed * 10);
            pos.array[i * 3 + 1] = by + wave * 0.32 * w * w; const rs = 1 + Math.sin(gg.th[i] * 3 - tt * 2) * 0.07 * w; pos.array[i * 3] = x0 * rs; pos.array[i * 3 + 2] = z0 * rs;
          }
        }
        pos.needsUpdate = true;
        s.arms.forEach((a, i) => { const sd = i ? 1 : -1; a.rotation.z = -sd * (0.7 + Math.sin(tt * 2.2 + i) * 0.25); a.position.y = 3.3 + Math.sin(tt * 2.2 + i) * 0.15; });
      }
      slots.forEach((s) => { if (!s.used) { s.g.visible = false; s.id = null; } });
    },
  };
}

// ---- the module ----
export function build(ctx) {
  const group = new THREE.Group(), parts = [];
  for (const [name, fn] of [['pooram', buildPooram], ['chase', buildChase], ['roadworks', buildRoadworks], ['ghosts', buildGhosts]]) {
    try { const p = fn(ctx); group.add(p.group); parts.push({ name, ...p }); } catch (e) { console.warn('[lobby3d/events] ' + name + ' failed to build:', e); }
  }
  return {
    group,
    update(f) {
      for (const p of parts) {
        try { p.update(f); } catch (e) { if (!p.warned) { p.warned = true; console.warn('[lobby3d/events] ' + p.name + ' update:', e); } }
      }
    },
  };
}
