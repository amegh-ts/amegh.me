// characters.js: people, coins and the beach football for the lobby3d renderer (see CONTRACT.md).
// makeHuman() builds one low-poly person (~5.6 units tall, origin on the ground, facing +x); build() draws every player, the coins
// and the kids' football match. Geometries and materials are shared between all humans.
import * as THREE from 'three';
import { K, mat, mesh, lerp, clamp } from './util.js';

const TAU = Math.PI * 2;
const G = {}; // shared geometries, made on first use
function geos() {
  if (G.torso) return G;
  G.torso = new THREE.CapsuleGeometry(0.85, 0.3, 4, 10);
  G.hip = new THREE.CylinderGeometry(0.95, 1.12, 1.25, 12);
  G.head = new THREE.SphereGeometry(0.95, 14, 10);
  G.eye = new THREE.SphereGeometry(0.11, 6, 5);
  G.arm = new THREE.CapsuleGeometry(0.3, 1.45, 3, 8); G.arm.translate(0, -1.05, 0);
  G.sleeve = new THREE.CylinderGeometry(0.4, 0.36, 0.7, 8); G.sleeve.translate(0, -0.3, 0);
  G.leg = new THREE.CapsuleGeometry(0.38, 1.6, 3, 8); G.leg.translate(0, -1.22, 0);
  G.shoe = new THREE.BoxGeometry(1.0, 0.36, 0.62); G.shoe.translate(0.2, -2.28, 0);
  G.cap = new THREE.SphereGeometry(1.03, 12, 8, 0, TAU, 0, Math.PI * 0.56);
  G.hairBack = new THREE.SphereGeometry(0.8, 10, 8);
  G.bun = new THREE.SphereGeometry(0.4, 8, 6);
  G.curl = new THREE.SphereGeometry(0.42, 7, 6);
  G.brim = new THREE.BoxGeometry(0.9, 0.12, 1.3); G.brim.translate(0.45, 0, 0);
  G.pole = new THREE.CylinderGeometry(0.07, 0.07, 1, 6);
  G.canopy = new THREE.SphereGeometry(3.2, 14, 6, 0, TAU, 0, Math.PI * 0.5); G.canopy.scale(1, 0.38, 1);
  G.hood = new THREE.SphereGeometry(1.2, 12, 8, 0, TAU, 0, Math.PI * 0.62);
  G.cape = new THREE.CylinderGeometry(0.98, 1.5, 2.8, 12, 1, true);
  G.drum = new THREE.CylinderGeometry(0.75, 0.75, 1.4, 12); G.drum.rotateX(Math.PI / 2);
  G.drumHead = new THREE.CylinderGeometry(0.72, 0.72, 0.06, 12); G.drumHead.rotateX(Math.PI / 2);
  G.stick = new THREE.CylinderGeometry(0.05, 0.05, 1, 5);
  G.flag = new THREE.PlaneGeometry(2.6, 1.6, 4, 1); G.flag.translate(1.3, 0, 0);
  G.ring = new THREE.RingGeometry(2.1, 2.6, 28); G.ring.rotateX(-Math.PI / 2);
  G.ball = new THREE.SphereGeometry(0.55, 10, 8);
  G.patch = new THREE.SphereGeometry(0.2, 6, 5);
  G.coin = new THREE.CylinderGeometry(0.9, 0.9, 0.2, 18); G.coin.rotateX(Math.PI / 2);
  G.glow = new THREE.SphereGeometry(1.5, 10, 8);
  return G;
}

const cols = new Map();
function dark(c, k) {
  const key = c + '|' + k;
  if (!cols.has(key)) cols.set(key, '#' + new THREE.Color(c).multiplyScalar(k).getHexString());
  return cols.get(key);
}
const pickCol = (v, list, def) => (typeof v === 'string' ? v : list?.[((v | 0) % (list?.length || 1) + (list?.length || 1)) % (list?.length || 1)] || def);

let PAL = null; // palettes from room-core, set by build() (makeHuman also works with raw colour strings)
const SKIN_D = ['#f2d1b3', '#e0ac85', '#c68642', '#a16a3f', '#7a4a2a', '#5a3720'];
const HAIR_STYLES_D = ['short', 'long', 'bun', 'curly', 'cap'];
const HAIR_COLORS_D = ['#1b1512', '#3b2416', '#6b3f1f', '#a8571f', '#8a8a8a', '#c9a227'];
const COLORS_D = ['#f97316', '#22c55e', '#3b82f6', '#e11d48', '#a855f7', '#eab308', '#14b8a6', '#f1f5f9'];
const pal = () => PAL || { SKINS: SKIN_D, HAIR_STYLES: HAIR_STYLES_D, HAIR_COLORS: HAIR_COLORS_D, COLORS: COLORS_D };

