import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import html from '../../../index.html?raw';
import {arrive} from '.';
import {drawingAt, readCross} from './cross';
import type {Begin} from '@/app/begin';
import type {Tell} from './portal';

const motion = vi.hoisted(() => ({reduced: false}));
vi.mock('@/app/store', () => ({
  get reduced() {
    return motion.reduced;
  },
}));
vi.mock('./rift', () => ({loop: () => ({}), rift: () => {}, OPEN: 1}));
/* WebGL on the page itself: absent unless a test says otherwise */
const onPage = vi.hoisted(() => vi.fn());
vi.mock('./portal', () => ({startPortal: onPage}));

type Canvas = {id?: string; style: {background?: string}; gone: boolean};
type Has = {gl?: boolean; pen?: boolean; worker?: boolean; referrer?: string; begin?: Begin; rings?: object};

let workers: FakeWorker[] = [];
class FakeWorker {
  onmessage?: (event: {data: unknown}) => void;
  onerror?: () => void;
  sent: {kind: string}[] = [];
  ended = false;
  constructor() {
    workers.push(this);
  }
  postMessage(message: {kind: string}) {
    this.sent.push(message);
  }
  terminate() {
    this.ended = true;
  }
  says(data: unknown) {
    this.onmessage!({data});
  }
}

function visit(hash: string, {gl = true, pen = true, worker = false, referrer = '', begin = 'full', rings}: Has = {}) {
  const held = new Set<string>(),
    laid: Canvas[] = [],
    classes = new Set(gl ? ['gl'] : []),
    heard: Record<string, () => void> = {},
    frames: ((now: number) => void)[] = [],
    replaceState = vi.fn();
  const context = new Proxy({}, {get: () => () => {}, set: () => true});
  const doc = {
    visibilityState: 'visible',
    referrer,
    documentElement: {
      classList: {contains: (name: string) => classes.has(name), add: (name: string) => classes.add(name)},
      matches: () => classes.has('ready') || !classes.has('gl'),
    },
    createElement: () => {
      const canvas = {
        style: {},
        gone: false,
        getContext: () => (pen ? context : null),
        setAttribute() {},
        remove() {
          canvas.gone = true;
        },
        ...(worker && {transferControlToOffscreen: () => ({})}),
      };
      return canvas;
    },
    getElementById: (id: string) =>
      id === 'root'
        ? {setAttribute: (n: string) => held.add(n), removeAttribute: (n: string) => held.delete(n)}
        : id === 'rings'
          ? (rings ?? null)
          : null,
    body: {append: (c: Canvas) => laid.push(c)},
    addEventListener: (name: string, run: () => void) => (heard[name] = run),
  };
  vi.stubGlobal('location', {hash, pathname: '/', search: ''});
  vi.stubGlobal('history', {replaceState});
  vi.stubGlobal('document', doc);
  vi.stubGlobal('innerWidth', 800);
  vi.stubGlobal('innerHeight', 600);
  vi.stubGlobal('requestAnimationFrame', (run: (now: number) => void) => frames.push(run));
  if (worker) vi.stubGlobal('Worker', FakeWorker);
  arrive(begin);
  const shown = () => laid.filter(c => !c.gone);
  const frame = (now = 0) => frames.splice(0).forEach(run => run(now));
  return {laid, shown, replaceState, held, classes, heard, doc, frame};
}

/* a way of drawing that is there and can be told to finish or fail */
function drawing() {
  const made = {open: vi.fn(), size: vi.fn(), stop: vi.fn()},
    hold: {tell?: Tell} = {};
  onPage.mockImplementation((_c: unknown, _size: unknown, tell: Tell) => {
    hold.tell = tell;
    return made;
  });
  return {...made, hold};
}

