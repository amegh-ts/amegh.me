// vehicles.js: the city buses, auto-rickshaws (at stands and carrying riders), the police jeep and the bicycle. All low-poly, from
// primitives, facing +x with the origin on the ground. The factories are shared with events.js.
import * as THREE from 'three';
import { K, mat, box as ubox, cyl as ucyl, mesh, textTexture } from './util.js';

// util's helpers forward every option to the material (three warns on 'cast'/'seg'), so apply those two ourselves.
const noCast = (m, o) => { if (o && o.cast === false) { m.castShadow = false; } return m; };
const box = (w, h, d, c, o) => noCast(ubox(w, h, d, c, o && o.cast === false ? undefined : o), o);
const cyl = (rt, rb, h, c, seg, o) => noCast(ucyl(rt, rb, h, c, seg, o && o.cast === false ? undefined : o), o);
const sph = (r, c, o = {}) => noCast(mesh(new THREE.SphereGeometry(r, o.seg || 14, Math.max(6, (o.seg || 14) / 2)), c), o);

const TIRE = '#16171c', HUB = '#9aa3af';
const dark = () => mat('#16202e');
const glass = () => mat('#6fb4de', { roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.8 });
const glassDark = () => mat('#2e4a66', { roughness: 0.2, metalness: 0.1 });
const glow = (c, i = 0.9) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: i, roughness: 0.5 });
const HEAD = glow('#fff7c2'), TAIL = glow('#ef4444', 0.7);

// A wheel: tyre, hub and spokes; spins about its local z axis. Returns a group (spin by rotation.z).
function wheel(r, w, spokes = 3) {
  const g = new THREE.Group();
  const tire = cyl(r, r, w, TIRE, 16); tire.rotation.x = Math.PI / 2; g.add(tire);
  const hub = cyl(r * 0.55, r * 0.55, w + 0.06, HUB, 12); hub.rotation.x = Math.PI / 2; g.add(hub);
  for (let i = 0; i < spokes; i++) { const s = box(r * 1.5, r * 0.14, w + 0.1, '#4a4f58', { cast: false }); s.rotation.z = (i * Math.PI) / spokes; g.add(s); }
  return g;
}
const spin = (wheels, moving, t, rate) => { const a = moving ? -t * rate : 0; for (const w of wheels) if (moving) w.rotation.z = a; };
function bounceOf(g, moving, t, amp = 0.05, rate = 26) { g.position.y = moving ? Math.abs(Math.sin(t * rate)) * amp : 0; }

