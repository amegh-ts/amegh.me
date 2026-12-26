/* which level the machine is given, moved by the measured frame time. The ideas are quality.ts's: slowness has to
   persist, the way back up asks for a long calm, and each fall after a climb doubles that wait */
export const LEVELS = ['full', 'medium', 'low', 'still'] as const;
export type Level = (typeof LEVELS)[number];

const STRETCH = 1000,
  FIRST = 4000,
  SPIKE = 120,
  SLOW = 27,
  FAST = 18.5,
  /** the low level draws at 30 a second; under about 24 it is not worth drawing */ TOO_SLOW = 42,
  UP = 25,
  RETRIES = 3;

export function makeLevels(start: Level, ceiling: Level, changed: () => void) {
  let sum = 0,
    frames = 0,
    recent: boolean[] = [],
    calm = 0,
    wait = FIRST,
    long = false,
    climbed = false,
    falls = 0,
    held = false;
  const clear = () => (sum = frames = 0);
  const it = {
    level: start,
    /** the first answer to slowness, before a level goes: fewer pixels */
    soft: false,
    /** the dev panel holds a level; the frames are then not judged */
    hold(level: Level) {
      held = true;
      it.soft = false;
      it.level = level;
      changed();
    },
    pause(ms = 1500) {
      wait = Math.max(wait, ms);
      clear();
    },
    measure(ms: number) {
      if (held || it.level === 'still') return;
      if (wait > 0) return void (wait -= ms);
      const alone = ms > SPIKE && !long;
      long = ms > SPIKE;
      if (alone) return;
      sum += Math.min(ms, 120);
      if (++frames < 10 || sum < STRETCH) return;
      const mean = sum / frames,
        low = it.level === 'low',
        slow = mean > (low ? TOO_SLOW : SLOW);
      clear();
      recent = [...recent, slow].slice(-5);
      calm = !slow && mean < (low ? 35 : FAST) ? calm + 1 : 0;
      /* the step to the still picture is the dearest: it asks for five slow stretches in a row */
      const enough = low ? recent.length === 5 && recent.every(Boolean) : recent.filter(Boolean).length >= 3;
      if (enough) step(1);
      else if (calm >= UP * 2 ** falls && falls < RETRIES) step(-1);
    },
  };
  function step(by: 1 | -1) {
    calm = 0;
    recent = [];
    if (by > 0 && !it.soft && it.level !== 'low') it.soft = true;
    else if (by < 0 && it.soft) it.soft = false;
    else {
      const next = LEVELS[LEVELS.indexOf(it.level) + by];
      if (!next || LEVELS.indexOf(next) < LEVELS.indexOf(ceiling)) return;
      it.level = next;
      it.soft = false;
    }
    if (by > 0 && climbed) falls++;
    climbed = by < 0;
    it.pause();
    changed();
  }
  return it;
}
