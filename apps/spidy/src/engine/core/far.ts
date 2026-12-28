/* nothing may appear in front of the visitor. What is only drawn near him (marked `userData.far`) has a still copy
   for the rest of the time, so switching between the two changes nothing seen. All the copies together are joined
   into a handful of drawing calls: what differs in their paint is carried on their points */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {clearOfPicture, HAZED, seen} from './unseen';
import {makeSheets} from './sheets';
import {seenFrom, type Eyes} from './farSeen';
import {farInk, farPaint} from './farPaint';
import {billboard, cut, facing, fill, lean, ribbons, set} from './farShape';

/** sprites under this width are comic words and labels, lost from far off */
const SPRITE = 1;
/** frames between two looks for newcomers */
const EVERY = 20;

const PAINTED = ['MeshToonMaterial', 'MeshBasicMaterial', 'MeshLambertMaterial'];
/** how the paints we know take the light: dimmed at night, turning with the season. Others stay on their own */
const KNOWN: Record<string, [dim: number, leaf: number]> = {
  toon: [1, 0],
  rim: [1, 0],
  'rim-by-point': [0, 0],
  foliage: [1, 1],
  'foliage-street': [1, 1],
};
const PLAIN = new THREE.MeshBasicMaterial().customProgramCacheKey();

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
  const known = KNOWN[material.customProgramCacheKey()] ?? [0, 0],
    on = material.map ? sheets.place(material.map, from.attributes.uv as THREE.BufferAttribute) : sheets.white();
  if (!on) return null;
  const geo = cut(from, ['position', 'normal', 'uv']);
  if (!geo.attributes.normal || (material as {flatShading?: boolean}).flatShading) geo.computeVertexNormals();
  if (!geo.attributes.uv) fill(geo, 'uv', 2, [0, 0]);
  on.move(geo.attributes.uv as THREE.BufferAttribute);
  const own = material.vertexColors ? from.attributes.color : null,
    points = from.attributes.aRim,
    rim = material.userData.rim,
    lit = material.type === 'MeshBasicMaterial' ? 0 : material.type === 'MeshToonMaterial' ? 1 : 2,
    glow = lit ? material.emissive.clone().multiplyScalar(material.emissiveIntensity) : new THREE.Color(0),
    {r, g, b} = material.color.clone().multiply(tint),
    alpha = material.transparent ? material.opacity : 1;
  fill(geo, 'color', 4, i => [r * (own?.getX(i) ?? 1), g * (own?.getY(i) ?? 1), b * (own?.getZ(i) ?? 1), alpha]);
  fill(geo, 'aEmit', 3, glow.toArray());
  const edge = rim ? [...rim.uRimC.value.toArray(), rim.uRim.value] : [0, 0, 0, 0];
  fill(geo, 'aRim', 4, points ? i => [points.getX(i), points.getY(i), points.getZ(i), points.getW(i)] : edge);
  fill(geo, 'aLook', 4, [lit, known[0], known[1], material.fog ? 1 : 0]);
  fill(geo, 'aOff', 4, [0, 0, 0, 0]);
  return {geo: facing(set(geo, matrix), material.side), sheet: on.sheet};
}

/** an outline, its width and colour on its points */
function inked(from: Geo, {uniforms}: THREE.ShaderMaterial, matrix: THREE.Matrix4) {
  const geo = cut(from, ['position', 'normal']),
    width = from.attributes.aW;
  if (!geo.attributes.normal) geo.computeVertexNormals();
  fill(geo, 'aW', 1, width ? i => [width.getX(i)] : [uniforms.uW.value]);
  fill(geo, 'aC', 3, (uniforms.uC.value as THREE.Color).toArray());
  return set(geo, matrix);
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
}

