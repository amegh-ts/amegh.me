/* the rain map: the height of the highest surface under the sky round the focus, seen straight from above */
import * as THREE from 'three/webgpu';
import {clamp, float, max, mix, positionWorld, smoothstep, step, texture, uniform, uv, vec2, vec4} from 'three/tsl';
import type {Node} from 'three/webgpu';
import type {World} from '../world';
import {NOISE} from './noise';

export const MAP_SPAN = 40;
const HIGH = 120;

const target = new THREE.RenderTarget(512, 512, {
  type: THREE.HalfFloatType,
  minFilter: THREE.NearestFilter,
  magFilter: THREE.NearestFilter,
  generateMipmaps: false,
});
/* heights and their squares, blurred: from one filtered look they give the share of the ground round a point that
   lies open, smooth at any distance, where the sharp map would draw its steps */
const soft = new THREE.RenderTarget(512, 512, {type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false}),
  half = soft.clone();
const LOW = -8,
  TOP = 16;
const centre = uniform(new THREE.Vector2()),
  base = uniform(0);

/** height of the highest surface at world x,z; -1000 where there is none or the map does not reach */
export function heightAt(xz: Node<'vec2'>): Node<'float'> {
  const at = xz.sub(centre).div(MAP_SPAN).add(0.5);
  const s = texture(target.texture, at).level(float(0));
  const inside = step(0, at.x).mul(step(at.x, 1)).mul(step(0, at.y)).mul(step(at.y, 1));
  return mix(float(-1000), s.r.add(base), s.a.mul(inside));
}

/** 1 under the sky, softly 0 under cover and on faces that look down */
export function openAt(at: Node<'vec3'>, normal: Node<'vec3'>): Node<'float'> {
  const level = smoothstep(0.6, 0.9, normal.y);
  /* a slight wobble, level ground only: down a wall it would draw stripes */
  const wobble = texture(NOISE, at.xz.div(0.9)).ga.sub(0.5).mul(0.16).mul(level);
  /* step well off an upright face, or it reads its own top edge as a roof over it */
  const p = at.xz.add(normal.xz.mul(0.6)).add(wobble);
  const uvs = p.sub(centre).div(MAP_SPAN).add(0.5);
  const m = texture(soft.texture, uvs).level(float(0)).rg;
  const variance = max(m.g.sub(m.r.mul(m.r)), 0.015);
  const above = max(m.r.sub(at.y.sub(base)).sub(0.14), 0);
  const share = variance.div(variance.add(above.mul(above)));
  const inside = step(0, uvs.x).mul(step(uvs.x, 1)).mul(step(0, uvs.y)).mul(step(uvs.y, 1));
  return mix(float(1), smoothstep(0.08, 0.7, share), inside).mul(smoothstep(-0.6, -0.1, normal.y));
}

/* two passes of a bell blur, across then down, about half a unit to each side */
function makeBlur(size: number) {
  const reach = uniform(new THREE.Vector2());
  const WEIGHTS = [0.16, 0.15, 0.12, 0.09, 0.06, 0.03];
  const pass = (from: THREE.Texture, first: boolean) => {
    const read = (k: number) => {
      const s = texture(from, uv().add(reach.mul(k))).level(float(0));
      if (!first) return s.rg;
      const h = mix(float(LOW), clamp(s.r, LOW, TOP), s.a);
      return vec2(h, h.mul(h));
    };
    let sum: Node<'vec2'> = read(0).mul(WEIGHTS[0]!);
    let total = WEIGHTS[0]!;
    for (let i = 1; i < WEIGHTS.length; i++) {
      sum = sum.add(read(i).add(read(-i)).mul(WEIGHTS[i]!));
      total += 2 * WEIGHTS[i]!;
    }
    const m = new THREE.MeshBasicNodeMaterial({depthTest: false, depthWrite: false});
    m.fragmentNode = vec4(sum.div(total), 0, 1);
    return new THREE.QuadMesh(m);
  };
  const across = pass(target.texture, true),
    down = pass(half.texture, false);
  /* world units between one look and the next */
  const step_ = 0.095 / MAP_SPAN;
  return {
    size,
    draw(renderer: THREE.WebGPURenderer) {
      reach.value.set(step_, 0);
      renderer.setRenderTarget(half);
      across.render(renderer);
      reach.value.set(0, step_);
      renderer.setRenderTarget(soft);
      down.render(renderer);
    },
    dispose() {
      (across.material as THREE.Material).dispose();
      (down.material as THREE.Material).dispose();
    },
  };
}

