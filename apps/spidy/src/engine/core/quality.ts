/* keeps the frame rate up on slow machines. The city reads `ratio` and `level` and does less as the level rises */
export type Mode = 'auto' | 'low' | 'high';

/** what each level gives up, on top of the ones before it */
export const LEVEL = {
  /** fewer pixels */ soft: 1,
  /** no print pass, and only he throws a shadow */ flat: 2,
  /** half the rain, and no outlines on cranes, the bridge, signs and small props */ sparse: 3,
  /** far and unseen things move less often, and far cranes are left out */ lazy: 4,
} as const;
const MAX = LEVEL.lazy;

/** share of the sharpest pixel ratio at each level */
const SHARE = [1, 0.75, 0.75, 0.75, 0.64];

/** milliseconds: frames are judged a stretch at a time */
const STRETCH = 1000,
  /** first second, a hidden tab, shaders compiling: none of it says how fast the machine is */ SETTLE = 1000,
  SLOW = 27,
  FAST = 18.5,
  /** stretches in a row before a step down, and before a step up */ DOWN = 2,
  UP = 10;

/** a modest machine, or a visitor who asked to save data: begin one level down */
export function modest(n: {hardwareConcurrency?: number; deviceMemory?: number; connection?: {saveData?: boolean}}) {
  const few = (v: number | undefined) => v !== undefined && v <= 4;
  return (few(n.hardwareConcurrency) && few(n.deviceMemory)) || !!n.connection?.saveData;
}

export function makeQuality(sharp: number, changed: () => void, {mode = 'auto' as Mode, weak = false} = {}) {
  const start = weak ? 1 : 0;
  let sum = 0,
    squares = 0,
    busy = 0,
    frames = 0,
    heavy = 0,
    calm = 0,
    wait = SETTLE,
    last = 0,
    turns = 0,
    locked = false,
    own = start;
  const clear = () => (sum = squares = busy = frames = 0);
  const quality = {
    ratio: sharp,
    /** 0 is full quality */ level: 0,
    mode,
    /** says nothing about speed for a while */
    pause(milliseconds = SETTLE) {
      wait = Math.max(wait, milliseconds);
      clear();
    },
    set(next: Mode) {
      if (next === quality.mode) return;
      quality.mode = next;
      heavy = calm = 0;
      clear();
      apply();
    },
    /** `milliseconds` between two frames; `work`, how long the page itself took to draw one, if known */
    measure(milliseconds: number, work = 0) {
      if (wait > 0) {
        wait -= milliseconds;
        return;
      }
      if (quality.mode !== 'auto') return;
      const t = Math.min(milliseconds, 100);
      sum += t;
      squares += t * t;
      busy += work;
      if (++frames < 10 || sum < STRETCH) return;
      const mean = sum / frames,
        spread = Math.sqrt(Math.max(0, squares / frames - mean * mean)),
        /* a steady 30 a second with time to spare is a cap (Low Power Mode), not a weak machine */
        capped = mean > 31 && mean < 35.5 && spread < 2.5 && busy / frames < 16;
      clear();
      if (!capped && mean > SLOW) {
        calm = 0;
        if (++heavy >= DOWN) step(1);
      } else {
        heavy = 0;
        if (!capped && mean < FAST) {
          if (++calm >= UP) step(-1);
        } else calm = 0;
      }
    },
  };
  /* a third change of direction is not made: the lower level stays for the visit, so it never flickers */
  function step(by: 1 | -1) {
    heavy = calm = 0;
    const next = Math.max(0, Math.min(MAX, own + by));
    if (next === own || (by < 0 && locked)) return;
    if (last && by !== last) turns++;
    if (by < 0 && turns > 2) {
      locked = true;
      return;
    }
    last = by;
    own = next;
    apply();
  }
  function apply() {
    const level = quality.mode === 'low' ? MAX : quality.mode === 'high' ? 0 : own,
      ratio = Math.max(Math.min(sharp, 0.7), sharp * SHARE[level]);
    if (level === quality.level && ratio === quality.ratio) return;
    quality.level = level;
    quality.ratio = ratio;
    changed();
  }
  /* before the first layout: nothing to tell anybody yet */
  quality.level = mode === 'low' ? MAX : mode === 'high' ? 0 : start;
  quality.ratio = Math.max(Math.min(sharp, 0.7), sharp * SHARE[quality.level]);
  return quality;
}
