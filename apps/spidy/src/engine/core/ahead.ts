/* what the first sight of a thing would otherwise make on the frame (its render objects, buffers, bindings, textures
   and pipelines) is made ahead, a little after each frame, while he rests. Nothing is drawn and nothing is shown: each
   thing is taken through the engine's own steps for every pass that draws it (the picture, the shadow, the water's
   mirror), stopping short of the draw. What a pass is drawn with is noted from the frames themselves.
   This reaches into the engine's private parts: look here first after an upgrade of three */
import * as THREE from 'three';
import type {WebGPURenderer} from 'three/webgpu';
import {store} from '@/app/store';
import {PLAIN} from '@/engine/core/grade';
import {live} from '@/engine/core/shared';
import {outside, turnView} from '@/engine/core/outside';

/** main thread spent after one frame: no new thing is begun past this */
const SLICE = 2.5;
/** pipelines being compiled at once */
const PENDING = 8;
/** units a second: a camera faster than this is travelling with him */
const STILL = 5;
/** how long it must have been still, and how often a finished scene is looked over for newcomers */
const SETTLE = 250,
  AGAIN = 1000;

/** the water's mirror: says where it looks from and into what, after letting its things in */
export interface Mirror {
  ready(): {camera: THREE.Camera; target: THREE.RenderTarget} | null;
}
export const mirrors = new Set<Mirror>();

interface Lights {
  getLights(): THREE.Light[];
  setLights(lights: THREE.Light[]): unknown;
}
interface Context {
  textures: unknown;
  depthTexture: unknown;
  depth: boolean;
  stencil: boolean;
  clippingContext: {updateGlobal(scene: THREE.Scene, camera: THREE.Camera): void; constructor: new () => unknown};
}
/** what one pass draws with */
interface Pass {
  context: Context;
  scene: THREE.Scene;
  camera: THREE.Camera;
  lights: THREE.Light[];
  node: Lights;
  clipping: unknown;
  override: THREE.Material | null;
}
type Handle = (
  object: THREE.Object3D,
  material: THREE.Material,
  scene: THREE.Scene,
  camera: THREE.Camera,
  node: Lights,
  group: unknown,
  clipping: unknown,
  passId?: string,
) => void;
/** the engine's own parts */
interface Inner {
  _renderObjectDirect: Handle;
  _handleObjectFunction: Handle;
  _currentRenderContext: Context | null;
  _renderTarget: THREE.RenderTarget | null;
  depth: boolean;
  stencil: boolean;
  _renderContexts: {get(t: THREE.RenderTarget, mrt: null, callDepth: number, camera: THREE.Camera): Context};
  _textures: {updateRenderTarget(t: THREE.RenderTarget): void; get(t: THREE.RenderTarget): Context};
  _objects: {get(...args: unknown[]): {drawRange: unknown; group: unknown}};
  _nodes: {nodeFrame: {renderId: number}; updateForRender(o: object): void};
  _geometries: {updateForRender(o: object): void};
  _bindings: {updateForRender(o: object): void};
  _pipelines: {getForRender(o: object, waits: Promise<unknown>[]): void};
  renderObject(...args: unknown[]): void;
}

/** share of the picture's height: on a weak device what is smaller is left out. That is under six points of the picture
    it draws, and a third of all it was asked to draw while he swings. Each thing costs the processor the same, however
    small it is, and that is what such a device has least of */
const SPECK = PLAIN ? 0.02 : 0.01;
const middle = new THREE.Vector3();
function speck(object: THREE.Object3D, material: THREE.Material, camera: THREE.PerspectiveCamera) {
  const {geometry} = object as THREE.Mesh,
    placed = material as {positionNode?: unknown; vertexNode?: unknown},
    many = object as {isInstancedMesh?: boolean; count?: number; isBatchedMesh?: boolean};
  /* where these are is not known here, or they are many in one, or they are on him */
  if (!geometry || !object.frustumCulled || object.userData.his || placed.positionNode || placed.vertexNode) return false;
  /* a street with no car in it, a web not yet shot */
  if (geometry.drawRange.count === 0 || (many.isInstancedMesh && many.count === 0)) return true;
  if (many.isInstancedMesh || many.isBatchedMesh) return false;
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  const {center, radius} = geometry.boundingSphere!,
    away = middle.copy(center).applyMatrix4(object.matrixWorld).distanceToSquared(camera.position),
    least = (SPECK * Math.tan((camera.fov * Math.PI) / 360) * object.matrixWorld.getMaxScaleOnAxis() ** -1) ** 2;
  return radius * radius < least * away;
}

