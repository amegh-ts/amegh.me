/* For the collision tests: the real model's joints, a ruler for how deep parts of him are in each other, and the runs
   he is put through. The ruler reads the bones as drawn and knows nothing of how the solver got them there */
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import type {Holds} from '@/engine/core/types';
import type {Kit} from '@/engine/hero/suit';
import {V} from '@/engine/lib/math';
import type {Act} from './idle/act';
import {ACTS} from './idle/acts';
import {springs, track} from './motion';
import {MIRRORED, mix} from './poseBlend';
import {POSES, type Pose} from './poses';
import {ARM, L, LEG, TRUNK, type Capsule} from './shapes';
import type {makeRunner} from './skeleton';

const bin = readFileSync(fileURLToPath(new URL('../../assets/hero.bin', import.meta.url)));
export const real = JSON.parse(bin.toString('utf8', 4, 4 + bin.readUInt32LE(0))) as Kit;
export type Rig = ReturnType<typeof makeRunner>;
export const holds = (): Holds => ({L: {w: 0, dir: V(0, 1, 0), sign: 0}, R: {w: 0, dir: V(0, 1, 0), sign: 0}});
const look = {x: 0, y: 0};

type Part = {bone: string; a: THREE.Vector3; b: THREE.Vector3; r: number; name: string; side: string; kind: string};
function list() {
  const out: Part[] = [];
  const add = (bone: string, c: Capsule, kind: string, name: string, side = '', s = 1) =>
    out.push({bone, a: V(c[0] * s, c[1], c[2]), b: V(c[3] * s, c[4], c[5]), r: c[6], name, side, kind});
  for (const [name, bone] of [
    ['chest', 'chest'],
    ['belly', 'spine'],
    ['hips', 'hips'],
    ['neck', 'neck'],
    ['head', 'head'],
  ] as const)
    TRUNK[name].forEach((c, i) => add(bone, c, 'trunk', name === 'chest' && i === 3 ? 'shoulders' : name));
  for (const [e, s] of [
    ['L', 1],
    ['R', -1],
  ] as const) {
    for (const [on, f, t, r] of ARM.along) {
      const len = on ? L.fa : L.ua;
      add((on ? 'fore' : 'up') + e, [0, -f * len, 0, 0, -t * len, 0, r], 'arm', on ? 'fore' : 'upper', e);
    }
    for (const c of ARM.end) add('hand' + e, c, 'arm', 'hand', e, s);
    for (const [on, f, t, r] of LEG.along) {
      const len = on ? L.sh : L.th;
      add((on ? 'shin' : 'th') + e, [0, -f * len, 0, 0, -t * len, 0, r], 'leg', on ? 'shin' : 'thigh', e);
    }
    for (const c of LEG.end) add('foot' + e, c, 'leg', 'foot', e, s);
  }
  return out;
}
const PARTS = list();
/* what may press further into what than 1.5 cm, and why */
export const CONTACTS: Record<string, [number, string]> = {
  'upper-chest': [0.04, 'the armpit: an arm hanging by the chest is this far into it'],
};
export const LIMIT = 0.015;
/* the pairs that are looked at. Not: the upper arm and the shoulder it grows out of, thighs folded against the belly
   and hips they grow out of */
const PAIRS: [Part, Part, string][] = [];
for (const x of PARTS)
  for (const y of PARTS) {
    if (x.kind === 'arm') {
      if (y.kind === 'arm' && !(x.side === 'L' && y.side === 'R')) continue;
      if (x.name === 'upper' && y.name === 'shoulders') continue;
    } else if (x.kind === 'leg') {
      if (y.kind === 'leg' && !(x.side === 'L' && y.side === 'R')) continue;
      if (y.kind === 'arm') continue;
      if (y.kind === 'trunk' && !(x.name === 'shin' && ['chest', 'belly', 'shoulders'].includes(y.name))) continue;
    } else continue;
    PAIRS.push([x, y, `${x.name}-${y.name === 'shoulders' ? 'chest' : y.name}`]);
  }

const A = PARTS.map(() => new THREE.Vector3()),
  B = PARTS.map(() => new THREE.Vector3()),
  index = new Map(PARTS.map((p, i) => [p, i])),
  d1 = V(),
  d2 = V(),
  w = V(),
  p = V(),
  q = V(),
  clamp = (x: number) => Math.max(0, Math.min(1, x));
