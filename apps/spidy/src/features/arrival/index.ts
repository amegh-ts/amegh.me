/* the loader: every load of the city page starts inside the portal, the one he takes on amegh.me, and it breaks open on
   the city. No portal for less motion, nor on the plain version.
   A phone has it laid over the rings that index.html put up before any code came, drawn smaller.
   It is drawn in a worker, so that it keeps moving while the city is built; without that on the page itself, and
   without WebGL as the flat drawing */
import type {Begin} from '@/app/begin';
import {reduced} from '@/app/store';
import {cameBack} from './back';
import {type Cross, readCross} from './cross';
import {startFlat} from './flat';
import {type Portal, type Size, startPortal, type Tell} from './portal';
import type {FromWorker, ToWorker} from './portal.worker';

/** `app/patience.ts` settles what the page opens on, and when. This is only for when even that does not come */
const PATIENCE = 20000,
  /* how long a worker has for its first picture, and the portal for breaking open, before it is given up */
  WAKE = 3000,
  BREAK = 2500,
  /* how long the loader shows at least where only pictures are fetched, from opening the page */
  BRIEF = 1800;

const measure = (): Size => ({w: innerWidth, h: innerHeight, dpr: globalThis.devicePixelRatio || 1});

function startWorker(c: HTMLCanvasElement, tell: Tell, cross: Cross, light = false): Portal | null {
  if (typeof Worker !== 'function' || !c.transferControlToOffscreen) return null;
  const worker = new Worker(new URL('./portal.worker.ts', import.meta.url), {type: 'module'});
  try {
    const canvas = c.transferControlToOffscreen(),
      send = (message: ToWorker, move?: Transferable[]) => worker.postMessage(message, move ?? []);
    let wake: ReturnType<typeof setTimeout> | undefined = setTimeout(() => tell.fail(), WAKE);
    const woke = () => clearTimeout(wake);
    worker.onmessage = ({data}: MessageEvent<FromWorker>) => {
      woke();
      if (data.kind === 'first') tell.first();
      else if (data.kind === 'done') tell.done(data);
      else tell.fail();
    };
    worker.onerror = () => tell.fail();
    send({kind: 'start', canvas, size: measure(), cross, light}, [canvas]);
    return {
      open: () => send({kind: 'open'}),
      size: size => send({kind: 'size', size}),
      stop: () => {
        woke();
        wake = undefined;
        worker.terminate();
      },
    };
  } catch {
    worker.terminate();
    return null;
  }
}

const WAYS: ((c: HTMLCanvasElement, tell: Tell, cross: Cross) => Portal | null)[] = [
  startWorker,
  (c, tell, cross) => startPortal(c, measure(), tell, cross),
  startFlat,
];

/* what index.html put up before any of this had loaded: ink behind everything and, for one who came through, the
   rings of the crossing */
const early = (id: 'crossing' | 'ink' | 'rings') => document.getElementById(id);
const clearEarly = () => {
  early('crossing')?.remove();
  early('rings')?.remove();
  early('ink')?.remove();
};
/** the rings of index.html are the loader, with the tunnel laid over them once it is drawn. Only a worker may draw it:
    on the page itself it would stop whenever the city is being made. Without it, or where it is too slow, the rings
    simply go on */
function overRings(cross: Cross, tell: Tell, brief: boolean): Portal | null {
  const rings = early('rings');
  if (!rings) return null;
  early('crossing')?.remove();
  const c = document.createElement('canvas'),
    timers: ReturnType<typeof setTimeout>[] = [];
  let tunnel: Portal | null = null,
    up = false,
    asked = false;
  const plain = () => {
    tunnel?.stop();
    tunnel = null;
    up = false;
    c.remove();
    rings.classList.remove('under');
    if (asked) part();
  };
  const part = () => {
    early('ink')?.remove();
    rings.classList.add('open');
    timers.push(setTimeout(() => tell.done({frames: 0, gap: 0}), 420));
  };
  const go = () => {
    if (!up || !tunnel) return plain();
    early('ink')?.remove();
    rings.classList.add('under');
    tunnel.open();
  };
  c.id = 'arrival';
  c.className = 'over';
  c.setAttribute('aria-hidden', 'true');
  document.body.append(c);
  tunnel = startWorker(
    c,
    {
      first() {
        up = true;
        c.className = 'over up';
        /* covered by now: hidden rather than taken away, in case the tunnel stops */
        timers.push(setTimeout(() => up && rings.classList.add('under'), 350));
      },
      done: tell.done,
      fail: plain,
    },
    cross,
    true,
  );
  if (!tunnel) c.remove();
  return {
    open() {
      asked = true;
      /* pictures are there almost at once: the tunnel is still given its moment */
      const wait = brief && tunnel ? Math.max(0, BRIEF - performance.now()) : 0;
      if (wait) timers.push(setTimeout(go, wait));
      else go();
    },
    size: to => tunnel?.size(to),
    stop() {
      timers.forEach(clearTimeout);
      tunnel?.stop();
      c.remove();
    },
  };
}
/* no portal: the ink stays until the page has had a frame to draw itself */
const none = () => {
  early('crossing')?.remove();
  early('rings')?.remove();
  requestAnimationFrame(() => requestAnimationFrame(clearEarly));
};