const passes = {main: null as Pass | null, shadow: null as Pass | null, mirror: null as Pass | null};
let mirrorCamera: THREE.Camera | null = null;

/** notes, from the frames themselves, what each pass draws with. Before the first picture */
export function watchPasses(renderer: WebGPURenderer) {
  const inner = renderer as unknown as Inner & {watched?: boolean};
  if (inner.watched) return;
  inner.watched = true;
  live.before.add(turnView);
  const draw = inner._renderObjectDirect;
  inner._renderObjectDirect = function (object, material, scene, camera, node, group, clipping, passId) {
    const override = scene.overrideMaterial,
      kind = override
        ? (override as {isShadowPassMaterial?: boolean}).isShadowPassMaterial
          ? 'shadow'
          : null
        : camera === mirrorCamera
          ? 'mirror'
          : camera === live.camera && inner._renderTarget === live.target
            ? 'main'
            : null;
    if (kind) {
      const had = passes[kind],
        context = inner._currentRenderContext!;
      if (!had || had.context !== context || had.lights.length !== node.getLights().length)
        passes[kind] = {context, scene, camera, node, clipping, override, lights: node.getLights().slice()};
    }
    if (kind === 'main' && live.tier === 'low' && speck(object, material, live.camera!)) return;
    if (kind === 'main' && live.tier !== 'full' && outside(object, material)) return;
    draw.call(this, object, material, scene, camera, node, group, clipping, passId);
  };
}

/** the mirror's pass, made up before it has ever been drawn */
function reflected(inner: Inner, main: Pass): Pass | null {
  for (const mirror of mirrors) {
    const to = mirror.ready();
    if (!to) continue;
    const {camera, target} = to;
    mirrorCamera = camera;
    /* one drawing deep inside the picture's own */
    const context = inner._renderContexts.get(target, null, 1, camera);
    inner._textures.updateRenderTarget(target);
    const data = inner._textures.get(target);
    context.textures = data.textures;
    context.depthTexture = data.depthTexture;
    context.depth = inner.depth;
    context.stencil = inner.stencil;
    context.clippingContext ||= new (main.clipping as Context['clippingContext']).constructor() as never;
    context.clippingContext.updateGlobal(main.scene, camera);
    const lights: THREE.Light[] = [];
    main.scene.traverseVisible(o => {
      if ((o as THREE.Light).isLight && o.layers.test(camera.layers)) lights.push(o as THREE.Light);
    });
    return {...main, context, camera, lights, clipping: context.clippingContext};
  }
  return null;
}

interface Item {
  object: THREE.Mesh;
  pass: Pass;
  mark: string;
}

const drawable = (o: THREE.Object3D) => {
  const d = o as {isMesh?: boolean; isLine?: boolean; isPoints?: boolean; isSprite?: boolean};
  return d.isMesh || d.isLine || d.isPoints || d.isSprite;
};

