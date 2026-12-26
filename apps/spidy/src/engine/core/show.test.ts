import {expect, it, vi} from 'vitest';
import {makeShow, playingIn} from './show';

it('is over for good when the visitor leaves in the middle', () => {
  const show = makeShow(4);
  show.finish();
  show.step(0.1, true);
  show.step(0.1, true);
  expect(show.clock).toBeLessThan(1);
  show.finish();
  for (let i = 0; i < 100; i++) show.step(0.1, true);
  expect(show.clock).toBeGreaterThan(4);
});

it('plays a scene once and never again, however long the visitor stays or how often they return', () => {
  const crack = vi.fn(),
    show = makeShow(4, [[1, crack]]),
    run = (seconds: number, near: boolean) => {
      for (let i = 0; i < seconds * 10; i++) show.step(0.1, near);
    };
  run(5, false);
  expect(crack).not.toHaveBeenCalled();
  run(60, true);
  run(10, false);
  run(60, true);
  expect(crack).toHaveBeenCalledTimes(1);
  expect(show.clock).toBeGreaterThan(4);
});

it('is heard as playing from its first cue to its end, and not before or after', () => {
  const show = makeShow(1),
    step = (near: boolean) => playingIn(() => show.step(0.25, near));
  expect(step(false)).toBe(false);
  expect([step(true), step(false), step(true), step(true)]).toEqual([true, true, true, true]);
  expect(step(true)).toBe(false);
  expect(playingIn(() => {})).toBe(false);
});
