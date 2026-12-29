/* keeps the frame rate up on slow machines. The city reads `ratio` and `level` and does less as the level rises */
/** `cine` is `high` with the extras on. What they are is said in `quality.ts` */
export type Mode = 'auto' | 'low' | 'medium' | 'high' | 'cine';

/** what the developer panel can hold, to check each one: a level, or the top tier. null: nothing held */
export type Held = number | 'cine' | null;

/** what each level gives up, on top of the ones before it */
export const LEVEL = {
  /** fewer pixels */ soft: 1,
  /** no print pass, and only he throws a shadow */ flat: 2,
  /** half the rain, and no outlines on cranes, the bridge, signs and small props */ sparse: 3,
  /** far and unseen things move less often, and far cranes are left out */ lazy: 4,
  /** the least that still moves: fewer pixels yet, and his cloth in single steps */ bare: 5,
} as const;
const MAX = LEVEL.bare;
/** one above the full level, for a machine with speed to spare: the extras on a computer, High on a phone */
export const ABOVE = -1;

/** share of the sharpest pixel ratio at each level */
const SHARE = [1, 0.75, 0.75, 0.75, 0.64, 0.52];

/** milliseconds: frames are judged a stretch at a time */
const STRETCH = 1000,
  /** the page just opened: shaders compile and scenes load, which says nothing about the machine */ FIRST = 3000,
  /** the same for a moment after any other interruption: see `pause` */ SETTLE = 1000,
  SLOW = 27,
  /** from `lazy` on, where a picture is drawn every other frame and nothing more is asked: under 24 a second */ LATE = 21,
  /** under 25 a second: such a phone goes straight to `lazy`, not through everything between */ FAR = 40,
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
/* above the full level: only after `TRY` stretches in a row that left the page nearly idle. How hard the graphics chip
   works cannot be read, so it is a trial: frames that come `WORSE` times as slowly as before end it, once for the visit */
const TRY = 20,
  IDLE = 9,
  WORSE = 1.25,
  /** milliseconds a frame of a 60 Hz screen */ USUAL = 16.7;

export function makeQuality(
  sharp: number,
  changed: () => void,
  {
    mode = 'auto' as Mode,
    /** the level such a device begins at */
    start = 0,
    patient = false,
    /** the level this machine came to rest at on an earlier visit: not to crawl through the same first seconds again */
    known = null as number | null,
    /** the highest Auto may take: 0, or `ABOVE` */
    best = 0,
    /** a good moment for a change to a richer picture, which takes a frame or two to put together */
    free = (): boolean => true,
    /** `ABOVE` was tried and was too much */
    refused = () => {},
    /** it climbed on an earlier visit and could not stay: it is slower to try again */
    wary = false,
    /** it climbed and could not stay */
    fell = () => {},
  } = {},
) {
  const from = known === null ? start : Math.max(best, Math.min(known, LEVEL.lazy)),
    rule = patient ? PATIENT : QUICK;
  let sum = 0,
    squares = 0,
    busy = 0,
    frames = 0,
    /* which of the last stretches were slow */ recent: boolean[] = [],
    calm = 0,
    /* the same with time to spare, at the full level */ spare = 0,
    wait = FIRST,
    long = false,
    /* the last change was a step up */ climbed = false,
    falls = wary ? RETRIES - 1 : 0,
    own = from,
    /* milliseconds a frame took before the step above */ before = USUAL,
    held: Held = null;
  const clear = () => (sum = squares = busy = frames = 0);
  const quality = {
    ratio: sharp,
    /** 0 is full quality */ level: 0,
    /** the top tier: only ever with level 0 */ extras: false,
    mode,
    /** Auto's own level, `ABOVE` included: what to begin at next time */
    get own(): number {
      return own;
    },
    /** Auto has gone one above the full level */
    get above(): boolean {
      return held === null && quality.mode === 'auto' && own < 0;
    },
    /* development only, for the panel: `hold` keeps a level or the extras whatever the choice and the frames say,
       until let go or the choice changes; `held` says which */
    ...(import.meta.env.DEV
      ? {
          hold(next: Held) {
            held = next;
            calm = spare = 0;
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
      calm = spare = 0;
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
      /* above the full level a cap is no excuse: a graphics chip that cannot follow looks just like one */
      const slow = own < 0 ? mean > before * WORSE : !capped && mean > (own >= LEVEL.lazy ? LATE : SLOW);
      recent = [...recent, slow].slice(-rule.LOOKED);
      calm = !capped && mean < FAST && work_ < BUSY ? calm + 1 : 0;
      /* one that is far too slow goes down at once */
      if (slow && recent.filter(Boolean).length >= rule.SEEN)
        step(
          own < 0 || own >= LEVEL.sparse
            ? 1
            : !patient && mean > FAR
              ? LEVEL.lazy - own
              : mean > 2 * SLOW && own + 2 <= LEVEL.sparse
                ? 2
                : 1,
        );
      else if (own > 0) {
        if (calm >= UP * 2 ** falls && falls < RETRIES && free()) step(-1);
      } else if (own > best) {
        spare = calm && work_ < IDLE ? spare + 1 : 0;
        if (spare >= TRY && free()) {
          before = mean;
          step(-1);
        }
      }
    },
  };
  function step(by: number) {
    calm = spare = 0;
    recent = [];
    /* from above to the full level, never past it: that was not found too slow */
    const next = own < 0 ? 0 : Math.max(best, Math.min(MAX, own + by));
    if (next === own) return;
    if (own < 0) {
      best = 0;
      refused();
    } else if (by > 0 && climbed) {
      /* it climbed here and could not stay */
      falls++;
      fell();
    }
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
    return quality.mode === 'low' ? LEVEL.lazy : quality.mode === 'auto' ? Math.max(0, own) : 0;
  }
  function ratioAt(level: number) {
    return Math.max(Math.min(sharp, 0.7), sharp * SHARE[level]);
  }
  function extrasAt(level: number) {
    if (held !== null) return held === 'cine';
    return level === 0 && (quality.mode === 'cine' || (quality.mode === 'auto' && own < 0));
  }
  /* before the first layout: nothing to tell anybody yet */
  quality.level = levelNow();
  quality.ratio = ratioAt(quality.level);
  quality.extras = extrasAt(quality.level);
  return quality;
}
