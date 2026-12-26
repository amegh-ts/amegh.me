/* the coast as in the original, with its own ground, leaves and crowns, and trees on the far ridges */
import * as THREE from 'three';
import type {StopScene} from '@/engine/core/types';
import {inkMat} from '@/engine/lib/materials';
import {NARROW} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';
import {SEASON} from '@/engine/sky/season';
import {WATER} from '@/engine/sky/water';
import {afloat} from '@/engine/sky/waves';
import {wind, windIn} from '@/engine/sky/wind';
import {hauled, moored} from '@/stops/travalet/coast/boats';
import {gulls} from '@/stops/travalet/coast/gulls';
import {houseboat} from '@/stops/travalet/coast/houseboat';
import {land, waterline, type Shape} from '@/stops/travalet/coast/land';
import {palm} from '@/stops/travalet/coast/palm';
import {surf} from '@/stops/travalet/coast/surf';
import {crown as treeCrown, ground as soil, leafage} from './leaves';

/* where they lie in the stop's own frame, -z is out to sea */
const HEADLAND: Shape & {x: number; z: number} = {x: -30, z: -86, long: 31, deep: 27, high: 7.5, seed: 4, sand: 0.24},
  HILLS: (Shape & {x: number; z: number})[] = [
    {x: 46, z: -205, long: 90, deep: 34, high: 24, seed: 9, sand: 0.04},
    {x: -95, z: -230, long: 80, deep: 34, high: 30, seed: 13, sand: 0.04},
  ],
  SPIT: Shape & {x: number; z: number} = {
    x: NARROW ? -7.4 : -13.5,
    z: NARROW ? -17 : -14,
    long: 6.4,
    deep: 4.2,
    high: 0.5,
    seed: 21,
    sand: 0.5,
  };

/* the city's lighthouse stands on the headland: the same point in the headland's own frame */
const BEACON = {x: 8.7, z: -2.6};

