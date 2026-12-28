/* how the site begins on this device: the whole city, the light one, or pictures of it. Judged before anything 3D is
   asked for, so this file imports no three.js. A guess can be wrong: `patience.ts` watches the loading itself, and
   what it found out is kept here for the next visit */
import {type Graphics, graphics} from './prefs';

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
    device says. `picked`: the level chosen in Options */
export function judge(d: Device, failed: Begin | null, asked: boolean, picked: Graphics = 'auto'): Begin {
  if (asked) return 'light';
  if (failed === 'light' || d.software || few(d.memory, 1) || few(d.cores, 2)) return 'pictures';
  if (d.saving || /2g/.test(d.network ?? '')) return 'pictures';
  return failed || d.phone || modest(d) || picked === 'low' ? 'light' : 'full';
}

const few = (v: number | undefined, n: number) => v !== undefined && v <= n,
  modest = (d: Device) => few(d.memory, 4) && few(d.cores, 4);

/** the level Auto begins at on a device it does not know yet; the frames say the rest. A phone's cores count only
    beside its memory: Safari says 4 on every iPhone, however strong */
export type Start = 'low' | 'medium' | 'high';
export function firstLevel(d: Device, failed: Begin | null, asked: boolean): Start {
  if (failed || asked || d.saving) return 'low';
  if (d.phone) return few(d.memory, 4) || (d.memory !== undefined && few(d.cores, 4)) ? 'low' : 'medium';
  return modest(d) ? 'medium' : 'high';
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
  level: Start = 'medium',
  failed: Begin | null = null,
  asked = false;
/** the visitor pressed the button: the clock is more patient */
export const wasAsked = () => asked;
/** whether the last visit failed, which is more recent news than the level kept from one that did not */
export const startLevel = () => ({level, sure: failed !== null || asked});
export function howToBegin(software = false): Begin {
  if (chosen) return chosen;
  const n = navigator as {
      hardwareConcurrency?: number;
      deviceMemory?: number;
      connection?: {saveData?: boolean; effectiveType?: string};
    },
    device: Device = {
      phone: matchMedia('(max-width:820px),(pointer:coarse)').matches,
      cores: n.hardwareConcurrency,
      memory: n.deviceMemory,
      saving: n.connection?.saveData,
      network: n.connection?.effectiveType,
      software,
    };
  failed = lastFailed();
  asked = takeAsked();
  level = firstLevel(device, failed, asked);
  return (chosen = judge(device, failed, asked, graphics()));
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
