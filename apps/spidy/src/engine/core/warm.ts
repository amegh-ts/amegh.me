/* programs compile off the frame, as in the original. The new engine compiles for the format it will draw into, and
   takes a real object to walk, so parts are compiled one by one */
import * as THREE from 'three';
import type {WebGPURenderer} from 'three/webgpu';
import {mapsIn} from '@/engine/city/maps';
import {prepareAhead, watchPasses} from '@/engine/core/ahead';
import {type Gentle, GONE, outOfSight} from '@/engine/core/unseen';
import {live} from '@/engine/core/shared';

/** a lost or wedged device never reports ready: draw anyway and let the frame pay */
const LONGEST = 20000;
/** main thread spent at a time on asking for programs, ms */
const SLICE = 4,
  /** the same behind the loading cover */ LOADING = 30;

interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
  /** how what is not out of sight comes in */ gentle?: Gentle;
}
let stage: Stage | null = null;

/** starts the engine, and whatever must be in the scene before the first program is built */
async function started(renderer: WebGPURenderer) {
  await renderer.init();
  endOfLinks ??= linkTogether(renderer);
  watchPasses(renderer);
  live.ready.forEach(f => f());
  live.ready.clear();
}

/** WebGL answers no question while it links a program: the engine asks a dozen after each one, and stood waiting for the
    next one every time. While the city loads, all are asked once nothing is being linked. Returns the end of it */
function linkTogether(renderer: WebGPURenderer) {
  const backend = renderer.backend as unknown as {
      isWebGPUBackend?: boolean;
      createRenderPipeline(object: object, waits: unknown[] | null): void;
      _completeCompile(object: object, pipeline: object): void;
      draw(object: {pipeline: object}, info: unknown): void;
      get(of: object): {pipeline?: unknown; programGPU?: unknown};
    },
    {createRenderPipeline: make, _completeCompile: complete, draw: paint} = backend,
    asked: [object, object][] = [];
  if (backend.isWebGPUBackend) return () => {};
  /* one that is made on the spot is needed on the spot */
  let onTheSpot = false;
  /* a light that was given new shadows meanwhile has thrown its programs away: nothing is left to ask those */
  const answer = () =>
    asked
      .splice(0)
      .forEach(([object, pipeline]) => backend.get(pipeline).programGPU && complete.call(backend, object, pipeline));
  backend.createRenderPipeline = (object, waits) => {
    onTheSpot = !waits;
    try {
      make.call(backend, object, waits);
    } finally {
      onTheSpot = false;
    }
  };
  backend._completeCompile = (object, pipeline) =>
    onTheSpot ? complete.call(backend, object, pipeline) : void asked.push([object, pipeline]);
  /* a small drawing of its own, such as the sky's light, may need one of them already */
  backend.draw = (object, info) => {
    if (asked.length && !backend.get(object.pipeline).pipeline) answer();
    paint.call(backend, object, info);
  };
  return () => {
    answer();
    /* not `draw`: others have put their own round it by now */
    Object.assign(backend, {createRenderPipeline: make, _completeCompile: complete});
  };
}
let endOfLinks: (() => void) | undefined;

export async function compiled(
  renderer: THREE.WebGLRenderer,
  object: THREE.Object3D,
  camera: THREE.Camera,
  scene?: THREE.Scene,
  show: THREE.Object3D[] = [],
) {
  const r = renderer as unknown as WebGPURenderer;
  await started(r);
  await compileOne(r, object, camera, scene, show);
}

/** the part of it that is done at once is done when this returns */
function compileOne(
  r: WebGPURenderer,
  object: THREE.Object3D,
  camera: THREE.Camera,
  scene?: THREE.Scene,
  show: THREE.Object3D[] = [],
) {
  /* the walk over the objects is done before the first pause, so what is shown here is hidden again at once */
  const was = r.getRenderTarget();
  show.forEach(o => (o.visible = true));
  r.setRenderTarget(live.target);
  const work = r.compileAsync(object, camera, scene).catch((e: unknown) => console.warn('compile', e));
  r.setRenderTarget(was);
  show.forEach(o => (o.visible = false));
  return Promise.race([work, new Promise(done => setTimeout(done, LONGEST))]);
}

/** only what would be drawn now */
/** the first asking does not wait for the drawing ahead, so that what joins the city meanwhile is compiled beside it:
    `drawnAhead`, just before the first picture, does */
