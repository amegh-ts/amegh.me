/* how long the city is waited for. Asked again and again while it loads, with how far it has come */

/** ms from opening the page: the loader opens on something by now */
const OPEN = 8000,
  /** and may go on a little if the city is nearly there */
  NEARLY = 13_000,
  /** ms of building: a device that needs more is not up to it */
  BUILD = 14_000,
  /** share done from which the time still needed can be told; sooner than that, only roughly */
  TELLING = 0.2,
  HINTING = 0.1;

/** `aside`: pictures go up and the city takes their place when it is ready. `stop`: it is given up */
export type Verdict = 'wait' | 'aside' | 'stop';

/** `now` and `began` in ms since the page was opened, time spent hidden left out; `began` null while the files are on their way. `told`: when `share` was
    reported. What is needed is reckoned from then: one long piece, such as the compiling, reports nothing meanwhile */
export function verdict(now: number, began: number | null, share: number, told = now, asked = false): Verdict {
  if (began === null) return now < OPEN ? 'wait' : 'aside';
  const took = now - began,
    most = asked ? 60_000 : BUILD,
    by = told - began,
    needs = Math.max(took, share >= TELLING ? by / share : share >= HINTING ? by / share / 2 : 0);
  if (took > most || needs > most) return 'stop';
  if (now < OPEN || (share >= TELLING && now < NEARLY && began + needs < NEARLY)) return 'wait';
  return 'aside';
}
