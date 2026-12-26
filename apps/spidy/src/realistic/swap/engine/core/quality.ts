/* the site's own quality setting, joined with the four device levels of the sample: full, medium, low, still. The
   original still judges the frames and says which of its own levels the machine is at; this says what that means here.
   A phone never starts above medium, a visitor saving data starts low, and a machine too slow even for the last level
   keeps the last picture and its working cards */
import {makeQuality as make} from '@/engine/core/quality';
import {live, setTier, type Tier} from '../../shared';

export {LEVEL, modest, type Held, type Mode} from '@/engine/core/quality';

/** pixels drawn at most, per level: a large or dense screen is drawn smaller and scaled up */
const BUDGET = {full: 1.3e6, medium: 0.9e6, low: 0.45e6, still: 0.45e6};
const PHONE = 0.6;

export function makeQuality(...args: Parameters<typeof make>): ReturnType<typeof make> {
  const [sharp, changed, options] = args,
    phone = matchMedia('(max-width:820px),(pointer:coarse)').matches,
    nav = navigator as {connection?: {saveData?: boolean}},
    saving = !!nav.connection?.saveData;
  let ratio = sharp,
    stuck = false,
    sum = 0,
    frames = 0,
    slow = 0;
  const quality = make(sharp, changed, options);
  /* in development a level can be held from the console or a test: __quality.force('still'), and null lets go */
  let held: Tier | null = null;
  const tier = (): Tier => {
    if (held) return held;
    if (quality.mode === 'high' || quality.mode === 'cine') return 'full';
    if (quality.mode === 'low' || saving) return 'low';
    if (stuck) return 'still';
    if (quality.level >= 4) return 'low';
    return phone || quality.level >= 2 ? 'medium' : 'full';
  };
  ratio = quality.ratio;
  Object.defineProperty(quality, 'ratio', {
    configurable: true,
    enumerable: true,
    get() {
      setTier(tier());
      const room = BUDGET[live.tier] * (phone ? PHONE : 1),
        fit = Math.sqrt(room / Math.max(1, innerWidth * innerHeight));
      return Math.max(0.55, Math.min(ratio, fit));
    },
    set(v: number) {
      ratio = v;
    },
  });
  const measure = quality.measure.bind(quality);
  quality.measure = (milliseconds: number, work?: number) => {
    measure(milliseconds, work);
    setTier(tier());
    /* five seconds under 24 pictures a second at the last level: stop drawing */
    if (live.tier !== 'low' || quality.mode !== 'auto' || milliseconds > 500) return;
    sum += milliseconds;
    if (++frames < 30) return;
    slow = sum / frames > 42 ? slow + 1 : 0;
    sum = frames = 0;
    if (slow >= 5) stuck = true;
  };
  setTier(tier());
  live.before.add(() => setTier(tier()));
  if (import.meta.env.DEV)
    Object.assign(window, {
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
