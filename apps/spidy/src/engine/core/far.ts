/* nothing may appear in front of the visitor. What is only drawn near him (marked `userData.far`) has a still copy
   for the rest of the time, so switching between the two changes nothing seen. All the copies together are joined
   into a handful of drawing calls: what differs in their paint is carried on their points.
   A copy is a lot of work, so it is taken a little at a time, while the city loads or while he rests. Until a thing has
   its copy it is simply left in the picture whole: nothing is ever copied in the middle of a swing */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {clearOfPicture, type Gentle, GONE, HAZED, seen} from '@/engine/core/unseen';
import {makeSheets} from '@/engine/core/sheets';
import {live} from '@/engine/core/shared';
import {pixelAt, seenFrom, type Eyes} from './farSeen';
import {farPaint} from '@/engine/core/farPaint';
import {cut, facing, fill, lean, set, thin} from './farShape';

/** main thread spent on copies at a time, ms: after a frame, and while the city loads behind its cover */
const SLICE = 2.5,
  LOADING = 30;
/** frames between two looks for newcomers */
const EVERY = 20;

const PAINTED = ['MeshToonMaterial', 'MeshBasicMaterial', 'MeshLambertMaterial'];

type Geo = THREE.BufferGeometry;
type Sheets = ReturnType<typeof makeSheets>;

/** a mesh, or one of its copies if it has many, painted for the joined drawings. Null if its picture will not go on
    a sheet */
function painted(
  sheets: Sheets,
  from: Geo,
  material: THREE.MeshToonMaterial,
  matrix: THREE.Matrix4,
  tint: THREE.Color,
) {
  const leaf = material.userData.leaf ? 1 : 0,
    on = material.map ? sheets.place(material.map, from.attributes.uv as THREE.BufferAttribute) : sheets.white();
  if (!on) return null;
  const geo = cut(from, ['position', 'normal', 'uv']);
  if (!geo.attributes.normal || (material as {flatShading?: boolean}).flatShading) geo.computeVertexNormals();
  if (!geo.attributes.uv) fill(geo, 'uv', 2, [0, 0]);
  on.move(geo.attributes.uv as THREE.BufferAttribute);
  const own = material.vertexColors ? from.attributes.color : null,
    lit = material.type === 'MeshBasicMaterial' ? 0 : 1,
    glow = lit ? material.emissive.clone().multiplyScalar(material.emissiveIntensity) : new THREE.Color(0),
    {r, g, b} = material.color.clone().multiply(tint),
    alpha = material.transparent ? material.opacity : 1;
  fill(geo, 'color', 4, i => [r * (own?.getX(i) ?? 1), g * (own?.getY(i) ?? 1), b * (own?.getZ(i) ?? 1), alpha]);
  fill(geo, 'aEmit', 3, glow.toArray());
  fill(geo, 'aLook', 2, [lit, leaf]);
  return {geo: facing(set(geo, matrix), material.side), sheet: on.sheet};
}

/** what of one copy goes into one joined drawing */
interface Share {
  key: string;
  material: THREE.Material;
  layers: number;
  order: number;
  geos: Geo[];
  from: string[];
  mask: number;
}
/** a joined drawing for the whole city: one paint, one call */
interface Batch {
  mesh: THREE.BatchedMesh;
  vertices: number;
  indices: number;
  instances: number;
}
/** parts that show from the same stops, as one in a joined drawing */
interface Piece {
  batch: Batch;
  geometry: number;
  instance: number;
  mask: number;
  from: string[];
}
/** a copy: its pieces in the joined drawings, and what had to stay on its own */
interface Still {
  pieces: Piece[];
  loose: THREE.Object3D[];
  from: string[];
}

interface Pair {
  root: THREE.Object3D;
  still: Still | null;
  parts: number;
  around: THREE.Sphere;
  /** asked to be taken again, though nothing has joined it */
  stale: boolean;
  /** away, and drawn whole all the same, as it has no copy yet */
  held: boolean;
}
/** a copy being taken */
interface Work {
  pair: Pair;
  parts: number;
  steps: Generator<void, Still>;
  /** all of it is made, and waits for a moment to come in softly */ done: boolean;
  /** its pieces so far, to be thrown away if he comes back to the thing meanwhile */ still: Still;
}

/** what has joined `root` since its copy was taken */
function newcomers(root: THREE.Object3D, {from}: Still) {
  const had = new Set(from),
    fresh: THREE.Object3D[] = [];
  const walk = (o: THREE.Object3D) => {
    if (o !== root && !o.visible) return;
    if ('material' in o && !had.has(o.uuid)) fresh.push(o);
    o.children.forEach(walk);
  };
  walk(root);
  return fresh;
}

