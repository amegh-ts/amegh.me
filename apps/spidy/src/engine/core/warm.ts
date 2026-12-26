/* shaders compile off the frame: everything is made ready before it is first drawn, so no first sight of a thing
   stalls the city */
import type * as THREE from 'three';
import {outOfSight} from './unseen';

/** a lost or wedged context never reports ready: draw anyway and let the frame pay */
const LONGEST = 4000;

interface Stage {
  renderer: THREE.WebGLRenderer;
  scene: THREE.Scene;
  camera: THREE.Camera;
}
let stage: Stage | null = null;

export function compiled(
  renderer: THREE.WebGLRenderer,
  object: THREE.Object3D,
  camera: THREE.Camera,
  scene?: THREE.Scene,
) {
  return Promise.race([
    renderer.compileAsync(object, camera, scene).catch(() => {}),
    new Promise(done => setTimeout(done, LONGEST)),
  ]);
}

/** three's compile walks everything it is given, so to compile part of the city it is given a view of just that part.
 * The lights are still taken from the whole scene */
function part(
  renderer: THREE.WebGLRenderer,
  walk: (f: (o: THREE.Object3D) => void) => void,
  camera: THREE.Camera,
  scene: THREE.Scene,
) {
  const view = {traverse: walk, traverseVisible() {}};
  return compiled(renderer, view as unknown as THREE.Object3D, camera, scene);
}

/** only what would be drawn now */
export const compiledShown = (renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera) =>
  part(renderer, f => scene.traverseVisible(f), camera, scene);

/** the city says where things are drawn; returns a cleanup */
export function warmUp(next: Stage) {
  stage = next;
  shown = false;
  waiting = [];
  return () => {
    if (stage === next) stage = null;
  };
}

const drawn = (o: THREE.Object3D) => 'material' in o;

/* once the city is on show, what arrives late stays hidden until it can join unseen */
let shown = false,
  waiting: {go: () => void; fresh: THREE.Object3D[]}[] = [];

/** the first picture is out: from now on newcomers wait for `admit` */
export function onShow() {
  shown = true;
}

/** called each frame: lets in what nobody would see arrive. `covered`: the whole picture is being changed */
export function admit(covered: boolean) {
  if (!waiting.length || !stage) return false;
  const {camera} = stage;
  const before = waiting.length;
  waiting = waiting.filter(({go, fresh}) => {
    if (!covered && !outOfSight(camera as THREE.PerspectiveCamera, fresh)) return true;
    go();
    return false;
  });
  return waiting.length < before;
}

/** runs `add`, which puts new things in the city, and holds them back until their programs are ready and, after the
 * first picture, until they are out of sight */
export async function warmed<T>(add: () => T | Promise<T>, atOnce = false): Promise<T> {
  const had = new Set<THREE.Object3D>();
  stage?.scene.traverse(o => had.add(o));
  const made = await add();
  if (!stage) return made;
  const {renderer, scene, camera} = stage,
    fresh: THREE.Object3D[] = [];
  scene.traverse(o => {
    if (drawn(o) && !had.has(o)) fresh.push(o);
  });
  if (!fresh.length) return made;
  const hidden = fresh.filter(o => o.visible);
  for (const o of hidden) {
    o.visible = false;
    o.userData.waiting = true;
  }
  /* building them may just have filled a frame: the programs get the next task */
  await new Promise(done => setTimeout(done));
  await part(renderer, f => fresh.forEach(f), camera, scene);
  const reveal = () => {
    for (const o of hidden) {
      o.visible = true;
      delete o.userData.waiting;
    }
  };
  /* shown in the very frame that lets them in, so that the copy for far off is taken with them */
  if (shown && !atOnce)
    await new Promise<void>(done =>
      waiting.push({
        go: () => {
          reveal();
          done();
        },
        fresh: hidden,
      }),
    );
  else reveal();
  return made;
}
