/* the heavy half of the city's lighting: still shadow maps of the city round the stop he is at and the one he flies to,
   and one tower built in full in place of a plain one */
import * as THREE from 'three/webgpu';
import {attribute, color, float, floor, fract, min, mix, shadow, sin, uniform, vec3} from 'three/tsl';
import {createSkyscraperMaterial, SkyscraperGenerator} from 'three/examples/jsm/generators/city/SkyscraperGenerator.js';
import {dropped} from '@/engine/city/cells';
import {GY} from '@/engine/city/layout';
import {live, look} from '@/engine/core/shared';
import {U} from '@/engine/sky/uniforms';
import {between, type Ground, sample, sunAt} from './sample';

/* ---- far shadows ---- */

/** half the width of the still map, and how far down the avenue from the place its middle lies */
const SPAN = 130,
  AHEAD = 45;
/** the layer the culled copies' complete sources rest on: see `city/scatter.ts` */
const SOURCES = 30;

/** a light in name only: the still map needs a place and a direction, and throws no light of its own */
class Lamp extends THREE.Object3D {
  target = new THREE.Object3D();
  castShadow = true;
  shadow!: THREE.DirectionalLightShadow;
}

/** the near map, which follows him, and the still one, whichever is darker */
class Both extends THREE.ShadowBaseNode {
  constructor(
    light: THREE.Light,
    private parts: {near: unknown; far: unknown; share: THREE.Node<'float'>},
  ) {
    super(light);
  }
  setup() {
    const {near, far, share} = this.parts;
    return min(near as THREE.Node<'float'>, mix(float(1), far as THREE.Node<'float'>, share));
  }
}

/** one still map and the node that draws it */
function stillMap(ground: Ground, sun: THREE.DirectionalLight) {
  const lamp = new Lamp(),
    still = sun.shadow.clone();
  lamp.shadow = still;
  still.autoUpdate = false;
  still.intensity = 1;
  still.mapSize.setScalar(2048);
  still.bias = -0.0006;
  still.normalBias = 0.2;
  still.radius = 1;
  Object.assign(still.camera, {left: -SPAN, right: SPAN, bottom: -SPAN, top: SPAN, near: 10, far: 600});
  still.camera.layers.set(0);
  still.camera.layers.enable(1);
  still.camera.layers.enable(SOURCES);
  const node = shadow(lamp as unknown as THREE.DirectionalLight, still),
    draws = node as unknown as {renderShadow(frame: unknown): void; shadowMap: THREE.RenderTarget | null},
    render = draws.renderShadow.bind(draws);
  draws.renderShadow = frame => {
    /* the culled copies hold only what the camera sees: their sources are drawn instead */
    const hidden = [...ground.movers(), ...live.scene!.children.filter(o => o.name === 'near')].filter(o => o.visible);
    hidden.forEach(o => (o.visible = false));
    render(frame);
    hidden.forEach(o => (o.visible = true));
  };
  return {
    node,
    draws,
    shadow: still,
    /** the stop it was drawn for, and from where */ stop: -1,
    from: new THREE.Vector3(),
    aimAt(stop: number, towards: THREE.Vector3) {
      if (this.stop === stop && this.from.distanceTo(towards) < 0.012) return false;
      this.stop = stop;
      this.from.copy(towards);
      const {position, azimuth} = ground.stops[stop]!,
        a = azimuth * (Math.PI / 180),
        [x, , z] = position as [number, number, number],
        /* the middle of the map lies ahead of the camera */
        middle = new THREE.Vector3(x - Math.sin(a) * AHEAD, 20, z - Math.cos(a) * AHEAD);
      lamp.position.copy(middle).addScaledVector(towards, 300);
      lamp.target.position.copy(middle);
      lamp.updateMatrixWorld();
      lamp.target.updateMatrixWorld();
      still.needsUpdate = true;
      return true;
    },
  };
}

/* one map for the even stops and one for the odd: between two stops each has one of them, and they are crossed over as
   the sun turns. A map is drawn anew only while it counts for nothing, so nothing is seen to change */