// ---------------------------------------------------------------------------------------------------------------------
export function makeBus() {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const L = 15, W = 5, y0 = 0.9, H = 5.3;
  // lower blue skirt, white upper, yellow stripe
  const lower = box(L, 1.9, W, '#2a74c4'); lower.position.set(0, y0 + 0.95, 0); body.add(lower);
  const upper = box(L - 0.1, H - 2.6, W - 0.15, '#f4f7fb'); upper.position.set(0, y0 + 1.9 + (H - 2.6) / 2, 0); body.add(upper);
  const stripe = box(L + 0.06, 0.28, W + 0.06, '#f2c230'); stripe.position.set(0, y0 + 1.95, 0); body.add(stripe);
  const roof = box(L - 0.5, 0.35, W - 0.5, '#e4eaf2'); roof.position.set(0, y0 + H + 0.1, 0); body.add(roof);
  // roof details: vents and a luggage rail
  for (const x of [-3.5, 0.5]) { const v = box(2.4, 0.3, 2.6, '#c3ccd8'); v.position.set(x, y0 + H + 0.4, 0); body.add(v); }
  for (const z of [-2.1, 2.1]) { const rl = box(L - 3, 0.12, 0.12, '#8a94a4', { cast: false }); rl.position.set(-1, y0 + H + 0.35, z); body.add(rl); }
  // side windows with tint, both sides
  const gm = glass(), wins = [];
  for (let i = 0; i < 5; i++) {
    const x = -5.4 + i * 2.35;
    for (const s of [-1, 1]) {
      const wd = mesh(new THREE.BoxGeometry(1.95, 1.45, 0.12), gm, { cast: false }); wd.position.set(x, y0 + 3.25, s * (W / 2 - 0.02)); body.add(wd);
    }
    // rider silhouette (head + shoulders), hidden unless setRiders
    const sil = new THREE.Group();
    const sk = ['#e0ac85', '#c68642', '#f2d1b3', '#a16a3f', '#7a4a2a'][i];
    const head = sph(0.38, sk, { seg: 8, cast: false }); head.position.set(0, 3.2, 0);
    const hair = sph(0.4, '#2a1b12', { seg: 8, cast: false }); hair.position.set(0, 3.32, 0); hair.scale.set(1, 0.7, 1);
    const sh = box(0.8, 0.7, 0.9, ['#d9534f', '#3b82f6', '#f2c230', '#16a34a', '#a855f7'][i], { cast: false }); sh.position.set(0, 2.6, 0);
    sil.add(head, hair, sh); sil.position.set(x, y0 + 0.2, 0); sil.visible = false; body.add(sil); wins.push(sil);
  }
  // windscreen (front, +x) and rear window
  const ws = mesh(new THREE.BoxGeometry(0.12, 2.3, W - 0.7), glassDark(), { cast: false }); ws.position.set(L / 2 - 0.02, y0 + 3.3, 0); body.add(ws);
  const wsl = mesh(new THREE.BoxGeometry(0.1, 2.2, W - 1.2), mat('#ffffff', { transparent: true, opacity: 0.18, roughness: 0.2 }), { cast: false }); wsl.position.set(L / 2 + 0.05, y0 + 3.5, 0); body.add(wsl);
  const rw = mesh(new THREE.BoxGeometry(0.1, 1.3, W - 1.4), gm, { cast: false }); rw.position.set(-L / 2 + 0.02, y0 + 3.5, 0); body.add(rw);
  // front door (curb side = +z here), dark with a handrail
  const door = box(1.7, 3.3, 0.12, '#243247'); door.position.set(5.0, y0 + 2.45, W / 2 - 0.02); body.add(door);
  const dg = mesh(new THREE.BoxGeometry(1.3, 1.9, 0.14), gm, { cast: false }); dg.position.set(5.0, y0 + 2.9, W / 2 + 0.0); body.add(dg);
  const rail = box(0.1, 3.4, 0.1, '#c7ccd4', { cast: false }); rail.position.set(4.0, y0 + 2.5, W / 2 + 0.1); body.add(rail);
  // destination board: dark box with "CITY" on the front above the windscreen
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.95), new THREE.MeshBasicMaterial({ map: textTexture('CITY  •  KOZHIKODE', { w: 512, h: 150, bg: '#16202e', fg: '#ffd36b', font: '700 52px ui-sans-serif,system-ui,sans-serif', pad: 4, radius: 18 }) }));
  board.rotation.y = Math.PI / 2; board.position.set(L / 2 + 0.03, y0 + H - 0.55, 0); body.add(board);
  const sideBoard = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.8), new THREE.MeshBasicMaterial({ map: textTexture('CITY BUS', { w: 384, h: 100, bg: '#2a74c4', fg: '#fff', font: '800 56px ui-sans-serif,system-ui,sans-serif' }) }));
  sideBoard.position.set(1.0, y0 + 1.0, W / 2 + 0.03); body.add(sideBoard);
  const sideBoard2 = sideBoard.clone(); sideBoard2.rotation.y = Math.PI; sideBoard2.position.z = -W / 2 - 0.03; body.add(sideBoard2);
  // lights and bumpers
  for (const z of [-1.8, 1.8]) {
    const hl = box(0.2, 0.55, 0.8, HEAD); hl.position.set(L / 2 + 0.02, y0 + 1.0, z); body.add(hl);
    const tl = box(0.2, 0.5, 0.6, TAIL); tl.position.set(-L / 2 - 0.02, y0 + 1.0, z); body.add(tl);
  }
  const fb = box(0.4, 0.5, W + 0.1, '#3a3f48'); fb.position.set(L / 2 + 0.05, y0 + 0.35, 0); body.add(fb);
  const bb = box(0.4, 0.5, W + 0.1, '#3a3f48'); bb.position.set(-L / 2 - 0.05, y0 + 0.35, 0); body.add(bb);
  // mirrors
  for (const z of [-1, 1]) {
    const arm = box(0.1, 0.1, 0.7, '#222', { cast: false }); arm.position.set(L / 2 - 0.5, y0 + 4.2, z * (W / 2 + 0.3)); body.add(arm);
    const m = box(0.12, 0.8, 0.4, '#8a94a4', { cast: false }); m.position.set(L / 2 - 0.5, y0 + 4.1, z * (W / 2 + 0.7)); body.add(m);
  }
  // wheels: two axles, wheel arches as dark discs behind
  const wheels = [];
  for (const x of [-4.6, 3.9]) for (const z of [-1, 1]) {
    const w = wheel(0.95, 0.7, 4); w.position.set(x, 0.95, z * (W / 2 - 0.25)); group.add(w); wheels.push(w);
    const arch = cyl(1.15, 1.15, 0.12, '#14161c', 14, { cast: false }); arch.rotation.x = Math.PI / 2; arch.position.set(x, 0.95, z * (W / 2 - 0.55)); body.add(arch);
  }
  const api = {
    group,
    tick(moving, t) { spin(wheels, moving, t, 12); bounceOf(body, moving, t, 0.05, 26); },
    setRiders(n) { n = Math.min(5, n | 0); wins.forEach((s, i) => { s.visible = i < n; }); },
  };
  return api;
}

