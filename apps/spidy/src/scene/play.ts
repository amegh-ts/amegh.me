/* things to play with at a stop: web shots. A tap sends one plain web from the wrist. A long press is his fight move:
   he throws his bangle out on the thread, the web bends round its waist and splits into several from there */
import * as THREE from 'three';
import {canvasTex, rnd} from './toon';
import {makeLine} from './runner';
import {zip} from './sound';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
type Box = number[];
interface End {point: THREE.Vector3; normal: THREE.Vector3}
interface Shot {
  /* where the bangle goes, which way its hole faces, and where the threads end */
  to: THREE.Vector3; axis: THREE.Vector3; ends: End[]; /** a single web, no bangle */ plain: boolean; arm: 'L' | 'R';
  /* body turn away from the resting stance, in radians: where it starts and where it must get to */
  from: number; turn: number; posed: number;
  /* seconds inside the current phase */
  phase: 'turn' | 'fly' | 'bend' | 'hold' | 'back'; t: number; fly: number; bend: number;
}
export interface Aim {to: THREE.Vector3; arm: 'L' | 'R'; turn: number; phase: string; hop: number; /** how far this turn goes in all, radians */ span: number; body: number; reach: number; tug: number}
interface Stance {from: THREE.Vector3; yaw: number; hanging: boolean; /** head down: left and right trade places */ flipped: boolean; /** sideways on screen, toward the click */ side: THREE.Vector3;
  /** can this point be seen, clear of the page */ sees: (p: THREE.Vector3) => boolean}
/** the bangle he throws: where it is, and how far out */
export interface Spool {at: THREE.Vector3; out: number}
/* seconds: web held tight, arm coming down, let-go web drifting away, splat on the wall and its fade */
const HOLD = .6, FADE = .2, LOOSE = 2.2, STAY = 24, DISSOLVE = 6;
/* angle between the chest and the shooting arm */
const OPEN = .7;
const clamp = (x: number) => Math.max(0, Math.min(1, x)), ease = (x: number) => { const q = clamp(x); return q * q * (3 - 2 * q); };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/* nearest wall, roof or street along a ray; walls are [x, z, width, depth, bottom, top] */
function trace(ray: THREE.Ray, boxes: Box[], far = 170) {
  const {origin: o, direction: d} = ray, normal = V();
  let best = far;
  for (const [x, z, w, dp, y0, y1] of boxes) {
    const lo = [x - w / 2, y0, z - dp / 2], hi = [x + w / 2, y1, z + dp / 2];
    let near = 0, out = Infinity, axis = -1, sign = 0;
    for (let k = 0; k < 3; k++) {
      const ok = o.getComponent(k), dk = d.getComponent(k) || 1e-9;
      let a = (lo[k] - ok) / dk, b = (hi[k] - ok) / dk;
      if (a > b) [a, b] = [b, a];
      if (a > near) { near = a; axis = k; sign = dk > 0 ? -1 : 1; }
      out = Math.min(out, b);
    }
    if (axis >= 0 && near < out && near < best) { best = near; normal.set(0, 0, 0).setComponent(axis, sign); }
  }
  const street = d.y < 0 ? (.5 - o.y) / d.y : Infinity;
  if (street < best) { best = street; normal.set(0, 1, 0); }
  return best < far ? {point: ray.at(best, V()), normal, distance: best} : null;
}

const webTex = () => canvasTex(256, 256, g => {
  g.translate(128, 128); g.lineCap = 'round';
  const arms = 11, reach = Array.from({length: arms}, () => 88 + rnd(34));
  const at = (i: number, f: number): [number, number] => { const a = i / arms * Math.PI * 2, r = reach[i % arms] * f; return [Math.cos(a) * r, Math.sin(a) * r]; };
  for (const [color, extra] of [['#0d0b1a', 5], ['#fffaf0', 0]] as const) {
    g.strokeStyle = g.fillStyle = color;
    for (let i = 0; i < arms; i++) {
      g.lineWidth = 5 + extra; g.beginPath(); g.moveTo(0, 0); g.lineTo(...at(i, 1)); g.stroke();
      g.lineWidth = 3.5 + extra;
      for (const f of [.3, .52, .76]) { const p = at(i, f), q = at(i + 1, f), m = at(i + .5 | 0, f * .7); g.beginPath(); g.moveTo(...p); g.quadraticCurveTo((p[0] + q[0]) * .38, (p[1] + q[1]) * .38, ...q); g.stroke(); void m; }
    }
    g.beginPath(); g.arc(0, 0, 15 + extra, 0, 7); g.fill();
  }
});