/** Runs before the page is built, after `gl` is on <html> or left off it. Takes the #portal mark out of the address, so
    that a reload is an ordinary visit */
export function arrive(as: Begin = 'full') {
  const {through, ...from} = readCross(location.hash);
  if (through) history.replaceState(null, '', location.pathname + location.search);
  const back = cameBack();
  /* back from the résumé's own page: no portal a second time, and to the stop he left, if that is known */
  if (back !== null && !through) {
    if (back && !location.hash) history.replaceState(null, '', location.pathname + location.search + back);
    return none();
  }
  if (reduced) return none();
  const root = document.documentElement;
  /* no city to open on: not one frame of it */
  if (!root.classList.contains('gl')) return none();

  const cross: Cross = {...from, at: performance.timeOrigin};
  const born = performance.now(),
    page = document.getElementById('root'),
    ears = new AbortController();
  let canvas: HTMLCanvasElement | undefined,
    portal: Portal | undefined,
    way = 0,
    opening = false,
    over = false,
    guard: ReturnType<typeof setTimeout> | undefined;

  const drop = () => {
    portal?.stop();
    portal = undefined;
    canvas?.remove();
    canvas = undefined;
  };
  const done = () => {
    if (over) return;
    over = true;
    ears.abort();
    clearTimeout(guard);
    clearTimeout(cap);
    drop();
    clearEarly();
    page?.removeAttribute('inert');
  };
  const open = () => {
    if (opening || over) return;
    opening = true;
    /* given up on the city: the loading screen under the portal goes too, and the cards are there to read */
    if (!root.matches('.ready, :not(.gl)')) root.classList.add('late');
    /* a portal that never says it is open must not stay over the page */
    guard = setTimeout(done, BREAK + (as === 'pictures' ? BRIEF : 0));
    portal?.open();
  };
  /* the next way of drawing it that will go. A canvas serves one way only, so each gets its own */
  const begin = () => {
    drop();
    if (as !== 'full' && !way) {
      way++;
      portal = overRings(cross, {first() {}, done, fail: done}, as === 'pictures') ?? undefined;
      if (portal) return true;
      way = 0;
    }
    while (way < WAYS.length) {
      const start = WAYS[way++],
        c = document.createElement('canvas');
      c.id = 'arrival';
      c.setAttribute('aria-hidden', 'true');
      /* clear over the rings of the crossing while they are there, else ink until the first picture */
      if (c.style && !early('crossing') && !early('rings')) c.style.background = '#0d0b1a';
      document.body.append(c);
      let failed = false;
      try {
        const made = start(
          c,
          {
            first: () => {
              if (c.style) c.style.background = '';
              /* two frames on, the picture is surely on the screen */
              requestAnimationFrame(() => requestAnimationFrame(clearEarly));
            },
            done,
            fail: () => {
              failed = true;
              /* one that fails on the way in is dealt with below, one that fails later here */
              if (canvas === c && !over) begin();
            },
          },
          cross,
        );
        if (made && !failed) {
          canvas = c;
          portal = made;
          if (opening) made.open();
          return true;
        }
        made?.stop();
      } catch (error) {
        console.warn(error);
      }
      c.remove();
    }
    done();
    return false;
  };

  const cap = setTimeout(open, PATIENCE);
  /* waits for the city, or for the plain list of cards */
  const tick = () => {
    if (over || opening) return;
    if (root.matches('.ready, :not(.gl)') || performance.now() - born > PATIENCE) return open();
    requestAnimationFrame(tick);
  };

  /* what the portal covers can be neither clicked nor reached by Tab */
  page?.setAttribute('inert', '');
  if (!begin()) return;
  const {signal} = ears;
  globalThis.addEventListener?.('resize', () => portal?.size(measure()), {signal});
  /* a hidden tab gets no drawings: nothing may be left waiting for one */
  document.addEventListener?.(
    'visibilitychange',
    () => {
      if (document.visibilityState === 'hidden') done();
    },
    {signal},
  );
  tick();
}
