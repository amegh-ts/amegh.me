/* the loader: every load of the city page starts inside the portal, the one he takes on amegh.me, and it breaks open on
   the city. No portal for less motion, nor on the plain version.
   index.html has put up a still of the tunnel and started the worker that draws it, before any of this had loaded; it
   is taken over here. Drawn in a worker it keeps moving while the city is built. Where that cannot be, a computer draws
   it on the page itself, and otherwise the still goes on alone, moved by the browser */
import type {Begin} from '@/app/begin';
import {reduced} from '@/app/store';
import {cameBack} from './back';
import {type Cross, readCross} from './cross';
import {type Portal, type Size, startPortal, type Tell} from './portal';
import type {FromWorker, ToWorker} from './portal.worker';

/** `app/patience.ts` settles what the page opens on, and when. This is only for when even that does not come */
const PATIENCE = 20000,
  /* how long a worker has for its first picture, and the portal for breaking open, before it is given up */
  WAKE = 3000,
  BREAK = 2500,
  /* how long the loader shows at least where only pictures are fetched, from opening the page */
  BRIEF = 1800,
  /** the still fades out, ms: `#still.open` in index.html */ FADE = 420;

const measure = (): Size => ({w: innerWidth, h: innerHeight, dpr: globalThis.devicePixelRatio || 1});

/** what the script of index.html leaves: the tunnel's canvas and worker, and what the worker has said so far */
interface Early {
  canvas?: HTMLCanvasElement;
  worker?: Worker | null;
  said?: FromWorker['kind'];
  drop(): void;
}
declare global {
  var spidyTunnel: Early | undefined;
}
const early = (id: 'crossing' | 'ink' | 'still') => document.getElementById(id);
const clearEarly = () => {
  globalThis.spidyTunnel?.drop();
  early('crossing')?.remove();
  early('still')?.remove();
  early('ink')?.remove();
};

/** the worker index.html started. The one made here is for a page that has none, and lets the build see the file */
function inWorker(tell: Tell, cross: Cross, light: boolean, through: boolean): Portal | null {
  const found = globalThis.spidyTunnel;
  if (found && !found.worker) return null;
  if (!found && typeof Worker !== 'function') return null;
  let canvas = found?.canvas,
    worker = found?.worker;
  const send = (message: ToWorker, move?: Transferable[]) => worker?.postMessage(message, move ?? []);
  try {
    if (!canvas || !worker) {
      canvas = lay();
      const drawn = canvas.transferControlToOffscreen();
      worker = new Worker(new URL('./portal.worker.ts', import.meta.url), {type: 'module'});
      send({kind: 'start', canvas: drawn, size: measure(), cross, light, through}, [drawn]);
    }
  } catch {
    worker?.terminate();
    canvas?.remove();
    return null;
  }
  const wake = setTimeout(() => tell.fail(), WAKE);
  const hear = (kind: FromWorker['kind'], stats = {frames: 0, gap: 0}) => {
    clearTimeout(wake);
    if (kind === 'first') tell.first();
    else if (kind === 'done') tell.done(stats);
    else tell.fail();
  };
  worker.onmessage = ({data}: MessageEvent<FromWorker>) => {
    if (data.kind === 'first') canvas!.className = 'up';
    hear(data.kind, data.kind === 'done' ? data : undefined);
  };
  worker.onerror = () => hear('fail');
  if (found?.said) hear(found.said);
  return {
    open: () => send({kind: 'open'}),
    size: size => send({kind: 'size', size}),
    stop: () => {
      clearTimeout(wake);
      worker!.terminate();
      canvas!.remove();
    },
  };
}
function lay() {
  const c = document.createElement('canvas');
  c.id = 'arrival';
  c.setAttribute('aria-hidden', 'true');
  document.body.append(c);
  return c;
}
/** on the page itself: it stops whenever the page is busy, which a computer seldom is for long */
function onPage(tell: Tell, cross: Cross, through: boolean): Portal | null {
  const c = lay();
  let made: Portal | null = null;
  try {
    made = startPortal(
      c,
      measure(),
      {
        ...tell,
        first() {
          c.className = 'up';
          tell.first();
        },
      },
      cross,
      false,
      through,
    );
  } catch (error) {
    console.warn(error);
  }
  if (!made) c.remove();
  return (
    made && {
      ...made,
      stop() {
        made.stop();
        c.remove();
      },
    }
  );
}

/** the tunnel over its still, for as long as something can draw it */
function overStill(cross: Cross, through: boolean, as: Begin, done: () => void): Portal {
  const timers: ReturnType<typeof setTimeout>[] = [],
    ways = [
      (tell: Tell) => inWorker(tell, cross, as !== 'full', through),
      ...(as === 'full' ? [(tell: Tell) => onPage(tell, cross, through)] : []),
    ];
  let tunnel: Portal | null = null,
    up = false,
    asked = false;
  const next = () => {
    tunnel?.stop();
    tunnel = null;
    up = false;
    early('still')?.classList.remove('under');
    while (!tunnel && ways.length) {
      const way = ways.shift()!;
      let failed = false,
        inside = true;
      const made = way({
        first() {
          up = true;
          /* covered by now: hidden rather than taken away, in case the tunnel stops */
          timers.push(
            setTimeout(() => {
              if (!up) return;
              early('crossing')?.remove();
              early('still')?.classList.add('under');
            }, 250),
          );
        },
        done,
        fail() {
          failed = true;
          /* one that fails on the way in is dealt with below */
          if (!inside) next();
        },
      });
      inside = false;
      if (failed) made?.stop();
      else tunnel = made;
    }
    if (!tunnel) early('crossing')?.remove();
    if (asked) go();
  };
  const go = () => {
    early('ink')?.remove();
    if (tunnel && up) {
      early('crossing')?.remove();
      early('still')?.classList.add('under');
      return tunnel.open();
    }
    tunnel?.stop();
    tunnel = null;
    early('crossing')?.remove();
    early('still')?.classList.add('open');
    timers.push(setTimeout(done, FADE));
  };
  next();
  return {
    open() {
      asked = true;
      /* pictures are there almost at once: the tunnel is still given its moment */
      const wait = as === 'pictures' && tunnel ? Math.max(0, BRIEF - performance.now()) : 0;
      if (wait) timers.push(setTimeout(go, wait));
      else go();
    },
    size: to => tunnel?.size(to),
    stop() {
      timers.forEach(clearTimeout);
      tunnel?.stop();
    },
  };
}
/* no portal: the ink stays until the page has had a frame to draw itself */
const none = () => {
  globalThis.spidyTunnel?.drop();
  early('crossing')?.remove();
  early('still')?.remove();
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
  let portal: Portal | undefined,
    opening = false,
    over = false,
    guard: ReturnType<typeof setTimeout> | undefined;

  const done = () => {
    if (over) return;
    over = true;
    ears.abort();
    clearTimeout(guard);
    clearTimeout(cap);
    portal?.stop();
    portal = undefined;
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
  const cap = setTimeout(open, PATIENCE);
  /* waits for the city, or for the plain list of cards */
  const tick = () => {
    if (over || opening) return;
    if (root.matches('.ready, :not(.gl)') || performance.now() - born > PATIENCE) return open();
    requestAnimationFrame(tick);
  };

  /* what the portal covers can be neither clicked nor reached by Tab */
  page?.setAttribute('inert', '');
  portal = overStill(cross, through, as, done);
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