/** drawn again when the scene settles and then about once a second */
export function makeMapper(world: World) {
  const size = world.light ? 256 : 512;
  target.setSize(size, size);
  soft.setSize(size, size);
  half.setSize(size, size);
  const blur = makeBlur(size);
  const camera = new THREE.OrthographicCamera(-MAP_SPAN / 2, MAP_SPAN / 2, MAP_SPAN / 2, -MAP_SPAN / 2, 0.1, HIGH * 3);
  camera.up.set(0, 0, -1);
  const height = new THREE.MeshBasicNodeMaterial({side: THREE.DoubleSide});
  height.fragmentNode = vec4(positionWorld.y.sub(base), 0, 0, 1);
  const hidden: THREE.Object3D[] = [],
    clear = new THREE.Color();
  let wait = 0,
    drawn = 0,
    still = 0;

  const ball = new THREE.Sphere(),
    last = new THREE.Vector3(Infinity, 0, 0);

  /* only what is near and big enough to keep rain off the ground: walls and roofs, not their trimmings */
  function slight(mesh: THREE.Mesh) {
    const many = mesh as THREE.InstancedMesh & {isBatchedMesh?: boolean};
    /* the far city's copies and the sea */
    if (many.isBatchedMesh || mesh.name === 'sea') return true;
    /* of the instanced things only the building boxes */
    if (many.isInstancedMesh) return !mesh.geometry.attributes.aInfo;
    if (!mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere();
    ball.copy(mesh.geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld);
    const off = Math.max(Math.abs(ball.center.x - world.focus.x), Math.abs(ball.center.z - world.focus.z));
    return ball.radius < 0.5 || off - ball.radius > MAP_SPAN / 2;
  }

  function leftOut(o: THREE.Object3D) {
    if (o.userData.noRainMap) return true;
    const any = o as THREE.Object3D & {isPoints?: boolean; isSprite?: boolean; isLine?: boolean};
    if (any.isPoints || any.isSprite || any.isLine) return true;
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return false;
    const m = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshPhysicalMaterial;
    /* a dome seen from inside is sky, not a roof */
    return m.transparent || m.transmission > 0 || m.side === THREE.BackSide || slight(mesh);
  }

  function draw() {
    const {renderer, scene, focus} = world;
    const texel = MAP_SPAN / size,
      x = Math.round(focus.x / texel) * texel,
      z = Math.round(focus.z / texel) * texel;
    scene.traverseVisible(o => {
      if (leftOut(o)) hidden.push(o);
    });
    for (const o of hidden) o.visible = false;
    centre.value.set(x, z);
    base.value = focus.y;
    camera.position.set(x, focus.y + HIGH, z);
    camera.lookAt(x, focus.y, z);
    camera.updateMatrixWorld();
    const was = renderer.getRenderTarget(),
      mrt = renderer.getMRT(),
      alpha = renderer.getClearAlpha(),
      {background, backgroundNode, overrideMaterial} = scene;
    renderer.getClearColor(clear);
    renderer.setClearColor(0x000000, 0);
    renderer.setMRT(null);
    renderer.setRenderTarget(target);
    scene.background = null;
    scene.backgroundNode = null;
    scene.overrideMaterial = height;
    renderer.render(scene, camera);
    scene.overrideMaterial = overrideMaterial;
    blur.draw(renderer);
    scene.background = background;
    scene.backgroundNode = backgroundNode;
    renderer.setRenderTarget(was);
    renderer.setMRT(mrt);
    renderer.setClearColor(clear, alpha);
    for (const o of hidden) o.visible = true;
    hidden.length = 0;
  }

  return {
    update(dt: number) {
      wait -= dt;
      if (wait > 0) return;
      /* soon again at first, while meshes are still arriving; after that when the eye has moved on, or seldom */
      wait = drawn < 4 ? 0.25 : 1;
      if (drawn >= 4 && ++still < 6 && last.distanceTo(world.focus) < 3) return;
      still = 0;
      drawn++;
      last.copy(world.focus);
      draw();
    },
    warm: draw,
    /** after a dry spell with no drawing: the next update draws */
    again() {
      wait = 0;
      still = 6;
    },
    dispose() {
      height.dispose();
      target.dispose();
      soft.dispose();
      half.dispose();
      blur.dispose();
    },
  };
}
