import {describe, expect, it, vi} from 'vitest';
import * as THREE from 'three';
import {V} from '@/engine/lib/math';
import {acts, changes, depths, holds, LIMIT, points, real, still, tooDeep, type Rig, type Run} from './collide.kit';
import {ACTS} from './idle/acts';
import {ARM, LEG, reaches} from './idle/fk';
import {mix} from './poseBlend';
import {POSES, type Pose} from './poses';
import {makeRunner} from './skeleton';

vi.mock('@/engine/hero/suit', () => ({dress: () => ({mood: null})}));

/* Contacts over the general limit that are left as they are, on top of those in collide.kit.ts. Centimetres over 100 */
const IN_ACT: Record<string, Record<string, number>> = {
  /* one arm drawn across the chest and held there with the other: that is the stretch. Changing over to the other arm,
     the two forearms pass through each other for a frame or two, and the shoulder brushes his jaw */
  stretch: {'upper-chest': 0.065, 'fore-fore': 0.09, 'fore-hand': 0.085, 'upper-head': 0.039, 'hand-upper': 0.032},
  /* legs crossed, the feet lie on each other */
  meditate: {'foot-foot': 0.048},
};
/* while an arm is on the move it may graze this deep */
const MOVING = 0.025;
/* pointing across himself or up past his ear: only the upper arm, which the shoulder holds where it is */
const POINTING: Record<string, number> = {
  'upper-chest': 0.055,
  'upper-head': 0.035,
  'upper-neck': 0.036,
  'fore-head': 0.027,
};

const look = {x: 0, y: 0};
const beyond = (rig: Rig, meet: boolean | undefined, allow: Record<string, number>, floor = LIMIT) =>
  tooDeep(depths(rig), meet).filter(([name, v]) => v > Math.max(floor, allow[name] ?? 0));
const show = (run: Run, list: [string, number][]) =>
  list.map(([name, v]) => `${run.name}: ${name} ${(v * 100).toFixed(1)}`);
/** what is too deep at the end of a run, and how many frames had anything too deep */
function through(runs: Run[], allow: (run: Run) => Record<string, number> = () => ({}), floor = LIMIT) {
  const ends: string[] = [],
    moving: string[] = [];
  let frames = 0,
    deep = 0;
  for (const run of runs) {
    const rig = makeRunner(real),
      may = allow(run);
    let last: [string, number][] = [],
      worst: [string, number][] = [];
    run.go(rig, meet => {
      frames++;
      last = beyond(rig, meet, may);
      if (!last.length) return;
      deep++;
      if (floor > LIMIT) worst.push(...beyond(rig, meet, may, floor));
    });
    ends.push(...show(run, last));
    moving.push(...show(run, worst));
  }
  return {ends, moving, share: deep / frames};
}

describe('no limb goes through him', () => {
  it('in any pose or its mirror image', () => {
    expect(through(still).ends).toEqual([]);
  });
  it('after a change of pose, and hardly ever on the way', () => {
    const {ends, share} = through(changes);
    expect(ends).toEqual([]);
    /* a jump from one pose to another moves the legs faster than the arms can get out of their way */
    expect(share).toBeLessThan(0.02);
  }, 30_000);
  it('in anything he does by himself', () => {
    const {ends, moving} = through(acts, run => IN_ACT[run.name] ?? {}, MOVING);
    expect(ends).toEqual([]);
    expect(moving).toEqual([]);
  }, 30_000);
  it('where either hand ends up pointing', () => {
    expect(through(points, () => POINTING).ends).toEqual([]);
  }, 30_000);
});

const drive = (rig: Rig, P: Pose, dt: number, hold = holds()) => rig.pose(P, 0, look, hold, 0, dt);
const joints = (rig: Rig) => {
  rig.root.updateMatrixWorld(true);
  return ['handL', 'handR', 'foreL', 'foreR', 'footL', 'footR', 'shinL', 'shinR'].map(n =>
    rig.bones[n]!.getWorldPosition(V()),
  );
};
const limbs = (rig: Rig) => [...rig.solid.arms, ...rig.solid.legs];
/* a few places where something has to give */
const crowded = ['crouch', 'tuck', 'ledgeB', 'sit', 'toss', 'yank'] as const;
function pointing(pose: Pose, arm: 'L' | 'R', x: number, y: number, z: number) {
  const hold = holds();
  Object.assign(hold[arm], {w: 1, sign: 1, free: true, reach: 0.58});
  hold[arm].dir.set(x, y, z).normalize();
  return {pose, hold};
}
const across = [
  pointing(POSES.sit, 'R', 1, -0.6, 0),
  pointing(POSES.cling, 'L', -1, 0, 0),
  pointing(POSES.perch, 'R', 1, 0, 0),
];

