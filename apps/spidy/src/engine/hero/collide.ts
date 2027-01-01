/* Keeps his limbs out of his own body. A pose says where hands and feet should be; wherever that would put an arm or a leg
   inside something, the elbow turns out of the way first and then the wrist or ankle moves to the nearest free place. What
   was added last frame is remembered and only slowly let go, so a limb stays on the side it took and lies still there.
   A pose that was free already is not touched at all. Nothing here makes anything new while he moves */
import * as THREE from 'three';
import {smoothstep as smooth} from '@/engine/lib/math';
import {ARM, L, LEG, TRUNK, type Capsule, type Stretch} from './shapes';

/* how far two things may press into each other before anything gives: flesh is soft, and hands are meant to rest on him */
const SOFT = 0.01,
  /* arms fold over each other, thighs meet at the top, a crouch puts knees to the chest */
  /* the armpit: an upper arm hanging by the chest is already this far into it */
  SOFT_PIT = 0.038,
  SOFT_ARMS = 0.01,
  SOFT_LEGS = 0.015,
  SOFT_THIGHS = 0.045,
  SOFT_KNEE = 0.04;
/* how fast the correction is let go (per second) and how fast it may change (metres per second) */
const LET = 16,
  QUICK = 12;
/* the most an elbow or knee is turned from where the pose put it */
const SWIVEL = 2.4;
/* how fast that turn may change, in radians a second. A nearly straight arm has its elbow close to the line, where the
   smallest push would spin the whole upper arm round in one frame */
const SPIN = 28;
/* this much deeper than is meant, after all the pushing, and he is caught */
const STUCK = 0.008;
/* a wrist wanted this low is on the ground and only goes sideways; well above it, any way */
const GROUND = 0.2;
/* one step of a moving limb, so nothing passes through between two frames, and the steps a second: the same however
   often a frame is drawn */
const STEP = 0.035,
  RATE = 120;
/* a wish slower than this (metres a second) lies still, and after this long he stops letting go of what was added: it is
   in the way of him, and pulling at it would only make the limb shiver */
const STILL = 0.06,
  CALM = 0.25,
  FROZEN = 0.7;

/* capsules standing in the world: ax, ay, az, bx, by, bz, r, bound */
const SIZE = 8,
  /** the radius of what is not there */ GONE = -9,
  /** the widest an arm and a leg are together, in metres */ GROWS = 0.3;
const TRUNK_PARTS = ['chest', 'belly', 'hips', 'neck', 'head'] as const;
export type TrunkPart = (typeof TRUNK_PARTS)[number];
const FIRST = {} as Record<TrunkPart, number>;
let slots = 0;
for (const part of TRUNK_PARTS) {
  FIRST[part] = slots;
  slots += TRUNK[part].length;
}
const TRUNKS = slots,
  SHOULDER = FIRST.chest + 3,
  /* a knee may only meet the chest and belly: the rest is where the thigh begins */
  KNEE_TO = FIRST.hips,
  LEGS = TRUNKS,
  PER_LEG = LEG.along.length + LEG.end.length,
  PER_ARM = ARM.along.length + ARM.end.length,
  ARMS = LEGS + 2 * PER_LEG,
  GAZE = ARMS + 2 * PER_ARM,
  ALL = GAZE + 1;

export type Chain = ReturnType<typeof chain>;
/** one arm or leg. `pose` fills in `S`, `E`, `W`, `bend` and `turn` with what it wants; `solve` moves E, W and bend */
function chain(along: Stretch[], end: Capsule[], a: number, b: number, s: number, leg: boolean) {
  const v = () => new THREE.Vector3();
  return {
    leg,
    s,
    a,
    b,
    along,
    /* the right hand and foot are mirror images of the left */
    end: end.map(c => [c[0] * s, c[1], c[2], c[3] * s, c[4], c[5], c[6]] as const),
    S: v(),
    E: v(),
    W: v(),
    bend: v(),
    /** how the hand or foot is turned, in the same space */ turn: new THREE.Quaternion(),
    /** 1: the wrist may move, 0: it holds something and only the elbow gives */ free: 1,
    /* the wish, kept while the above are moved */
    E0: v(),
    W0: v(),
    bend0: v(),
    /* last frame, seen from the chest or hips: the wish and what was added to it */
    wasE: v(),
    wasW: v(),
    offE: v(),
    offW: v(),
    /* this step */
    atE: v(),
    atW: v(),
    oldE: v(),
    oldW: v(),
    known: false,
    /* last frame's elbow and the line from shoulder to wrist, seen from the chest or hips, and whether it was moved */
    wasBend: v(),
    wasLine: v(),
    wasMoved: false,
    /** how much of the room in front of the eyes a moving hand has to leave */ gaze: 0,
    front: 1,
    /** how far over to the other side of him the wish is */ cross: 0,
    /* how long the wish has lain still, and how deep he was left when the solver stopped looking */
    rest: 0,
    deep: 0,
    frozen: false,
    /** the wish has stopped, and is in something: hold on to what was added */ held: false,
    /* on its way, through whatever is between, to a better place than the one it is caught in */
    passing: false,
    quick: 0,
    toE: v(),
    toW: v(),
  };
}

