/* the built fronts near the camera: one window bay or one plain piece of wall, copied over the faces of the boxes that
   can be seen from the route. Outer faces stand a quarter of a unit proud of the box, so webs and wall runs still meet
   them. Only the bays in the picture and near enough are drawn (see `cells.ts`). Not a swap itself */
import * as THREE from 'three/webgpu';
import {
  attribute,
  cameraViewMatrix,
  float,
  floor,
  mix,
  normalize,
  positionGeometry,
  positionWorld,
  smoothstep,
  step,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {wetten} from '@/realistic/rain';
import type {StopPlace} from '@/engine/core/types';
import {onPhone} from '@/engine/sky/lamps';
import {dripEdges, live} from '@/engine/core/shared';
import {paintCars} from './cars';
import {air, bayOf, FLOOR, grime, h, masonry, pane, rgb, windowOf, type V3} from './walls';
import {cellCull, type Cells} from './cells';

/** how far proud of the box a wall stands */
const DEEP = 0.24;
/* parts */
const WALL = 0,
  REVEAL = 1,
  GLASS = 2,
  FRAME = 3,
  SILL = 4;

/* one bay. A point is [column 0 to 3, row 0 to 3, depth 0 glass or 1 face, then metres added]: the columns and rows
   are the cell's edges and the window's, which each building style places for itself */
/** `full` has sills, a head and bars; the plain one is the wall, the reveal and the glass */
function bayShape(full: boolean) {
  const at: number[] = [],
    add: number[] = [],
    normal: number[] = [],
    part: number[] = [],
    index: number[] = [];
  type P = [number, number, number, number?, number?, number?];
  const quad = (kind: number, n: [number, number, number], a: P, b: P, c: P, d: P) => {
    const first = part.length;
    for (const p of [a, b, c, d]) {
      at.push(p[0], p[1], p[2]);
      add.push(p[3] ?? 0, p[4] ?? 0, p[5] ?? 0);
      normal.push(...n);
      part.push(kind);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };
  const front = (kind: number, x0: number, y0: number, x1: number, y1: number) =>
    quad(kind, [0, 0, 1], [x0, y0, 1], [x1, y0, 1], [x1, y1, 1], [x0, y1, 1]);
  const trim = () => {
    /* a mullion down the middle and a transom near the head */
    const mid = 1.5;
    quad(
      FRAME,
      [0, 0, 1],
      [mid, 1, 0, -0.035, 0, 0.05],
      [mid, 1, 0, 0.035, 0, 0.05],
      [mid, 2, 0, 0.035, 0, 0.05],
      [mid, 2, 0, -0.035, 0, 0.05],
    );
    quad(
      FRAME,
      [0, 0, 1],
      [1, 2, 0, 0, -0.62, 0.05],
      [2, 2, 0, 0, -0.62, 0.05],
      [2, 2, 0, 0, -0.55, 0.05],
      [1, 2, 0, 0, -0.55, 0.05],
    );
    /* a sill that throws a line of shade, and a head over the window */
    const ledge = (row: number, low: number, high: number, proud: number) => {
      const p = (col: number, y: number, z: number): P => [col, row, 1, col === 1 ? -0.1 : 0.1, y, z];
      quad(SILL, [0, 0, 1], p(1, low, proud), p(2, low, proud), p(2, high, proud), p(1, high, proud));
      quad(SILL, [0, 1, 0], p(1, high, proud), p(2, high, proud), p(2, high, 0), p(1, high, 0));
      quad(SILL, [0, -1, 0], p(1, low, 0), p(2, low, 0), p(2, low, proud), p(1, low, proud));
    };
    ledge(1, -0.12, 0.02, 0.09);
    ledge(2, 0, 0.2, 0.05);
  };
  front(WALL, 0, 0, 3, 1);
  front(WALL, 0, 2, 3, 3);
  front(WALL, 0, 1, 1, 2);
  front(WALL, 2, 1, 3, 2);
  quad(REVEAL, [1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 2, 1], [1, 2, 0]);
  quad(REVEAL, [-1, 0, 0], [2, 1, 1], [2, 1, 0], [2, 2, 0], [2, 2, 1]);
  quad(REVEAL, [0, 1, 0], [1, 1, 1], [2, 1, 1], [2, 1, 0], [1, 1, 0]);
  quad(REVEAL, [0, -1, 0], [1, 2, 0], [2, 2, 0], [2, 2, 1], [1, 2, 1]);
  quad(GLASS, [0, 0, 1], [1, 1, 0], [2, 1, 0], [2, 2, 0], [1, 2, 0]);
  if (full) trim();
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('aAdd', new THREE.Float32BufferAttribute(add, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(index);
  return g;
}

function bayPaint() {
  const s = air();
  const m = new THREE.MeshStandardNodeMaterial();
  /* iAt: foot of the cell on the box face, and whether it is plain wall. iFace: which way the face looks, the cell's
     width and height. iCell: bay number, floor number, seed, style */
  const iAt = attribute<'vec4'>('iAt', 'vec4'),
    iFace = attribute<'vec4'>('iFace', 'vec4'),
    iCell = attribute<'vec4'>('iCell', 'vec4'),
    aAdd = attribute<'vec3'>('aAdd', 'vec3');
  /* one stage hands the next at most 16 things, so what is the same all over a piece travels together. The last is
     where the box's own face lies, so the scan runs on from the box's paint to the piece standing proud of it */
  const whole = varying(
      vec4(iCell.z, iCell.w, attribute<'float'>('aPart', 'float'), iAt.x.mul(iFace.x).add(iAt.z.mul(iFace.y))),
    ),
    seed = whole.x,
    type = whole.y,
    part = whole.z,
    plane = whole.w;
  const solid = iAt.w,
    curtain = step(1.5, iCell.w).mul(step(iCell.w, 2.5)),
    shop = step(iCell.y, 1.5),
    w = iFace.z,
    height = iFace.w,
    nx = iFace.x,
    nz = iFace.y,
    normal = vec3(nx, 0, nz),
    right = vec3(nz, 0, nx.negate());
  const own = windowOf(iCell.z, iCell.w),
    pick = (i: 'x' | 'y' | 'z' | 'w', shopAt: number) => mix(mix(own.at[i], float(shopAt), shop), float(0.5), solid),
    x0 = pick('x', 0.07),
    x1 = pick('y', 0.93),
    y0 = pick('z', 0.06),
    y1 = pick('w', 0.78),
    /* squat windows are one light, with no upright bar */
    barred = step(2.5, own.kind).mul(step(own.kind, 3.5)).oneMinus();
  const code = positionGeometry,
    /* column codes 1.5 are the middle of the window */
    col = (v: THREE.Node<'float'>) =>
      step(0.5, v)
        .mul(step(v, 1.25))
        .mul(x0)
        .add(step(1.75, v).mul(step(v, 2.5)).mul(x1))
        .add(step(2.5, v))
        .add(step(1.25, v).mul(step(v, 1.75)).mul(x0.add(x1).mul(0.5))),
    row = (v: THREE.Node<'float'>) =>
      step(0.5, v)
        .mul(step(v, 1.5))
        .mul(y0)
        .add(step(1.5, v).mul(step(v, 2.5)).mul(y1))
        .add(step(2.5, v)),
    deep = mix(float(DEEP), float(0.1), curtain),
    /* sills and heads go from glass towers and plain pieces; all of them sit on the face */
    keep = curtain.oneMinus().mul(solid.oneMinus()),
    lx = col(code.x).mul(w).add(aAdd.x.mul(keep).mul(barred)),
    ly = row(code.y).mul(height).add(aAdd.y.mul(keep)),
    lz = code.z
      .mul(deep)
      .add(aAdd.z.mul(solid.oneMinus()).mul(curtain.mul(-0.6).add(1)))
      .add(0.015);
  m.positionNode = iAt.xyz
    .add(right.mul(lx))
    .add(vec3(0, ly, 0))
    .add(normal.mul(lz));
  const local = attribute<'vec3'>('normal', 'vec3'),
    face = varying(normal),
    side = varying(right),
    turned = varying(
      right
        .mul(local.x)
        .add(vec3(0, local.y, 0))
        .add(normal.mul(local.z)),
    ),
    /* where in the cell and in the pane this point is */
    cell = varying(vec2(lx.div(w), ly.div(height))),
    inPane = varying(
      vec2(col(code.x).sub(x0).div(x1.sub(x0).max(0.001)), row(code.y).sub(y0).div(y1.sub(y0).max(0.001))),
    ),
    which = varying(vec4(iCell.x, iCell.y, shop, solid)),
    id = which.xy,
    isShop = which.z,
    plain = which.w;

  const at = positionWorld,
    along = at.x.mul(side.x.abs()).add(at.z.mul(side.z.abs())),
    out = at.x.mul(face.x).add(at.z.mul(face.z)),
    u = at.x
      .mul(side.x)
      .add(at.z.mul(side.z))
      .add(out.sub(plane).sub(DEEP + 0.015)),
    stone = masonry(vec2(along.add(out), at.y), seed, type, u),
    room = pane(id, inPane, seed, type, side, face, isShop.mul(plain.oneMinus()));
  const is = (k: number) => step(k - 0.5, part).mul(step(part, k + 0.5));
  const glassy = is(GLASS),
    tower = step(1.5, type).mul(step(type, 2.5)),
    /* a string course, and dirt washed down under each sill */
    band = step(0.93, cell.y).mul(is(WALL)).mul(step(type, 1.5)).mul(plain.oneMinus()),
    dirt = mix(
      float(1),
      grime(vec2(along, at.y), inPane, cell.y),
      is(WALL).mul(plain.oneMinus()).mul(isShop.oneMinus()),
    ),
    foot = smoothstep(-2, 2.5, at.y).oneMinus().mul(0.3).oneMinus();
  const low = step(at.y, 7).mul(0.11).oneMinus(),
    floors = step(0.55, h(vec2(floor(seed.mul(131)), 2)))
      .mul(step(cell.y, 0.05))
      .mul(is(WALL))
      .mul(plain.oneMinus());
  let c: V3 = stone.colour.mul(low).mul(foot).mul(dirt);
  c = mix(c, stone.trim, is(SILL).add(band).add(floors).clamp(0, 1));
  c = mix(c, stone.colour.mul(0.8), is(REVEAL));
  const frame = mix(rgb(0xd5d0c4), rgb(0x2a2c30), step(0.45, seed)).mul(tower.mul(-0.4).add(1));
  c = mix(c, frame, is(FRAME));
  /* a shop has a fascia over its window */
  c = mix(c, rgb(0x2e3b3a), is(WALL).mul(isShop).mul(step(0.8, cell.y)).mul(plain.oneMinus()).mul(step(type, 1.5)));
  c = mix(c, room.colour, glassy);
  m.colorNode = c.mul(float(1).sub(s.wet.mul(0.3).mul(glassy.oneMinus())));
  m.roughnessNode = mix(mix(mix(stone.rough, float(0.45), s.wet), float(0.35), is(FRAME)), room.rough, glassy);
  m.metalnessNode = mix(is(FRAME).mul(0.5), room.metal, glassy);
  /* the glass is never quite flat, pane by pane, so towers break the sky up as real ones do */
  const warp = vec2(floor(id.x.mul(7.31).add(id.y.mul(3.17))).sin(), floor(id.y.mul(5.93).add(id.x)).sin()).mul(0.012),
    bent = turned
      .add(side.mul(warp.x.mul(glassy)))
      .add(vec3(0, warp.y.mul(glassy), 0))
      .add(
        side
          .mul(stone.lean.x)
          .add(vec3(0, stone.lean.y, 0))
          .mul(is(WALL)),
      );
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(normalize(bent), 0)).xyz);
  m.emissiveNode = room.emissive.mul(glassy).add(c.mul(s.pool(turned)).mul(0.6).mul(glassy.oneMinus()));
  return wetten(m, {porosity: 0.5});
}

interface Box {
  x: number;
  z: number;
  w: number;
  d: number;
  y0: number;
  y1: number;
  seed: number;
  type: number;
}

/** reads the boxes back from what the city has put into the scene */
function boxesOf(mesh: THREE.InstancedMesh) {
  const info = mesh.geometry.getAttribute('aInfo') as THREE.BufferAttribute,
    m = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    size = new THREE.Vector3(),
    turn = new THREE.Quaternion();
  return Array.from({length: mesh.count}, (_, i): Box => {
    mesh.getMatrixAt(i, m);
    m.decompose(at, turn, size);
    return {
      x: at.x,
      z: at.z,
      w: size.x,
      d: size.z,
      y0: at.y,
      y1: at.y + size.y,
      seed: info.getX(i),
      type: info.getY(i),
    };
  });
}

/** the edges of the three roofs nearest under him, the ones that face the camera: the street side and the near end */
function edgesBy(boxes: Box[], at: THREE.Vector3) {
  const away = (b: Box) =>
    Math.hypot(Math.max(Math.abs(at.x - b.x) - b.w / 2, 0), Math.max(Math.abs(at.z - b.z) - b.d / 2, 0));
  const near = boxes
    .filter(b => b.y1 < at.y + 1 && b.y1 > at.y - 14 && away(b) < 14)
    .sort((a, b) => away(a) - away(b) || b.y1 - a.y1)
    .slice(0, 3);
  dripEdges.length = 0;
  for (const b of near) {
    const x = b.x - (Math.sign(b.x) * b.w) / 2,
      z = b.z + b.d / 2;
    dripEdges.push(
      {from: new THREE.Vector3(x, b.y1, b.z - b.d / 2), to: new THREE.Vector3(x, b.y1, z)},
      {from: new THREE.Vector3(b.x - b.w / 2, b.y1, z), to: new THREE.Vector3(b.x + b.w / 2, b.y1, z)},
    );
  }
}

/** small things cast no shadow worth a drawing call of their own */
function trimShadows(scene: THREE.Scene) {
  scene.traverse(o => {
    const m = o as THREE.Mesh & {isSkinnedMesh?: boolean; isInstancedMesh?: boolean};
    if (!m.isMesh || !m.castShadow || m.isSkinnedMesh || m.isInstancedMesh) return;
    if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere();
    if (m.geometry.boundingSphere!.radius * m.scale.x < 0.35) m.castShadow = false;
  });
}

let done = false;
export function makeDetail(walls: THREE.Material, places: StopPlace[]) {
  const scene = live.scene!;
  const mesh = scene.children.find(o => (o as THREE.InstancedMesh).material === walls) as
    THREE.InstancedMesh | undefined;
  if (!mesh || done) return;
  done = true;
  /* the buildings throw their shadows across the street */
  mesh.castShadow = true;
  paintCars(scene);
  const boxes = boxesOf(mesh),
    phone = onPhone();
  const grid = new Map<number, Box[]>();
  for (const b of boxes)
    for (let k = Math.floor((b.z - b.d / 2 - 1) / 20); k <= Math.floor((b.z + b.d / 2 + 1) / 20); k++)
      grid.set(k, [...(grid.get(k) ?? []), b]);
  const covered = (me: Box, x: number, y: number, z: number) =>
    (grid.get(Math.floor(z / 20)) ?? []).some(
      b => b !== me && Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2 && y > b.y0 && y < b.y1,
    );
  /* where he runs along a wall it stays bare */
  const runs = places.flatMap(({position, wallRun}) =>
    wallRun ? [{z: position[2], side: wallRun.side, y: wallRun.y}] : [],
  );
  const run = (x: number, z: number, y: number) =>
    runs.some(
      r => Math.sign(x) === -r.side && z < r.z + 7 && z > r.z - 55 && Math.abs(y - r.y) < 8 && Math.abs(x) < 16,
    );

  const cells: Cells = {data: [], building: []};
  for (const b of boxes) {
    if (Math.abs(b.x) > (phone ? 45 : 70) || b.z < -930) continue;
    for (const [nx, nz] of [
      [-Math.sign(b.x), 0],
      [0, 1],
      [0, -1],
    ] as const) {
      if (!nx && !nz) continue;
      if (nz < 0 && Math.abs(b.x) > 34) continue;
      const rx = nz,
        rz = -nx,
        length = nx ? b.d : b.w,
        middle = nx ? b.z : b.x,
        lo = middle - length / 2,
        hi = middle + length / 2,
        bay = bayOf(b.seed, b.type),
        sign = rx + rz,
        plane = nx ? b.x + (nx * b.w) / 2 : b.z + (nz * b.d) / 2;
      /* columns: whole bays in the same places the boxes paint them, and a pier at each end */
      const columns: [number, number, number, number][] = [];
      const first = Math.ceil(lo / bay),
        last = Math.floor(hi / bay) - 1;
      for (let i = first; i <= last; i++) columns.push([i * bay, bay, i, 0]);
      if (first * bay - lo > 0.02) columns.push([lo, Math.min(first * bay, hi) - lo, first - 1, 1]);
      if (hi - (last + 1) * bay > 0.02 && last >= first)
        columns.push([(last + 1) * bay, hi - (last + 1) * bay, last + 1, 1]);
      const floor0 = Math.ceil((b.y0 + 2) / FLOOR - 0.01),
        floor1 = Math.floor((b.y1 + 2) / FLOOR) - 1;
      const rows: [number, number, number, number][] = [];
      for (let j = floor0; j <= floor1; j++) rows.push([j * FLOOR - 2, FLOOR, j, 0]);
      if (floor0 * FLOOR - 2 - b.y0 > 0.05) rows.push([b.y0, floor0 * FLOOR - 2 - b.y0, floor0 - 1, 1]);
      if (b.y1 - ((floor1 + 1) * FLOOR - 2) > 0.05)
        rows.push([(floor1 + 1) * FLOOR - 2, b.y1 - (floor1 + 1) * FLOOR + 2, floor1 + 1, 1]);
      for (const [u, width, i, pier] of columns)
        for (const [y, tall, j, top] of rows) {
          const mid = u + width / 2,
            px = nx ? plane + nx * 0.4 : mid,
            pz = nx ? mid : plane + nz * 0.4;
          if (covered(b, px, y + tall / 2, pz) || run(b.x, pz, y)) continue;
          const start = sign > 0 ? u : u + width;
          cells.data.push(nx ? plane : start, y, nx ? start : plane, pier || top);
          cells.data.push(nx, nz, width, tall, i, j, b.seed, b.type);
          cells.building.push(boxes.indexOf(b));
        }
    }
  }

  const group = new THREE.Group();
  group.name = 'fronts';
  const fronts = cellCull(cells, bayShape(true), bayShape(false), bayPaint(), group, phone);
  scene.add(group);
  const dripped = new THREE.Vector3(0, -1e4, 0);
  const show = () => {
    if (live.focus.distanceToSquared(dripped) > 16) edgesBy(boxes, dripped.copy(live.focus));
    fronts(live.camera!);
  };
  live.before.add(show);
  show();
  trimShadows(scene);
  /* features arrive after the city does */
  setTimeout(() => trimShadows(scene), 5000);
}
