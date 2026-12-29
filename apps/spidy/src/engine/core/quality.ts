/* the site's own quality setting, joined with the four device levels of the sample: full, medium, low, still. The
   original still judges the frames and says which of its own levels the machine is at; this says what that means here.
   In Auto a phone is at medium, or full once it has shown speed to spare; a computer is at full, or full with the extras.
   A visitor saving data gets low, and a machine too slow even for the last level keeps the last picture and its working
   cards */
import {makeQuality as make} from '@/engine/core/quality.base';
import {live, setTier, type Tier} from '@/engine/core/shared';

export {ABOVE, LEVEL, type Held, type Mode} from '@/engine/core/quality.base';

/** pixels drawn at most, per level: a large or dense screen is drawn smaller and scaled up */
const BUDGET = {full: 2.8e6, medium: 1.6e6, low: 0.7e6, still: 0.7e6};
const PHONE = 0.6;
/** the extras: a sharper picture, up to this many pixels and this much finer than the sharpest of the full level */
const FINER = {budget: 5.2e6, by: 1.4};
/** no sharpness is taken below this, unless the screen is so large that the level's budget asks for less */
const FLOOR = 0.55;

/** `stretch` of frames judged at a time; a picture slower than `SLOW` every other frame is under 12 a second; after
    `REST` of standing still the low level is tried again */
const STRETCH = 1000,
  SLOW = 42,
  STRETCHES = 5,
  REST = 60_000;

/** the ratio drawn at with the extras: past the screen's own pixels on a coarse screen, which smooths the edges */
export const finerRatio = (sharp: number, area: number, phone: boolean) =>
  Math.min(sharp * FINER.by, Math.max(FLOOR, Math.sqrt((FINER.budget * (phone ? PHONE : 1)) / Math.max(1, area))));

/** the ratio drawn at. `stepped` is the ladder's share of `sharp`: it is taken of what a full picture would be drawn
    at on this screen, and the tier's own budget caps it. `area` is in CSS pixels, 0 when there is no window */
export function drawnRatio(sharp: number, stepped: number, area: number, tier: Tier, phone: boolean) {
  const fit = (t: Tier) => Math.sqrt((BUDGET[t] * (phone ? PHONE : 1)) / Math.max(1, area)),
    want = Math.min(sharp, fit('full')) * (stepped / sharp);
  return Math.max(Math.min(FLOOR, fit(tier)), Math.min(want, fit(tier)));
}

export function makeQuality(...args: Parameters<typeof make>): ReturnType<typeof make> {
  const [sharp, changed, options] = args,
    phone = matchMedia('(max-width:820px),(pointer:coarse)').matches,
    nav = navigator as {connection?: {saveData?: boolean}},
    saving = !!nav.connection?.saveData;
  let sharpest = sharp,
    ratio = sharp,
    stuck = false,
    rested = 0,
    sum = 0,
    frames = 0,
    slow = 0,
    wait = 0;
  const quality = make(sharp, changed, saving ? {...options, best: 0} : options);
  /* on a phone the step above is High: only a choice by hand takes a phone further */
  const finer = () => quality.extras && !(phone && quality.above) && live.tier === 'full';
  /* in development a level can be held from the console or a test: __quality.force('still'), and null lets go */
  let held: Tier | null = null;
  const tier = (): Tier => {
    if (held) return held;
    if (quality.mode === 'high' || quality.mode === 'cine') return 'full';
    if (quality.mode === 'medium') return 'medium';
    if (quality.mode === 'low' || saving) return 'low';
    if (stuck) return 'still';
    if (quality.level >= 4) return 'low';
    if (quality.above) return 'full';
    return phone || quality.level >= 1 ? 'medium' : 'full';
  };
  /** forgets how slow it has been, and the standing still */
  const unstick = () => {
    stuck = false;
    rested = sum = frames = slow = 0;
  };
  ratio = quality.ratio;
  Object.defineProperty(quality, 'ratio', {
    configurable: true,
    enumerable: true,
    get() {
      setTier(tier());
      /* no window, as in tests: there is nothing to fit, so nothing is limited */
      const area = typeof innerWidth === 'number' ? innerWidth * innerHeight : 0;
      if (finer() && area) return finerRatio(sharpest, area, phone);
      return drawnRatio(sharpest, ratio, area, live.tier, phone);
    },
    set(v: number) {
      ratio = v;
    },
  });
  const {sharpen, pause, set, hold} = quality;
  quality.sharpen = next => {
    sharpest = next;
    sharpen(next);
  };
  quality.pause = (milliseconds = 1000) => {
    wait = Math.max(wait, milliseconds);
    sum = frames = 0;
    pause(milliseconds);
  };
  quality.set = next => {
    if (next === quality.mode) return;
    unstick();
    const {level, extras} = quality,
      was = live.tier;
    set(next);
    setTier(tier());
    /* medium and high are one level of the ladder: only the size of the picture tells them apart */
    if (live.tier !== was && quality.level === level && quality.extras === extras) changed();
  };
  if (hold)
    quality.hold = next => {
      unstick();
      hold(next);
    };
  const measure = quality.measure.bind(quality);
  /** `milliseconds` since the last picture was drawn, or since the last frame while standing still */
  quality.measure = (milliseconds: number, work?: number) => {
    if (stuck && quality.mode === 'auto') {
      rested += milliseconds;
      if (rested < REST) return;
      unstick();
      setTier(tier());
      changed();
      return;
    }
    /* the low level draws thirty pictures a second at most: each is judged as two frames of half the time. The work is
       not halved: a level up, it must fit into one frame */
    const low = tier() === 'low',
      each = low ? milliseconds / 2 : milliseconds;
    measure(each, work);
    if (low && each <= 90) measure(each, work);
    setTier(tier());
    if (wait > 0) {
      wait -= milliseconds;
      return;
    }
    /* five seconds too slow even for the last level: stop drawing */
    if (live.tier !== 'low' || quality.mode !== 'auto' || milliseconds > 1000) return;
    sum += milliseconds;
    frames++;
    if (sum < STRETCH) return;
    slow = sum / frames / 2 > SLOW ? slow + 1 : 0;
    sum = frames = 0;
    if (slow >= STRETCHES) {
      stuck = true;
      setTier(tier());
    }
  };
  setTier(tier());
  live.before.add(() => setTier(tier()));
  if (import.meta.env.DEV)
    Object.assign(globalThis, {
      __quality: {
        get tier() {
          return live.tier;
        },
        force(next: Tier | null) {
          held = next;
          setTier(tier());
          changed();
          dispatchEvent(new Event('resize'));
        },
      },
    });
  return quality;
}
