import type {Vec3} from '@/engine/lib/math';
import type {Holds} from '@/engine/core/types';
import type {Pose} from './poses';
import * as THREE from 'three';
import {type Kit, dress} from '@/engine/hero/suit';
import {smoothstep as smooth, V} from '@/engine/lib/math';
import {type Chain, makeCollider} from './collide';
import type {Drape} from './drape';
import {L} from './shapes';
import {makeSteady} from './steady';

/* Nool, the thread-runner: our own hero. This file is his skeleton and how poses drive it; the body he wears is in suit.ts */
const D = Math.PI / 180;
/* half the distance between the hip joints */
const HX = 0.105;
/* as far as the head leans out of the way of an arm, radians */
const LEAN = 18 * D;
const TURN = Math.PI * 2;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/* A twist that skin is shared over, drawn half on one bone and half on the next, so a full turn too many tears it.
   `to` follows the measured angle, `late` is what is still to be unwound of a turn just dropped */
const twisting = () => ({to: 0, late: 0, over: 0});
/* how far past a half turn it may run on, for how long, and how fast a full turn comes off: 0.16 s */
const SPILL = 0.5,
  LINGER = 0.25,
  UNWIND = TURN / 0.16;
/* sure: 1 trusts the measured angle outright, 0 holds the last one */
function twisted(w: ReturnType<typeof twisting>, measured: number, sure: number, dt: number) {
  if (dt <= 0) {
    w.late = w.over = 0;
    return (w.to = wrap(measured));
  }
  const step = wrap(measured - w.to);
  w.to += sure < 1 ? step * (1 - Math.exp((-dt * 30 * sure) / (1 - sure))) : step;
  w.over = Math.abs(w.to) > Math.PI ? w.over + dt : 0;
  if (w.over > LINGER || Math.abs(w.to) > Math.PI + SPILL) {
    const turn = Math.sign(w.to) * TURN;
    w.to -= turn;
    w.late += turn;
    w.over = 0;
  }
  w.late -= Math.max(-UNWIND * dt, Math.min(UNWIND * dt, w.late));
  return w.to + w.late;
}
export function makeRunner(kit: Kit) {
  const root = new THREE.Group(),
    body = new THREE.Group();
  root.add(body);
  const bones: Record<string, THREE.Object3D> = {},
    rest = kit.rest;
  /* a joint placed where the fitted body has it */
  const G = (name: string, parent: THREE.Object3D, from?: string) => {
    const g = new THREE.Group(),
      a = rest[name],
      b = from ? rest[from] : [0, 0, 0];
    g.position.set(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    parent.add(g);
    g.name = name;
    bones[name] = g;
    return g;
  };
  const hips = G('hips', body),
    spine = G('spine', hips, 'hips'),
    chest = G('chest', spine, 'spine'),
    neck = G('neck', chest, 'chest'),
    head = G('head', neck, 'neck'),
    hair = G('hair', head, 'head');
  const arm = (s: number) => {
    const e = s > 0 ? 'L' : 'R',
      up = G('up' + e, chest, 'chest'),
      delt = G('delt' + e, chest, 'chest'),
      upS = G('upS' + e, chest, 'chest'),
      fore = G('fore' + e, up, 'up' + e),
      tw = G('tw' + e, fore, 'fore' + e),
      hand = G('hand' + e, fore, 'fore' + e);
    const fingers = [0, 1, 2, 3].map(i => {
      const a = G(`f${i}0${e}`, hand, 'hand' + e),
        b = G(`f${i}1${e}`, a, `f${i}0${e}`),
        c = G(`f${i}2${e}`, b, `f${i}1${e}`);
      return [a, b, c];
    });
    const th = G('t1' + e, hand, 'hand' + e),
      th2 = G('t2' + e, th, 't1' + e),
      th3 = G('t3' + e, th2, 't2' + e);
    /* which way the thumb points when loose, and the hinge that folds it over the palm */
    const loose = th2.position.clone().normalize(),
      fist = V(-s * 0.35, -0.72, 0.6).normalize(),
      out = V(s * 0.86, -0.46, 0.2).normalize(),
      hinge = V()
        .crossVectors(loose, V(-s, -0.1, 0.45))
        .normalize();
    return {
      up,
      delt,
      upS,
      fore,
      tw,
      hand,
      fingers,
      th,
      th2,
      th3,
      loose,
      fist,
      out,
      hinge,
      s,
      ground: 0,
      grip: 0.24,
      roll: twisting(),
      wrist: twisting(),
      bend: {
        turn: 0,
        limit: 1.75,
        side: V(s, 0, 0),
        front: -1,
        to: V(0, -1, 0),
        fold: 0.4,
        end: new THREE.Quaternion(),
      },
    };
  };
  /* c: 0 open to 1 fist. sign: first and last finger out, the web-shooting hand. fan: fingers spread on the ground */
  const aim = V();
  const curl = (A: ReturnType<typeof arm>, c: number, sign = 0, fan = 0) => {
    A.fingers.forEach(([a, b, d], i) => {
      const out = i === 0 || i === 3,
        k = sign > 0.01 ? (out ? c * (1 - sign) : c + (1 - c) * sign) : Math.min(1, c * (1 + (i - 1) * 0.13));
      a.rotation.set(
        -0.06 - 1.4 * k + fan * 0.12,
        0,
        A.s * (1.35 - i) * (0.05 + 0.13 * fan + 0.12 * sign * (out ? 1 : 0)) * (1 - k * 0.8),
      );
      b.rotation.x = -0.12 - 1.6 * k - fan * 0.12;
      d.rotation.x = -0.08 - 1.0 * k - fan * 0.18;
    });
    /* thumb: lies beside the palm, folds over a fist, sticks out for the sign */
    const k = c * (1 - sign);
    aim
      .copy(A.loose)
      .lerp(A.fist, Math.min(1, k * 1.1))
      .lerp(A.out, sign * 0.9)
      .normalize();
    A.th.quaternion.setFromUnitVectors(A.loose, aim);
    A.th2.quaternion.setFromAxisAngle(A.hinge, 0.12 + 0.55 * k);
    A.th3.quaternion.setFromAxisAngle(A.hinge, 0.1 + 0.75 * k);
  };
  const armL = arm(1),
    armR = arm(-1);
  const leg = (s: number) => {
    const e = s > 0 ? 'L' : 'R',
      th = G('th' + e, hips, 'hips'),
      butt = G('butt' + e, hips, 'hips'),
      shin = G('shin' + e, th, 'th' + e),
      foot = G('foot' + e, shin, 'shin' + e);
    return {
      th,
      butt,
      shin,
      foot,
      bend: {
        turn: 0,
        limit: 1.05,
        side: null as THREE.Vector3 | null,
        front: 1,
        to: V(0, -1, 0),
        fold: 0.4,
        end: new THREE.Quaternion(),
      },
    };
  };
  const legL = leg(1),
    legR = leg(-1);
  const {mood, drape, flex} = dress(kit, bones, body) as ReturnType<typeof dress> & {drape?: Drape},
    still = new THREE.Quaternion();

  /* pose with two-bone IK */
  const q = () => new THREE.Quaternion(),
    e = new THREE.Euler(),
    eq = (a: Vec3, out: THREE.Quaternion) => out.setFromEuler(e.set(a[0] * D, a[1] * D, a[2] * D, 'YXZ'));
  const hQ = q(),
    sQ = q(),
    cQ = q(),
    tq = q(),
    tmpQ = q(),
    uQ = q(),
    lQ = q(),
    hP = V(),
    sP = V(),
    cP = V(),
    S0 = V(),
    T = V(),
    E = V(),
    dir = V(),
    perp = V(),
    pole = V(),
    X = V(),
    Y = V(),
    Z = V(),
    BM = new THREE.Matrix4();
  const off = (base: THREE.Vector3, bq: THREE.Quaternion, x: number, y: number, z: number, out: THREE.Vector3) =>
    out.set(x, y, z).applyQuaternion(bq).add(base);
  const basis = (from: THREE.Vector3, to: THREE.Vector3, front: THREE.Vector3, out: THREE.Quaternion) => {
    Y.subVectors(from, to).normalize();
    Z.copy(front).addScaledVector(Y, -front.dot(Y)).normalize();
    X.crossVectors(Y, Z);
    return out.setFromRotationMatrix(BM.makeBasis(X, Y, Z));
  };
  const joint = {handL: V(), handR: V()},
    endF = V();
  /* A limb swings freely but turns about its own length only as far as a real joint does. `side` is the direction a limb
     swings from without a twist: straight out for an arm, straight down for a leg */
  const DOWN = V(0, -1, 0),
    UP = V(0, 1, 0),
    sw = q(),
    sw2 = q(),
    local = V(),
    flat0 = V(),
    want = V(),
    cr = V();
  const swing = (d: THREE.Vector3, side: THREE.Vector3 | null, out: THREE.Quaternion) =>
    side
      ? out.setFromUnitVectors(side, d).multiply(sw2.setFromUnitVectors(DOWN, side))
      : out.setFromUnitVectors(DOWN, d);
  type Bend = {
    turn: number;
    limit: number;
    side: THREE.Vector3 | null;
    front: number;
    to: THREE.Vector3;
    fold: number;
    end: THREE.Quaternion;
  };
  /* where the elbow or knee points: toward the pose's wish, inside the joint's range, never jumping */
  function settle(B: Bend, parentQ: THREE.Quaternion, poleDir: THREE.Vector3, dt: number) {
    sw2.copy(parentQ).invert();
    local.copy(dir).applyQuaternion(sw2);
    want.copy(poleDir).applyQuaternion(sw2).normalize().addScaledVector(local, -want.dot(local));
    flat0.set(0, 0, B.front).applyQuaternion(swing(local, B.side, sw));
    const sure = want.length();
    let goal = B.turn;
    if (sure > 0.12) {
      const a = Math.atan2(cr.crossVectors(flat0, want).dot(local), flat0.dot(want));
      goal =
        Math.abs(a) > 2.4 && dt > 0 && Math.abs(B.turn) > 0.2
          ? Math.sign(B.turn) * B.limit
          : Math.max(-B.limit, Math.min(B.limit, a));
    }
    if (dt > 0) {
      const step = (goal - B.turn) * (1 - Math.exp(-dt * 14 * Math.min(1, sure * 1.6)));
      B.turn += Math.max(-9 * dt, Math.min(9 * dt, step));
    } else B.turn = goal;
    perp.copy(flat0).applyAxisAngle(local, B.turn).applyQuaternion(parentQ).normalize();
  }
  /* How far an arm goes behind the chest, as a share of its length: a little overhead, more when it hangs down.
     v is a unit direction seen from the chest; what lies further back is squeezed in softly, so nothing stops dead */
  function reachable(v: THREE.Vector3, s: number) {
    if (v.z >= 0) return v;
    const most = v.y > 0 ? 0.3 - 0.14 * v.y : 0.3 - 0.17 * v.y,
      z = -most * (1 - Math.exp(v.z / most));
    let flat = Math.hypot(v.x, v.y);
    if (flat < 0.25) {
      v.x += s * 0.2;
      v.y -= 0.2;
      flat = Math.hypot(v.x, v.y);
    }
    const k = Math.sqrt(1 - z * z) / flat;
    return v.set(v.x * k, v.y * k, z);
  }
  /* On its way to a place across the chest an arm swings round the front of it: while much of the turn is left it makes
     for a point further forward, at the same speed as ever, and only then for where it is wanted */
  const way = V();
  function across(v: THREE.Vector3, s: number, far: number) {
    const inward = -s * v.x,
      least = 0.5 * smooth(0.05, 0.4, inward) * (1 - smooth(0.8, 0.97, v.y)) * smooth(0.25, 0.9, far);
    if (inward <= 0.05 || v.z >= least) return v;
    const k = Math.sqrt(1 - least * least) / Math.max(1e-3, Math.hypot(v.x, v.y));
    return v.set(v.x * k, v.y * k, least);
  }
  /* solves one limb. Leaves the joint in `E`, the far end in `end` and the way the joint points in `perp` */
  function limb(
    start: THREE.Vector3,
    parentQ: THREE.Quaternion,
    target: THREE.Vector3,
    poleDir: THREE.Vector3,
    a: number,
    b: number,
    sign: number,
    end: THREE.Vector3,
    B: Bend,
    dt: number,
  ) {
    dir.subVectors(target, start);
    let d = dir.length();
    dir.normalize();
    if (sign > 0) {
      /* a leg eases into being straight: without this the knee snaps over the last few millimetres */
      const soft = (a + b) * 0.965,
        most = (a + b) * 0.994;
      if (d > soft) d = most - (most - soft) * Math.exp(-(d - soft) / (most - soft));
      d = Math.max(0.2, d);
    } else d = Math.max(0.2, Math.min(d, (a + b) * 0.99));
    /* as fast as a quick body, never faster: the limb turns to its new direction and folds at a limited speed */
    local.copy(dir).applyQuaternion(sw2.copy(parentQ).invert());
    if (B.front < 0) reachable(local, B.side!.x);
    let fold = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b))));
    if (dt > 0) {
      /* legs are quicker than arms: any slower and a hard landing puts his feet through the floor */
      const far = B.to.angleTo(local),
        most = (sign > 0 ? 40 : 15) * dt,
        folds = (sign > 0 ? 40 : 14) * dt;
      if (far > most) {
        way.copy(local);
        if (B.front < 0) across(way, B.side!.x, far);
        /* the long way round goes past the side of the body, not through it */
        cr.crossVectors(B.to, way);
        if (cr.lengthSq() < 1e-3) cr.set(0, 0, 1);
        B.to.applyAxisAngle(cr.normalize(), Math.min(most, B.to.angleTo(way))).normalize();
        if (B.front < 0 && B.to.z < -0.45) reachable(B.to, B.side!.x);
      } else B.to.copy(local);
      fold = B.fold + Math.max(-folds, Math.min(folds, fold - B.fold));
      dir.copy(B.to).applyQuaternion(parentQ);
      d = Math.sqrt(a * a + b * b + 2 * a * b * Math.cos(fold));
    } else {
      B.to.copy(local);
      dir.copy(local).applyQuaternion(parentQ);
    }
    B.fold = fold;
    settle(B, parentQ, poleDir, dt);
    const ca = (a * a + d * d - b * b) / (2 * a * d),
      sa = Math.sqrt(Math.max(0, 1 - ca * ca));
    E.copy(start)
      .addScaledVector(dir, a * ca)
      .addScaledVector(perp, a * sa);
    end.copy(start).addScaledVector(dir, d);
  }
  /* turns the two bones to the joints of a solved limb, and leaves them in `uQ` and `lQ` */
  function bend(c: Chain, parentQ: THREE.Quaternion, upper: THREE.Object3D, lower: THREE.Object3D) {
    pole.copy(c.bend).multiplyScalar(c.leg ? 1 : -1);
    basis(c.S, c.E, pole, uQ);
    basis(c.E, c.W, pole, lQ);
    upper.quaternion.copy(tmpQ.copy(parentQ).invert().multiply(uQ));
    lower.quaternion.copy(tmpQ.copy(uQ).invert().multiply(lQ));
  }
  /* The head in its place, leaned by `lean` about the neck: seen from the chest, its direction is where the top of the
     head goes and its length how far, in radians */
  const lean = V(),
    away = V(),
    axis = V(),
    leanQ = q(),
    neckWas = q(),
    headWas = q();
  function headAt() {
    const by = lean.length();
    axis.set(lean.z, 0, -lean.x).divideScalar(by || 1);
    neck.quaternion.copy(neckWas).premultiply(leanQ.setFromAxisAngle(axis, by * 0.6));
    head.quaternion.copy(headWas).premultiply(leanQ.setFromAxisAngle(axis, by * 0.4));
    neckP.copy(neck.position).applyQuaternion(cQ).add(cP);
    neckQ.copy(cQ).multiply(neck.quaternion);
    headP.copy(head.position).applyQuaternion(neckQ).add(neckP);
    headQ.copy(neckQ).multiply(head.quaternion);
    solid.body('neck', neckP, neckQ);
    solid.head(headP, headQ);
  }
  function solved(c: Chain, at: THREE.Vector3, end: THREE.Vector3) {
    c.S.copy(at);
    c.E.copy(E);
    c.W.copy(end);
    c.bend.copy(perp);
  }
  const solid = makeCollider(),
    neckP = V(),
    neckQ = q(),
    headP = V(),
    headQ = q(),
    pl3 = V(),
    /** how far each arm is in the way of the legs: from the moment it takes hold, over a fifth of a second */
    carries: [number, number] = [0, 0],
    ARMS = [armL, armR] as const,
    LEGS = [legL, legR] as const,
    /* once for what the pose asks, and once for what came of it */
    steady = Array.from({length: 8}, makeSteady);
  /* hold: {L:{w,dir},R:{w,dir}} pulls a hand along a thread, dir in hero space */
  const wrists = [
      {at: V(), v: V(), x: 0, z: 0},
      {at: V(), v: V(), x: 0, z: 0},
    ],
    raise = V();
  const half = q(),
    spin = q(),
    lim = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
  function pose(P: Pose, t: number, look: {x: number; y: number}, hold: Holds, breathe = 1, dt = 0) {
    /* a snap has nothing to go by, so it goes over him twice: the hands and the legs learn where the other ended up */
    if (dt <= 0) {
      solid.forget();
      stance(P, t, look, hold, breathe, dt);
    }
    stance(P, t, look, hold, breathe, dt);
    drape?.update(root, dt);
  }
  function stance(P: Pose, t: number, look: {x: number; y: number}, hold: Holds, breathe: number, dt: number) {
    /* in quicker than out */
    const br = Math.sin(t * 1.9 + 0.45 * Math.sin(t * 1.9)) * breathe;
    hP.set(P.hips[0], P.hips[1] + br * 0.005, P.hips[2]);
    eq(P.hr, hQ);
    hips.position.copy(hP);
    hips.quaternion.copy(hQ);
    spine.quaternion.copy(eq(P.sp, tq));
    sQ.copy(hQ).multiply(tq);
    off(hP, hQ, 0, 0.09, 0, sP);
    chest.quaternion.copy(eq([P.ch[0] - br * 1.4, P.ch[1], P.ch[2]], tq));
    cQ.copy(sQ).multiply(tq);
    off(sP, sQ, 0, 0.17, 0, cP);
    const nod = lim(P.hd[0], -62, 45),
      face = lim(P.hd[1], -72, 72);
    neck.quaternion.copy(eq([nod * 0.35 - look.y * 5, face * 0.35 + look.x * 8, P.hd[2] * 0.35], tq));
    head.quaternion.copy(eq([nod * 0.65 - look.y * 8, face * 0.65 + look.x * 14, P.hd[2] * 0.65], tq));
    solid.body('hips', hP, hQ);
    solid.body('belly', sP, sQ);
    solid.body('chest', cP, cQ);
    neckP.copy(neck.position).applyQuaternion(cQ).add(cP);
    neckQ.copy(cQ).multiply(neck.quaternion);
    headP.copy(head.position).applyQuaternion(neckQ).add(neckP);
    headQ.copy(neckQ).multiply(head.quaternion);
    neckWas.copy(neck.quaternion);
    headWas.copy(head.quaternion);
    neckP.copy(neck.position).applyQuaternion(cQ).add(cP);
    neckQ.copy(cQ).multiply(neck.quaternion);
    headP.copy(head.position).applyQuaternion(neckQ).add(neckP);
    headQ.copy(neckQ).multiply(head.quaternion);
    solid.body('neck', neckP, neckQ);
    solid.head(headP, headQ);
    /* legs first: the arms have to go round wherever they end up */
    for (let i = 0; i < 2; i++) {
      const A = LEGS[i]!,
        c = solid.legs[i]!,
        s = c.s,
        f = i ? P.rf : P.lf,
        pl = i ? P.rk : P.lk;
      off(hP, hQ, s * HX, -0.03, 0, S0);
      T.set(f[0], f[1], f[2]);
      limb(S0, hQ, T, pl3.set(pl[0], pl[1], pl[2]), L.th, L.sh, 1, endF, A.bend, dt);
      solved(c, S0, endF);
      c.free = 1;
      steady[i]!(c, hP, hQ, dt, hold.floor ?? 0.085);
      bend(c, hQ, A.th, A.shin);
      /* a planted foot stays where it is and the knee gives way */
      c.free = smooth(0.1, 0.17, f[1]);
      /* a limb that was moved keeps how its end lay; a free one is where the pose has it */
      if (!solid.moved(c)) c.turn.copy(lQ).multiply(A.foot.quaternion);
    }
    solid.solveLegs(hP, hQ, dt);
    solid.legs.forEach((c, i) => steady[4 + i]!(c, hP, hQ, dt, hold.floor ?? 0.085));
    for (let i = 0; i < 2; i++) {
      const A = LEGS[i]!,
        c = solid.legs[i]!,
        s = c.s,
        pt = i ? P.rfp : P.lfp;
      bend(c, hQ, A.th, A.shin);
      A.butt.quaternion.slerpQuaternions(
        still,
        half.setFromUnitVectors(DOWN, E.copy(DOWN).applyQuaternion(A.th.quaternion)),
        0.5,
      );
      /* the ankle keeps to its own range. On a thread the soles press on it from both sides */
      eq([pt[0], pt[1], 0], tq);
      if (P.clasp > 0.01) {
        Y.set(s, 0, 0);
        Z.set(0, -0.55, 0.83);
        X.crossVectors(Y, Z);
        tq.slerp(uQ.setFromRotationMatrix(BM.makeBasis(X, Y, Z)), Math.min(1, P.clasp));
      }
      /* stuck to a web behind him: the sole lies flat on it, the toes hanging down and out */
      const sole = i ? P.soleR : P.soleL;
      if (sole > 0.01) {
        Y.set(0, 0, 1);
        Z.set(Math.sin(pt[1] * D), -Math.cos(pt[1] * D), 0);
        X.crossVectors(Y, Z);
        tq.slerp(uQ.setFromRotationMatrix(BM.makeBasis(X, Y, Z)), Math.min(1, sole));
      }
      A.foot.quaternion.copy(lQ).invert().multiply(tq);
      e.setFromQuaternion(A.foot.quaternion, 'YXZ');
      A.foot.quaternion.setFromEuler(e.set(lim(e.x, -0.95, 1.05), lim(e.y, -0.65, 0.65), lim(e.z, -0.4, 0.4), 'YXZ'));
      if (dt > 0) A.bend.end.rotateTowards(A.foot.quaternion, 16 * dt);
      else A.bend.end.copy(A.foot.quaternion);
      A.foot.quaternion.copy(A.bend.end);
      /* how it lies is what the next frame keeps out of the other leg */
      c.turn.copy(lQ).multiply(A.foot.quaternion);
    }
    for (let i = 0; i < 2; i++) {
      const A = ARMS[i]!,
        c = solid.arms[i]!,
        s = c.s,
        h = i ? P.rh : P.lh,
        pl = i ? P.re : P.le,
        H = i ? hold.R : hold.L,
        en = i ? joint.handR : joint.handL;
      T.set(h[0], h[1] + br * 0.008, h[2]);
      /* the shoulder rides up with a raised arm and forward with a reach */
      off(cP, cQ, s * 0.215, 0.215, 0, S0);
      if (H.w > 0) raise.copy(H.dir).lerp(E.subVectors(T, S0).normalize(), 1 - H.w);
      else raise.subVectors(T, S0).normalize();
      raise.applyQuaternion(tmpQ.copy(cQ).invert());
      A.up.position.set(
        s * (0.215 - 0.022 * Math.max(0, raise.y)),
        0.215 + 0.045 * Math.max(0, raise.y) + 0.006 * br,
        0.035 * raise.z,
      );
      off(cP, cQ, A.up.position.x, A.up.position.y, A.up.position.z, S0);
      if (H.w > 0) T.lerp(E.copy(S0).addScaledVector(H.dir, H.reach ?? 0.58), H.w);
      dir.set(pl[0], pl[1], pl[2]);
      limb(S0, cQ, T, pl3.copy(dir), L.ua, L.fa, -1, en, A.bend, dt);
      solved(c, S0, en);
      c.free = H.free ? 1 : 1 - Math.min(1, H.w);
      steady[2 + i]!(c, cP, cQ, dt, 0);
      bend(c, cQ, A.up, A.fore);
      const bears = H.w > 0.5 && !H.free ? 1 : 0;
      carries[i] = dt > 0 ? lim(bears, carries[i]! - dt / 0.2, carries[i]! + dt / 0.2) : bears;
    }
    /* a raised arm that carries him, or is on its way up, would go through his head: the head gives way, as anybody's
       does. Only upper arm and forearm count, so a hand brought to the head on purpose moves nothing */
    /* both fists on one line, one above the other */
    const line =
      hold.L.to && hold.R.to
        ? Math.min(hold.L.w, hold.R.w) * (1 - smooth(0.35, 0.6, hold.L.to.distanceTo(hold.R.to)))
        : 0;
    away.set(0, 0, 0);
    tmpQ.copy(cQ).invert();
    for (let i = 0; i < 2; i++) {
      const c = solid.arms[i]!,
        H = i ? hold.R : hold.L;
      if (Math.max(c.W.y, c.E.y) <= c.S.y - 0.05 || H.w <= 0) continue;
      /* measured against the head where the pose has it, so what it gives does not feed on itself */
      const deep = solid.intoHead(c, cQ, pole);
      if (!deep) continue;
      /* to the side away from that arm's own shoulder, and back or forward as the arm lies before or behind */
      pole.applyQuaternion(tmpQ);
      pole.set(-c.s, 0, pole.z * 0.7);
      /* 14 radians for a metre: a centimetre in is 8 degrees of lean */
      away.addScaledVector(pole.normalize(), deep * 14 * Math.min(1, H.w * 2));
    }
    /* between two arms raised on one line there is nowhere to lean to */
    away.multiplyScalar(1 - line).clampLength(0, LEAN);
    if (dt > 0) lean.lerp(away, 1 - Math.exp(-dt / 0.06));
    else lean.copy(away);
    if (lean.lengthSq() > 1e-8) headAt();
    else lean.set(0, 0, 0);
    /* hands meant to meet may: palm on palm, both on one thread */
    const together = Math.min(1, Math.max(P.palms, P.clasp * P.claspL, hold.L.w * hold.R.w));
    solid.solveArms(cP, cQ, together, carries, line, dt);
    solid.arms.forEach((c, i) => steady[6 + i]!(c, cP, cQ, dt, 0));
    for (let i = 0; i < 2; i++) {
      const A = ARMS[i]!,
        c = solid.arms[i]!,
        s = c.s,
        h = i ? P.rh : P.lh,
        H = i ? hold.R : hold.L,
        en = i ? joint.handR : joint.handL;
      bend(c, cQ, A.up, A.fore);
      en.copy(c.W);
      const flat_ = H.w < 0.5 && h[1] < 0.2 ? 1 : 0;
      const grip = (H.sign || 0) > 0.5 ? H.w : Math.max(0.17, H.w * 0.9, (s > 0 ? P.webL : P.webR) * 0.9);
      A.ground += (flat_ - A.ground) * (dt > 0 ? 1 - Math.exp(-dt * 16) : 1);
      A.grip += (grip - A.grip) * (dt > 0 ? 1 - Math.exp(-dt * 18) : 1);
      curl(A, A.grip * (1 - A.ground) + 0.02, H.sign || 0, A.ground);
      /* loose wrist: the hand drags behind the forearm */
      const wr = wrists[s > 0 ? 0 : 1];
      if (dt > 0) {
        E.subVectors(en, wr.at).divideScalar(dt).clampLength(0, 5).applyQuaternion(tmpQ.copy(lQ).invert());
        const k = 1 - Math.exp(-dt * 13),
          loose = (1 - H.w) * (1 - flat_);
        wr.x += (lim(E.z * 0.09, -0.2, 0.2) * loose - wr.x) * k;
        wr.z += (lim(-E.x * 0.08, -0.18, 0.18) * loose - wr.z) * k;
      }
      wr.at.copy(en);
      /* an open hand hangs in line with the forearm; the more it closes, the further the wrist tips back, as in any real grip */
      const ease = Math.max(0, Math.min(1, (A.grip - 0.17) / 0.73));
      /* at rest the palm turns in to the body, thumb forward; on a line or a shot it faces along the arm */
      A.hand.rotation.set((0.36 * ease - 0.04) * (1 - H.w) + wr.x, -s * 1.15 * (1 - H.w), wr.z, 'YXZ');
      /* on a thread the hand points along it, whatever the elbow does. Shooting, it tips back so the web clears the fingers */
      if (H.w > 0) {
        E.copy(H.dir).applyQuaternion(tmpQ.copy(lQ).invert());
        uQ.setFromUnitVectors(DOWN, E).multiply(sw2.setFromAxisAngle(X.set(1, 0, 0), 0.2 * (H.sign || 0)));
        A.hand.quaternion.slerp(uQ, H.w);
      }
      /* on the ground: heel up, fingers forward and spread, palm down */
      if (A.ground > 0.01)
        A.hand.quaternion.slerp(
          tmpQ
            .copy(lQ)
            .invert()
            .multiply(eq([-52, s * 14, 0], tq))
            .multiply(uQ.setFromAxisAngle(E.set(0, 1, 0), Math.PI)),
          A.ground,
        );
      /* a hand round something upright, like a thread: little finger below, thumb on top */
      const clasp = (s > 0 ? P.claspL : P.clasp) * (1 - H.w);
      if (clasp > 0.01) {
        Y.copy(DOWN).applyQuaternion(lQ).setY(0);
        if (Y.lengthSq() < 0.01) Y.set(-s * 0.5, 0, 0.85);
        Y.normalize().negate();
        X.set(0, s, 0);
        Z.crossVectors(X, Y);
        A.hand.quaternion.slerp(
          tmpQ
            .copy(lQ)
            .invert()
            .multiply(uQ.setFromRotationMatrix(BM.makeBasis(X, Y, Z))),
          clasp,
        );
      }
      /* palm on palm: fingers point up and a little forward, whatever the forearms do */
      if (P.palms > 0.01) {
        Y.set(0, -0.975, -0.22).applyQuaternion(cQ);
        Z.set(-s, 0, 0).applyQuaternion(cQ);
        /* fingers straight and side by side */
        const loose = 1 - Math.min(1, P.palms);
        for (const joints of A.fingers)
          joints.forEach(({rotation: r}, j) => r.set(r.x * loose, r.y, j ? r.z : r.z * (0.2 + 0.8 * loose)));
        X.crossVectors(Y, Z);
        A.hand.quaternion.slerp(
          tmpQ
            .copy(lQ)
            .invert()
            .multiply(uQ.setFromRotationMatrix(BM.makeBasis(X, Y, Z))),
          Math.min(1, P.palms),
        );
      }
      /* the wrist folds no further than a wrist can */
      E.copy(DOWN).applyQuaternion(A.hand.quaternion);
      {
        const a = E.angleTo(DOWN);
        const most = 0.72 + 0.63 * A.ground + 0.2 * clasp + 0.75 * P.palms;
        if (a > most) A.hand.quaternion.premultiply(tmpQ.setFromUnitVectors(E, DOWN).slerp(still, most / a));
      }
      /* shoulder: the cap swings most of the way and never twists, the upper arm takes up the twist bit by bit down to the elbow */
      const side = A.bend.side!;
      E.copy(DOWN).applyQuaternion(A.up.quaternion);
      A.delt.quaternion
        .slerpQuaternions(still, half.setFromUnitVectors(side, E), 0.75)
        .multiply(tmpQ.slerpQuaternions(still, half.setFromUnitVectors(DOWN, side), 0.5));
      swing(E, side, sw);
      tmpQ.copy(sw).invert().multiply(A.up.quaternion);
      /* pointing opposite `side` the swing has no one answer and the measured twist spins: trust it less there */
      const clear = Math.acos(lim(-E.dot(side), -1, 1)),
        roll = twisted(A.roll, 2 * Math.atan2(tmpQ.y, tmpQ.w), lim((clear - 0.1) / 0.3, 0, 1), dt);
      /* counted back from the upper arm, not up from the swing, so it stays still while the swing spins */
      A.upS.quaternion.copy(A.up.quaternion).multiply(spin.setFromAxisAngle(UP, -roll * 0.5));
      flex?.(i, E, E.angleTo(cr.copy(DOWN).applyQuaternion(A.fore.quaternion).applyQuaternion(A.up.quaternion)));
      A.delt.position.copy(A.up.position);
      A.upS.position.copy(A.up.position);
      if (dt > 0) A.bend.end.rotateTowards(A.hand.quaternion, 16 * dt);
      else A.bend.end.copy(A.hand.quaternion);
      A.hand.quaternion.copy(A.bend.end);
      const hq = A.hand.quaternion;
      A.tw.rotation.y = twisted(A.wrist, 2 * Math.atan2(hq.y, hq.w), 1, dt) * 0.5;
      dir.subVectors(en, c.S).normalize();
      en.addScaledVector(dir, 0.09);
      c.turn.copy(lQ).multiply(A.hand.quaternion);
    }
  }
  return {root, body, bones, drape, chest, head, hair, mood, pose, arms: {L: armL, R: armR}, solid};
}