beforeEach(() => {
  vi.useFakeTimers();
  workers = [];
  onPage.mockReset().mockReturnValue(null);
});
afterEach(() => {
  motion.reduced = false;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('arrive', () => {
  it('plays on an ordinary load and on a link to a stop, leaving the address alone', () => {
    for (const hash of ['', '#skills']) {
      const {shown, replaceState} = visit(hash);
      expect(shown()).toHaveLength(1);
      expect(replaceState).not.toHaveBeenCalled();
    }
  });
  it('takes #portal out of the address', () => {
    const {shown, replaceState} = visit('#portal');
    expect(shown()).toHaveLength(1);
    expect(replaceState).toHaveBeenCalledWith(null, '', '/');
  });
  it('holds the page under it, and leaves both alone where it cannot be drawn', () => {
    expect([...visit('').held]).toEqual(['inert']);
    const {shown, held} = visit('', {pen: false});
    expect(shown()).toHaveLength(0);
    expect(held.size).toBe(0);
  });
  const ringsOf = () => {
    const names = new Set<string>();
    return {
      names,
      remove: vi.fn(),
      classList: {add: (n: string) => names.add(n), remove: (n: string) => names.delete(n)},
    };
  };
  it.each(['light', 'pictures'] as const)('lays the tunnel over the rings of the page when it begins %s', begin => {
    const rings = ringsOf(),
      {shown, held, classes, frame} = visit('', {begin, rings, worker: true});
    const [worker] = workers;
    expect(worker!.sent[0]).toMatchObject({kind: 'start', light: true});
    worker!.says({kind: 'first'});
    vi.advanceTimersByTime(400);
    expect([...rings.names]).toEqual(['under']);
    classes.add('ready');
    frame();
    vi.advanceTimersByTime(1800);
    expect(worker!.sent.at(-1)).toEqual({kind: 'open'});
    worker!.says({kind: 'done', frames: 9, gap: 30});
    expect(shown()).toHaveLength(0);
    expect(rings.remove).toHaveBeenCalled();
    expect(held.size).toBe(0);
  });
  it.each([
    ['no worker', false],
    ['a tunnel that fails', true],
  ])('goes on with the rings alone after %s', (_, worker) => {
    const rings = ringsOf(),
      {shown, held, classes, frame} = visit('', {begin: 'light', rings, worker});
    if (worker) {
      workers[0]!.says({kind: 'first'});
      vi.advanceTimersByTime(400);
      workers[0]!.says({kind: 'fail'});
    }
    expect(shown()).toHaveLength(0);
    expect(rings.names.size).toBe(0);
    expect(onPage).not.toHaveBeenCalled();
    classes.add('ready');
    frame();
    expect([...rings.names]).toEqual(['open']);
    vi.advanceTimersByTime(500);
    expect(rings.remove).toHaveBeenCalled();
    expect(held.size).toBe(0);
  });
  it('draws nothing for less motion or without the city', () => {
    expect(visit('', {gl: false}).laid).toHaveLength(0);
    motion.reduced = true;
    expect(visit('#portal').laid).toHaveLength(0);
  });
});

describe('back from the résumé page', () => {
  const read = (mark: string | null, type: string, referrer = '') => {
    let kept = mark;
    vi.stubGlobal('sessionStorage', {getItem: () => kept, removeItem: () => (kept = null)});
    vi.stubGlobal('performance', {getEntriesByType: () => [{type}], now: () => 0, timeOrigin: 0});
    const made = visit('', {referrer});
    return {...made, left: () => kept};
  };

  it('plays no portal for its link back or for Back, and returns to the stop', () => {
    const linked = read('', 'navigate', 'https://spidy.amegh.me/bugle');
    expect(linked.laid).toHaveLength(0);
    expect(linked.replaceState).not.toHaveBeenCalled();
    const back = read('#skills', 'back_forward');
    expect(back.laid).toHaveLength(0);
    expect(back.replaceState).toHaveBeenCalledWith(null, '', '/#skills');
  });
  it('plays none when that page loads the city itself', () => {
    expect(read('now', 'reload').laid).toHaveLength(0);
  });
  it('is asked once, and leaves reloads and other ways in alone', () => {
    for (const [mark, type] of [
      ['', 'reload'],
      ['', 'navigate'],
      [null, 'back_forward'],
    ] as const) {
      const {shown, left} = read(mark, type);
      expect(shown()).toHaveLength(1);
      expect(left()).toBeNull();
    }
  });
});

describe('the ways of drawing it', () => {
  it('uses a worker, opens on the city and clears everything away', () => {
    const {shown, held, classes, frame} = visit('', {worker: true});
    const [worker] = workers;
    expect(worker.sent.map(m => m.kind)).toEqual(['start']);
    expect(shown()[0].style.background).toBe('#0d0b1a');
    worker.says({kind: 'first'});
    expect(shown()[0].style.background).toBe('');
    classes.add('ready');
    frame();
    expect(worker.sent.map(m => m.kind)).toEqual(['start', 'open']);
    worker.says({kind: 'done'});
    expect(shown()).toHaveLength(0);
    expect(held.size).toBe(0);
    expect(worker.ended).toBe(true);
    expect(onPage).not.toHaveBeenCalled();
  });
  it('draws on the page when the worker fails, errs or never wakes', () => {
    for (const trouble of [
      () => workers[0].says({kind: 'fail'}),
      () => workers[0].onerror!(),
      () => vi.advanceTimersByTime(3000),
    ]) {
      workers = [];
      const page = drawing();
      const {shown, laid, held} = visit('', {worker: true});
      trouble();
      expect(workers[0].ended).toBe(true);
      expect(page.hold.tell).toBeDefined();
      expect(laid).toHaveLength(2);
      expect(shown()).toHaveLength(1);
      expect([...held]).toEqual(['inert']);
    }
  });
  it('falls to the flat drawing without WebGL, and when WebGL throws or fails later', () => {
    expect(visit('').shown()).toHaveLength(1);
    onPage.mockImplementation(() => {
      throw new Error('shader');
    });
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    expect(visit('').shown()).toHaveLength(1);
    const page = drawing();
    const {shown, laid} = visit('');
    page.hold.tell!.fail();
    /* one canvas each for the worker that is not there, the page and the flat drawing */
    expect(laid).toHaveLength(3);
    expect(shown()).toHaveLength(1);
  });
  it('lets the page go when nothing can draw it', () => {
    const {shown, held} = visit('', {worker: true, pen: false});
    workers[0].says({kind: 'fail'});
    expect(shown()).toHaveLength(0);
    expect(held.size).toBe(0);
  });
});

describe('the watchdogs', () => {
  it('does not wait for a portal that never says it is open', () => {
    const page = drawing();
    const {shown, held, classes, frame} = visit('');
    classes.add('ready');
    frame();
    expect(page.open).toHaveBeenCalled();
    vi.advanceTimersByTime(2500);
    expect(shown()).toHaveLength(0);
    expect(held.size).toBe(0);
    expect(page.stop).toHaveBeenCalled();
  });
  it('gives up on the city after twenty seconds, with no frame drawn at all', () => {
    const page = drawing();
    const {shown, held, classes} = visit('');
    vi.advanceTimersByTime(20000);
    expect(classes.has('late')).toBe(true);
    expect(page.open).toHaveBeenCalled();
    vi.advanceTimersByTime(2500);
    expect(shown()).toHaveLength(0);
    expect(held.size).toBe(0);
  });
  it('lets the page go when the tab is hidden', () => {
    const {shown, held, heard, doc} = visit('');
    doc.visibilityState = 'hidden';
    heard.visibilitychange();
    expect(shown()).toHaveLength(0);
    expect(held.size).toBe(0);
  });
});

describe('the address of the crossing', () => {
  const middle = {through: true, x: 0.5, y: 0.5, i: 9};
  it('says where the rings are and which drawing', () => {
    expect(readCross('#portal')).toEqual(middle);
    expect(readCross('#portal=0.78,0.77,12')).toEqual({through: true, x: 0.78, y: 0.77, i: 12});
    expect(readCross('#portal=-3,7,9000')).toEqual({through: true, x: 0, y: 1, i: 120});
  });
  it('ignores nonsense', () => {
    for (const bad of ['', '1,2', '1,2,3,4', 'a,b,c', ',,', '0.1,0.2,NaN', '1e9,0,0'])
      expect(readCross('#portal=' + bad)).toEqual(middle);
    for (const other of ['', '#skills', '#portals', '#portal/x']) expect(readCross(other).through).toBe(false);
  });
  it('is taken out of the address whole', () => {
    expect(visit('#portal=0.78,0.77,9').replaceState).toHaveBeenCalledWith(null, '', '/');
  });
  it('counts twelve drawings a second on', () => {
    expect(drawingAt({x: 0, y: 0, i: 9, at: 1000}, 2000)).toBe(21);
    expect(drawingAt({x: 0, y: 0, i: 9, at: 1000}, 0)).toBe(9);
  });
  it('is painted by the page itself as amegh.me left it', () => {
    const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1],
      points: number[][] = [],
      pen = new Proxy(
        {},
        {
          get: (_, key) => (key === 'lineTo' ? (x: number, y: number) => points.push([x, y]) : () => {}),
          set: () => true,
        },
      ),
      canvas = {
        style: {setProperty() {}},
        getContext: () => pen,
        setAttribute() {},
        remove() {},
        isConnected: false,
        innerHTML: '',
      };
    const stubs = {
      location: {hash: '#portal=0.25,0.75,9'},
      window: {name: ''},
      localStorage: {getItem: () => null},
      matchMedia: () => ({matches: false}),
      document: {createElement: () => canvas, body: {append() {}}},
      addEventListener() {},
      setTimeout() {},
      performance: {now: () => 0},
      innerWidth: 800,
      innerHeight: 600,
    };
    new Function(...Object.keys(stubs), script)(...Object.values(stubs));
    expect(points).toHaveLength(4 * 22);
    /* and the first loader's four rings under it */
    expect(canvas.innerHTML.match(/<polygon/g)).toHaveLength(4);
    /* rift.ts's loop, ring 0 of drawing 9, its first corner */
    const noise = (n: number) => {
      const v = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return v - Math.floor(v);
    };
    const r = 0.81 ** 1.6 * Math.hypot(600, 450) * 1.136,
      a = (((noise(27) - 0.5) * 0.7) / 22) * Math.PI * 2,
      q = r * (1 + 0.09 * (0.35 + noise(27)));
    expect(points[0][0]).toBeCloseTo(200 + Math.cos(a) * q);
    expect(points[0][1]).toBeCloseTo(450 + Math.sin(a) * q);
  });
});