export function makePlay(scene: THREE.Scene, boxes: Box[]) {
  const line = makeLine(scene), beyond = [makeLine(scene), makeLine(scene), makeLine(scene)], loose = Array.from({length: 8}, () => ({l: makeLine(scene), from: V(), to: V(), t: LOOSE})), tex = webTex();
  const splats = Array.from({length: 28}, () => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4}));
    m.visible = false; m.renderOrder = 1; scene.add(m); return {m, age: STAY, size: 1};
  });
  const tmp = V(), end = V(), eye = V();
  let nextLoose = 0, shot: Shot | null = null, queued: (() => void) | null = null, next = 0;
  const turnTime = (s: Shot) => .16 + .1 * Math.abs(s.turn - s.from), backTime = (s: Shot) => .3 + .08 * Math.abs(s.from);
  const offset = (s: Shot) => s.phase === 'turn' ? s.from + (s.turn - s.from) * ease(s.t / turnTime(s)) : s.phase === 'back' ? s.from * (1 - ease((s.t - .1) / (backTime(s) - .1))) : s.turn;
  const posed = (s: Shot) => s.phase === 'turn' ? s.posed + (1 - s.posed) * ease(s.t / turnTime(s)) : s.phase === 'back' ? 1 - ease((s.t - .1) / (backTime(s) - .1)) : 1;

  const hold = V();
  const release = (s: Shot) => { if (s.phase !== 'fly' || s.plain) for (const e of s.ends) { const f = loose[nextLoose++ % loose.length]; f.from.copy(hold); f.to.copy(e.point); f.t = 0; } };

  const clear = (a: THREE.Vector3, b: THREE.Vector3) => { const d = V().subVectors(b, a), far = d.length(), hit = trace(new THREE.Ray(a.clone(), d.normalize()), boxes); return !hit || hit.distance > far - .4; };
  /* how much a thread from a to b covers his body as seen by the camera, 0 to 1 */
  const covers = (a: THREE.Vector3, b: THREE.Vector3, body: THREE.Vector3, cam: THREE.Vector3) => {
    const to = V().subVectors(body, cam), size = 1.25 / to.length(), p = V(); let near = 9;
    for (let k = 0; k <= 40; k++) near = Math.min(near, p.lerpVectors(a, b, (k / 40) ** 2).sub(cam).angleTo(to));
    return clamp(1 - near / size);
  };
  /* where the bangle goes: well off the straight line, so the web really changes direction there,
     but not so far that it doubles back, and never across his own body */
  const corner = (from: THREE.Vector3, goal: THREE.Vector3, ray: THREE.Ray, {sees, side}: Stance) => {
    const d = V().subVectors(goal, from), far = d.length(); d.normalize();
    const u = V().crossVectors(d, V(0, 1, 0)); if (u.lengthSq() < .01) u.set(1, 0, 0); u.normalize(); const v = V().crossVectors(u, d), out = Math.min(4.6, far * .45);
    let best: {p: THREE.Vector3; axis: THREE.Vector3} | null = null, least = Infinity;
    for (const [along, off] of [[.72, .7], [.88, .48], [.6, .3], [.5, 0]]) for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2, c = V().addScaledVector(u, Math.cos(a)).addScaledVector(v, Math.sin(a));
      const p = from.clone().addScaledVector(d, out * along).addScaledVector(c, out * off), there = V().subVectors(p, from), on = V().subVectors(goal, p), turn = there.angleTo(on);
      /* a bend only shows when it lies across the view, not along it */
      const seen = Math.abs(V().crossVectors(there.normalize(), on.normalize()).normalize().dot(ray.direction)) * Math.min(1, turn / .7);
      const cost = 3 * covers(p, goal, from, ray.origin) + Math.max(0, turn - 1.3) * 2 + (1 - seen) * 1.2 + (sees(p) ? 0 : 4) + .25 * (1 - there.dot(side)) + .15 * (1 - c.y);
      if (cost < least && clear(from, p) && clear(p, goal)) { least = cost; best = {p, axis: V().crossVectors(d, c).normalize().addScaledVector(c, .75)}; }
    }
    return best;
  };
  /* other walls for a split web, spread around the first one as seen from the bangle */
  const others = (from: THREE.Vector3, first: End, ray: THREE.Ray, {sees, from: body}: Stance) => {
    const right = V().crossVectors(ray.direction, V(0, 1, 0)).normalize(), up = V().crossVectors(right, ray.direction), list = [first], probe = new THREE.Ray(ray.origin.clone());
    /* first the walls in plain view, then, rather than not splitting at all, any wall */
    for (const strict of [true, false]) for (const q of [.2, .13, .28, .4, .55]) for (const a of [2.6, .5, -.6, -2.5, 1.57]) {
      if (list.length > (strict ? 2 : 1)) break;
      probe.direction.copy(ray.direction).addScaledVector(right, Math.cos(a) * q).addScaledVector(up, Math.sin(a) * q).normalize();
      const hit = trace(probe, boxes); if (!hit || !clear(from, hit.point) || strict && (!sees(hit.point) || covers(from, hit.point, body, ray.origin) > .35)) continue;
      const way = V().subVectors(hit.point, from);
      if (list.every(e => way.angleTo(tmp.subVectors(e.point, from)) > (strict ? .2 : .1))) list.push(hit);
    }
    return list;
  };

  /* a web needs something to stick to: open sky falls back to the closest building around the pointer */
  const find = (ray: THREE.Ray) => {
    const first = trace(ray, boxes);
    if (first) return first;
    const side = V().crossVectors(ray.direction, V(0, 1, 0)).normalize(), up = V().crossVectors(side, ray.direction), probe = new THREE.Ray(ray.origin.clone());
    for (let ring = 1; ring <= 14; ring++) for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2, q = Math.tan(ring * .045);
      probe.direction.copy(ray.direction).addScaledVector(side, Math.cos(a) * q).addScaledVector(up, Math.sin(a) * q).normalize();
      const hit = trace(probe, boxes);
      if (hit) return hit;
    }
    return null;
  };

  const splat = (p: THREE.Vector3, n: THREE.Vector3, far: number) => {
    const s = splats[next++ % splats.length];
    s.age = 0; s.size = Math.min(9, 1.5 + far * .055); s.m.visible = true;
    s.m.position.copy(p).addScaledVector(n, .06); s.m.lookAt(tmp.copy(s.m.position).add(n)); s.m.rotateZ(Math.random() * 6);
  };
  return {
    shoot(ray: THREE.Ray, stance: Stance, split = false) {
      const goal = find(ray);
      if (!goal) return;
      /* anything in the way stops a plain web. With the bangle it may go round a corner */
      let hit: End = goal, bent = split ? corner(stance.from, goal.point, ray, stance) : null;
      if (!bent) {
        const block = trace(new THREE.Ray(stance.from.clone(), goal.point.clone().sub(stance.from).normalize()), boxes);
        if (block && block.distance < goal.point.distanceTo(stance.from) - .4) hit = block;
        bent = !split ? {p: hit.point, axis: V(0, 1, 0)} : corner(stance.from, hit.point, ray, stance) || {p: stance.from.clone().lerp(hit.point, .5), axis: V(0, 1, 0)};
      }
      const point = bent.p, axis = bent.axis, ends = split ? others(point, hit, ray, stance) : [hit];
      const begin = () => {
        const now = shot ? offset(shot) : 0, rel = wrap(Math.atan2(point.x - stance.from.x, point.z - stance.from.z) - stance.yaw - now);
        /* he turns until the target is just off one shoulder. That arm is picked so it ends up on the side of the click,
           in view instead of behind his back. Hanging, only the left is free */
        const face = (sign: number) => stance.yaw + now + rel - sign * OPEN;
        const show = (sign: number) => sign * (Math.cos(face(sign)) * stance.side.x - Math.sin(face(sign)) * stance.side.z);
        const arm = stance.hanging || show(1) > show(-1) ? 'L' : 'R', sign = (arm === 'L') !== stance.flipped ? 1 : -1;
        const turn = Math.abs(wrap(rel - sign * OPEN)) < .3 ? 0 : wrap(rel - sign * OPEN);
        shot = {to: point, axis, ends, plain: !split, arm, from: now, turn: now + turn, posed: shot ? posed(shot) : 0, phase: 'turn', t: 0, fly: split ? .15 : Math.min(.26, .09 + point.distanceTo(stance.from) * .0018), bend: Math.min(.26, .09 + hit.point.distanceTo(point) * .0018)};
        queued = null;
      };
      if (shot) queued = begin; else begin();
    },
    busy: () => shot !== null,
    /** how far out the bangle is while a shot is on */
    head: () => shot && !shot.plain && shot.phase !== 'turn' && shot.phase !== 'back' ? {arm: shot.arm, to: shot.to, axis: shot.axis, ends: shot.ends, f: shot.phase === 'fly' ? clamp(shot.t / shot.fly) : 1} : null,
    /** he is leaving: let go now */
    cancel() {
      queued = null;
      if (shot && shot.phase !== 'back') { shot.from = offset(shot); if (shot.phase !== 'turn') release(shot); shot.phase = 'back'; shot.t = 0; }
    },
    /** what the body has to do for the shot right now */
    aim(): Aim | null {
      const s = shot;
      if (!s) return null;
      const k = s.phase === 'turn' ? clamp(s.t / turnTime(s)) : s.phase === 'back' ? clamp((s.t - .1) / (backTime(s) - .1)) : 0;
      return {
        phase: s.phase,
        span: s.phase === 'back' ? s.from : s.turn - s.from,
        to: s.to, arm: s.arm, turn: offset(s), body: posed(s),
        hop: 4 * k * (1 - k) * Math.min(1, Math.abs(s.phase === 'turn' ? s.turn - s.from : s.from) / 2),
        reach: s.phase === 'turn' ? ease((s.t / turnTime(s) - .35) / .65) : s.phase === 'back' ? 1 - ease(s.t / FADE) : 1,
        tug: s.phase === 'hold' ? ease((s.t - .06) / .14) : s.phase === 'back' ? 1 : 0,
      };
    },
    /** `aligned`: the posed arm really points at the target. Nothing leaves the hand before that */
    update(dt: number, at: number | null, hand: THREE.Vector3, aligned: boolean, camera: THREE.Camera, spool: Spool | null) {
      eye.copy(camera.position);
      if (at === null) { shot = null; queued = null; }
      line.hide(); beyond.forEach(l => l.hide());
      if (shot) {
        const s = shot; s.t += dt;
        if (s.phase === 'turn' && s.t >= turnTime(s) && aligned) { s.phase = 'fly'; s.t = 0; zip(); }
        else if (s.phase === 'fly' && s.t >= s.fly && s.plain) { s.phase = 'hold'; s.t = 0; splat(s.to, s.ends[0].normal, s.to.distanceTo(eye)); }
        else if (s.phase === 'fly' && s.t >= s.fly) { s.phase = 'bend'; s.t = 0; zip(); }
        else if (s.phase === 'bend' && s.t >= s.bend) { s.phase = 'hold'; s.t = 0; s.ends.forEach(e => splat(e.point, e.normal, e.point.distanceTo(eye))); }
        else if (s.phase === 'hold' && s.t >= HOLD) { release(s); s.phase = 'back'; s.t = 0; s.from = wrap(s.turn); }

        if (s.plain) {
          const f = s.phase === 'fly' ? clamp(s.t / s.fly) : 1;
          if (s.phase === 'fly' || s.phase === 'hold') { line.set(hand, end.lerpVectors(hand, s.to, f), eye, {wave: (1 - f) * .35, phase: s.t * 40, sag: 0}); hold.copy(hand); }
        } else {
        /* hand to bangle, on the way out and again while it runs back to his wrist */
        const at_ = spool ? spool.at : s.to, busy_ = s.phase === 'bend' || s.phase === 'hold';
        if (busy_ || (s.phase !== 'turn' && spool && spool.out > .25)) line.set(hand, at_, eye, {wave: s.phase === 'fly' ? .12 : s.phase === 'back' ? .16 : 0, phase: s.t * 40, sag: 0});
        /* and on from its waist, one thread or several */
        if (busy_) {
          const f = s.phase === 'bend' ? clamp(s.t / s.bend) : 1; hold.copy(at_);
          s.ends.forEach((e, i) => beyond[i].set(at_, end.lerpVectors(at_, e.point, f), eye, {wave: (1 - f) * .35, phase: s.t * 40 + i * 2, sag: 0}));
        }
        }
        if (s.phase === 'back') { if (queued && s.t > FADE) queued(); else if (s.t > backTime(s)) shot = null; }
      }
      /* let go: the free end sinks and drifts to the wall while the thread thins out */
      loose.forEach(f => {
        f.t += dt; if (f.t >= LOOSE) { f.l.hide(); return; }
        const q = f.t / LOOSE, len = f.to.distanceTo(f.from), thin = 1 - clamp((q - .35) / .65);
        tmp.copy(f.from).lerp(f.to, q * .5); tmp.y -= Math.min(len, 16) * .8 * q * q;
        f.l.set(tmp, f.to, eye, {wave: .3 * q, phase: f.t * 5, sag: Math.min(len, 20) * .1 * q, width: .05 * thin, fade: thin});
      });

      splats.forEach(s => {
        s.age += dt; s.m.visible = s.age < STAY; if (!s.m.visible) return;
        const p = Math.min(1, s.age / .16); s.m.scale.setScalar(s.size * (1 - (1 - p) ** 3) * (1 + .18 * Math.sin(p * Math.PI)));
        s.m.material.opacity = Math.min(1, (STAY - s.age) / DISSOLVE);
      });
    },
  };
}