// ---------------------------------------------------------------------------------------------------------------------
export function makeAuto(color = '#e0a300') {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  // body: yellow tub, black skirt stripe, nose with a hood, front fender
  // a Kerala auto: black body and mudguards, a yellow roof, a number plate
  const tub = box(6.2, 1.6, 3.0, '#1b1c22'); tub.position.set(-0.6, 1.3, 0); body.add(tub);
  const trim = box(6.24, 0.3, 3.04, color); trim.position.set(-0.6, 0.75, 0); body.add(trim);
  const skirt = box(6.26, 0.4, 3.06, '#111827'); skirt.position.set(-0.6, 0.5, 0); body.add(skirt);
  const nose = box(1.5, 1.7, 1.7, '#1b1c22'); nose.position.set(3.0, 1.45, 0); body.add(nose);
  const noseTop = cyl(0.85, 0.85, 1.5, '#1b1c22', 12); noseTop.rotation.x = Math.PI / 2; noseTop.position.set(3.0, 2.3, 0); noseTop.scale.set(1, 1, 0.9); body.add(noseTop);
  const fender = box(1.4, 0.2, 1.6, '#111827'); fender.position.set(3.45, 0.82, 0); body.add(fender);
  const hl = sph(0.3, HEAD, { seg: 8, cast: false }); hl.position.set(3.8, 1.9, 0); body.add(hl);
  // driver cab: windscreen, posts, black canvas hood arching over everything
  const post = (x, z) => { const p = box(0.18, 2.6, 0.18, '#111827'); p.position.set(x, 3.0, z); body.add(p); };
  post(-3.3, -1.4); post(-3.3, 1.4); post(1.9, -1.4); post(1.9, 1.4);
  const ws = mesh(new THREE.BoxGeometry(0.1, 1.5, 2.6), glass(), { cast: false }); ws.position.set(2.0, 3.0, 0); ws.rotation.z = -0.2; body.add(ws);
  // black canvas hood: an open half cylinder lying along x, arching over the cab
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 6.0, 14, 1, true, 0, Math.PI), new THREE.MeshStandardMaterial({ color: '#f2c20a', roughness: 0.85, side: THREE.DoubleSide }));
  hood.rotation.z = Math.PI / 2; hood.scale.set(1, 1, 1); hood.position.set(-0.8, 3.95, 0); hood.castShadow = true; body.add(hood);
  const hoodTop = box(6.0, 0.05, 0.05, '#c49a08', { cast: false }); hoodTop.position.set(-0.8, 5.65, 0); body.add(hoodTop);
  // seats: driver (front), passenger bench (back)
  const bench = box(1.2, 0.5, 2.6, '#3b2a1a'); bench.position.set(-2.4, 1.85, 0); body.add(bench);
  const back = box(0.3, 1.3, 2.6, '#3b2a1a'); back.position.set(-3.1, 2.55, 0); body.add(back);
  const dseat = box(0.9, 0.4, 0.9, '#3b2a1a'); dseat.position.set(1.4, 1.85, 0); body.add(dseat);
  // handlebars with a front mudguard column
  const col = cyl(0.08, 0.08, 1.4, '#111827', 8); col.position.set(2.5, 2.4, 0); col.rotation.z = -0.3; body.add(col);
  const bar = cyl(0.08, 0.08, 1.6, '#111827', 8); bar.rotation.x = Math.PI / 2; bar.position.set(2.35, 3.1, 0); body.add(bar);
  // front wheel (single, centred) and two rear wheels
  const wheels = [];
  const wf = wheel(0.8, 0.5, 3); wf.position.set(3.4, 0.8, 0); group.add(wf); wheels.push(wf);
  for (const z of [-1, 1]) { const w = wheel(0.8, 0.5, 3); w.position.set(-2.5, 0.8, z * 1.55); group.add(w); wheels.push(w); }
  // seated people: a rider on the back bench and a driver; filled in by seat()
  const seats = { rider: new THREE.Group(), driver: new THREE.Group() };
  seats.rider.position.set(-2.5, 1.3, 0); seats.driver.position.set(1.4, 1.3, 0);
  body.add(seats.rider, seats.driver);
  return {
    group,
    tick(moving, t) { spin(wheels, moving, t, 16); bounceOf(body, moving, t, 0.06, 34); },
    // seat(human group, 'rider' | 'driver'): parents it, seated and facing forward. Returns the group.
    seat(h, where = 'rider') {
      const g = h?.group || h; if (!g) return null;
      const s = seats[where] || seats.rider; s.add(g); g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); return g;
    },
    seats,
  };
}