function farShadows(ground: Ground, sun: THREE.DirectionalLight) {
  const maps = [stillMap(ground, sun), stillMap(ground, sun)],
    [even, odd] = maps as [ReturnType<typeof stillMap>, ReturnType<typeof stillMap>],
    share = uniform(0),
    turn = uniform(0),
    far = mix(even.node as unknown as THREE.Node<'float'>, odd.node as unknown as THREE.Node<'float'>, turn);
  (sun.shadow as {shadowNode?: unknown}).shadowNode = new Both(sun, {near: shadow(sun), far, share});
  /* the light's own node is thrown away, so that it is built again with this one */
  sun.dispatchEvent({type: 'dispose'} as never);
  sample.far = () => (even.draws.shadowMap && odd.draws.shadowMap ? {maps: [even.node, odd.node], turn: turn} : null);
  const towards = new THREE.Vector3(),
    moon = new THREE.Vector3();
  /* drawn afresh the first few times: before the city is shown, not every program of the map's is ready */
  let first = 4;
  return () => {
    if (first > 0) {
      first--;
      maps.forEach(m => (m.stop = -1));
    }
    /* by night the moon throws nothing this far */
    share.value = sample.weight * (1 - THREE.MathUtils.smoothstep(U.uDarkness.value, 0.62, 0.85));
    if (sample.weight === 0) return;
    const {i, next, t} = between();
    turn.value = i % 2 ? 1 - t : t;
    for (const stop of [i, next]) {
      sunAt(stop, towards);
      if (U.uDarkness.value > 0.62) towards.lerp(moon.copy(look.sunDir), 1).normalize();
      /* at the last stop there is no next one */
      if (stop === next && next === i) break;
      maps[stop % 2]!.aimAt(stop, towards);
    }
  };
}

/* ---- one tower built in full ---- */

/** where down the avenue, from the place, the plain box to be replaced is looked for */
const TOWER_AHEAD = 55;
/** its stone: warm and pale, so that its piers and ledges are seen against the glass round it */
const TERRACOTTA = 0xb89472;

function tower(ground: Ground) {
  const scene = live.scene!,
    [, , z] = ground.stops[ground.tower]!.position as [number, number, number],
    {boxes} = ground,
    /* a plain building in one piece, across the avenue on the front row */
    index = boxes
      .map((b, i) => ({b, i}))
      .filter(
        ({b}) =>
          b[0]! < 0 && b[0]! > -30 && b[5]! > 34 && boxes.filter(o => o[0] === b[0] && o[1] === b[1]).length === 1,
      )
      .sort((p, q) => Math.abs(p.b[1]! - (z - TOWER_AHEAD)) - Math.abs(q.b[1]! - (z - TOWER_AHEAD)))[0]?.i;
  if (index === undefined) return null;
  const [bx, bz, w, d, y0, y1] = boxes[index] as number[];
  const walls = scene.children.find(o => (o as THREE.InstancedMesh).geometry?.getAttribute?.('aInfo')) as
    THREE.InstancedMesh | undefined;
  if (!walls) return null;

  const paint = createSkyscraperMaterial(color(TERRACOTTA)),
    night = uniform(0);
  /* a third of its windows are lit after dark, each pane told by the middle of its room, in the city's warm tones */
  const room = floor(attribute<'vec3'>('roomCenter', 'vec3').mul(2).add(0.25)),
    roll = fract(sin(room.dot(vec3(12.9898, 78.233, 37.719))).mul(43758.5453)),
    part = attribute<'float'>('partId', 'float'),
    pane = part.sub(4).abs().lessThan(0.5).or(part.sub(6).abs().lessThan(0.5)),
    warm = mix(color(0xff9d4a), color(0xffd39a), fract(roll.mul(17)));
  paint.emissiveNode = warm
    .mul(fract(roll.mul(53)).mul(0.6).add(0.25))
    .mul(pane.and(roll.lessThan(0.45)).select(float(1), float(0)))
    .mul(night);
  const mesh = new SkyscraperGenerator(
    {
      seed: 11,
      totalHeight: y1! - y0!,
      floorHeight: 3.6,
      footprint: {width: w!, depth: d!},
      chamferWidth: 2,
    },
    paint,
  ).build();
  /* fitted to the box it takes the place of: no flight comes nearer than before */
  mesh.geometry.computeBoundingBox();
  const bounds = mesh.geometry.boundingBox!,
    had = bounds.getSize(new THREE.Vector3()),
    middle = bounds.getCenter(new THREE.Vector3());
  mesh.scale.set(w! / had.x, (y1! - y0!) / had.y, d! / had.z);
  mesh.position.set(bx! - middle.x * mesh.scale.x, y0! - bounds.min.y * mesh.scale.y, bz! - middle.z * mesh.scale.z);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.name = 'sample-tower';
  mesh.visible = false;
  mesh.updateMatrixWorld();
  scene.add(mesh);
  if (import.meta.env.DEV)
    console.info(`tower: box ${index} at ${bx},${bz}, ${mesh.geometry.attributes.position!.count / 3} triangles`);

  /* the plain box, and the pieces hung on its fronts, are shrunk to nothing while the tower stands */
  const taken: {of: THREE.InstancedMesh; i: number; was: THREE.Matrix4}[] = [],
    M = new THREE.Matrix4(),
    none = new THREE.Matrix4().makeScale(0, 0, 0),
    take = (of: THREE.InstancedMesh, i: number) => {
      const was = new THREE.Matrix4();
      of.getMatrixAt(i, was);
      taken.push({of, i, was});
    };
  take(walls, index);
  for (const of of (scene.getObjectByName('facades')?.children ?? []) as THREE.InstancedMesh[])
    for (let i = 0; i < of.count; i++) {
      of.getMatrixAt(i, M);
      const [px, py, pz] = [M.elements[12]!, M.elements[13]!, M.elements[14]!];
      if (Math.abs(px - bx!) < w! / 2 + 0.6 && Math.abs(pz - bz!) < d! / 2 + 0.6 && py > y0! && py < y1! + 1)
        take(of, i);
    }
  let stands = false;
  return () => {
    night.value = THREE.MathUtils.smoothstep(U.uDarkness.value, 0.3, 0.85);
    const want = sample.on && sample.weight > 0;
    if (want === stands) return;
    stands = mesh.visible = want;
    dropped.box = want ? index : -1;
    for (const {of, i, was} of taken) {
      of.setMatrixAt(i, want ? none : was);
      of.instanceMatrix.needsUpdate = true;
    }
  };
}