/** `yield` marks where the work can wait for the next quiet moment: all at once it stalls a weak phone for a second */
export function* coast(group: THREE.Group, height: number): Generator<void, StopScene> {
  const sea = -height,
    rnd = makeRandom(57),
    ground = soil(),
    leaves = leafage(),
    turn = new THREE.Quaternion(),
    up = new THREE.Vector3(0, 1, 0),
    at = new THREE.Vector3(),
    size = new THREE.Vector3();
  const shore = (s: Shape & {x: number; z: number}, fine: number, wide: number) => {
    const o = new THREE.Group(),
      {geo, height: h} = land(s, fine);
    o.position.set(s.x, sea, s.z);
    group.add(o);
    o.add(new THREE.Mesh(geo, ground));
    if (wide) surf(o, waterline(h, s.long * 1.4), wide, 0.22);
    return {o, h};
  };

  yield;
  /* headland: palms along the beach, round crowns on the slope */
  const {o: head, h} = shore(HEADLAND, NARROW ? 90 : 150, 9),
    beach: THREE.Matrix4[] = [],
    wood: THREE.Matrix4[] = [];
  for (let i = 0; i < 5000 && (beach.length < (NARROW ? 60 : 110) || wood.length < (NARROW ? 260 : 520)); i++) {
    const x = rnd(-60, 60),
      z = rnd(-20, 38),
      y = h(x, z);
    if (y < 0.7) continue;
    turn.setFromAxisAngle(up, rnd(6.28));
    const low = y < 2.6,
      k = low ? rnd(0.8, 1.25) : rnd(0.8, 1.7);
    /* the lighthouse has its clearing */
    if (Math.hypot(x - BEACON.x, z - BEACON.z) < 5) continue;
    if (low && rnd() < 0.5 && beach.length < (NARROW ? 60 : 110))
      beach.push(new THREE.Matrix4().compose(at.set(x, y - 0.1, z), turn, size.setScalar(k)));
    else if (y > 1.7 && wood.length < (NARROW ? 260 : 520))
      wood.push(new THREE.Matrix4().compose(at.set(x, y + 0.5 * k, z), turn, size.set(k * 1.25, k, k * 1.25)));
  }
  const forest = (geo: THREE.BufferGeometry, mat: THREE.Material, list: THREE.Matrix4[]) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((x, i) => m.setMatrixAt(i, x));
    m.frustumCulled = false;
    head.add(m);
    return m;
  };
  yield;
  forest(palm(6, 1.3, false, 3), leaves, beach);
  const trees = forest(treeCrown(26, 8), leafage(true), wood),
    shades = [0x24481f, 0x33602a, 0x496b2a, 0x1f3f26].map(c => new THREE.Color(c).convertSRGBToLinear());
  wood.forEach((_, i) => trees.setColorAt(i, shades[i % 4]!));

  yield;
  /* two ridges far out, only shapes in the haze */
  const far = treeCrown(9, 9),
    hillLeaf = leafage(true),
    dim = [0x2a4a28, 0x3a5a30, 0x22402a].map(c => new THREE.Color(c).convertSRGBToLinear());
  for (const s of HILLS) {
    const {o, h: tall} = shore(s, 60, 0),
      cover: THREE.Matrix4[] = [];
    for (let i = 0; i < 6000 && cover.length < (NARROW ? 150 : 260); i++) {
      const x = rnd(-s.long * 1.2, s.long * 1.2),
        z = rnd(-s.deep * 0.3, s.deep * 1.1),
        y = tall(x, z);
      if (y < 2.2) continue;
      turn.setFromAxisAngle(up, rnd(6.28));
      const k = rnd(1.2, 2.3);
      cover.push(new THREE.Matrix4().compose(at.set(x, y + 0.3 * k, z), turn, size.set(k * 1.3, k, k * 1.3)));
    }
    const m = new THREE.InstancedMesh(far, hillLeaf, cover.length);
    cover.forEach((x, i) => {
      m.setMatrixAt(i, x);
      m.setColorAt(i, dim[i % 3]!);
    });
    m.frustumCulled = false;
    o.add(m);
  }

  /* a spit of sand close by; its palms lean into the picture */
  yield;
  const {o: spit, h: sand} = shore(SPIT, 44, 3.4);
  for (const [x, z, high, lean, spin, seed] of [
    [1.6, 0.4, 6.6, 2.5, -0.15, 5],
    [-0.6, -0.9, 7.8, 1.5, 0.5, 6],
    [2.7, -1.1, 4.7, 1.9, 0.9, 7],
  ]) {
    yield;
    const geo = palm(high, lean, true, seed),
      m = new THREE.Mesh(geo, leaves);
    m.position.set(x, sand(x, z) - 0.15, z);
    m.rotation.y = spin;
    m.add(new THREE.Mesh(geo, inkMat(0.35)));
    spit.add(m);
    m.userData.sway = seed;
    m.name = 'palm';
    /* turned first, then tipped by the wind */
    m.rotation.order = 'ZXY';
  }
  const near = spit.children.filter(c => c.userData.sway);
  /* in the monsoon the fishing boats are hauled up: on the near spit, and along the beach of the headland */
  const ashore = [hauled(spit, sand, NARROW ? 2 : 3, 2.4, 3), hauled(head, h, NARROW ? 3 : 6, 9, 11)];

  yield;
  const boat = houseboat(group);
  boat.scale.setScalar(0.95);
  boat.name = 'houseboat';
  boat.rotation.order = 'YXZ';
  /* and two lie tied up under their sheets, one each side of the jetty */
  const tied = moored(
    group,
    NARROW
      ? [
          [3.9, -0.6, 1.35],
          [-4.2, -4, 1.9],
        ]
      : [
          /* out between the jetty and the ship, clear of the card; the other left of the signpost */
          [7.4, -11, 1.25],
          [-5.6, -8, 1.8],
        ],
  );
  const fly = gulls(group, NARROW ? 2 : 4);
  return {
    update({time, calm}) {
      const t = calm ? 0 : time;
      /* a slow round on the bay, always bow first */
      const round = t * 0.045,
        x = 66 - 8 * Math.sin(round),
        z = -190 + 5 * Math.cos(round),
        heading = Math.atan2(5 * Math.sin(round), -8 * Math.cos(round)),
        way = windIn(group.rotation.y),
        cos = Math.cos(group.rotation.y),
        sin = Math.sin(group.rotation.y),
        water = afloat(
          group.position.x + x * cos + z * sin,
          group.position.z - x * sin + z * cos,
          group.rotation.y + heading,
          13,
          3,
          t,
        ),
        /* a wind on the beam heels it a little */
        heel = 0.03 * wind.strength * (way.x * Math.sin(heading) + way.z * Math.cos(heading));
      boat.position.set(x, water.y + sea + 0.35, z);
      /* its wake trails from the stern */
      const way2 = heading + group.rotation.y,
        dx = Math.cos(way2),
        dz = -Math.sin(way2);
      WATER.uWake.value.set(
        group.position.x + x * cos + z * sin - dx * 6,
        group.position.z - x * sin + z * cos - dz * 6,
        calm ? 0 : dx,
        calm ? 0 : dz,
      );
      boat.rotation.set(water.roll + heel, heading, water.pitch);
      /* the palms give to the wind and spring back */
      for (const p of near) {
        const give = wind.strength * (0.016 + 0.014 * Math.sin(t * 1.3 + p.userData.sway));
        p.rotation.set(way.z * give * 3, p.rotation.y, -way.x * give * 3);
      }
      fly(t);
      for (const fleet of ashore) fleet.visible = SEASON.boats;
      for (const {boat: tiedUp, x: bx, z: bz, heading: h} of tied) {
        tiedUp.visible = SEASON.boats;
        if (!SEASON.boats) continue;
        const under = afloat(
          group.position.x + bx * cos + bz * sin,
          group.position.z - bx * sin + bz * cos,
          group.rotation.y + h,
          6,
          2,
          t,
        );
        tiedUp.position.y = under.y + sea + 0.1;
        tiedUp.rotation.set(under.roll, h, under.pitch);
      }
    },
  };
}