/** unlit, one colour all over: what sprites and lines are */
function flatten(geo: Geo, {r, g, b}: THREE.Color, alpha: number, fog: boolean) {
  fill(geo, 'color', 4, [r, g, b, alpha]);
  fill(geo, 'aEmit', 3, [0, 0, 0]);
  fill(geo, 'aRim', 4, [0, 0, 0, 0]);
  fill(geo, 'aLook', 4, [0, 0, 0, fog ? 1 : 0]);
  if (!geo.attributes.aOff) fill(geo, 'aOff', 4, [0, 0, 0, 0]);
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

/** `pose` puts a thing as it rests, before a copy is taken of it */
export function makeFar(
  scene: THREE.Scene,
  camera: THREE.PerspectiveCamera,
  mobile: boolean,
  pose: (root: THREE.Object3D) => void,
  eyes: Eyes,
) {
  const pairs = new Map<THREE.Object3D, Pair>(),
    batches = new Map<string, Batch>(),
    paints = new Map<string, THREE.Material>(),
    sheets = makeSheets(mobile ? 1024 : 2048, mobile ? 128 : 256),
    box = new THREE.Box3(),
    at = new THREE.Vector3(),
    white = new THREE.Color(1, 1, 1),
    sphere = new THREE.Sphere();
  let beat = 0,
    /* something was let in under the loading cover */
    under = false,
    /* the bit that is asked of a piece's mask: the stop he is at, or the one he is nearest to */
    bit = 0;

  const made = (key: string, make: () => THREE.Material) => {
    let m = paints.get(key);
    if (!m) paints.set(key, (m = make()));
    return m;
  };

  function copy(root: THREE.Object3D): Still {
    THREE.Object3D.prototype.updateMatrixWorld.call(root, true);
    const home = eyes.home(root);
    const still: Still = {pieces: [], loose: [], from: []},
      shares = new Map<string, Share>();
    const keep = (o: THREE.Object3D, twin: THREE.Object3D) => {
      twin.matrix.copy(o.matrixWorld);
      twin.matrixAutoUpdate = false;
      twin.layers.mask = o.layers.mask;
      twin.renderOrder = o.renderOrder;
      twin.userData.standsFor = [o.uuid];
      still.loose.push(twin);
      scene.add(twin);
    };
    const share = (o: THREE.Object3D, kind: string, material: () => THREE.Material, geo: Geo) => {
      if (!geo.boundingSphere) geo.computeBoundingSphere();
      const mask = seenFrom(eyes, home, geo.boundingSphere!, kind === 'ink');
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
      const own = material as THREE.ShaderMaterial,
        shape = lean(o.geometry, () => {
          const {radius} = (o.geometry as THREE.IcosahedronGeometry).parameters;
          sphere.center.setFromMatrixPosition(matrix);
          sphere.radius = radius * matrix.getMaxScaleOnAxis();
          /* a ball under this many pixels across loses nothing by having few faces */
          return !(seenFrom(eyes, home, sphere, false, 40) >> eyes.stops.length);
        });
      if (own.uniforms?.uW !== undefined) return (share(o, 'ink', farInk, inked(shape, own, matrix)), true);
      if (PAINTED.includes(material.type)) {
        const key = material.customProgramCacheKey();
        if (!(key in KNOWN) && key !== PLAIN) return false;
        const done = painted(sheets, shape, material as THREE.MeshToonMaterial, matrix, tint);
        if (done) coat(o, material, done.sheet, done.geo);
        return !!done;
      }
      /* a shader of its own that works from where a point is in the city can share one drawing with its like */
      if (!own.vertexShader?.includes('modelMatrix') || (o as THREE.InstancedMesh).isInstancedMesh) return false;
      share(o, `own ${own.uuid}`, () => own, set(cut(o.geometry, Object.keys(o.geometry.attributes)), matrix));
      return true;
    }
    function mesh(o: THREE.Mesh, material: THREE.Material) {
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
        if (part(o, material, matrix.premultiply(o.matrixWorld), tint)) continue;
        /* all copies go the same way, so the first one settles it */
        const twin = new THREE.InstancedMesh(o.geometry, material, o.count);
        twin.instanceMatrix = o.instanceMatrix;
        twin.instanceColor = o.instanceColor;
        twin.frustumCulled = false;
        return keep(o, twin);
      }
    }
    function sprite(o: THREE.Sprite) {
      if (o.getWorldScale(at).x <= SPRITE) return;
      const m = o.material,
        geo = billboard(o),
        on = m.map ? sheets.place(m.map, geo.attributes.uv as THREE.BufferAttribute) : sheets.white();
      if (!on) return keep(o, new THREE.Sprite(m));
      on.move(geo.attributes.uv as THREE.BufferAttribute);
      flatten(geo, m.color, m.opacity, m.fog);
      coat(o, m, on.sheet, geo);
    }
    function lines(o: THREE.LineSegments, m: THREE.LineBasicMaterial) {
      const geo = ribbons(o),
        on = sheets.white();
      on.move(geo.attributes.uv as THREE.BufferAttribute);
      flatten(geo, m.color, m.transparent ? m.opacity : 1, m.fog);
      coat(o, m, on.sheet, geo);
    }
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
        if (o instanceof THREE.Sprite) sprite(o);
        else if (o instanceof THREE.LineSegments) lines(o, material as THREE.LineBasicMaterial);
        else if (o instanceof THREE.Mesh && !(o as THREE.SkinnedMesh).isSkinnedMesh) mesh(o, material);
      }
      o.children.forEach(walk);
    };
    walk(root);
    for (const {key, material, layers, order, geos, from, mask} of shares.values()) {
      const geo = mergeGeometries(geos);
      geos.forEach(g => g.dispose());
      if (geo) still.pieces.push({...join(key, material, layers, order, geo), from, mask});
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
    geo.dispose();
    return {batch, geometry, instance};
  }

  function drop(pair: Pair) {
    if (!pair.still) return;
    for (const {batch, geometry} of pair.still.pieces) batch.mesh.deleteGeometry(geometry);
    scene.remove(...pair.still.loose);
    pair.still = null;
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
    const look = covered || beat++ % EVERY === 0;
    if (look)
      for (const o of scene.children)
        if (o.userData.far && !pairs.has(o))
          pairs.set(o, {root: o, still: null, parts: -1, around: new THREE.Sphere()});
    for (const pair of pairs.values()) {
      const {root} = pair;
      if (!root.parent) {
        drop(pair);
        pairs.delete(root);
        continue;
      }
      if (!root.visible && (look || !pair.still)) {
        const parts = size(root);
        /* what has joined it since goes into the copy only where that cannot be watched */
        const hidden =
          !pair.still ||
          covered ||
          !seen(camera, pair.around) ||
          camera.position.distanceTo(pair.around.center) > HAZED;
        /* the rest of it may be in view while what is new is not */
        if (parts !== pair.parts && (hidden || clearOfPicture(camera, newcomers(root, pair.still!)))) {
          drop(pair);
          /* what joined it late has not been put in place yet */
          pose(root);
          pair.still = copy(root);
          pair.parts = parts;
          box.setFromObject(root).getBoundingSphere(pair.around);
        }
      }
      show(pair, !root.visible);
    }
  }

  /** something has been let into the city: looked for at the next frame */
  function soon(covered: boolean) {
    beat = 0;
    under ||= covered;
  }

  /** every copy is taken again when next looked at */
  const renew = () => pairs.forEach(p => (p.parts = -1));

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
    pairs.forEach(drop);
    batches.forEach(b => b.mesh.dispose());
    paints.forEach(p => p.dispose());
    sheets.dispose();
  }
  return {sync, soon, renew, dispose};
}
