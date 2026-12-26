import {describe, expect, it} from 'vitest';
import {springs, track} from '../motion';
import type {Pose} from '../poses';
import {ACTS} from './acts';
import {plankAt, pushUps, reps, UP_AGAIN} from './exercise';
import {ARM, LEG, reaches} from './fk';

/** how far a joint is folded, in degrees, for two bones and the distance between their ends */
const fold = (d: number, a: number, b: number) =>
  180 - (Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - d * d) / (2 * a * b)))) * 180) / Math.PI;

/** the push-ups as the body goes through them: the curve through the keys, then every joint on its spring */
function through(from: number, to: number) {
  const curve = track(pushUps.keys),
    joints = springs(),
    goal = {} as Pose,
    out = {} as Pose,
    seen: Pose[] = [];
  curve(0, goal);
  joints.reset(goal);
  for (let t = 0; t < to; t += 1 / 60) {
    curve(t, goal);
    joints.update(goal, 1 / 60, 1, true, out);
    if (t >= from) seen.push(structuredClone(out));
  }
  return seen;
}

describe('push-ups', () => {
  const down = through(reps[0].from, UP_AGAIN);

  it('keeps hands and feet on their spots', () => {
    const still = plankAt(0);
    for (const p of down)
      for (const k of ['lh', 'rh', 'lf', 'rf'] as const)
        p[k].forEach((n, i) => expect(Math.abs(n - still[k][i]), k).toBeLessThan(0.01));
  });

  it('never asks more of an arm or a leg than it has, so nothing floats', () => {
    for (const p of down) {
      const r = reaches(p);
      for (const k of ['lh', 'rh'] as const) expect(r[k]).toBeLessThan(ARM);
      for (const k of ['lf', 'rf'] as const) expect(r[k]).toBeLessThan(LEG);
    }
  });

  it('keeps elbows and knees inside their limits', () => {
    for (const p of down) {
      const r = reaches(p),
        elbow = fold(r.lh, 0.33, 0.31),
        knee = fold(r.lf, 0.49, 0.48);
      expect(elbow).toBeGreaterThan(10);
      expect(elbow).toBeLessThan(135);
      expect(knee).toBeLessThan(30);
    }
  });

  it('goes all the way down and all the way up', () => {
    const folds = down.map(p => fold(reaches(p).lh, 0.33, 0.31));
    expect(Math.min(...folds)).toBeLessThan(30);
    expect(Math.max(...folds)).toBeGreaterThan(105);
  });
});

describe('hands on the floor', () => {
  it('can really reach it, in every act done standing', () => {
    for (const [name, act] of Object.entries(ACTS)) {
      if (act.stance !== 'stand') continue;
      for (const [t, p] of act.keys)
        for (const k of ['lh', 'rh'] as const)
          if (p[k][1] < 0.2) expect(reaches(p)[k], `${name} ${t}`).toBeLessThan(ARM);
    }
  });
});
