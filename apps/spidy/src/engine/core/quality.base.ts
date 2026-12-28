/* keeps the frame rate up on slow machines. The city reads `ratio` and `level` and does less as the level rises */
/** `cine` is `high` with the extras on. Auto never takes them: beside High they read as a softer, dirtier picture */
export type Mode = 'auto' | 'low' | 'high' | 'cine';

/** what the developer panel can hold, to check each one: a level, or the top tier. null: nothing held */
export type Held = number | 'cine' | null;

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
  /** the page just opened: shaders compile and scenes load, which says nothing about the machine */ FIRST = 3000,
  /** the same for a moment after any other interruption: see `pause` */ SETTLE = 1000,
  SLOW = 27,
  FAST = 18.5,
  /** a longer frame on its own is another program's hiccup and is left out; the next one in a row counts */ SPIKE = 90;

/* down: slowness has to persist. `SEEN` of the last `LOOKED` stretches on a desktop, where another program may steal the
   machine for a second or two; two in a row on a phone, where heat and battery are at stake */
const PATIENT = {LOOKED: 5, SEEN: 3},
  QUICK = {LOOKED: 2, SEEN: 2};
/* up: one level after `UP` comfortable stretches in a row, with time to spare. Every time it has to step down again from
   a level it climbed back to, the wait doubles, and after `RETRIES` such falls the level stays for the visit */
const UP = 8,
  BUSY = 12,
  RETRIES = 3;

/** a modest machine, or a visitor who asked to save data: begin one level down */
export function modest(n: {hardwareConcurrency?: number; deviceMemory?: number; connection?: {saveData?: boolean}}) {
  const few = (v: number | undefined) => v !== undefined && v <= 4;
  return (few(n.hardwareConcurrency) && few(n.deviceMemory)) || !!n.connection?.saveData;
}

export function makeQuality(
  sharp: number,
  changed: () => void,
  {
    mode = 'auto' as Mode,
    weak = false,
    patient = false,
    /** the level this machine came to rest at on an earlier visit: not to crawl through the same first seconds again */
    known = 0,
  } = {},
) {
  const start = Math.max(weak ? 1 : 0, Math.min(known, LEVEL.sparse)),
    rule = patient ? PATIENT : QUICK;
  let sum = 0,
    squares = 0,
    busy = 0,
    frames = 0,
    /* which of the last stretches were slow */ recent: boolean[] = [],
    calm = 0,
    wait = FIRST,
    long = false,
    /* the last change was a step up */ climbed = false,
    falls = 0,
    own = start,
    held: Held = null;
  const clear = () => (sum = squares = busy = frames = 0);
  const quality = {
    ratio: sharp,
    /** 0 is full quality */ level: 0,
    /** the top tier: only ever with level 0 */ extras: false,
    mode,
    /* development only, for the panel: `hold` keeps a level or the extras whatever the choice and the frames say,
       until let go or the choice changes; `held` says which */
    ...(import.meta.env.DEV
      ? {
          hold(next: Held) {
            held = next;
            calm = 0;
            recent = [];
            clear();
            apply();
          },
          held: () => held,
        }
      : null),
    /** the sharpest the screen now allows: the window has moved to another one. The caller lays out again */
    sharpen(next: number) {
      sharp = next;
      quality.ratio = ratioAt(quality.level);
    },
    /** says nothing about speed for a while */
    pause(milliseconds = SETTLE) {
      wait = Math.max(wait, milliseconds);
      clear();
    },
    set(next: Mode) {
      if (next === quality.mode) return;
      quality.mode = next;
      held = null;
      calm = 0;
      recent = [];
      clear();
      apply();
    },
    /** `milliseconds` between two frames; `work`, how long the page itself took to draw one, if known */
    measure(milliseconds: number, work = 0) {
      if (wait > 0) {
        wait -= milliseconds;
        return;
      }
      if (quality.mode !== 'auto' || held !== null) return;
      const alone = milliseconds > SPIKE && !long;
      long = milliseconds > SPIKE;
      if (alone) return;
      const t = Math.min(milliseconds, 100);
      sum += t;
      squares += t * t;
      busy += work;
      if (++frames < 10 || sum < STRETCH) return;
      const mean = sum / frames,
        spread = Math.sqrt(Math.max(0, squares / frames - mean * mean)),
        /* a steady 30 a second with time to spare is a cap (Low Power Mode), not a weak machine */
        work_ = busy / frames,
        capped = mean > 31 && mean < 35.5 && spread < 2.5 && work_ < 16;
      clear();
      const slow = !capped && mean > SLOW;
      recent = [...recent, slow].slice(-rule.LOOKED);
      calm = !capped && mean < FAST && work_ < BUSY ? calm + 1 : 0;
      /* one that is far too slow goes down two at a time */
      if (slow && recent.filter(Boolean).length >= rule.SEEN) step(mean > 2 * SLOW && own + 2 <= LEVEL.sparse ? 2 : 1);
      else if (calm >= UP * 2 ** falls && falls < RETRIES) step(-1);
    },
  };
  function step(by: 1 | 2 | -1) {
    calm = 0;
    recent = [];
    const next = Math.max(0, Math.min(MAX, own + by));
    if (next === own) return;
    /* it climbed here and could not stay */
    if (by > 0 && climbed) falls++;
    climbed = by < 0;
    own = next;
    apply();
  }
  function apply() {
    const level = levelNow(),
      ratio = ratioAt(level),
      extras = extrasAt(level);
    if (level === quality.level && ratio === quality.ratio && extras === quality.extras) return;
    quality.level = level;
    quality.extras = extras;
    quality.ratio = ratio;
    changed();
  }
  function levelNow() {
    if (held !== null) return held === 'cine' ? 0 : held;
    return quality.mode === 'low' ? MAX : quality.mode === 'auto' ? own : 0;
  }
  function ratioAt(level: number) {
    return Math.max(Math.min(sharp, 0.7), sharp * SHARE[level]);
  }
  function extrasAt(level: number) {
    if (held !== null) return held === 'cine';
    return level === 0 && quality.mode === 'cine';
  }
  /* before the first layout: nothing to tell anybody yet */
  quality.level = levelNow();
  quality.ratio = ratioAt(quality.level);
  quality.extras = extrasAt(quality.level);
  return quality;
}
