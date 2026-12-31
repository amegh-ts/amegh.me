/* keeps the frame rate up on slow machines. The city reads `ratio` and `level` and does less as the level rises */
/** what the developer panel can hold, to check each one. null: nothing held */
export type Held = number | null;

/** what each level gives up, on top of the ones before it */
export const LEVEL = {
  /** fewer pixels */ soft: 1,
  /** no print pass, and only he throws a shadow */ flat: 2,
  /** half the rain, and no outlines on cranes, the bridge, signs and small props */ sparse: 3,
  /** far and unseen things move less often, and far cranes are left out */ lazy: 4,
  /** the least that still moves: fewer pixels yet, and his cloth in single steps */ bare: 5,
} as const;
const MAX = LEVEL.bare;

/** share of the sharpest pixel ratio at each level. Low begins at `lazy`, and is as sharp there as it may be */
const SHARE = [1, 0.85, 0.85, 0.85, 0.75, 0.65];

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
/* it could do with more: `TRY` stretches in a row at its best that left the page nearly idle */
const TRY = 20,
  IDLE = 9;

export function makeQuality(
  sharp: number,
  changed: () => void,
  {
    /** the best this visit gets: 0, or `lazy` for the low level */
    top = 0 as number,
    /** where it begins, if not at its best */
    start = top as number,
    /** the visitor picked the level: it is kept, however slow */
    fixed = false,
    patient = false,
    /** a good moment for a change to a richer picture, which takes a frame or two to put together */
    free = (): boolean => true,
    /** for the next visit, once each: there is speed to spare (true), or this is too much for it (false) */
    learnt = (_up: boolean): void => {},
  } = {},
) {
  const rule = patient ? PATIENT : QUICK,
    told = new Set<boolean>();
  let sum = 0,
    squares = 0,
    busy = 0,
    frames = 0,
    /* which of the last stretches were slow */ recent: boolean[] = [],
    calm = 0,
    /* the same with time to spare, at its best */ spare = 0,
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
    fixed,
    /* development only, for the panel: `hold` keeps a level whatever the frames say, until let go; `held` says which */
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
    /** `milliseconds` between two frames; `work`, how long the page itself took to draw one, if known */
    measure(milliseconds: number, work = 0) {
      if (wait > 0) {
        wait -= milliseconds;
        return;
      }
      if (fixed || held !== null) return;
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
      const slow = !capped && mean > (own >= LEVEL.lazy ? LATE : SLOW);
      recent = [...recent, slow].slice(-rule.LOOKED);
      calm = !capped && mean < FAST && work_ < BUSY ? calm + 1 : 0;
      /* one that is far too slow goes down at once */
      if (slow && recent.filter(Boolean).length >= rule.SEEN)
        step(
          own >= LEVEL.sparse
            ? 1
            : !patient && mean > FAR
              ? LEVEL.lazy - own
              : mean > 2 * SLOW && own + 2 <= LEVEL.sparse
                ? 2
                : 1,
        );
      else if (own > top) {
        if (calm >= UP * 2 ** falls && falls < RETRIES && free()) step(-1);
      } else {
        spare = calm && work_ < IDLE ? spare + 1 : 0;
        if (spare >= TRY) tell(true);
      }
    },
  };
  function step(by: number) {
    calm = spare = 0;
    recent = [];
    const next = Math.max(top, Math.min(MAX, own + by));
    if (next === own) return;
    /* it climbed here and could not stay */
    if (by > 0 && climbed) falls++;
    climbed = by < 0;
    own = next;
    /* shedding this much, it no longer looks like its level: the one below is the better picture */
    if (top === 0 && own >= LEVEL.sparse) tell(false);
    apply();
  }
  function tell(up: boolean) {
    /* what was found too much is not taken back */
    if (told.has(up) || told.has(false)) return;
    told.add(up);
    learnt(up);
  }
  function apply() {
    const level = levelNow(),
      ratio = ratioAt(level);
    if (level === quality.level && ratio === quality.ratio) return;
    quality.level = level;
    quality.ratio = ratio;
    changed();
  }
  function levelNow() {
    return held ?? (fixed ? top : own);
  }
  function ratioAt(level: number) {
    return Math.max(Math.min(sharp, 0.7), sharp * Math.min(1, SHARE[level]! / SHARE[top]!));
  }
  /* before the first layout: nothing to tell anybody yet */
  quality.level = levelNow();
  quality.ratio = ratioAt(quality.level);
  return quality;
}