const matA = (c, o) => mat(c, o);
const tmp = { stick: null };

export function makeHuman({ skin = 0, hair = 0, hc = 0, color = 0, gear = 0, scale = 1 } = {}) {
  const g = geos(), P = pal();
  const skinC = pickCol(skin, P.SKINS, '#e0ac85');
  const hairC = pickCol(hc, P.HAIR_COLORS, '#1b1512');
  const outC = pickCol(color, P.COLORS, '#3b82f6');
  const style = typeof hair === 'string' ? hair : (P.HAIR_STYLES[((hair | 0) % P.HAIR_STYLES.length + P.HAIR_STYLES.length) % P.HAIR_STYLES.length] || 'short');
  const mOut = matA(outC), mOutW = matA(dark(outC, 0.62));
  const mSkin = matA(skinC), mHair = matA(hairC), mEye = matA('#1a1410', { roughness: 0.5 });
  const mHip = matA('#efe9da'), mHipW = matA(dark('#efe9da', 0.66)), mShoe = matA('#3a2f2a');

  const group = new THREE.Group(); group.scale.setScalar(scale);
  const body = new THREE.Group(); group.add(body);

  const torso = mesh(g.torso, mOut); torso.position.y = 3.2; torso.scale.set(0.85, 1, 1.18); body.add(torso);
  const hip = mesh(g.hip, mHip); hip.position.y = 2.45; body.add(hip);
  const head = new THREE.Group(); head.position.y = 4.65; body.add(head);
  head.add(mesh(g.head, mSkin));
  const eyes = [];
  for (const s of [-1, 1]) { const e = mesh(g.eye, mEye, { cast: false }); e.position.set(0.84, 0.1, 0.33 * s); e.scale.set(0.8, 1.2, 1); head.add(e); eyes.push(e); }

  // hair
  const hairParts = new THREE.Group(); head.add(hairParts);
  if (style === 'cap') {
    const c = mesh(g.cap, mOut); c.rotation.z = 0.12; hairParts.add(c);
    const b = mesh(g.brim, mOut); b.position.set(0.7, 0.32, 0); hairParts.add(b);
    const back = mesh(g.hairBack, mHair); back.scale.set(0.55, 0.55, 1.0); back.position.set(-0.8, -0.1, 0); hairParts.add(back);
  } else {
    const c = mesh(g.cap, mHair); c.rotation.z = 0.28; hairParts.add(c);
    if (style === 'long') { const b = mesh(g.hairBack, mHair); b.scale.set(0.7, 1.45, 1.05); b.position.set(-0.5, -0.65, 0); hairParts.add(b); }
    else if (style === 'bun') { const b = mesh(g.bun, mHair); b.scale.setScalar(1.1); b.position.set(-0.55, 1.0, 0); hairParts.add(b); }
    else if (style === 'curly') {
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU, up = i % 3 === 0 ? 0.95 : 0.6;
        const b = mesh(g.curl, mHair); b.position.set(Math.cos(a) * 0.72 * (1 - up * 0.2) - 0.15, up * 0.75 + 0.1, Math.sin(a) * 0.78); hairParts.add(b);
      }
      const top = mesh(g.curl, mHair); top.scale.setScalar(1.3); top.position.set(-0.1, 0.95, 0); hairParts.add(top);
    }
  }

  // arms and legs (pivot groups so rotation.z swings them forward/back)
  const mkArm = (s) => {
    const p = new THREE.Group(); p.position.set(0, 3.82, 1.0 * s);
    p.add(mesh(g.arm, mSkin)); const sl = mesh(g.sleeve, mOut); p.add(sl); p.userData.sleeve = sl;
    body.add(p); return p;
  };
  const mkLeg = (s) => {
    const p = new THREE.Group(); p.position.set(0, 2.45, 0.46 * s);
    p.add(mesh(g.leg, mSkin)); p.add(mesh(g.shoe, mShoe)); body.add(p); return p;
  };
  const armL = mkArm(-1), armR = mkArm(1), legL = mkLeg(-1), legR = mkLeg(1);

  // gear 1: umbrella (pole and canopy in the outfit colour), held in the right hand
  let umbrella = null;
  if (gear === 1) {
    umbrella = new THREE.Group(); umbrella.position.set(1.55, 3.0, 1.0);
    const p = mesh(g.pole, '#6b6358'); p.scale.y = 3.8; p.position.y = 1.9; umbrella.add(p);
    const cn = mesh(g.canopy, matA(outC, { side: THREE.DoubleSide })); cn.position.set(-1.1, 3.6, -0.7); umbrella.add(cn);
    body.add(umbrella);
  }
  // gear 2: raincoat, a translucent yellow cape and hood
  let cape = null, hood = null;
  if (gear === 2) {
    const mc = matA('#facc15', { transparent: true, opacity: 0.82, side: THREE.DoubleSide, roughness: 0.4 });
    cape = mesh(g.cape, mc); cape.position.y = 3.0; cape.scale.set(0.9, 1, 1.25); body.add(cape);
    hood = mesh(g.hood, mc); hood.position.set(-0.15, 0.05, 0); hood.rotation.z = 0.35; head.add(hood);
    hairParts.visible = false;
  }

  // props shown only on demand
  const drum = new THREE.Group(); drum.position.set(1.55, 2.9, 0); drum.visible = false; body.add(drum);
  { const d = mesh(g.drum, '#7a4a2a'); drum.add(d);
    for (const s of [-1, 1]) { const h = mesh(g.drumHead, '#efe3c4'); h.position.z = 0.7 * s; drum.add(h); }
    const band = mesh(new THREE.TorusGeometry(0.76, 0.06, 5, 14), '#c9a227'); drum.add(band); }
  const flag = new THREE.Group(); flag.visible = false; body.add(flag);
  { const p = mesh(g.pole, '#8a7a5a'); p.scale.y = 8; p.position.y = 3.2; flag.add(p);
    const cl = mesh(g.flag, matA('#f97316', { side: THREE.DoubleSide })); cl.position.y = 6.4; cl.castShadow = false; flag.add(cl); flag.userData.cloth = cl; }

  let wet = false, blinkT = 0, mState = 0, lastT = null;
  const setWet = (w) => {
    if (w === wet) return; wet = w;
    torso.material = w ? mOutW : mOut; hip.material = w ? mHipW : mHip;
    armL.userData.sleeve.material = armR.userData.sleeve.material = w ? mOutW : mOut;
  };

  function pose(moving, t, phase = 0, extra = {}) {
    extra = extra || {};
    setWet(!!extra.wet);
    const dt = lastT == null ? 0.016 : clamp(t - lastT, 0, 0.2); lastT = t;
    mState += ((moving ? 1 : 0) - mState) * (1 - Math.pow(0.0004, dt));
    const w = mState, ph = t * 9.5 + phase, s = Math.sin(ph), c = Math.cos(ph);
    const breathe = Math.sin(t * 1.7 + phase * 2);
    // body: bob and lean when walking, soft sway when idle
    let by = Math.abs(c) * 0.2 * w + breathe * 0.04 * (1 - w);
    body.rotation.z = -0.09 * w + Math.sin(t * 0.9 + phase) * 0.015 * (1 - w);
    body.rotation.x = Math.sin(ph) * 0.05 * w + Math.sin(t * 0.8 + phase) * 0.02 * (1 - w);
    torso.scale.y = 1 + breathe * 0.025;
    head.rotation.y = Math.sin(t * 0.7 + phase * 3) * 0.18 * (1 - w) * 1;
    head.rotation.z = -0.03 * w;
    legL.rotation.z = s * 0.75 * w; legR.rotation.z = -s * 0.75 * w;
    armL.rotation.z = -s * 0.6 * w + Math.sin(t * 1.3 + phase) * 0.04 * (1 - w);
    armR.rotation.z = s * 0.6 * w - Math.sin(t * 1.3 + phase) * 0.04 * (1 - w);
    armL.rotation.x = 0; armR.rotation.x = 0;
    // sideways splay of the arms
    armL.rotation.x = 0.08; armR.rotation.x = -0.08;
    if (gear === 1) { armR.rotation.z = 0.95; armR.rotation.x = 0; }
    drum.visible = !!extra.drum; flag.visible = !!extra.flag;
    if (extra.drum) {
      const hit = Math.sin(t * 11 + phase);
      armL.rotation.z = 1.15 + Math.max(0, hit) * 0.4; armR.rotation.z = 1.15 + Math.max(0, -hit) * 0.4;
      armL.rotation.x = 0.18; armR.rotation.x = -0.18;
      by += Math.abs(hit) * 0.05;
    }
    if (extra.flag) {
      armR.rotation.z = 0.55; armR.rotation.x = 0; armL.rotation.z = -s * 0.5 * w;
      flag.position.set(1.0, 2.0, 1.0); flag.rotation.z = Math.sin(t * 2 + phase) * 0.03;
      flag.userData.cloth.rotation.y = Math.sin(t * 5 + phase) * 0.25; flag.userData.cloth.rotation.z = -Math.PI / 2 * 0;
    }
    if (extra.cheer) {
      armL.rotation.z = Math.PI - 0.5 + Math.sin(t * 12 + phase) * 0.2; armR.rotation.z = Math.PI - 0.5 - Math.sin(t * 12 + phase) * 0.2;
      armL.rotation.x = 0.25; armR.rotation.x = -0.25;
    }
    if (extra.sit) {
      legL.rotation.z = legR.rotation.z = 1.45; by = -1.25 + breathe * 0.03; body.rotation.z = -0.03;
      if (!extra.drum && !extra.flag && gear !== 1) { armL.rotation.z = armR.rotation.z = 0.9; }
    }
    body.position.y = by;
    // blink every few seconds
    const bl = (t * 0.6 + phase) % 1;
    const closed = extra.blink || (Math.floor(t * 0.6 + phase) % 7 === 0 && bl < 0.08);
    const ey = closed ? 0.12 : 1.2;
    eyes[0].scale.y = eyes[1].scale.y = ey;
    blinkT = t;
  }
  pose(false, 0, 0, {});
  return { group, pose };
}

