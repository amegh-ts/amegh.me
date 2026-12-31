/* how the site begins on this device: the whole city, the light one, or pictures of it. Judged before anything 3D is
   asked for, so this file imports no three.js. A guess can be wrong: `patience.ts` watches the loading itself, and
   what it found out is kept here for the next visit */
import {type Graphics, known, picked} from './prefs';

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
  /** the graphics chip, as the browser names it */
  gpu?: string;
  /** WebGL is there, but drawn by the processor */
  software?: boolean;
}

/** `failed`: what the last visit began with, if it never got to the city. `asked`: the visitor wants 3D whatever the
    device says. `at`: the graphics level it is to have */
export function judge(d: Device, failed: Begin | null, asked: boolean, at: Graphics = 'high'): Begin {
  if (asked) return 'light';
  if (failed === 'light' || d.software || few(d.memory, 1) || few(d.cores, 2)) return 'pictures';
  if (d.saving || /2g/.test(d.network ?? '')) return 'pictures';
  return failed || d.phone || modest(d) || at === 'low' ? 'light' : 'full';
}

const few = (v: number | undefined, n: number) => v !== undefined && v <= n,
  modest = (d: Device) => few(d.memory, 4) && few(d.cores, 4);

/* chips by name, newest names last. A phone's says more than its memory: cheap phones now have plenty of that */
const WEAK =
    /Mali-(4|T|G31|G5[127]|G61)|Adreno \(TM\) ([2-5]|6[01])\d|PowerVR|VideoCore|Vivante|IMG |Intel.*(HD Graphics|UHD|Iris|GMA)/i,
  STRONG = /Adreno \(TM\) (7[3-9]|8)\d|Mali-G(7[1-9]|9)\d|Immortalis|Xclipse/i,
  GREAT = /RTX|GTX 1[06][678]0|Radeon (RX [5-9]\d{3}|Pro)|Arc.*[AB][57]\d\d|Apple M\d+ (Pro|Max|Ultra)/i;

/** the most a device gets without asking */
export const topOf = (d: Pick<Device, 'phone'>): Graphics => (d.phone ? 'high' : 'cine');
/** the graphics level of a device that has not been here: a guess from its chip, or failing that its memory. A phone's
    cores count only beside its memory: Safari says 4 on every iPhone, however strong. That browser hides the chip too,
    and offers WebGPU only on phones that are strong enough */
export function firstLevel(d: Device & {webgpu?: boolean}, failed: Begin | null, asked: boolean): Graphics {
  const gpu = d.gpu ?? '';
  if (failed || asked || d.saving || d.software) return 'low';
  if (d.phone) {
    if (WEAK.test(gpu) || few(d.memory, 3) || (d.memory !== undefined && few(d.cores, 4))) return 'low';
    if (STRONG.test(gpu) || (/Apple/.test(gpu) && d.webgpu)) return 'high';
    return few(d.memory, 4) ? 'low' : 'medium';
  }
  if (modest(d) || WEAK.test(gpu)) return 'medium';
  return GREAT.test(gpu) ? 'cine' : 'high';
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

/** the chip's name, from a picture of no size that is given back at once */
function chip() {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return '';
    const more = gl.getExtension('WEBGL_debug_renderer_info'),
      name = String(gl.getParameter(more ? more.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return name;
  } catch {
    return '';
  }
}

interface Found {
  device: Device;
  failed: Begin | null;
  asked: boolean;
  /** the level this device gets by itself */ own: Graphics;
  /** the one it has: the visitor's pick, or its own */ grade: Graphics;
}
let found: Found | undefined, chosen: Begin | undefined;
function look(): Found {
  if (found) return found;
  const n = (globalThis.navigator ?? {}) as {
      hardwareConcurrency?: number;
      deviceMemory?: number;
      connection?: {saveData?: boolean; effectiveType?: string};
      gpu?: unknown;
    },
    device = {
      phone: !!globalThis.matchMedia?.('(max-width:820px),(pointer:coarse)').matches,
      cores: n.hardwareConcurrency,
      memory: n.deviceMemory,
      saving: n.connection?.saveData,
      network: n.connection?.effectiveType,
      webgpu: !!n.gpu,
      gpu: chip(),
    },
    failed = lastFailed(),
    asked = takeAsked(),
    /* a visit that failed is more recent news than the level learnt from one that did not */
    own = (failed || asked || device.saving ? null : known()) ?? firstLevel(device, failed, asked);
  return (found = {device, failed, asked, own, grade: picked() ?? own});
}
/** the graphics level of this visit */
export const grade = () => look().grade;
/** the one the site picks for this device */
export const ownGrade = () => look().own;
export const topGrade = () => topOf(look().device);
/** the visitor pressed the button: the clock is more patient */
export const wasAsked = () => look().asked;
export function howToBegin(software = false): Begin {
  const {device, failed, asked, grade: at} = look();
  return (chosen ??= judge({...device, software}, failed, asked, at));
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