// ---------------------------------------------------------------------------------------------------------------------
export function makeJeep() {
  const group = new THREE.Group(), body = new THREE.Group(); group.add(body);
  const L = 8.8, W = 4.4;
  const tub = box(L, 1.7, W, '#f4f6fa'); tub.position.set(0, 1.75, 0); body.add(tub);
  const bonnet = box(2.6, 0.7, W - 0.3, '#f4f6fa'); bonnet.position.set(3.0, 2.8, 0); body.add(bonnet);
  const band = box(L + 0.06, 0.55, W + 0.06, '#1d4ed8'); band.position.set(0, 1.85, 0); body.add(band);
  const cabin = box(4.4, 1.6, W - 0.4, '#f4f6fa'); cabin.position.set(-1.2, 3.4, 0); body.add(cabin);
  const wsh = mesh(new THREE.BoxGeometry(0.12, 1.4, W - 0.8), glassDark(), { cast: false }); wsh.position.set(1.05, 3.4, 0); wsh.rotation.z = -0.25; body.add(wsh);
  for (const z of [-1, 1]) { const sw = mesh(new THREE.BoxGeometry(3.4, 1.0, 0.1), glassDark(), { cast: false }); sw.position.set(-1.4, 3.55, z * (W / 2 - 0.18)); body.add(sw); }
  const canvas = box(4.6, 0.25, W - 0.2, '#e2e8f0'); canvas.position.set(-1.2, 4.3, 0); body.add(canvas);
  for (const z of [-1, 1]) { const hl = sph(0.38, glow('#fef08a'), { seg: 8, cast: false }); hl.position.set(L / 2 + 0.05, 2.1, z * 1.5); body.add(hl); const tl = box(0.15, 0.4, 0.5, TAIL); tl.position.set(-L / 2 - 0.02, 2.0, z * 1.6); body.add(tl); }
  const bump = box(0.4, 0.35, W + 0.1, '#3a3f48'); bump.position.set(L / 2 + 0.1, 1.15, 0); body.add(bump);
  const grille = box(0.12, 0.7, 2.4, '#1e293b'); grille.position.set(L / 2 + 0.02, 2.2, 0); body.add(grille);
  // "POLICE" on both sides
  const tex = textTexture('POLICE', { w: 384, h: 96, fg: '#1d4ed8', font: '800 64px ui-sans-serif,system-ui,sans-serif' });
  const pm = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
  const t1 = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.85), pm); t1.position.set(-1.2, 2.75, W / 2 + 0.03); body.add(t1);
  const t2 = t1.clone(); t2.rotation.y = Math.PI; t2.position.z = -W / 2 - 0.03; body.add(t2);
  // roof light bar: red on the left (-z... side), blue on the right; flash(on) swaps them
  const redOn = glow('#ff2d2d', 1.6), redOff = mat('#7f1d1d'), blueOn = glow('#2f6bff', 1.6), blueOff = mat('#3b82f6');
  const bar = box(1.0, 0.18, W - 1.2, '#1e293b'); bar.position.set(0.2, 4.55, 0); body.add(bar);
  const lr = mesh(new THREE.BoxGeometry(0.8, 0.5, (W - 1.2) / 2 - 0.05), redOff); lr.position.set(0.2, 4.85, -(W - 1.2) / 4); body.add(lr);
  const lb = mesh(new THREE.BoxGeometry(0.8, 0.5, (W - 1.2) / 2 - 0.05), blueOff); lb.position.set(0.2, 4.85, (W - 1.2) / 4); body.add(lb);
  const wheels = [];
  for (const x of [-2.8, 2.9]) for (const z of [-1, 1]) { const w = wheel(0.95, 0.8, 4); w.position.set(x, 0.95, z * (W / 2 - 0.1)); group.add(w); wheels.push(w); }
  let lit = false;
  const flash = (on) => { on = !!on; lit = on; lr.material = on ? redOn : redOff; lb.material = on ? blueOff : blueOn; };
  flash(false);
  return { group, flash, get lit() { return lit; }, tick(moving, t) { spin(wheels, moving, t, 14); bounceOf(body, moving, t, 0.04, 30); } };
}