describe('the way it gets there', () => {
  it('lies still once the wish is still', () => {
    const wishes = [...crowded.map(n => ({pose: POSES[n] as Pose, hold: holds()})), ...across];
    for (const fps of [60, 25])
      for (const {pose, hold} of wishes) {
        const rig = makeRunner(real);
        drive(rig, POSES.stand, 0);
        for (let i = 0; i < fps * 2; i++) drive(rig, pose, 1 / fps, hold);
        let was = joints(rig);
        for (let i = 0; i < fps / 2; i++) {
          drive(rig, pose, 1 / fps, hold);
          const now = joints(rig);
          now.forEach((p, k) => expect(p.distanceTo(was[k]!)).toBeLessThan(1e-4));
          was = now;
        }
      }
  });
  it('corrects no faster than 12 metres a second, 36 for a leg', () => {
    for (const fps of [60, 25])
      for (const a of crowded)
        for (const b of crowded) {
          const rig = makeRunner(real),
            out = {} as Pose;
          drive(rig, POSES[a], 0);
          const was = limbs(rig).map(c => [c.offE.clone(), c.offW.clone()]);
          for (let i = 1; i <= fps * 0.6; i++) {
            drive(rig, mix(POSES[a], POSES[b], Math.min(1, i / (fps * 0.3)), out), 1 / fps);
            limbs(rig).forEach((c, k) => {
              /* a hold or a planted foot takes its place back at once */
              if (c.free >= 1) {
                expect(c.offE.distanceTo(was[k]![0]!)).toBeLessThan((c.leg ? 36 : 12) / fps + 1e-6);
                expect(c.offW.distanceTo(was[k]![1]!)).toBeLessThan((c.leg ? 36 : 12) / fps + 1e-6);
              }
              was[k] = [c.offE.clone(), c.offW.clone()];
            });
          }
        }
  }, 30_000);
  it('turns an elbow or knee it has moved no faster than 28 radians a second', () => {
    for (const fps of [60, 25])
      for (const a of crowded)
        for (const b of crowded) {
          const rig = makeRunner(real);
          drive(rig, POSES[a], 0);
          drive(rig, POSES[a], 1 / fps);
          for (let i = 0; i < fps * 0.4; i++) {
            const was = limbs(rig).map(c => [c.wasBend.clone(), c.wasLine.clone(), c.wasMoved] as const);
            drive(rig, POSES[b], 1 / fps);
            limbs(rig).forEach((c, k) => {
              const [bend, line, moved] = was[k]!;
              if (!moved && !c.wasMoved) return;
              const over = new THREE.Quaternion().setFromUnitVectors(line, c.wasLine);
              expect(bend.applyQuaternion(over).angleTo(c.wasBend)).toBeLessThan(28 / fps + 1e-3);
            });
          }
        }
  });
  it('always reaches a wish that is free', () => {
    for (const fps of [60, 25])
      for (const run of points.filter((_, i) => i % 3 === 0))
        for (const home of [POSES.stand, POSES.salute]) {
          const rig = makeRunner(real),
            fresh = makeRunner(real);
          run.go(rig, () => {});
          for (let i = 0; i < fps * 1.5; i++) drive(rig, home, 1 / fps);
          drive(fresh, home, 0);
          const want = joints(fresh);
          joints(rig)
            .slice(0, 4)
            .forEach((p, k) => expect(p.distanceTo(want[k]!), `${run.name} ${fps}`).toBeLessThan(0.003));
        }
  }, 30_000);
  it('leaves a free pose exactly as it was', () => {
    let free = 0;
    for (const run of still) {
      const rig = makeRunner(real),
        plain = makeRunner(real);
      plain.solid.solveArms = plain.solid.solveLegs = () => {};
      run.go(rig, () => {});
      run.go(plain, () => {});
      if (limbs(rig).some(c => rig.solid.moved(c))) continue;
      free++;
      for (const [name, bone] of Object.entries(rig.bones))
        expect(bone.quaternion.angleTo(plain.bones[name]!.quaternion), `${run.name} ${name}`).toBeLessThan(1e-6);
    }
    expect(free).toBeGreaterThan(70);
  });
  it('comes out free, and nearly always in the same place, at 60 and 25 frames a second', () => {
    const apart: string[] = [];
    for (const a of crowded)
      for (const b of crowded) {
        const [quick, slow] = [60, 25].map(fps => {
          const rig = makeRunner(real),
            out = {} as Pose;
          drive(rig, POSES[a], 0);
          for (let i = 1; i <= fps * 2; i++)
            drive(rig, mix(POSES[a], POSES[b], Math.min(1, i / (fps * 0.4)), out), 1 / fps);
          expect(beyond(rig, false, {}), `${a} to ${b} ${fps}`).toEqual([]);
          return joints(rig);
        });
        if (quick!.some((p, k) => p.distanceTo(slow![k]!) > 0.07)) apart.push(`${a} to ${b}`);
      }
    /* a knee can be passed on either side, and both are free: which one is taken hangs on the steps on the way */
    expect(apart.length).toBeLessThanOrEqual(1);
  });
  it('leaves a wrist that carries him on its line', () => {
    for (const {pose, hold} of across)
      for (const fps of [60, 25]) {
        const rig = makeRunner(real),
          plain = makeRunner(real),
          held = holds();
        plain.solid.solveArms = () => {};
        for (const s of ['L', 'R'] as const) Object.assign(held[s], hold[s], {free: false});
        for (const r of [rig, plain]) {
          drive(r, pose, 0);
          for (let i = 0; i < fps; i++) drive(r, pose, 1 / fps, held);
        }
        for (const [k, s] of [
          [0, 'L'],
          [1, 'R'],
        ] as const)
          if (held[s].w) expect(joints(rig)[k]!.distanceTo(joints(plain)[k]!)).toBeLessThan(0.002);
      }
  });
  it('takes a leg wanted elsewhere at once there within a fifth of a second, without a jump', () => {
    const forward = {...POSES.stand, lf: [0.23, 0.9, 0.75], rf: [-0.2, 0.9, 0.75]} as Pose;
    for (const fps of [60, 120]) {
      const rig = makeRunner(real),
        ankle = (s: string) => {
          rig.root.updateMatrixWorld(true);
          return rig.bones['foot' + s]!.getWorldPosition(new THREE.Vector3());
        };
      drive(rig, forward, 0);
      const there = [ankle('L'), ankle('R')];
      drive(rig, POSES.stand, 0);
      let was = [ankle('L'), ankle('R')],
        step = [0, 0];
      for (let t = 0; t < 0.2; t += 1 / fps) {
        drive(rig, forward, 1 / fps);
        const now = [ankle('L'), ankle('R')],
          next = now.map((p, i) => p.distanceTo(was[i]!));
        /* it picks up speed: what it did not do in the last picture it does not do in this one */
        next.forEach((d, i) => expect(d - step[i]!).toBeLessThan(11 / fps));
        was = now;
        step = next;
      }
      was.forEach((p, i) => expect(p.distanceTo(there[i]!)).toBeLessThan(0.06));
    }
  });
});

