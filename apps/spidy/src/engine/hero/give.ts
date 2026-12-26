/* what gives under his weight: a mass on a spring, or one hung on a line. Run in fixed steps, so it moves the same at
   any frame rate */

/** a man of this mass lands, in kilograms */
export const BODY = 75;

const STEP = 1 / 240,
  /** a longer gap than this and the thing was out of sight: it is at rest again */
  GAP = 0.5,
  STILL = 1e-4;

/** `rate` in radians a second, `damping` as a share of what would stop it swinging at all */
export function spring(rate: number, damping: number) {
  let x = 0,
    before = 0,
    v = 0,
    owed = 0;
  const reset = () => void (x = before = v = owed = 0);
  return {
    reset,
    /** a sudden change of speed */
    kick(dv: number) {
      v += dv;
    },
    advance(dt: number) {
      for (owed += dt; owed >= STEP - 1e-9; owed -= STEP) {
        before = x;
        v += STEP * (-rate * rate * x - 2 * damping * rate * v);
        x += STEP * v;
      }
      if (Math.abs(x) < STILL && Math.abs(v) < STILL * rate) reset();
    },
    /** how far off its rest it is */
    get value() {
      return before + (x - before) * Math.max(0, owed / STEP);
    },
  };
}

/** turns the city's clock into the seconds since the last call */
export function ticker() {
  let last: number | null = null;
  return (time: number) => {
    const gap = last === null ? 0 : time - last;
    last = time;
    return gap < 0 || gap > GAP ? null : gap;
  };
}
