import {afterEach, expect, it, vi} from 'vitest';
import {ENTRY, startPortal} from './portal';

afterEach(() => vi.unstubAllGlobals());

it('comes in at the moment of the still, moves from there at once, and says so', () => {
  const frames: ((now: number) => void)[] = [],
    times: number[] = [],
    first = vi.fn();
  vi.stubGlobal('requestAnimationFrame', (run: (now: number) => void) => frames.push(run));
  const gl = new Proxy({} as Record<string, unknown>, {
    get: (_, key) =>
      key === 'getUniformLocation'
        ? (_program: unknown, name: string) => name
        : key === 'uniform1f'
          ? (name: string, value: number) => name === 'u_t' && times.push(value)
          : key === 'isContextLost'
            ? () => false
            : /^[A-Z_]+$/.test(String(key))
              ? 1
              : () => ({}),
  });
  const canvas = {getContext: () => gl, width: 0, height: 0} as unknown as HTMLCanvasElement;
  startPortal(canvas, {w: 390, h: 844, dpr: 2}, {first, done() {}, fail() {}}, {x: 0.5, y: 0.5, i: 9, at: 0});
  /* the clock of a page just opened */
  for (const now of [200, 300, 400]) {
    expect(first).not.toHaveBeenCalled();
    frames.splice(0).forEach(run => run(now));
  }
  expect(first).toHaveBeenCalledTimes(1);
  expect(times[0]).toBeCloseTo(ENTRY);
  expect(times[2]).toBeCloseTo(ENTRY + 0.2);
});