// ---------------------------------------------------------------------------------------------------------------------------------
const KID_LOOKS = [[2, 4, 1], [1, 0, 3], [3, 2, 0], [0, 3, 2], [2, 1, 4], [1, 4, 0]];
const KID_BASE = [[-100, -42], [-62, 8], [-112, 44], [100, 40], [64, -8], [112, -44]];
const PASS = 1.5;
const TEAM = ['#ef4444', '#3b82f6'];

export function build(ctx) {
  const data = ctx.data || {};
  PAL = { SKINS: data.SKINS || SKIN_D, HAIR_STYLES: data.HAIR_STYLES || HAIR_STYLES_D, HAIR_COLORS: data.HAIR_COLORS || HAIR_COLORS_D, COLORS: data.COLORS || COLORS_D };
  const g = geos();
  const group = new THREE.Group(); group.name = 'characters';
  const terrain = ctx.terrain || {};
  const groundY = (x, y) => {
    let h = 0.4;
    try { h = terrain.heightAt ? terrain.heightAt(x, y) : h; if (terrain.roadY) { const r = terrain.roadY(x, y); if (r > h) h = r; } } catch (e) { /* keep default */ }
    return h;
  };

  // ---- players ----
  const people = new Map(); // key -> { human, root, yaw, gear, sig, ring }
  const seen = new Set();
  const ringMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false });
  const ring = new THREE.Mesh(g.ring, ringMat); ring.renderOrder = 2; ring.visible = false; group.add(ring);

  function sigOf(p, color) { const k = p.k || [0, 0, 0]; return [k[0], k[1], k[2], color, p.g || 0].join(','); }
  function getPerson(key, p) {
    const k = p.k || [0, 0, 0];
    const sig = sigOf(p, p.color);
    let e = people.get(key);
    if (e && e.sig !== sig) { group.remove(e.root); people.delete(key); e = null; }
    if (!e) {
      const human = makeHuman({ skin: k[0], hair: k[1], hc: k[2], color: p.color || 0, gear: p.g || 0 });
      const root = new THREE.Group(); root.add(human.group); group.add(root);
      e = { human, root, yaw: -(p.d ?? 1.57), sig };
      people.set(key, e);
    }
    return e;
  }
  const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

  function updatePlayers(f) {
    const S = f.S || {}, dt = f.dt || 0.016, t = f.t || 0;
    const raining = f.weather && (f.weather.kind === 'rain' || f.weather.kind === 'storm');
    seen.clear();
    const list = [];
    if (S.players) for (const [id, p] of S.players) list.push([id, p, S.me && (p === S.me || id === S.me.id)]);
    if (S.me && !list.some((x) => x[2])) list.push(['__me', S.me, true]);
    ring.visible = false;
    for (const [id, p, isMe] of list) {
      if (!p) continue;
      const key = 'p' + id; seen.add(key);
      let e = people.get(key);
      if (p.ride || p.onBus || p.busRide) { if (e) e.root.visible = false; if (e) { e.hidden = true; } continue; }
      e = getPerson(key, p);
      e.root.visible = true; e.hidden = false;
      const rx = p.rx ?? p.x, ry = p.ry ?? p.y;
      if (rx == null || ry == null) continue;
      const y = groundY(rx, ry);
      e.root.position.set(rx * K, y, ry * K);
      const target = -(p.d ?? 1.57);
      e.yaw += angDiff(e.yaw, target) * (1 - Math.pow(0.0008, dt));
      e.root.rotation.y = e.yaw;
      e.root.rotation.order = 'YZX';
      // knocked down by a bus: thrown through the air tumbling, lies stunned for a moment, then gets up
      let moving = !!p.moving, tumble = 0;
      if (p.fly) {
        const q = (performance.now() - p.fly.t0) / 1000;
        if (q > 2.7) p.fly = null;
        else {
          moving = false;
          const fq = Math.min(1, q / 0.75), ease = 1 - (1 - fq) * (1 - fq);
          e.root.position.x += p.fly.dx * K * (1 - ease); e.root.position.z += p.fly.dy * K * (1 - ease);
          if (q < 0.75) { e.root.position.y += 7 * Math.sin(Math.PI * fq); tumble = fq * Math.PI * 2.5 + 0.2; }
          else if (q < 1.7) { tumble = Math.PI / 2; e.root.position.y += 0.5 + 0.08 * Math.sin(q * 30) * Math.max(0, 1 - (q - 0.75) * 3); }
          else { const u = (q - 1.7) / 1.0; tumble = (Math.PI / 2) * (1 - u * u * (3 - 2 * u)); e.root.position.y += 0.5 * (1 - u); }
        }
      }
      e.root.rotation.z = tumble;
      e.human.pose(moving, t, p.phase || 0, { wet: !!raining && !(p.g > 0) });
      if (isMe) { ring.visible = true; ring.position.set(rx * K, y + 0.12, ry * K); ring.scale.setScalar(1 + Math.sin(t * 3) * 0.04); }
    }
    for (const [key, e] of people) {
      if (key[0] === 'p' && !seen.has(key)) { group.remove(e.root); people.delete(key); }
    }
  }

  // ---- coins ----
  const MAXC = 64;
  const coinMat = new THREE.MeshStandardMaterial({ color: '#f5c518', emissive: '#a87a00', emissiveIntensity: 0.55, roughness: 0.3, metalness: 0.6 });
  const glowMat = new THREE.MeshBasicMaterial({ color: '#ffd84a', transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending });
  const coins = new THREE.InstancedMesh(g.coin, coinMat, MAXC); coins.castShadow = true; coins.count = 0; coins.frustumCulled = false;
  const glows = new THREE.InstancedMesh(g.glow, glowMat, MAXC); glows.count = 0; glows.frustumCulled = false; glows.renderOrder = 3;
  coins.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXC * 3), 3);
  group.add(coins, glows);
  const dummy = new THREE.Object3D(), cNorm = new THREE.Color('#ffffff'), cRich = new THREE.Color('#ffe9a0');
  function updateCoins(f) {
    const map = f.S && f.S.coins, t = f.t || 0; let n = 0;
    if (map) for (const c of map.values()) {
      if (n >= MAXC) break;
      const big = c.v > 1, sc = big ? 1.5 : 1, ph = (c.x * 0.013 + c.y * 0.007);
      const y = groundY(c.x, c.y) + 1.5 * sc + Math.sin(t * 2.4 + ph) * 0.25;
      dummy.position.set(c.x * K, y, c.y * K);
      dummy.rotation.set(0, t * 2.8 + ph, 0);
      dummy.scale.setScalar(sc); dummy.updateMatrix(); coins.setMatrixAt(n, dummy.matrix);
      coins.setColorAt(n, big ? cRich : cNorm);
      dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(sc * (0.85 + (big ? Math.sin(t * 6 + ph) * 0.25 : Math.sin(t * 3 + ph) * 0.08)));
      dummy.updateMatrix(); glows.setMatrixAt(n, dummy.matrix);
      n++;
    }
    coins.count = glows.count = n;
    coins.instanceMatrix.needsUpdate = glows.instanceMatrix.needsUpdate = true;
    if (coins.instanceColor) coins.instanceColor.needsUpdate = true;
  }

  // ---- kids' football on the beach pitch ----
  const PITCH = data.PITCH || { x: 1040, y: 1940, w: 280, h: 170 };
  const pcx = PITCH.x + PITCH.w / 2, pcy = PITCH.y + PITCH.h / 2;
  const kids = KID_LOOKS.map((l, i) => {
    const human = makeHuman({ skin: l[0], hair: l[1], hc: l[2], color: TEAM[i < 3 ? 0 : 1], scale: 0.74 });
    const root = new THREE.Group(); root.add(human.group); group.add(root);
    return { human, root, yaw: 0 };
  });
  const ball = new THREE.Group(); group.add(ball);
  const ballMesh = mesh(g.ball, '#ffffff'); ball.add(ballMesh);
  for (const [x, y, z] of [[0.5, 0.1, 0.1], [-0.2, 0.45, 0.2], [-0.2, -0.2, 0.47], [0.1, -0.3, -0.45], [-0.45, 0.1, -0.25]]) {
    const p = mesh(g.patch, mat('#222222'), { cast: false }); p.position.set(x, y, z).normalize().multiplyScalar(0.55); ballMesh.add(p);
  }
  const ballShadow = new THREE.Mesh(new THREE.CircleGeometry(0.5, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.25, depthWrite: false }));
  group.add(ballShadow);
  const kidAt = (i, t) => { const [bx, by] = KID_BASE[i]; return [pcx + bx + Math.cos(t * 0.9 + i * 1.3) * 24, pcy + by + Math.sin(t * 1.1 + i * 1.7) * 18]; };
  function footballBall(t) {
    const k = Math.floor(t / PASS), fr = (t / PASS) % 1, a = ((k % 6) + 6) % 6;
    let b = (k * 5 + 1) % 6; if (b === a) b = (a + 3) % 6;
    const [ax, ay] = kidAt(a, k * PASS), [bx, by] = kidAt(b, (k + 1) * PASS);
    const goal = k % 9 === 8, gx = b >= 3 ? PITCH.x + 12 : PITCH.x + PITCH.w - 12, gy = pcy;
    const tx = goal ? gx : bx, ty = goal ? gy : by;
    return { x: ax + (tx - ax) * fr, y: ay + (ty - ay) * fr, z: Math.sin(fr * Math.PI) * (goal ? 22 : 14), fr, k, a };
  }
  function updateFootball(f) {
    const cam = f.camera, t = (f.nowMs || 0) / 1000, tt = f.t || 0;
    let near = true;
    if (cam && cam.position) { const dx = cam.position.x - pcx * K, dz = cam.position.z - pcy * K; near = dx * dx + dz * dz < 260 * 260; }
    for (const k of kids) k.root.visible = near; ball.visible = ballShadow.visible = near;
    if (!near) return;
    const b = footballBall(t), cheering = ((t % (PASS * 9)) > PASS * 8.0);
    for (let i = 0; i < 6; i++) {
      const [x, y] = kidAt(i, t), k = kids[i];
      const hop = cheering ? Math.abs(Math.sin(t * 9 + i)) * 0.7 : 0;
      k.root.position.set(x * K, groundY(x, y) + hop, y * K);
      k.yaw += angDiff(k.yaw, -Math.atan2(b.y - y, b.x - x)) * (1 - Math.pow(0.001, f.dt || 0.016));
      k.root.rotation.y = k.yaw;
      k.human.pose(!cheering, tt, i * 1.7, { cheer: cheering });
    }
    const gy = groundY(b.x, b.y);
    ball.position.set(b.x * K, gy + 0.55 + b.z * K * 2.2, b.y * K);
    ball.rotation.z -= 0.18; ball.rotation.x += 0.07;
    ballShadow.position.set(b.x * K, gy + 0.06, b.y * K);
    ballShadow.scale.setScalar(1 - Math.min(0.5, b.z * K * 0.8));
  }

  function update(f) {
    try { updatePlayers(f); } catch (e) { /* never throw */ }
    try { updateCoins(f); } catch (e) { /* never throw */ }
    try { updateFootball(f); } catch (e) { /* never throw */ }
  }
  return { group, update };
}
