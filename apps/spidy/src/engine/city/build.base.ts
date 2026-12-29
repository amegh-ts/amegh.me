import {drive, spaceOut} from '@/engine/city/following';
import {makeDelta} from '@/engine/core/show';
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {bridge} from '@/engine/city/bridge';
import {clearEscapes} from '@/engine/city/escapes';
import {clearLamps} from '@/engine/city/lamps';
import {BUDGET, facadeMeshes, facades} from '@/engine/city/facade';
import {AVE, BLOCK, GY, INLET, type Lot, SHORE_X, Z0} from '@/engine/city/layout';
import {grownTree} from '@/engine/city/grow';
import {groundMat, wallMat} from '@/engine/city/surfaces';
import {makeContact, type Patch} from '@/engine/effects/contact';
import type {StopPlace} from '@/engine/core/types';
import {canvasTex} from '@/engine/lib/canvas';
import {flat, foliage, inkMat, toon} from '@/engine/lib/materials';
import {FINE, still} from '@/engine/lib/merge';
import {makeRandom, rnd} from '@/engine/lib/random';
import {mesh} from '@/engine/lib/shapes';
import {U} from '@/engine/sky/uniforms';

/** which grown shape the street trees take */
const TREE_SEED = 41;

const paintGeo = (g: THREE.BufferGeometry, c: number) => {
  g = g.index ? g.toNonIndexed() : g;
  const n = g.attributes.position.count,
    a = new Float32Array(n * 3),
    k = new THREE.Color(c);
  for (let i = 0; i < n; i++) k.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  return g;
};
const bx = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) =>
  paintGeo(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const cy = (a: number, b: number, h: number, x: number, y: number, z: number, c: number, n = 10) =>
  paintGeo(new THREE.CylinderGeometry(a, b, h, n).translate(x, y, z), c);

export function build(scene: THREE.Scene, lots: Lot[], places: StopPlace[], mobile: boolean) {
  /* what is here already is not ours to hold still */
  const before = scene.children.length;
  const boxes: number[][] = [],
    tanks: number[][] = [],
    acs: number[][] = [],
    escapes: number[][] = [],
    signs: [Lot, number][] = [];
  const put = (
    x: number,
    z: number,
    w: number,
    d: number,
    y0: number,
    y1: number,
    seed: number,
    type: number,
    g: number,
  ) => boxes.push([x, z, w, d, y0, y1, seed, type, g]);
  /* where he runs along a wall it is bare */
  const runAlong = (l: Lot, y: number) =>
    places.some(
      ({position: [, , z], wallRun: w}) => w && l.side === -w.side && l.z < z && l.z > z - 48 && Math.abs(y - w.y) < 8,
    );
  for (const l of lots) {
    const seed = rnd(),
      r = rnd();
    let H: number, type: number;
    if (l.own >= 0) {
      H = places[l.own].position[1] - places[l.own].roof!.sink;
      type = 0;
      put(l.x, l.z, l.w, l.d, GY, H, seed, type, 1);
      l.h = H;
      continue;
    }
    H = l.front ? rnd(44, 78) : l.b < 2 ? rnd(34, 84) : rnd(30, 95);
    if (r > 0.93 && !l.front) H += 40;
    if (l.z < -690) H = l.front ? rnd(20, 36) : rnd(28, 52);
    const capped = H > l.cap;
    H = Math.min(H, l.cap);
    l.h = H;
    type = H < 30 ? (rnd() < 0.75 ? 0 : 3) : [0, 1, 1, 2, 2, 3][(rnd() * 6) | 0];
    if (H > 40 && !capped && type !== 2) {
      const a = GY + (H - GY) * rnd(0.5, 0.62),
        b = a + (H - a) * 0.6;
      put(l.x, l.z, l.w, l.d, GY, a, seed, type, 1);
      put(l.x, l.z, l.w * 0.78, l.d * 0.78, a, b, seed, type, 0);
      put(l.x, l.z, l.w * 0.5, l.d * 0.5, b, H, seed, type, 0);
      if (rnd() < 0.35) tanks.push([l.x + l.w * 0.31, a, l.z + l.d * 0.3, 0.8]);
      l.steps = [a, b];
    } else {
      put(l.x, l.z, l.w, l.d, GY, H, seed, type, 1);
      if (rnd() < 0.6) tanks.push([l.x + rnd(-4, 4), H, l.z + rnd(-3.5, 3.5), rnd(0.85, 1.2)]);
      for (let i = 0; i < 2; i++) acs.push([l.x + rnd(-5.5, 5.5), H, l.z + rnd(-5, 5), rnd(0.8, 1.4)]);
    }
    const top = l.steps ? l.steps[0] : H;
    if (l.front && type === 0) {
      for (let y = 5.6; y < Math.min(top - 3, 48); y += 3.1)
        if (!runAlong(l, y)) escapes.push([-l.side, l.x - (l.side * l.w) / 2, y, l.z + (seed - 0.5) * 5]);
    } else if (l.front && rnd() < 0.45 && top > 16) signs.push([l, rnd(8, Math.min(top - 6, 24))]);
  }
  const M = new THREE.Matrix4(),
    P = new THREE.Vector3(),
    Q = new THREE.Quaternion(),
    S = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  const inst = <const T>(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    list: T[],
    f: (v: T) => THREE.Matrix4,
    edge?: number,
  ) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    m.count = list.length;
    list.forEach((v, i: number) => {
      f(v);
      m.setMatrixAt(i, M);
    });
    m.frustumCulled = false;
    scene.add(m);
    if (edge && !mobile) {
      const o = new THREE.InstancedMesh(geo, inkMat(edge), Math.max(1, list.length));
      o.count = list.length;
      o.instanceMatrix = m.instanceMatrix;
      o.frustumCulled = false;
      scene.add(o);
    }
    return m;
  };
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const info = new Float32Array(boxes.length * 3);
  boxes.forEach((b, i) => info.set([b[6], b[7], b[8]], i * 3));
  geo.setAttribute('aInfo', new THREE.InstancedBufferAttribute(info, 3));
  inst(geo, wallMat(places), boxes, ([x, z, w, d, a, b]) =>
    M.compose(P.set(x, a, z), Q.identity(), S.set(w, b - a, d)),
  );
  const vc = toon(0xffffff, {vertexColors: true});
  const legs: THREE.BufferGeometry[] = [];
  for (const x of [-0.9, 0.9]) for (const z of [-0.9, 0.9]) legs.push(bx(0.16, 1.6, 0.16, x, 0.8, z, 0x3a3140));
  inst(
    mergeGeometries([
      ...legs,
      cy(1.35, 1.35, 2.4, 0, 2.8, 0, 0x8a5a3a),
      cy(1.38, 1.38, 0.1, 0, 2.2, 0, 0x3a3140),
      cy(1.38, 1.38, 0.1, 0, 3.4, 0, 0x3a3140),
      cy(0.05, 1.6, 1, 0, 4.5, 0, 0x5b4038),
    ]),
    vc,
    tanks,
    ([x, y, z, s]) => M.compose(P.set(x, y, z), Q.identity(), S.setScalar(s)),
    1,
  ).name = 'roof-tanks';
  inst(
    mergeGeometries([bx(1.8, 1.1, 1.4, 0, 0.55, 0, 0xa9adba), bx(1.2, 0.12, 1, 0, 1.12, 0, 0x4a4a58)]),
    vc,
    acs,
    ([x, y, z, s]) => M.compose(P.set(x, y, z), Q.identity(), S.setScalar(s)),
    0.8,
  ).name = 'roof-units';
  const iron = 0x2a2230,
    esc = [
      bx(1.1, 0.1, 4.2, 0.55, 0, 0, iron),
      bx(0.07, 0.07, 4.2, 1.08, 0.95, 0, iron),
      bx(0.07, 0.07, 4.2, 1.08, 0.5, 0, iron),
    ];
  for (let i = 0; i <= 5; i++) esc.push(bx(0.06, 0.95, 0.06, 1.08, 0.48, -2.1 + i * 0.84, iron));
  /* none hangs where he flies past */
  clearEscapes(escapes, places);
  const st = new THREE.BoxGeometry(0.12, 4.1, 0.5).rotateX(0.72).translate(0.55, 1.5, 0);
  esc.push(paintGeo(st, iron));
  inst(mergeGeometries(esc), vc, escapes, ([s, x, y, z]) =>
    M.compose(P.set(x, y, z), Q.setFromAxisAngle(up, s > 0 ? 0 : Math.PI), S.set(1, 1, 1)),
  ).name = 'escapes';
  const names = [
    ['NIGHT MARKET', '#0f5a55', '#fff1d0'],
    ['MONSOON FM', '#7a1f3d', '#ffd23f'],
    ['HOTEL MALABAR', '#23264f', '#ffb347'],
    ['CHAI & CODE', '#b8431a', '#fff1d0'],
    ['UPTOWN RECORDS', '#1f1a33', '#8dffe0'],
    ['PIZZA', '#c4301f', '#fff1d0'],
  ];
  const texs = names.map(([t, bg, fg]) =>
    canvasTex(128, 512, (g, W, H) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      g.strokeStyle = fg;
      g.lineWidth = 7;
      g.strokeRect(9, 9, W - 18, H - 18);
      g.fillStyle = fg;
      g.translate(W / 2, H / 2);
      g.rotate(Math.PI / 2);
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '78px Bangers, Impact, sans-serif';
      g.fillText(t, 0, 6, H - 50);
    }),
  );
  /* one drawing call for each name, and one for all their outlines. In a group of their own: the loose copies in
     the scene are what stands on roofs and pavements */
  const boards = new THREE.Group();
  scene.add(boards);
  const board = new THREE.BoxGeometry(2, 8, 0.4),
    hung = (list: [Lot, number][], mat: THREE.Material) => {
      const m = inst(board, mat, list, ([l, y]) => M.makeTranslation(l.x - l.side * (l.w / 2 + 1.15), y + 4, l.z + 3));
      m.name = 'sign';
      boards.add(m);
      return m;
    };
  texs.forEach((map, i) => {
    const list = signs.filter((_, n) => n % texs.length === i);
    if (list.length) hung(list, flat(0xffffff, {map}));
  });
  if (signs.length) hung(signs, inkMat(1.2)).layers.set(FINE);
  /* cornices, balconies and awnings on the fronts the stops look at */
  const lotAt = new Map(lots.map(l => [`${l.x},${l.z}`, l])),
    hangs = new Set(signs.map(([l]) => l));
  const kit = facades(boxes, places, mobile ? BUDGET.phone : BUDGET.desktop, (i, nx, _, piece, y) => {
    const [x, z, , , , , , style] = boxes[i],
      l = lotAt.get(`${x},${z}`)!;
    /* a roof dressed for a stop has its own edge */
    if (l.own >= 0 && piece === 'parapet') return true;
    if (!l.front || nx !== -l.side) return false;
    if (runAlong(l, y)) return true;
    /* fire escapes and hung signs already stand out from these walls */
    const busy = style === 0 || hangs.has(l);
    return busy && piece !== 'cornice' && piece !== 'parapet';
  });
  scene.add(facadeMeshes(kit, mobile));
  /* ground: avenue side, and the river side with a notch for the harbour */
  const gm = groundMat(mobile),
    slab = (x0: number, x1: number, z0: number, z1: number) =>
      mesh(new THREE.BoxGeometry(x1 - x0, 4, z1 - z0), gm, (x0 + x1) / 2, GY - 2, (z0 + z1) / 2, scene);
  slab(-AVE, 300, -1000, 140);
  slab(SHORE_X, -AVE, INLET[1], 140);
  slab(SHORE_X, -AVE, -1000, INLET[0]);
  /* lamps and street trees */
  const lamps: number[][] = [],
    trees: number[][] = [];
  for (let z = 84; z > -960; z -= 13.7)
    for (const s of [-1, 1]) {
      if ((((Z0 - z) % BLOCK) + BLOCK) % BLOCK > 69) continue;
      if (s < 0 && z < INLET[1] && z > INLET[0]) continue;
      (((z * 7) | 0) % 2 ? lamps : trees).push([s, z]);
    }
  /* out of the way of the flights, before anything is stood by the list */
  const moved = clearLamps(lamps, trees, places);
  inst(
    mergeGeometries([
      cy(0.09, 0.14, 6.4, 0, 3.2, 0, 0x2b3a3a, 6),
      bx(2.4, 0.1, 0.12, 1.1, 6.3, 0, 0x2b3a3a),
      bx(0.8, 0.14, 0.34, 2.1, 6.2, 0, 0xffe7a8),
    ]),
    vc,
    lamps,
    ([s, z]) => M.compose(P.set(s * 10.4, GY, z), Q.setFromAxisAngle(up, s > 0 ? Math.PI : 0), S.set(1, 1, 1)),
  );
  /* one grown shape, and no two trees stand alike: each is turned its own way and grown a little wider or taller.
     One drawing for all, since the season's trees take their places in it by number */
  const stature = makeRandom(4417);
  inst(
    grownTree(TREE_SEED),
    foliage(toon(0xffffff, {vertexColors: true})),
    trees,
    ([s, z]) => {
      const wide = stature(0.9, 1.1);
      return M.compose(P.set(s * 11.6, GY, z), Q.setFromAxisAngle(up, z), S.set(wide, stature(0.9, 1.1), wide));
    },
    1,
  ).name = 'street-trees';
  /* traffic */
  const car = (c: number) =>
    mergeGeometries([
      bx(1.75, 0.62, 4.1, 0, 0.62, 0, c),
      bx(1.5, 0.55, 2, 0, 1.18, -0.15, 0x26304a),
      bx(1.45, 0.08, 1.7, 0, 1.48, -0.15, c),
      bx(0.5, 0.18, 0.25, 0, 1.6, -0.1, 0xfff1d0),
      bx(1.5, 0.14, 0.06, 0, 0.68, 2.06, 0xfff3c4),
      bx(1.5, 0.14, 0.06, 0, 0.68, -2.06, 0xd8301e),
      ...[-1, 1].flatMap(x =>
        [-1.3, 1.3].map(z =>
          paintGeo(
            new THREE.CylinderGeometry(0.36, 0.36, 0.2, 10).rotateZ(Math.PI / 2).translate(x * 0.82, 0.36, z),
            0x17141f,
          ),
        ),
      ),
    ]);
  const fleets = [
    [0xffc21c, mobile ? 26 : 52],
    [0x8f98ab, mobile ? 8 : 18],
    [0xb23a2c, mobile ? 6 : 14],
  ].map(([c, n]) => {
    const cars = Array.from({length: n}, () => {
      const lane = (rnd() * 4) | 0,
        z = rnd(-900, 100),
        /* each a little quicker or slower than its lane, so queues form */
        cruise = 6.2 + lane * 0.7 + (rnd(6, 9) - 7.5) * 0.6,
        /* lanes 0 and 1 drive toward +z */
        s = ((((lane < 2 ? 1 : -1) * (z + 900)) % 1000) + 1000) % 1000;
      return {lane, s, v: cruise, cruise, long: 4.2};
    });
    const m = inst(car(c), vc, cars, () => M.identity(), 0.9);
    m.name = 'traffic';
    return {cars, m};
  });
  /* after dark: light thrown ahead and red light behind */
  const beamTex = canvasTex(64, 256, (g, W) => {
    const cone = (y0: number, y1: number, c: string) => {
      const r = g.createLinearGradient(0, y0, 0, y1);
      r.addColorStop(0, c);
      r.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = r;
      g.beginPath();
      g.moveTo(W * 0.3, y0);
      g.lineTo(W * 0.7, y0);
      g.lineTo(W, y1);
      g.lineTo(0, y1);
      g.fill();
    };
    cone(150, 0, 'rgb(255,226,170)');
    cone(218, 256, 'rgb(255,40,36)');
  });
  const beams = new THREE.MeshBasicMaterial({
    map: beamTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: 0,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const beamGeo = new THREE.PlaneGeometry(3, 14)
    .rotateX(-Math.PI / 2)
    .rotateY(Math.PI)
    .translate(0, 0.06, 3);
  const glare = fleets.map(({cars, m}) => {
    const o = new THREE.InstancedMesh(beamGeo, beams, cars.length);
    o.instanceMatrix = m.instanceMatrix;
    o.frustumCulled = false;
    o.renderOrder = 1;
    scene.add(o);
    return o;
  });
  const LX = [-7, -2.8, 2.8, 7];
  const carPatch = (x: number, z: number): Patch => [x, z, 2.9, 5.8];
  /* one drawing for the shade under trees, lamps and cars */
  const contact = makeContact(
    scene,
    [
      ...trees.map(([s, z]): Patch => [s * 11.6, z, 3.4, 3.4]),
      ...lamps.map(([s, z]): Patch => [s * 10.4, z, 1.2, 1.2]),
    ],
    fleets.flatMap(f => f.cars.map(() => carPatch(0, 0))),
  );
  const lanes = LX.map((_, l) => fleets.flatMap(f => f.cars.filter(c => c.lane === l)));
  lanes.forEach(lane => spaceOut(lane, 1000));
  const since = makeDelta();
  const traffic = (t: number) => {
    const dt = since(t);
    for (const lane of lanes) drive(lane, 1000, dt);
    const dark = U.uNight.value;
    beams.opacity = Math.max(0, dark - 0.35) * 0.8;
    glare.forEach(o => (o.visible = dark > 0.36));
    let n = 0;
    fleets.forEach(({cars, m}) => {
      cars.forEach((c, i) => {
        const d = c.lane < 2 ? 1 : -1,
          z = ((((d * c.s) % 1000) + 1000) % 1000) - 900;
        M.compose(P.set(LX[c.lane], GY, z), Q.setFromAxisAngle(up, d > 0 ? 0 : Math.PI), S.set(1, 1, 1));
        m.setMatrixAt(i, M);
        contact.move(n++, carPatch(LX[c.lane], z));
      });
      m.instanceMatrix.needsUpdate = true;
    });
    contact.moved();
  };
  traffic(0);

  bridge(scene);
  /* cars move as copies inside their meshes, so the meshes themselves stay put too */
  scene.children.slice(before).forEach(still);
  return {traffic, boxes, moved};
}