let early: Promise<void> | undefined;
export async function compiledShown(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) {
  await Promise.all([compiled(renderer, scene, camera), mapsIn()]);
  if (early) await Promise.all([early, live.prepare?.()]);
  else early = live.prepare?.();
}
/** the last thing before the first picture */
export async function drawnAhead() {
  await early;
  endOfLinks?.();
}

/** the city says where things are drawn; returns a cleanup */
export function warmUp(next: Stage) {
  stage = next;
  shown = false;
  early = undefined;
  waiting = [];
  return () => {
    endAhead?.();
    endAhead = null;
    if (stage === next) stage = null;
    endOfLinks = undefined;
  };
}

const drawn = (o: THREE.Object3D) => 'material' in o;

let shown = false,
  waiting: {go: () => void; fresh: THREE.Object3D[]; wanted?: () => boolean; ease?: () => void}[] = [];

export function onShow() {
  shown = true;
  /* from here on, what is out of sight is made ready while he rests */
  if (stage) endAhead ??= prepareAhead(stage.renderer as unknown as WebGPURenderer, stage.scene, stage.camera);
}
let endAhead: (() => void) | null = null;

/** how many wait for a good moment to come in softly */
export const softly = () => waiting.filter(w => w.ease).length;

export function admit(covered: boolean) {
  if (!waiting.length || !stage) return false;
  const {gentle} = stage,
    camera = stage.camera as THREE.PerspectiveCamera,
    calm = !!gentle?.ready(),
    /* settled for all of them before the first goes in: those of one moment come in together */
    now = waiting.map(({fresh, wanted, ease}): {goes: boolean; ease?: () => void; soft?: boolean} => {
      if (covered || outOfSight(camera, fresh, GONE)) return {goes: true};
      if (wanted?.()) return {goes: true, ease};
      /* in view it may only melt in, near or far: left to wait for him to look away, the next stop's pier was missing
         for as long as he hung in sight of it */
      return {goes: gentle ? calm : outOfSight(camera, fresh), soft: !!gentle};
    }),
    going = waiting.filter((_, i) => now[i]!.goes);
  if (!going.length) return false;
  const own = now.find(n => n.goes && n.ease)?.ease,
    soft = going.filter(w => now[waiting.indexOf(w)]!.soft).flatMap(w => w.fresh);
  /* one of them alone may ask for the whole picture */
  if (own) own();
  else if (soft.length) gentle!.ease(soft);
  waiting = waiting.filter((_, i) => !now[i]!.goes);
  going.forEach(w => w.go());
  return true;
}

export async function warmed<T>(
  add: () => T | Promise<T>,
  atOnce = false,
  /** he is there waiting for it: it enters as soon as it is ready, in view or not */ wanted?: () => boolean,
  /** called as it is let in, before anything of it is drawn */ entered?: (made: T) => void,
  /** called just before it comes in where it can be seen, for it to come in softly */ ease?: () => void,
): Promise<T> {
  const had = new Set<THREE.Object3D>();
  stage?.scene.traverse(o => had.add(o));
  const made = await add();
  if (!stage) {
    entered?.(made);
    return made;
  }
  const {renderer, scene, camera} = stage,
    fresh: THREE.Object3D[] = [];
  scene.traverse(o => {
    if (drawn(o) && !had.has(o)) fresh.push(o);
  });
  if (!fresh.length) {
    entered?.(made);
    return made;
  }
  const hidden = fresh.filter(o => o.visible);
  for (const o of hidden) {
    o.visible = false;
    o.userData.waiting = true;
  }
  await new Promise(done => setTimeout(done));
  /* a few at a time: all of them at once held up the frame */
  const r = renderer as unknown as WebGPURenderer,
    works: Promise<unknown>[] = [];
  await started(r);
  let began = performance.now();
  for (const o of hidden) {
    works.push(compileOne(r, o, camera, scene, [o]));
    if (performance.now() - began < (shown ? SLICE : LOADING)) continue;
    await new Promise(done => setTimeout(done));
    began = performance.now();
  }
  await Promise.all(works);
  const reveal = () => {
    for (const o of hidden) {
      o.visible = true;
      delete o.userData.waiting;
    }
    entered?.(made);
  };
  if (shown && !atOnce)
    await new Promise<void>(done =>
      waiting.push({
        go: () => {
          reveal();
          done();
        },
        fresh: hidden,
        wanted,
        ease,
      }),
    );
  else reveal();
  return made;
}