const size = (root: THREE.Object3D) => {
  let n = 0;
  /* what still waits to be let in is not in a copy yet, so it is not counted as copied */
  root.traverse(o => void ('material' in o && !o.userData.waiting && n++));
  return n;
};

/** on the card now, rather than in the middle of the next frame. Before the engine has started, the first frame does it */
const upload = (texture: THREE.Texture) => {
  const renderer = live.renderer;
  if (renderer?.hasInitialized()) renderer.initTexture(texture);
};

/** `pose` puts a thing as it rests, before a copy is taken of it */
export function makeFar(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  mobile: boolean,
  pose: (root: THREE.Object3D) => void,
  {gentle, ...eyes}: Eyes & {gentle?: Gentle},
) {
  const pairs = new Map<THREE.Object3D, Pair>(),
    batches = new Map<string, Batch>(),
    paints = new Map<string, THREE.Material>(),
    sheets = makeSheets(mobile ? 1024 : 2048, mobile ? 128 : 256),
    box = new THREE.Box3(),
    white = new THREE.Color(1, 1, 1),
    sphere = new THREE.Sphere();
  let beat = 0,
    /* something was let in under the loading cover */
    under = false,
    work: Work | null = null,
    idle = 0,
    /* the bit that is asked of a piece's mask: the stop he is at, or the one he is nearest to */
    bit = 0;

  const made = (key: string, make: () => THREE.Material) => {
    let m = paints.get(key);
    if (!m) paints.set(key, (m = make()));
    return m;
  };

  /** takes a copy, stopping after each part. Nothing of it shows before it is whole */
  function* copy(root: THREE.Object3D, still: Still): Generator<void, Still> {
    THREE.Object3D.prototype.updateMatrixWorld.call(root, true);
    const home = eyes.home(root);
    const shares = new Map<string, Share>();
    const keep = (o: THREE.Object3D, twin: THREE.Object3D) => {
      twin.matrix.copy(o.matrixWorld);
      twin.matrixAutoUpdate = false;
      /* a matrix that is not remade does not say it has changed: without this the copy stands at the world's origin */
      twin.matrixWorldNeedsUpdate = true;
      twin.layers.mask = o.layers.mask;
      twin.renderOrder = o.renderOrder;
      twin.userData.standsFor = [o.uuid];
      twin.visible = false;
      still.loose.push(twin);
      scene.add(twin);
    };
    const share = (o: THREE.Object3D, kind: string, material: () => THREE.Material, geo: Geo) => {
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      const mask = seenFrom(eyes, home, geo.boundingSphere!, false);
      if (!mask) return geo.dispose();
      const key = `${kind}/${o.layers.mask}/${o.renderOrder}`;
      let into = shares.get(`${key}|${mask}`);
      if (!into) {
        const paint = made(key, material);
        into = {key, material: paint, layers: o.layers.mask, order: o.renderOrder, geos: [], from: [], mask};
        shares.set(`${key}|${mask}`, into);
      }
      into.geos.push(geo);
      into.from.push(o.uuid);
    };
    /* everything painted: a drawing for the solid, and one for each way of seeing through */
    const coat = (o: THREE.Object3D, m: THREE.Material, sheet: THREE.Texture, geo: Geo) => {
      const see = m.transparent,
        how = see ? {transparent: true, blending: m.blending, depthWrite: m.depthWrite} : {},
        kind = `paint ${sheet.uuid} ${see && `${m.blending} ${m.depthWrite}`} ${m.polygonOffset && m.polygonOffsetFactor}`,
        lift = {
          polygonOffset: m.polygonOffset,
          polygonOffsetFactor: m.polygonOffsetFactor,
          polygonOffsetUnits: m.polygonOffsetUnits,
        };
      share(o, kind, () => farPaint(sheet, {...how, ...lift}), geo);
    };
    function part(o: THREE.Mesh, material: THREE.Material, matrix: THREE.Matrix4, tint: THREE.Color) {
      const shape = lean(o.geometry, () => {
        const {radius} = (o.geometry as THREE.IcosahedronGeometry).parameters;
        sphere.center.setFromMatrixPosition(matrix);
        sphere.radius = radius * matrix.getMaxScaleOnAxis();
        /* a ball under this many pixels across loses nothing by having few faces */
        return !(seenFrom(eyes, home, sphere, false, 40) >> eyes.stops.length);
      });
      /* a material with nodes of its own cannot be baked onto points */
      const node = material as unknown as {outputNode?: unknown; positionNode?: unknown; opacityNode?: unknown};
      if (!PAINTED.includes(material.type) || node.outputNode || node.opacityNode) return false;
      const done = painted(sheets, shape, material as THREE.MeshToonMaterial, matrix, tint);
      if (done) {
        done.geo.computeBoundingSphere();
        /* what has no index or no faces left is left as it is */
        const cell = 1.8 * pixelAt(eyes, home, done.geo.boundingSphere!),
          less = thin(done.geo, cell);
        if (less.index!.count) coat(o, material, done.sheet, less);
        else less.dispose();
      }
      return !!done;
    }
    function* mesh(o: THREE.Mesh, material: THREE.Material) {
      if (!(o instanceof THREE.InstancedMesh)) {
        if (!part(o, material, o.matrixWorld, white)) keep(o, new THREE.Mesh(o.geometry, material));
        return;
      }
      const matrix = new THREE.Matrix4(),
        tint = new THREE.Color();
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, matrix);
        if (matrix.determinant() === 0) continue;
        if (o.instanceColor) o.getColorAt(i, tint);
        else tint.copy(white);
        if (part(o, material, matrix.premultiply(o.matrixWorld), tint)) {
          yield;
          continue;
        }
        /* all copies go the same way, so the first one settles it */
        const twin = new THREE.InstancedMesh(o.geometry, material, o.count);
        twin.instanceMatrix = o.instanceMatrix;
        twin.instanceColor = o.instanceColor;
        twin.frustumCulled = false;
        return keep(o, twin);
      }
    }
    /* gathered at once, as it stands now, then worked through */
    const all: [THREE.Mesh, THREE.Material][] = [];
    const walk = (o: THREE.Object3D) => {
      if (o !== root && !o.visible) return;
      still.from.push(o.uuid);
      const material = (o as THREE.Mesh).material as THREE.Material | undefined;
      if (
        material &&
        !Array.isArray(material) &&
        material.visible &&
        !(material.transparent && material.opacity < 0.03)
      ) {
        if (o instanceof THREE.Mesh && !(o as THREE.SkinnedMesh).isSkinnedMesh) all.push([o, material]);
      }
      o.children.forEach(walk);
    };
    walk(root);
    for (const [o, material] of all) {
      yield* mesh(o, material);
      yield;
    }
    yield* sheets.send(upload);
    for (const {key, material, layers, order, geos, from, mask} of shares.values()) {
      const geo = mergeGeometries(geos);
      geos.forEach(g => g.dispose());
      if (geo) still.pieces.push({...join(key, material, layers, order, geo), from, mask});
      yield;
    }
    return still;
  }

  function join(key: string, material: THREE.Material, layers: number, order: number, geo: Geo) {
    const n = geo.attributes.position.count,
      k = geo.index!.count;
    let batch = batches.get(key);
    if (!batch) {
      const mesh = new THREE.BatchedMesh(16, n * 4, k * 4, material);
      mesh.layers.mask = layers;
      mesh.renderOrder = order;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      mesh.sortObjects = material.transparent;
      scene.add(mesh);
      batches.set(key, (batch = {mesh, vertices: n * 4, indices: k * 4, instances: 16}));
    }
    const {mesh} = batch,
      full = () => mesh.unusedVertexCount < n || mesh.unusedIndexCount < k;
    if (full()) {
      mesh.optimize();
      if (full())
        mesh.setGeometrySize(
          (batch.vertices = (batch.vertices - mesh.unusedVertexCount + n) * 2),
          (batch.indices = (batch.indices - mesh.unusedIndexCount + k) * 2),
        );
    }
    if (mesh.instanceCount >= batch.instances) mesh.setInstanceCount((batch.instances *= 2));
    const geometry = mesh.addGeometry(geo),
      instance = mesh.addInstance(geometry);
    mesh.setVisibleAt(instance, false);
    geo.dispose();
    return {batch, geometry, instance};
  }

  const erase = ({pieces, loose}: Still) => {
    for (const {batch, geometry} of pieces) batch.mesh.deleteGeometry(geometry);
    scene.remove(...loose);
  };
  function drop(pair: Pair) {
    if (pair.still) erase(pair.still);
    pair.still = null;
  }

  /** what has joined it since goes into the copy only where that cannot be watched. The rest of it may be in view while
      what is new is not */
  const unwatched = ({root, still, around}: Pair) =>
    !still ||
    !seen(camera, around) ||
    camera.position.distanceTo(around.center) > HAZED ||
    clearOfPicture(camera, newcomers(root, still));
  /** what has joined it can still be made out, small in the haze: the new copy comes in softly */
  const faint = ({root, still}: Pair) => !!gentle && !!still && !clearOfPicture(camera, newcomers(root, still), GONE);
  /** he is not at it: it is away, or only still whole because it has no copy yet */
  const left = ({root, held}: Pair) => !root.visible || held;

  function look() {
    for (const o of scene.children)
      if (o.userData.far && !o.userData.empty && !pairs.has(o))
        pairs.set(o, {
          root: o,
          still: null,
          parts: -1,
          around: new THREE.Sphere(),
          stale: false,
          held: false,
        });
  }

  /** the next one that needs a copy: first those with none, which are drawn whole meanwhile */
  function next(covered: boolean) {
    let found: Pair | null = null,
      parts = 0;
    for (const pair of pairs.values()) {
      if (!pair.root.parent || !left(pair) || (found && pair.still)) continue;
      const now = size(pair.root);
      if (pair.still && now === pair.parts && !pair.stale) continue;
      if (!covered && !unwatched(pair)) continue;
      found = pair;
      parts = now;
      if (!pair.still) break;
    }
    if (!found) return null;
    /* what joined it late has not been put in place yet */
    pose(found.root);
    const still: Still = {pieces: [], loose: [], from: []};
    return {pair: found, parts, still, steps: copy(found.root, still), done: false};
  }

  /** goes on with the copies for `most` ms. False when there is nothing left to do */
  function advance(most: number, covered: boolean) {
    const began = performance.now();
    do {
      if (work && (!work.pair.root.parent || !left(work.pair))) {
        /* he came back to it: begun again when he has left */
        erase(work.still);
        work = null;
      }
      work ??= next(covered);
      if (!work) return false;
      const {pair, parts, steps, still} = work;
      if (!work.done && !(work.done = !!steps.next().done)) continue;
      if (!covered && faint(pair)) {
        if (!gentle!.ready()) return false;
        gentle!.ease(newcomers(pair.root, pair.still!));
      }
      work = null;
      drop(pair);
      pair.still = still;
      pair.parts = parts;
      pair.stale = false;
      box.setFromObject(pair.root).getBoundingSphere(pair.around);
      if (pair.held) {
        pair.held = false;
        pair.root.visible = false;
      }
      show(pair, !pair.root.visible);
    } while (performance.now() - began < most);
    return true;
  }

  /** the copies of all that is away now, while the city loads. The page goes on between two slices */
  async function build(station: number, weak: boolean) {
    bit = Math.round(station) + (weak ? eyes.stops.length : 0);
    look();
    while (advance(LOADING, true)) await new Promise(done => setTimeout(done));
    for (const pair of pairs.values()) show(pair, !pair.root.visible);
    /* room for each copy to be taken once more: making room later means sending the whole of a drawing to the card */
    for (const batch of batches.values()) {
      const {mesh} = batch,
        vertices = batch.vertices - mesh.unusedVertexCount,
        indices = batch.indices - mesh.unusedIndexCount;
      if (mesh.unusedVertexCount >= vertices && mesh.unusedIndexCount >= indices) continue;
      mesh.setGeometrySize((batch.vertices = vertices * 2), (batch.indices = indices * 2));
    }
  }

  function show({still}: Pair, on: boolean) {
    if (!still) return;
    for (const {batch, instance, mask} of still.pieces) batch.mesh.setVisibleAt(instance, on && !!(mask & (1 << bit)));
    for (const o of still.loose) o.visible = on;
  }

  /** called each frame, after it has been decided what is near. `covered`: the whole picture is being changed */
  function sync(covered = false, station = 0, weak = false) {
    bit = Math.round(station) + (weak ? eyes.stops.length : 0);
    covered ||= under;
    under = false;
    if (covered || beat++ % EVERY === 0) look();
    for (const pair of pairs.values()) {
      const {root} = pair;
      if (!root.parent) {
        drop(pair);
        pairs.delete(root);
        continue;
      }
      pair.held = !root.visible && !pair.still;
      if (pair.held) root.visible = true;
      show(pair, !root.visible);
    }
  }

  /** after a frame, while he rests: goes on with what still needs a copy, or a new one */
  const rest = () => {
    /* with nothing left to do it only looks now and then */
    if (idle > 0) return void idle--;
    if (!advance(SLICE, false)) idle = EVERY;
  };

  /** something has been let into the city: looked for at the next frame */
  function soon(covered: boolean) {
    beat = idle = 0;
    under ||= covered;
  }

  /** every copy is taken again when next looked at */
  const renew = () => {
    idle = 0;
    pairs.forEach(p => (p.stale = !!p.still));
  };

  /** the things the copies on show stand for, for the tests: what is left out is not among them */
  scene.userData.standing = () =>
    [...pairs.values()].flatMap(({still, root}) =>
      still && !root.visible
        ? [
            ...still.pieces.filter(p => p.mask & (1 << bit)).flatMap(p => p.from),
            ...still.loose.flatMap(o => o.userData.standsFor as string[]),
          ]
        : [],
    );

  function dispose() {
    if (work) erase(work.still);
    pairs.forEach(drop);
    batches.forEach(b => b.mesh.dispose());
    paints.forEach(p => p.dispose());
    sheets.dispose();
  }
  return {sync, build, rest, soon, renew, dispose};
}
