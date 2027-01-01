/* the four graphics levels of the site, joined with the four device tiers of the sample: full, medium, low, still. The
   level is settled before the city is made (`grade` in app/begin.ts) and stays for the visit. The ladder (quality.base)
   judges the frames, and sheds what costs most while a device cannot keep up; a machine too slow even for the last step
   keeps the last picture and its working cards */
import type {Graphics} from '@/app/prefs';
import {LEVEL, makeQuality as make} from '@/engine/core/quality.base';
import {live, setTier, type Tier} from '@/engine/core/shared';

export {LEVEL, type Held} from '@/engine/core/quality.base';

/** the sharpest each level is drawn, in pixels to one of the page's, and the most pixels in all: on a computer, then on
    a phone. Low has the plainest paint and nothing drawn twice, so it can afford to be sharp */
const SHARP: Record<Graphics, readonly [ratio: number, budget: number, phoneRatio: number, phoneBudget: number]> = {
  low: [1.25, 1.7e6, 1.5, 0.75e6],
  medium: [1.5, 2.3e6, 1.5, 0.85e6],
  high: [1.75, 3e6, 2, 1.35e6],
  cine: [2, 5.2e6, 2.5, 1.8e6],
};
/** on a coarse screen the top level is drawn this much finer than the screen, which smooths the edges */
const FINER = 1.4;
/** no sharpness is taken below this, unless the screen is so large that the level's budget asks for less */
const FLOOR = 0.55;

/** `stretch` of frames judged at a time; a picture slower than `SLOW` every other frame is under 12 a second; after
    `REST` of standing still the low level is tried again */
const STRETCH = 1000,
  SLOW = 42,
  STRETCHES = 5,
  REST = 60_000;

/** the sharpest a level is drawn on a screen of this density */
export const sharpest = (level: Graphics, density: number, phone: boolean) =>
  Math.min(level === 'cine' && !phone ? density * FINER : density, SHARP[level][phone ? 2 : 0]);

/** the ratio drawn at. `stepped` is the ladder's share of `sharp`: it is taken of what a full picture would be drawn
    at on this screen. `area` is in CSS pixels, 0 when there is no window */
export function drawnRatio(sharp: number, stepped: number, area: number, level: Graphics, phone: boolean) {
  const most = Math.sqrt(SHARP[level][phone ? 3 : 1] / Math.max(1, area));
  return Math.max(Math.min(FLOOR, most), Math.min(sharp, most) * (stepped / sharp));
}

type Options = Omit<NonNullable<Parameters<typeof make>[2]>, 'top'>;

export function makeQuality(sharp: number, changed: () => void, grade: Graphics, options: Options = {}) {
  const phone = matchMedia('(max-width:820px),(pointer:coarse)').matches,
    top = grade === 'low' ? LEVEL.lazy : 0;
  let most = sharp,
    ratio = sharp,
    stuck = false,
    rested = 0,
    sum = 0,
    frames = 0,
    slow = 0,
    wait = 0;
  const quality = Object.assign(make(sharp, changed, {...options, top}), {grade});
  /* in development a tier can be held from the console or a test: __quality.force('still'), and null lets go */
  let held: Tier | null = null;
  const tier = (): Tier => {
    if (held) return held;
    if (stuck) return 'still';
    if (quality.level >= LEVEL.lazy) return 'low';
    return grade === 'medium' || quality.level > 0 ? 'medium' : 'full';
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
      return drawnRatio(most, ratio, area, grade, phone);
    },
    set(v: number) {
      ratio = v;
    },
  });
  const {sharpen, pause, hold} = quality;
  quality.sharpen = next => {
    most = next;
    sharpen(next);
  };
  quality.pause = (milliseconds = 1000) => {
    wait = Math.max(wait, milliseconds);
    sum = frames = 0;
    pause(milliseconds);
  };
  if (hold)
    quality.hold = next => {
      unstick();
      hold(next);
    };
  const measure = quality.measure.bind(quality);
  /** `milliseconds` since the last picture was drawn, or since the last frame while standing still */
  quality.measure = (milliseconds: number, work?: number) => {
    if (stuck) {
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
    if (live.tier !== 'low' || quality.fixed || milliseconds > 1000) return;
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