// ---------------------------------------------------------------------------------------------------------------------
export function makeBike() {
  const group = new THREE.Group(), frame = new THREE.Group(); group.add(frame);
  const R = 1.55, bar = (a, b, c, d, w = 0.14, col = '#2563eb') => {
    const dx = c - a, dy = d - b, len = Math.hypot(dx, dy), m = cyl(w / 2, w / 2, len, col, 6);
    m.position.set((a + c) / 2, (b + d) / 2, 0); m.rotation.z = Math.atan2(dy, dx) - Math.PI / 2; frame.add(m); return m;
  };
  const rb = R, fb = 1.7 + R; // wheel centres at x=0 and x=3.3 (heights R)
  const wheels = [];
  const wr = wheel(R, 0.2, 8), wf = wheel(R, 0.2, 8); wr.position.set(0, R, 0); wf.position.set(3.3, R, 0); group.add(wr, wf); wheels.push(wr, wf);
  // thin tyre look: make the hubs smaller; spokes are many thin bars
  // frame: seat tube, top tube, down tube, chain stay, seat stay, fork
  bar(0, R, 1.3, R + 0.15); bar(1.3, R + 0.15, 1.1, 2.7); bar(1.1, 2.7, 2.9, 2.75); bar(2.9, 2.75, 3.3, R); bar(1.3, R + 0.15, 2.9, 2.75 - 0.1); bar(1.1, 2.7, 0, R);
  bar(1.1, 2.7, 1.0, 3.0, 0.12, '#111'); // seat post
  const seat = box(0.9, 0.18, 0.4, '#111827'); seat.position.set(1.0, 3.05, 0); frame.add(seat);
  bar(2.9, 2.75, 2.75, 3.4, 0.12, '#111'); // stem
  const hb = cyl(0.07, 0.07, 1.8, '#111', 6); hb.rotation.x = Math.PI / 2; hb.position.set(2.75, 3.4, 0); frame.add(hb);
  for (const z of [-0.9, 0.9]) { const gp = cyl(0.12, 0.12, 0.4, '#222', 6); gp.rotation.x = Math.PI / 2; gp.position.set(2.75, 3.4, z); frame.add(gp); }
  const lamp = sph(0.2, HEAD, { seg: 8, cast: false }); lamp.position.set(3.1, 3.2, 0); frame.add(lamp);
  // crank and pedals
  const crank = new THREE.Group(); crank.position.set(1.3, R + 0.15, 0); frame.add(crank);
  const ring = cyl(0.5, 0.5, 0.08, '#8a94a4', 12); ring.rotation.x = Math.PI / 2; ring.position.z = 0.15; crank.add(ring);
  const arm = box(0.12, 1.2, 0.1, '#4a4f58'); crank.add(arm);
  for (const s of [-1, 1]) { const p = box(0.5, 0.1, 0.35, '#111'); p.position.set(0, s * 0.6, s * 0.4); crank.add(p); }
  const rack = box(1.1, 0.1, 0.7, '#4a4f58'); rack.position.set(-0.6, R + 1.35, 0); frame.add(rack);
  return {
    group, crank,
    tick(moving, t) {
      spin(wheels, moving, t, 9);
      crank.rotation.z = moving ? -t * 9 * 0.6 : crank.rotation.z;
      // keep the pedals level
      crank.children.forEach((c) => { if (c.geometry?.type === 'BoxGeometry' && c.position.z) c.rotation.z = -crank.rotation.z; });
    },
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// build: the buses on their schedule, a parked auto at every stand (with its driver), and autos carrying riders.
let humansP = null;
const loadHumans = () => humansP || (humansP = import('./characters.js').then((m) => m.makeHuman).catch(() => null));

// Direction (world angle) of the nearest road segment to a point, so a parked auto lines up with the road.
// Spot beside road, clear of lane (road half ~38px). Always offset from road centerline, not toward center.
function onRoadEdge(D, x, y) {
  let best = 1e18, bx = x, by = y, bnx = 0, bny = 1;
  for (const r of D.ROADS || []) {
    const p = r.pts; if (!p) continue;
    for (let i = 0; i < p.length - 1; i++) {
      const ax = p[i][0], ay = p[i][1], cx = p[i + 1][0], cy = p[i + 1][1], dx = cx - ax, dy = cy - ay, len = Math.hypot(dx, dy) || 1, l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), qx = ax + dx * t, qy = ay + dy * t, d = Math.hypot(qx - x, qy - y);
      if (d < best) { best = d; bx = qx; by = qy; bnx = -dy / len; bny = dx / len; }
    }
  }
  const vx = x - bx, vy = y - by, side = vx * bnx + vy * bny >= 0 ? 1 : -1;
  const off = 72; // road half 38 + vehicle half ~18 + margin
  return [bx + bnx * off * side, by + bny * off * side];
}
function roadAngle(D, x, y) {
  let best = 1e18, ang = 0;
  for (const r of D.ROADS || []) {
    const p = r.pts; if (!p) continue;
    for (let i = 0; i < p.length - 1; i++) {
      const ax = p[i][0], ay = p[i][1], bx = p[i + 1][0], by = p[i + 1][1], dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)), d = Math.hypot(ax + dx * t - x, ay + dy * t - y);
      if (d < best) { best = d; ang = Math.atan2(dy, dx); }
    }
  }
  // face the +x half of the compass, parked, so autos do not all point the same way down a vertical road
  if (Math.abs(ang) > Math.PI / 2) ang += Math.PI;
  return ang;
}