/** follows the city from the first picture on; returns how to stop */
export function prepareAhead(renderer: WebGPURenderer, scene: THREE.Scene, camera: THREE.Camera) {
  const inner = renderer as unknown as Inner,
    done = new WeakMap<THREE.Object3D, Set<string>>(),
    was = camera.position.clone(),
    spot = new THREE.Vector3();
  let queue: Item[] = [],
    pending = 0,
    before = performance.now(),
    moved = before,
    looked = 0,
    raf = 0,
    timer = 0;

  /* everything in the city that some pass has not been made ready for, the nearest last (it is taken first) */
  function look() {
    const main = passes.main;
    if (!main) return;
    const all = [main, passes.shadow, passes.mirror ?? reflected(inner, main)],
      found: (Item & {far: number})[] = [];
    scene.updateMatrixWorld();
    scene.traverse(o => {
      const object = o as THREE.Mesh;
      if (!drawable(o) || !object.geometry?.attributes.position) return;
      const materials = ([] as THREE.Material[]).concat(object.material),
        mark = `${object.geometry.id}:${materials.map(m => m.id).join()}`;
      let far = -1;
      all.forEach((pass, i) => {
        if (!pass || !o.layers.test(pass.camera.layers) || (i === 1 && !o.castShadow)) return;
        const key = `${i}:${mark}`;
        if (done.get(o)?.has(key)) return;
        if (far < 0) far = spot.setFromMatrixPosition(o.matrixWorld).distanceToSquared(camera.position);
        found.push({object, pass, mark: key, far});
      });
    });
    queue = found.sort((a, b) => b.far - a.far);
  }

  /** the engine's steps up to, and short of, the draw */
  const make: Handle = (object, material, of, from, node, group, clipping, passId) => {
    const made = inner._objects.get(object, material, of, from, node, inner._currentRenderContext, clipping, passId),
      waits: Promise<unknown>[] = [];
    made.drawRange = (object as THREE.Mesh).geometry.drawRange;
    made.group = group;
    inner._geometries.updateForRender(made);
    inner._nodes.updateForRender(made);
    inner._bindings.updateForRender(made);
    inner._pipelines.getForRender(made, waits);
    if (!waits.length) return;
    pending++;
    const over = () => void pending--;
    void Promise.all(waits).then(over, over);
  };

  function ready({object, pass, mark}: Item) {
    let marks = done.get(object);
    if (!marks) done.set(object, (marks = new Set()));
    marks.add(mark);
    if (!object.parent) return;
    const {geometry} = object,
      materials = ([] as THREE.Material[]).concat(object.material),
      groups = Array.isArray(object.material) ? geometry.groups : [null],
      context = inner._currentRenderContext,
      handle = inner._handleObjectFunction,
      override = pass.scene.overrideMaterial,
      lights = pass.node.getLights();
    inner._currentRenderContext = pass.context;
    inner._handleObjectFunction = make;
    pass.scene.overrideMaterial = pass.override;
    pass.node.setLights(pass.lights);
    try {
      /* otherwise the first test of whether it is in the picture measures it on the frame */
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      for (const group of groups) {
        const material = materials[group ? group.materialIndex! : 0];
        if (material?.visible)
          inner.renderObject(object, pass.scene, pass.camera, geometry, material, group, pass.node, pass.clipping);
      }
    } catch (e) {
      console.warn('prepare', e);
    } finally {
      inner._currentRenderContext = context;
      inner._handleObjectFunction = handle;
      pass.scene.overrideMaterial = override;
      pass.node.setLights(lights);
    }
  }

  /* after the frame has been drawn */
  function slice() {
    const began = performance.now();
    if (began - moved < SETTLE || store.get().shown === null) return;
    if (!queue.length) {
      if (began - looked < AGAIN) return;
      looked = began;
      look();
      return;
    }
    inner._nodes.nodeFrame.renderId++;
    while (queue.length && pending < PENDING && performance.now() - began < SLICE) ready(queue.pop()!);
  }

  const tick = (now: number) => {
    const passed = Math.max(1, now - before) / 1000;
    before = now;
    if (camera.position.distanceTo(was) / passed > STILL) {
      moved = performance.now();
      /* where he lands, what is nearest is another thing */
      queue = [];
      looked = 0;
    }
    was.copy(camera.position);
    clearTimeout(timer);
    timer = window.setTimeout(slice);
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    mirrors.clear();
    passes.main = passes.shadow = passes.mirror = mirrorCamera = null;
  };
}