function apart(a0: THREE.Vector3, a1: THREE.Vector3, b0: THREE.Vector3, b1: THREE.Vector3) {
  d1.subVectors(a1, a0);
  d2.subVectors(b1, b0);
  w.subVectors(a0, b0);
  const a = d1.lengthSq(),
    e = d2.lengthSq(),
    f = d2.dot(w),
    c = d1.dot(w),
    b = d1.dot(d2),
    den = a * e - b * b;
  let s = den > 1e-9 ? clamp((b * f - c * e) / den) : 0,
    t = e > 1e-9 ? (b * s + f) / e : 0;
  if (t < 0) {
    t = 0;
    s = clamp(-c / (a || 1));
  } else if (t > 1) {
    t = 1;
    s = clamp((b - c) / (a || 1));
  }
  return p.copy(a0).addScaledVector(d1, s).distanceTo(q.copy(b0).addScaledVector(d2, t));
}
/** how deep the deepest of each kind of pair is, in metres. `skip`: names not to look at */
export function depths(rig: Rig) {
  rig.root.updateMatrixWorld(true);
  PARTS.forEach((c, i) => {
    const m = rig.bones[c.bone]!.matrixWorld;
    A[i]!.copy(c.a).applyMatrix4(m);
    B[i]!.copy(c.b).applyMatrix4(m);
  });
  const worst: Record<string, number> = {};
  for (const [x, y, name] of PAIRS) {
    const i = index.get(x)!,
      j = index.get(y)!,
      deep = x.r + y.r - apart(A[i]!, B[i]!, A[j]!, B[j]!);
    if (deep > (worst[name] ?? 0)) worst[name] = deep;
  }
  return worst;
}
/* palms together, or both fists on one thread: the hands are meant to meet */
const MEET = ['hand-hand', 'hand-fore', 'fore-hand', 'fore-fore'];
export const tooDeep = (worst: Record<string, number>, meet = false) =>
  Object.entries(worst).filter(([name, v]) => v > (CONTACTS[name]?.[0] ?? LIMIT) && !(meet && MEET.includes(name)));
export const meets = (P: Pose) => P.palms > 0.2 || P.clasp * P.claspL > 0.5;

/** one run: `frame` is called for each drawn frame after the pose has been given to the rig */
export type Run = {name: string; go(rig: Rig, frame: (meet?: boolean) => void): void};
const SET = Object.entries({...POSES}) as [string, Pose][];
const snap = (rig: Rig, P: Pose, hold = holds()) => rig.pose(P, 0, look, hold, 0, 0);

export const still: Run[] = [
  ...SET,
  ...Object.entries(MIRRORED).map(([n, P]) => [n + ' mirrored', P] as [string, Pose]),
].map(([name, P]) => ({
  name,
  go(rig, frame) {
    snap(rig, P);
    frame(meets(P));
  },
}));

/** changes of pose, both eased over 0.4 s and at once, at the two frame rates */
export const changes: Run[] = SET.flatMap(([a, from], i) =>
  [SET[(i * 7 + 3) % SET.length]!, SET[(i * 13 + 11) % SET.length]!].flatMap(([b, to], k) =>
    [60, 25].map(fps => {
      const eased = (i + k) % 2 === 0;
      return {
        name: `${a} to ${b} ${fps} fps${eased ? '' : ' at once'}`,
        go(rig: Rig, frame: (meet?: boolean) => void) {
          const out = {} as Pose;
          snap(rig, from);
          for (let f = 1; f <= fps * 0.8; f++) {
            const P = eased ? mix(from, to, Math.min(1, f / (fps * 0.4)), out) : to;
            rig.pose(P, 0, look, holds(), 0, 1 / fps);
            frame(meets(P));
          }
        },
      };
    }),
  ),
);

const HOME = {stand: POSES.stand, seat: POSES.sit, hang: POSES.hangReach, cling: POSES.cling};
/** every small thing he does by himself, sprung as on the site */
export const acts: Run[] = (Object.entries(ACTS) as [string, Act][]).map(([name, act]) => ({
  name,
  go(rig, frame) {
    const home = HOME[act.stance],
      keys = track(act.keys.map(([at, P]) => [at, P])),
      joints = springs(),
      now = {} as Pose,
      want = {} as Pose,
      out = {} as Pose,
      fade = act.fade ?? 0.75,
      dt = 1 / 60;
    snap(rig, home);
    joints.reset(home);
    for (let t = dt; t < act.length + fade; t += dt) {
      const at = Math.min(t, act.length),
        k = clamp(t / fade) * (1 - clamp((t - act.length) / fade)),
        hold = holds();
      keys(at, now);
      act.live?.(now, at);
      mix(home, now, k * k * (3 - 2 * k), want);
      hold.L.sign = act.sign?.(at).L ?? 0;
      hold.R.sign = act.sign?.(at).R ?? 0;
      rig.pose(joints.update(want, dt, 1, false, out), t, look, hold, 1, dt);
      frame(meets(want));
    }
  },
}));

/** either hand pointing 24 ways from where he sits and clings */
export const points: Run[] = (['cling', 'clingB', 'sit', 'perch'] as const).flatMap(pose =>
  (['L', 'R'] as const).flatMap(arm =>
    Array.from({length: 24}, (_, i) => {
      const a = ((i % 8) / 8) * Math.PI * 2,
        up = [-0.6, 0, 0.65][Math.floor(i / 8)]!;
      return {
        name: `${pose} ${arm} points ${i}`,
        go(rig: Rig, frame: (meet?: boolean) => void) {
          const P = POSES[pose],
            hold = holds(),
            h = hold[arm];
          h.dir.set(Math.sin(a) * Math.cos(up), Math.sin(up), Math.cos(a) * Math.cos(up));
          Object.assign(h, {sign: 1, free: true, reach: 0.61});
          snap(rig, P);
          for (let f = 1; f <= 60; f++) {
            h.w = Math.min(1, f / 18);
            rig.pose(P, 0, look, hold, 0, 1 / 60);
            frame();
          }
        },
      };
    }),
  ),
);
