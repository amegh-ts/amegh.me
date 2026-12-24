import {expect, it} from 'vitest';
import {mirror, mix} from './poseBlend';
import {POSES} from './poses';

it('gives the first pose at 0 and the second at 1', () => {
  expect(mix(POSES.leap, POSES.tuck, 0).lh).toEqual(POSES.leap.lh);
  mix(POSES.leap, POSES.tuck, 1).lf.forEach((v, i) => expect(v).toBeCloseTo(POSES.tuck.lf[i]));
});
it('leaves the poses it reads alone', () => {
  const before = structuredClone(POSES.leap);
  const out = mix(POSES.leap, POSES.tuck, 0.5);
  out.lh[0] = 99;
  expect(POSES.leap).toEqual(before);
});
it('is itself again when mirrored twice', () => {
  for (const pose of Object.values(POSES)) expect(mirror(mirror(pose))).toEqual(pose);
});
