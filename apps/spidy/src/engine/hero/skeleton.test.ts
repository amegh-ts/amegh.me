import {describe, expect, it, vi} from 'vitest';
import * as THREE from 'three';
import type {Kit} from '@/engine/hero/suit';
import {V} from '@/engine/lib/math';
import {MIRRORED, mix} from './poseBlend';
import {POSES, type Pose} from './poses';
import {makeRunner} from './skeleton';

/* the body it wears needs a GPU and a model file: the joints alone are under test */
vi.mock('@/engine/hero/suit', () => ({dress: () => ({mood: null})}));

const sides = ['L', 'R'] as const;
const names = ['hips', 'spine', 'chest', 'neck', 'head', 'hair'].concat(
  sides.flatMap(e =>
    ['up', 'delt', 'upS', 'fore', 'tw', 'hand', 't1', 't2', 't3', 'th', 'butt', 'shin', 'foot']
      .concat([0, 1, 2, 3].flatMap(i => [0, 1, 2].map(j => `f${i}${j}`)))
      .map(n => n + e),
  ),
);
const kit = {rest: Object.fromEntries(names.map(n => [n, [0, 0.01, 0.02]]))} as unknown as Kit;
const hold = {L: {w: 0, dir: V(0, 1, 0), sign: 0}, R: {w: 0, dir: V(0, 1, 0), sign: 0}};
const look = {x: 0, y: 0};
type Rig = ReturnType<typeof makeRunner>;
const drive = (rig: Rig, P: Pose, dt: number) => rig.pose(P, 0, look, hold, 0, dt);
const snapped = (P: Pose) => {
  const rig = makeRunner(kit);
  drive(rig, P, 0);
  return rig;
};
const bone = (rig: Rig, name: string) => rig.bones[name]!.quaternion;
/* the half twist as drawn, seen from the upper arm */
const share = (rig: Rig, s: string) => {
  const q = bone(rig, 'up' + s)
    .clone()
    .invert()
    .multiply(bone(rig, 'upS' + s));
  return Math.atan2(Math.sin(2 * Math.atan2(q.y, q.w)), Math.cos(2 * Math.atan2(q.y, q.w)));
};
function expectAsFresh(rig: Rig, P: Pose, what: string) {
  const fresh = snapped(P);
  for (const s of sides)
    for (const part of ['upS', 'tw'])
      expect(bone(rig, part + s).angleTo(bone(fresh, part + s)), `${what} ${part}${s}`).toBeLessThan(0.05);
}
/* take the pose over 0.4 s and hold it to 0.6 s after that */
function move(rig: Rig, from: Pose, to: Pose, fps: number, each?: () => void) {
  const out = {} as Pose;
  for (let i = 1; i <= fps; i++) {
    drive(rig, mix(from, to, Math.min(1, i / (fps * 0.4)), out), 1 / fps);
    each?.();
  }
}

const circles = {
  over: [
    [0.22, 1.85, 0],
    [0.4, 0, 0],
    [0, 0, 0.4],
  ],
  behind: [
    [0.3, 1.5, -0.3],
    [0.4, 0, 0],
    [0, 0.45, 0],
  ],
  inward: [
    [-0.2, 1.5, 0],
    [0, 0.35, 0],
    [0, 0, 0.35],
  ],
  tilted: [
    [0.1, 1.75, -0.15],
    [0.4, 0.2, 0],
    [0, 0.2, 0.4],
  ],
};
const ends = ['string', 'salute', 'shoot', 'glide', 'catch', 'stand'] as const;

describe('the twist shared down an arm', () => {
  it.each(Object.entries(circles))(
    'unwinds after ten turns of the hands: %s',
    (name, [c, u, w]) => {
      for (const way of [1, -1])
        for (const fps of [60, 25])
          for (const end of ends) {
            const rig = snapped(POSES.stand);
            let last = POSES.stand as Pose;
            for (let i = 0; i <= fps * 20; i++) {
              const a = (way * i * Math.PI) / fps,
                [x, y, z] = [0, 1, 2].map(k => c![k]! + u![k]! * Math.cos(a) + w![k]! * Math.sin(a));
              last = {...POSES.stand, lh: [x!, y!, z!], rh: [-x!, y!, z!]};
              drive(rig, last, 1 / fps);
            }
            for (let i = 0; i < fps * 0.6; i++) drive(rig, POSES[end], 1 / fps);
            expectAsFresh(rig, POSES[end], `${name} ${way} ${fps} ${end}`);
          }
    },
    30_000,
  );
  it('does not stay wound after one quick change of pose', () => {
    for (const set of [POSES, MIRRORED]) {
      const rig = snapped(set.coil);
      move(rig, set.coil, set.toss, 25);
      expectAsFresh(rig, set.toss, 'coil to toss');
    }
  });
  it('turns no faster than the arm asks of it in ordinary changes of pose', () => {
    const some = ['stand', 'string', 'salute', 'shoot', 'glide', 'catch'] as const;
    for (const fps of [60, 25])
      for (const a of some)
        for (const b of some) {
          const rig = snapped(POSES[a]),
            was = sides.map(s => share(rig, s));
          move(rig, POSES[a], POSES[b], fps, () =>
            sides.forEach((s, i) => {
              const now = share(rig, s);
              expect(Math.abs(now - was[i]!), `${a} to ${b} ${s}`).toBeLessThan(12 / fps);
              was[i] = now;
            }),
          );
        }
  });
  it('is half the twist of the upper arm, to the last figure, in every pose', () => {
    const down = V(0, -1, 0),
      up = V(0, 1, 0);
    for (const [name, P] of [...Object.entries(POSES), ...Object.entries(MIRRORED)]) {
      const rig = snapped(P);
      for (const s of sides) {
        const side = V(s === 'L' ? 1 : -1, 0, 0),
          arm = bone(rig, 'up' + s),
          swing = new THREE.Quaternion()
            .setFromUnitVectors(side, down.clone().applyQuaternion(arm))
            .multiply(new THREE.Quaternion().setFromUnitVectors(down, side)),
          q = swing.clone().invert().multiply(arm),
          twist = 2 * Math.atan2(q.y, q.w),
          half = Math.atan2(Math.sin(twist), Math.cos(twist)) / 2;
        const want = swing.multiply(new THREE.Quaternion().setFromAxisAngle(up, half));
        expect(1 - Math.abs(want.dot(bone(rig, 'upS' + s))), name + s).toBeLessThan(1e-12);
      }
    }
  });
});