export function build(ctx) {
  const D = ctx.data, T = ctx.terrain, group = new THREE.Group();
  const gy = (x, y) => { try { return (T?.roadY || T?.heightAt)(x, y); } catch { return 0.4; } };
  let makeHuman = null; loadHumans().then((f) => { makeHuman = f; });

  // ---- buses ----
  const buses = [];
  const nBus = D.BUS?.count || 0;
  for (let i = 0; i < nBus; i++) { const b = makeBus(); group.add(b.group); buses.push(b); }

  // ---- stands ----
  const stands = [];
  for (const z of D.ZONES || []) {
    if (z.kind !== 'stand') continue;
    const px0 = z.x + z.w / 2, py0 = z.y + z.h / 2, a = makeAuto('#111827');
    const [px, py] = onRoadEdge(D, px0, py0); // parked at the kerb of the nearest road, not out on the grass
    a.group.position.set(px * K, ctx.terrain.roadY ? ctx.terrain.roadY(px, py) : gy(px, py), py * K); a.group.rotation.y = -roadAngle(D, px, py);
    group.add(a.group); stands.push({ a, driver: null, tried: false });
  }

  // ---- rides ----
  const rides = new Map(); // id -> { a, human, sig }
  const humanFor = (p, where, a, rec) => {
    if (!makeHuman || rec.human) return;
    try {
      const k = p.k || [1, 0, 0], h = makeHuman({ skin: k[0], hair: k[1], hc: k[2], color: p.color | 0, scale: 0.78 });
      a.seat(h, where); rec.human = h;
    } catch { /* characters unavailable: ride empty */ }
  };

  const seenIds = new Set();
  function update(f) {
    const now = f.nowMs, t = f.t, S = f.S || {};
    // buses
    const players = S.players ? [...S.players.values()] : [];
    for (let i = 0; i < buses.length; i++) {
      let st; try { st = D.busState(now, i); } catch { st = null; }
      const b = buses[i]; if (!st) { b.group.visible = false; continue; }
      b.group.visible = true;
      b.group.position.set(st.x * K, gy(st.x, st.y), st.y * K);
      b.group.rotation.y = -(st.ang || 0);
      b.tick(st.state === 'move', t);
      let riders = 0;
      for (const p of players) if (p.onBus && p.onBus.bus === i) riders++;
      if (S.me?.busRide?.bus === i) riders++;
      b.setRiders(riders);
    }
    // stand drivers (once humans are available)
    for (const s of stands) {
      if (!s.driver && makeHuman && !s.tried) {
        s.tried = true;
        try { s.driver = makeHuman({ skin: 3, hair: 0, hc: 0, color: 4, scale: 0.78 }); s.a.seat(s.driver, 'driver'); } catch { s.driver = null; }
      }
      s.a.tick(false, t);
      try { s.driver?.pose(false, t, 0, { sit: true }); } catch { /* ignore */ }
    }
    // autos carrying people
    seenIds.clear();
    const riding = [];
    for (const p of players) if (p?.ride) riding.push(p);
    if (S.me?.ride) riding.push(S.me);
    for (const p of riding) {
      const id = p.id ?? (p === S.me ? 'me' : null); if (id == null) continue;
      seenIds.add(id);
      let rec = rides.get(id);
      if (!rec) { const a = makeAuto('#111827'); group.add(a.group); rec = { a, human: null }; rides.set(id, rec); }
      const rx = p.rx ?? p.x ?? 0, ry = p.ry ?? p.y ?? 0, ang = p.ride.ang || 0;
      rec.a.group.position.set(rx * K, gy(rx, ry), ry * K); rec.a.group.rotation.y = -ang;
      rec.a.tick(true, t);
      humanFor(p, 'rider', rec.a, rec);
      try { rec.human?.pose(false, t, p.phase || 0, { sit: true }); } catch { /* ignore */ }
    }
    for (const [id, rec] of rides) if (!seenIds.has(id)) { group.remove(rec.a.group); rides.delete(id); }
  }
  return { group, update };
}