/* ---- the built fronts throw and take shade, and the street takes it ---- */

function facadeShade() {
  /* a low sun ahead makes the viaduct's iron glitter and break up: it is held matt while the sample is seen */
  let iron: THREE.MeshStandardMaterial | undefined,
    was0: [number, number] = [0, 0];
  const matt = () => {
    if (!iron) {
      iron = (live.scene!.getObjectByName('viaduct') as THREE.Mesh | undefined)?.material as
        THREE.MeshStandardMaterial | undefined;
      if (iron) was0 = [iron.roughness, iron.metalness];
    }
    if (!iron) return;
    iron.roughness = THREE.MathUtils.lerp(was0[0], 0.95, sample.weight);
    iron.metalness = THREE.MathUtils.lerp(was0[1], 0.1, sample.weight);
  };
  const scene = live.scene!,
    sources = (scene.getObjectByName('facades')?.children ?? []) as THREE.InstancedMesh[],
    shapes = new Set(sources.map(m => m.geometry.attributes.position)),
    copies = (scene.getObjectByName('near')?.children ?? []) as THREE.InstancedMesh[],
    all = [...sources, ...copies.filter(m => shapes.has(m.geometry.attributes.position))],
    was = all.map(m => m.castShadow),
    /* the slabs the city stands on */
    ground = (scene.children as THREE.Mesh[]).filter(
      m => m.isMesh && (m.geometry as THREE.BoxGeometry).parameters?.height === 4 && m.position.y === GY - 2,
    ),
    took = ground.map(m => m.receiveShadow);
  let casting = false;
  return () => {
    matt();
    const want = sample.weight > 0;
    if (want === casting) return;
    casting = want;
    all.forEach((m, i) => (m.castShadow = want || was[i]!));
    ground.forEach((m, i) => (m.receiveShadow = want || took[i]!));
  };
}

/** made once, before the city is first compiled, so that nothing is made again in view */
export function makeKit(ground: Ground) {
  const sun = live.scene!.children.find(o => o.castShadow && (o as THREE.DirectionalLight).isDirectionalLight) as
    THREE.DirectionalLight | undefined;
  if (!sun) return;
  const steps = [facadeShade(), tower(ground), farShadows(ground, sun)];
  const run = () => steps.forEach(step => step?.());
  live.before.add(run);
}