describe('stuck to the web behind him', () => {
  it('has both soles flat on it, knees out to the sides and in front of the ankles', () => {
    for (const name of ['cling', 'clingB'] as const) {
      const rig = makeRunner(real);
      drive(rig, POSES[name], 0);
      rig.root.updateMatrixWorld(true);
      for (const [side, s] of [
        ['L', 1],
        ['R', -1],
      ] as const) {
        const at = (bone: string) => rig.bones[bone + side]!.getWorldPosition(V()),
          foot = rig.bones['foot' + side]!,
          up = V(0, 1, 0).applyQuaternion(foot.getWorldQuaternion(new THREE.Quaternion())),
          bent = new THREE.Euler().setFromQuaternion(foot.quaternion, 'YXZ'),
          who = `${name} ${side}`;
        expect(up.angleTo(V(0, 0, 1)) / THREE.MathUtils.DEG2RAD, who).toBeLessThan(25);
        expect((at('shin').x - at('th').x) * s, who).toBeGreaterThan(0.25);
        expect(at('shin').z, who).toBeGreaterThan(at('foot').z);
        for (const [turned, least, most] of [
          [bent.x, -0.95, 1.05],
          [bent.y, -0.65, 0.65],
          [bent.z, -0.4, 0.4],
        ]) {
          expect(turned, who).toBeGreaterThan(least! - 1e-6);
          expect(turned, who).toBeLessThan(most! + 1e-6);
        }
      }
    }
  });
  it('can reach every place he crawls through', () => {
    for (const [name, P] of ACTS.crawl.keys) {
      const far = reaches(P);
      for (const k of ['lh', 'rh'] as const) expect(far[k], `${name} ${k}`).toBeLessThan(ARM);
      for (const k of ['lf', 'rf'] as const) expect(far[k], `${name} ${k}`).toBeLessThan(LEG);
    }
  });
});
