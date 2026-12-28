/* how the site begins on this device: the whole city, the light one, or pictures of it. Judged before anything 3D is
   asked for, so this file imports no three.js. A guess can be wrong: `patience.ts` watches the loading itself, and
   what it found out is kept here for the next visit */
export type Begin = 'full' | 'light' | 'pictures';

const KEY = 'spidy-start',
  TRY = 'spidy-try',
  WEEK = 7 * 24 * 3600 * 1000,
  /** one who leaves sooner than this simply left; later, the loading may well be why */
  LEFT = 10_000;
/** the build this is. What an older one could not do, the next one may: only this build's failures count */
const BUILD = import.meta.url.split('/').pop()!;

interface Last {
  build: string;
  at: number;
  /** what it began with, and never got to the end of */
  as: Begin;
}
export interface Device {
  phone: boolean;
  cores?: number;
  /** in GB. Only Chrome and its kin say */
  memory?: number;
  saving?: boolean;
  /** as the browser puts it: '4g', '3g', '2g', 'slow-2g' */
  network?: string;
  /** WebGL is there, but drawn by the processor */
  software?: boolean;
}

/** `failed`: what the last visit began with, if it never got to the city. `asked`: the visitor wants 3D whatever the
    device says */
export function judge(d: Device, failed: Begin | null, asked: boolean): Begin {
  const few = (v: number | undefined, n: number) => v !== undefined && v <= n;
  if (asked) return 'light';
  if (failed === 'light' || d.software || few(d.memory, 1) || few(d.cores, 2)) return 'pictures';
  if (d.saving || /2g/.test(d.network ?? '')) return 'pictures';
  const weak = few(d.memory, 4) && few(d.cores, 4);
  return failed || d.phone || weak ? 'light' : 'full';
}

function lastFailed(): Begin | null {
  try {
    const last = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Last | null;
    return last && last.build === BUILD && Date.now() - last.at < WEEK ? last.as : null;
  } catch {
    return null;
  }
}
const keep = (as: Begin | null) => {
  try {
    if (as) localStorage.setItem(KEY, JSON.stringify({build: BUILD, at: Date.now(), as} satisfies Last));
    else localStorage.removeItem(KEY);
  } catch {
    /* no storage: every visit judges anew */
  }
};
/** taken once: a city that fails again must not be tried for ever */
function takeAsked() {
  try {
    const found = sessionStorage.getItem(TRY) === '1';
    sessionStorage.removeItem(TRY);
    return found;
  } catch {
    return false;
  }
}

let chosen: Begin | undefined,
  asked = false;
/** the visitor pressed the button: the clock is more patient */
export const wasAsked = () => asked;
export function howToBegin(software = false): Begin {
  const n = navigator as {
    hardwareConcurrency?: number;
    deviceMemory?: number;
    connection?: {saveData?: boolean; effectiveType?: string};
  };
  return (chosen ??= judge(
    {
      phone: matchMedia('(max-width:820px),(pointer:coarse)').matches,
      cores: n.hardwareConcurrency,
      memory: n.deviceMemory,
      saving: n.connection?.saveData,
      network: n.connection?.effectiveType,
      software,
    },
    lastFailed(),
    (asked = takeAsked()),
  ));
}

/** loading begins: a page that dies on the way leaves this behind. Returns what to call once that is over, with whether
    the city is there */
export function setOff(as: Begin) {
  const from = performance.now(),
    life = new AbortController(),
    {signal} = life;
  keep(as);
  /* a hidden page may be thrown away by the browser, which is no fault of the city's */
  document.addEventListener('visibilitychange', () => keep(document.hidden ? null : as), {signal});
  addEventListener('pagehide', () => performance.now() - from < LEFT && keep(null), {signal});
  return (there: boolean) => {
    if (signal.aborted) return;
    life.abort();
    keep(there ? null : as);
  };
}
/** the city was there and has been lost: too much for this device */
export const lostIt = (as: Begin) => keep(as);

/** from the pictures to the city, whatever was found out before */
export function tryCity() {
  try {
    sessionStorage.setItem(TRY, '1');
    localStorage.removeItem(KEY);
  } catch {
    /* no storage: the page is judged again, and perhaps better */
  }
  location.reload();
}