export function makeCollider() {
  const arms = [
      chain(ARM.along, ARM.end, L.ua, L.fa, 1, false),
      chain(ARM.along, ARM.end, L.ua, L.fa, -1, false),
    ] as const,
    legs = [chain(LEG.along, LEG.end, L.th, L.sh, 1, true), chain(LEG.along, LEG.end, L.th, L.sh, -1, true)] as const;
  const world = new Float64Array(ALL * SIZE);
  /* a slot with no thickness is not there */
  for (let i = 0; i < ALL; i++) world[i * SIZE + 6] = GONE;

  const p = new THREE.Vector3(),
    q = new THREE.Vector3(),
    n = new THREE.Vector3(),
    dir = new THREE.Vector3(),
    was = new THREE.Vector3(),
    perp = new THREE.Vector3(),
    wish = new THREE.Vector3(),
    front = new THREE.Vector3(),
    inv = new THREE.Quaternion(),
    swing = new THREE.Quaternion(),
    /* the capsule being tried: two ends and a radius */
    P = new THREE.Vector3(),
    Q = new THREE.Vector3();
  let R = 0,
    /* shares of the limb at P and Q */
    from = 0,
    to = 0;

  function put(i: number, a: THREE.Vector3, b: THREE.Vector3, r: number) {
    const o = i * SIZE;
    world[o] = a.x;
    world[o + 1] = a.y;
    world[o + 2] = a.z;
    world[o + 3] = b.x;
    world[o + 4] = b.y;
    world[o + 5] = b.z;
    world[o + 6] = r;
    world[o + 7] = a.distanceTo(b) / 2 + r;
  }
  /** where a part of the trunk is now */
  function body(part: TrunkPart, at: THREE.Vector3, turn: THREE.Quaternion) {
    const list: readonly Capsule[] = TRUNK[part];
    for (let i = 0; i < list.length; i++) {
      const c = list[i]!;
      p.set(c[0], c[1], c[2]).applyQuaternion(turn).add(at);
      q.set(c[3], c[4], c[5]).applyQuaternion(turn).add(at);
      put(FIRST[part] + i, p, q, c[6]);
    }
  }
  /* the room in front of the eyes, from the head */
  const eyeA = new THREE.Vector3(),
    eyeB = new THREE.Vector3();
  function head(at: THREE.Vector3, turn: THREE.Quaternion) {
    body('head', at, turn);
    eyeA.set(0, 0.08, 0.23).applyQuaternion(turn).add(at);
    eyeB.set(0, 0.08, 0.47).applyQuaternion(turn).add(at);
  }

  /** capsule `k` of a limb as it lies now, into P, Q and R */
  function own(c: Chain, k: number) {
    if (k < c.along.length) {
      const [on, f, t, r] = c.along[k]!,
        a = on ? c.E : c.S,
        b = on ? c.W : c.E;
      P.lerpVectors(a, b, f);
      Q.lerpVectors(a, b, t);
      R = r;
      from = f;
      to = t;
      return on;
    }
    const e = c.end[k - c.along.length]!;
    P.set(e[0], e[1], e[2]).applyQuaternion(c.turn).add(c.W);
    Q.set(e[3], e[4], e[5]).applyQuaternion(c.turn).add(c.W);
    R = e[6];
    return 2;
  }
  const count = (c: Chain) => c.along.length + c.end.length;
  /** `there`: 1 for a limb as it is. One that only begins to be in the way grows into it from nothing */
  function emit(c: Chain, first: number, there: number) {
    for (let k = 0; k < count(c); k++) {
      own(c, k);
      put(first + k, P, Q, there > 0 ? R - (1 - there) * GROWS : GONE);
    }
  }

  /* closest points of the capsule being tried and one in the world. Returns the distance; p, q and `share` are set */
  let stacked = 0,
    share = 0,
    late = false;
  function closest(o: number) {
    const ax = world[o]!,
      ay = world[o + 1]!,
      az = world[o + 2]!,
      ux = Q.x - P.x,
      uy = Q.y - P.y,
      uz = Q.z - P.z,
      vx = world[o + 3]! - ax,
      vy = world[o + 4]! - ay,
      vz = world[o + 5]! - az,
      wx = P.x - ax,
      wy = P.y - ay,
      wz = P.z - az,
      a = ux * ux + uy * uy + uz * uz,
      e = vx * vx + vy * vy + vz * vz,
      f = vx * wx + vy * wy + vz * wz,
      c = ux * wx + uy * wy + uz * wz,
      b = ux * vx + uy * vy + uz * vz;
    let s = 0,
      t = 0;
    if (a <= 1e-9) t = e > 1e-9 ? Math.max(0, Math.min(1, f / e)) : 0;
    else if (e <= 1e-9) s = Math.max(0, Math.min(1, -c / a));
    else {
      const d = a * e - b * b;
      s = d > 1e-9 ? Math.max(0, Math.min(1, (b * f - c * e) / d)) : 0;
      t = (b * s + f) / e;
      if (t < 0) {
        t = 0;
        s = Math.max(0, Math.min(1, -c / a));
      } else if (t > 1) {
        t = 1;
        s = Math.max(0, Math.min(1, (b - c) / a));
      }
    }
    share = s;
    p.set(P.x + ux * s, P.y + uy * s, P.z + uz * s);
    q.set(ax + vx * t, ay + vy * t, az + vz * t);
    return p.distanceTo(q);
  }

  /* move the limb so that the point at `share` of the capsule being tried goes `depth` along n */
  /* the wrist or ankle gives way, as far as it is free to */
  function shift(c: Chain, by: number) {
    const k = by * c.free;
    c.W.x += n.x * k;
    c.W.y += n.y * k * (c.leg ? 1 : smooth(GROUND, 0.3, c.W0.y));
    c.W.z += n.z * k;
  }
  function give(c: Chain, on: number, depth: number) {
    const u = from + (to - from) * share;
    /* the joint alone did not clear it: the hand gives way too */
    if (late && on < 2) shift(c, depth * (on ? 0.6 : Math.min(3, c.S.distanceTo(c.W) / Math.max(0.1, c.a * u))));
    if (on === 2) shift(c, depth);
    else if (on === 0) c.E.addScaledVector(n, depth / Math.max(0.45, u));
    else {
      const e = 1 - u,
        w = u * c.free,
        k = depth / Math.max(0.12, e * e + w * w);
      c.E.addScaledVector(n, e * k);
      shift(c, u * k);
    }
  }

  /* capsule `k` of a limb, to be tried against the world: kept while nothing moves it */
  let on = 0,
    half_ = 0;
  function load(c: Chain, k: number) {
    on = own(c, k);
    half_ = P.distanceTo(Q) / 2;
  }

  /** the loaded capsule against one in the world. `half`: the other gives way as well. Returns how deep it was */
  function contact(c: Chain, k: number, i: number, soft: number, half: number, solid: boolean, apply: boolean) {
    const o = i * SIZE,
      r = world[o + 6]!;
    if (r === GONE) return 0;
    const mx = (P.x + Q.x - world[o]! - world[o + 3]!) / 2,
      my = (P.y + Q.y - world[o + 1]! - world[o + 4]!) / 2,
      mz = (P.z + Q.z - world[o + 2]! - world[o + 5]!) / 2,
      reach = half_ + R + world[o + 7]!;
    if (mx * mx + my * my + mz * mz > reach * reach) return 0;
    const d = closest(o),
      depth = R + r - soft - d;
    if (depth <= 0) return 0;
    if (!apply) return depth;
    if (d > 1e-5) n.subVectors(p, q).divideScalar(d);
    else n.copy(front);
    /* what belongs in front of him does not leave the trunk by the back */
    if (solid) {
      /* and an arm reaching over to the other side goes round in front, not under the chin */
      if (c.cross > 0) n.addScaledVector(front, c.cross * c.front).normalize();
      const back = n.dot(front);
      if (back < 0) {
        n.addScaledVector(front, -back * c.front);
        if (n.lengthSq() < 0.04) n.copy(front);
        n.normalize();
      }
    }
    give(c, on, depth * half);
    load(c, k);
    return depth;
  }

  /** everything the limb must stay out of. Returns the deepest of it */
  function touch(c: Chain, other: Chain, together: number, apply: boolean) {
    /* fists stacked on one line: that arm is not in the way of this one at all */
    let worst = 0;
    const own_ = count(c);
    for (let k = 0; k < own_; k++) {
      load(c, k);
      /* the other limb first, what does not move last, so that has the last word */
      if (c.leg) {
        for (let j = 0; j < PER_LEG; j++) {
          const i = LEGS + (other.s > 0 ? 0 : PER_LEG) + j,
            thighs = on === 0 && j < 2 && k < 2;
          worst = Math.max(worst, contact(c, k, i, thighs ? SOFT_THIGHS : SOFT_LEGS, 0.5, false, apply));
        }
        /* then an arm that carries him, then chest and belly for the knee */
        for (let i = ARMS; i < GAZE; i++) worst = Math.max(worst, contact(c, k, i, SOFT, 1, false, apply));
        if (on === 1)
          for (let i = 0; i < KNEE_TO; i++) worst = Math.max(worst, contact(c, k, i, SOFT_KNEE, 1, true, apply));
      } else {
        for (let j = 0; j < PER_ARM; j++) {
          const i = ARMS + (other.s > 0 ? 0 : PER_ARM) + j,
            hands = on === 2 || j >= other.along.length;
          worst = Math.max(
            worst,
            contact(c, k, i, SOFT_ARMS + (hands ? together * 0.2 : 0) + stacked * 0.4, 0.5, false, apply),
          );
        }
        for (let i = 0; i < ARMS; i++) {
          /* the upper arm grows out of the shoulder: it cannot be kept out of that */
          if (on === 0 && i === SHOULDER) continue;
          /* the upper arm has the least room to give, so it is asked a little earlier against the legs */
          const soft = on === 0 ? (i < TRUNKS ? SOFT_PIT : SOFT / 2) : SOFT;
          worst = Math.max(worst, contact(c, k, i, soft, 1, i < TRUNKS, apply));
        }
        /* only the hand and the wrist go round the eyes */
        if (c.gaze > 0.01 && (on === 2 || k === c.along.length - 1)) {
          put(GAZE, eyeA, eyeB, 0.065 * c.gaze);
          worst = Math.max(worst, contact(c, k, GAZE, 0, 1, false, apply));
        }
      }
    }
    return worst;
  }

  /* back to a limb that can be: the bones keep their length, the joint stays near where the pose put it */
  function fit(c: Chain) {
    const {S, E, W, W0} = c;
    if (c.leg) W.y = Math.max(W.y, Math.min(W0.y, 0.085));
    /* a hand on the ground keeps its height */
    else if (W0.y <= GROUND) W.y = W0.y;
    dir.subVectors(W, S);
    let d = dir.length();
    dir.divideScalar(d || 1);
    d = Math.max(0.2, Math.min(d, (c.a + c.b) * 0.994));
    W.copy(S).addScaledVector(dir, d);
    was.subVectors(W0, S).normalize();
    wish.copy(c.bend0).applyQuaternion(swing.setFromUnitVectors(was, dir));
    wish.addScaledVector(dir, -wish.dot(dir)).normalize();
    perp.subVectors(E, S);
    perp.addScaledVector(dir, -perp.dot(dir));
    if (perp.lengthSq() < 1e-6) perp.copy(wish);
    perp.normalize();
    const turned = Math.acos(Math.max(-1, Math.min(1, perp.dot(wish))));
    if (turned > SWIVEL)
      perp.copy(wish).applyAxisAngle(dir, SWIVEL * Math.sign(was.crossVectors(wish, perp).dot(dir) || 1));
    c.bend.copy(perp);
    const ca = Math.max(-1, Math.min(1, (c.a * c.a + d * d - c.b * c.b) / (2 * c.a * d)));
    E.copy(S)
      .addScaledVector(dir, c.a * ca)
      .addScaledVector(perp, c.a * Math.sqrt(1 - ca * ca));
  }
  /* the wish, plus what has been added, standing in the world */
  function place(c: Chain, at: THREE.Vector3, frame: THREE.Quaternion) {
    c.E.copy(c.offE).applyQuaternion(frame).add(c.atE);
    c.W.copy(c.offW).applyQuaternion(frame).add(c.atW);
    if (c.offE.lengthSq() + c.offW.lengthSq() > 0) fit(c);
    else c.bend.copy(c.bend0);
  }

  /* A side once taken can turn out to be a dead end, a hand caught between knee and shin. If he is still well inside
     himself and starting again from the wish does clearly better, that place is made for instead */
  const triedE = new THREE.Vector3(),
    triedW = new THREE.Vector3();
  function unstick(c: Chain, other: Chain, together: number) {
    /* the other arm is left out: it can give way itself, and must not be gone through */
    emit(other, ARMS + (other.s > 0 ? 0 : PER_ARM), 0);
    const depth = touch(c, other, together, false);
    if (depth < STUCK || c.frozen || c.passing) return;
    triedE.copy(c.E);
    triedW.copy(c.W);
    c.E.copy(c.atE);
    c.W.copy(c.atW);
    c.bend.copy(c.bend0);
    /* while the wish is on the move only a wish that is free by itself is worth going through him for */
    if (c.rest <= 0 && touch(c, other, together, false) > 0) {
      c.E.copy(triedE);
      c.W.copy(triedW);
      return;
    }
    for (let r = 0; r < 24; r++) {
      late = r >= 12;
      if (touch(c, other, together, true) === 0) break;
      fit(c);
    }
    if (touch(c, other, together, false) > depth - STUCK) {
      c.E.copy(triedE);
      c.W.copy(triedW);
      return;
    }
    c.toE.copy(c.E).sub(c.atE).applyQuaternion(inv);
    c.toW.copy(c.W).sub(c.atW).applyQuaternion(inv);
    c.passing = true;
  }

  /** both arms or both legs together. `at` and `frame`: the chest or the hips they hang from */
  function solve(
    pair: readonly [Chain, Chain],
    at: THREE.Vector3,
    frame: THREE.Quaternion,
    together: number,
    dt: number,
  ) {
    const leg = pair[0].leg;
    inv.copy(frame).invert();
    front.set(0, 0, 1).applyQuaternion(frame);
    let steps = 1;
    for (const c of pair) {
      c.E0.copy(c.E);
      c.W0.copy(c.W);
      c.bend0.copy(c.bend);
      p.copy(c.E).sub(at).applyQuaternion(inv);
      q.copy(c.W).sub(at).applyQuaternion(inv);
      c.front = leg ? 1 : smooth(-0.18, -0.02, q.z);
      c.cross = leg ? 0 : smooth(-0.05, 0.25, -c.s * q.x);
      const still = dt <= 0 || !c.known;
      const speed = still ? 0 : Math.max(p.distanceTo(c.wasE), q.distanceTo(c.wasW)) / dt;
      c.rest = !still && speed < STILL ? c.rest + dt : 0;
      /* the two add up to what is seen: a fast limb is corrected gently, or the hand snaps. Legs have to keep ahead of
         each other */
      c.quick = leg ? 16 : Math.max(8, Math.min(QUICK, 17 - speed));
      if (still) {
        c.wasE.copy(p);
        c.wasW.copy(q);
        c.offE.set(0, 0, 0);
        c.offW.set(0, 0, 0);
        c.gaze = 0;
      } else {
        const far = Math.max(p.distanceTo(c.wasE), q.distanceTo(c.wasW));
        steps = Math.max(steps, Math.min(8, Math.max(Math.ceil(far / STEP), Math.ceil(dt * RATE - 1e-6))));
        if (!leg) c.gaze += (smooth(0.25, 0.8, q.distanceTo(c.wasW) / dt) - c.gaze) * (1 - Math.exp(-dt * 10));
      }
      c.oldE.copy(c.offE);
      c.oldW.copy(c.offW);
      /* atE, atW hold the new wish seen from the frame until the steps are done */
      c.atE.copy(p);
      c.atW.copy(q);
    }
    const eased = dt > 0 ? Math.exp((-LET * dt) / steps) : 0;
    /* the wish of this frame and of the last, both seen from the frame */
    const now = pair === arms ? nowArms : nowLegs;
    for (let i = 0; i < 2; i++) {
      now[i * 2]!.copy(pair[i]!.atE);
      now[i * 2 + 1]!.copy(pair[i]!.atW);
    }
    for (let i = 0; i < 2; i++) {
      const c = pair[i]!;
      /* only a wish that is in something is held on to: a free one is always gone back to */
      if (c.rest <= 0 && c.toE.lengthSq() + c.toW.lengthSq() > 0) c.passing = false;
      if (c.rest > CALM) {
        c.E.copy(c.E0);
        c.W.copy(c.W0);
      }
      c.held = c.rest > CALM && touch(c, pair[1 - i]!, together, false) > 0;
      if (c.rest <= FROZEN || !c.held) c.frozen = false;
      else {
        emit(pair[1 - i]!, (leg ? LEGS : ARMS) + (i ? 0 : leg ? PER_LEG : PER_ARM), 1);
        c.atE.copy(c.E0);
        c.atW.copy(c.W0);
        place(c, at, frame);
        const depth = touch(c, pair[1 - i]!, together, false);
        /* held as it is, until something else has moved into it */
        if (!c.frozen) c.deep = depth;
        c.frozen = depth <= c.deep + 0.01 && (depth < STUCK || c.rest > 3 * FROZEN);
        if (depth > c.deep + 0.01) c.rest = CALM;
        c.atE.copy(now[i * 2]!);
        c.atW.copy(now[i * 2 + 1]!);
      }
    }
    for (let k = 1; k <= steps; k++) {
      for (let i = 0; i < 2; i++) {
        const c = pair[i]!;
        c.atE
          .lerpVectors(c.wasE, now[i * 2]!, k / steps)
          .applyQuaternion(frame)
          .add(at);
        c.atW
          .lerpVectors(c.wasW, now[i * 2 + 1]!, k / steps)
          .applyQuaternion(frame)
          .add(at);
        const keep = c.held ? 1 : eased;
        c.offE.multiplyScalar(keep);
        c.offW.multiplyScalar(keep);
        /* a wrist that is being taken hold of is brought back */
        if (c.free < 1) c.offW.clampLength(0, c.free);
        c.E0.copy(c.atE);
        c.W0.copy(c.atW);
        /* a hand kept far from a wish that is free by itself comes round the outside of him, not through */
        const far = c.offW.length();
        if (!leg && keep < 1 && far > 0.08) {
          c.E.copy(c.atE);
          c.W.copy(c.atW);
          if (touch(c, pair[1 - i]!, together, false) === 0) {
            c.offW.x += (1 - keep) * far * c.s;
            c.offW.z += (1 - keep) * far * (c.front - 0.5);
            c.offW.setLength(far);
          }
        }
        place(c, at, frame);
      }
      const rounds = dt > 0 ? (k === steps ? 8 : 4) : 32;
      for (let r = 0; r < rounds; r++) {
        let hit = false;
        late = r >= rounds / 2;
        for (let i = 0; i < 2; i++) {
          const c = pair[i]!,
            other = pair[1 - i]!;
          emit(other, (leg ? LEGS : ARMS) + (i ? 0 : leg ? PER_LEG : PER_ARM), 1);
          if (c.frozen || c.passing) continue;
          /* a planted foot keeps its place and the knee gives way */
          if (touch(c, other, together, true) > 0) {
            fit(c);
            hit = true;
          }
        }
        if (!hit) break;
      }
      for (const c of pair) {
        c.offE.copy(c.E).sub(c.atE).applyQuaternion(inv);
        c.offW.copy(c.W).sub(c.atW).applyQuaternion(inv);
      }
    }
    if (!leg && dt > 0) for (let i = 0; i < 2; i++) unstick(pair[i]!, pair[1 - i]!, together);
    for (let i = 0; i < 2; i++) {
      const c = pair[i]!;
      c.wasE.copy(now[i * 2]!);
      c.wasW.copy(now[i * 2 + 1]!);
      c.known = true;
      if (c.passing) {
        c.offE.copy(c.toE);
        c.offW.copy(c.toW);
        if (c.oldE.distanceTo(c.toE) + c.oldW.distanceTo(c.toW) < 0.002) c.passing = false;
      }
      /* nothing pops: the correction changes at a limited speed */
      if (dt > 0) {
        p.subVectors(c.offE, c.oldE).clampLength(0, c.quick * dt);
        c.offE.addVectors(c.oldE, p);
        p.subVectors(c.offW, c.oldW).clampLength(0, c.quick * dt);
        c.offW.addVectors(c.oldW, p);
      }
      c.E0.copy(c.atE);
      c.W0.copy(c.atW);
      if (c.offE.lengthSq() + c.offW.lengthSq() < 1e-12) {
        c.offE.set(0, 0, 0);
        c.offW.set(0, 0, 0);
      }
      place(c, at, frame);
      unspun(c, frame, dt);
    }
  }
  /** holds the turn of the elbow to a speed. Only for what was moved: a free limb is as the pose has it */
  function unspun(c: Chain, frame: THREE.Quaternion, dt: number) {
    const {S, E, W} = c,
      away = moved(c);
    dir.subVectors(W, S);
    const d = dir.length();
    dir.divideScalar(d || 1);
    if (dt > 0 && (away || c.wasMoved) && c.wasBend.lengthSq() > 0) {
      was.copy(c.wasLine).applyQuaternion(frame);
      perp.copy(c.wasBend).applyQuaternion(frame).applyQuaternion(swing.setFromUnitVectors(was, dir));
      perp.addScaledVector(dir, -perp.dot(dir)).normalize();
      const turn = Math.acos(Math.max(-1, Math.min(1, perp.dot(c.bend))));
      if (turn > SPIN * dt) {
        perp.applyAxisAngle(dir, SPIN * dt * Math.sign(wish.crossVectors(perp, c.bend).dot(dir) || 1));
        c.bend.copy(perp);
        const ca = Math.max(-1, Math.min(1, (c.a * c.a + d * d - c.b * c.b) / (2 * c.a * d)));
        E.copy(S)
          .addScaledVector(dir, c.a * ca)
          .addScaledVector(perp, c.a * Math.sqrt(1 - ca * ca));
        c.offE.subVectors(E, c.atE).applyQuaternion(inv);
      }
    }
    c.wasMoved = away;
    c.wasLine.copy(dir).applyQuaternion(inv);
    c.wasBend.copy(c.bend).applyQuaternion(inv);
  }
  const nowArms = [0, 1, 2, 3].map(() => new THREE.Vector3()),
    nowLegs = [0, 1, 2, 3].map(() => new THREE.Vector3());
  /** true if the limb is somewhere else than the pose asked */
  const moved = (c: Chain) => c.offE.lengthSq() + c.offW.lengthSq() > 0;

  /** how far in metres the upper arm or forearm, as the pose has them, are in the neck and head, and in `out` which
      way the head would give: level, and the shorter the more the arm is over it rather than beside */
  const wishE = new THREE.Vector3(),
    wishW = new THREE.Vector3();
  function intoHead(c: Chain, frame: THREE.Quaternion, out: THREE.Vector3) {
    /* the arm as it was last left, more than the pose's: that is the one the head has to make room for */
    wishE.copy(c.E);
    wishW.copy(c.W);
    c.E.add(out.copy(c.offE).applyQuaternion(frame));
    c.W.add(out.copy(c.offW).applyQuaternion(frame));
    let deep = 0;
    out.set(0, 0, 0);
    for (let k = 0; k < c.along.length; k++) {
      load(c, k);
      for (let i = FIRST.neck; i < TRUNKS; i++) {
        const d = contact(c, k, i, SOFT, 1, false, false);
        if (d <= deep) continue;
        deep = d;
        out.subVectors(q, p);
        const far = out.length();
        out.setY(0).divideScalar(far || 1);
      }
    }
    c.E.copy(wishE);
    c.W.copy(wishW);
    return deep;
  }

  return {
    intoHead,
    arms,
    legs,
    body,
    head,
    moved,
    solveLegs(at: THREE.Vector3, hips: THREE.Quaternion, dt: number) {
      stacked = 0;
      solve(legs, at, hips, 0, dt);
      emit(legs[0], LEGS, 1);
      emit(legs[1], LEGS + PER_LEG, 1);
    },
    /** `together`: 1 when his hands are meant to meet. `carries`: 1 for an arm the legs must go round */
    /** `line`: 1 when both fists hold one line, one above the other */
    solveArms(
      at: THREE.Vector3,
      chest: THREE.Quaternion,
      together: number,
      carries: readonly [number, number],
      line: number,
      dt: number,
    ) {
      stacked = line;
      solve(arms, at, chest, together, dt);
      emit(arms[0], ARMS, carries[0]);
      emit(arms[1], ARMS + PER_ARM, carries[1]);
    },
    forget() {
      for (const c of [...arms, ...legs]) c.known = false;
    },
  };
}
