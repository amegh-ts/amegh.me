/* small clay lamps. Thrikkarthika is the festival of lamps here: rows of them along every ledge, wall and roof
 * edge. Deepavali is small in north Kerala: a few lamps at a door, a box of sweets, a fountain on a far roof */
import * as THREE from 'three';
import {NARROW} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';
import {GRAVITY} from '@/engine/sky/wind';
import {softDot} from './stage';
import {awning, balcony, claim, headline, spotsOf} from './first';
import {points} from './props';
import {stalls} from './stalls';
import {frameOf, picks, seenAt} from './frame';
import {box, rod, v} from './shapes';
import {CHAI, chaiFrame, CONTACT, COVER, EXPERIENCE, makeWalls, OPPAM, roofOf, TRACE, TRAVALET, UNITIDE} from './spots';
import {AVE, GY} from '@/engine/city/layout';
import type {Dress, Stage} from './stage';
import deepavaliWords from './letters/deepavali';
import karthikaWords from './letters/karthika';
import {block, CLAY, sweetBox, turned, WOOD} from './models';
import {atTheDoor, brassLamp, lay, onTheLid} from './setpiece';
import {toon} from '@/engine/lib/materials';

/* 0.4 units is a little under 25 cm: the space between lamps set out by hand */
const GAP = 0.4;

interface Building {
  x: number;
  z: number;
  w: number;
  d: number;
  bottom: number;
  top: number;
}

/** every block of the city's buildings (a tall one is two or three, stepped), read off the walls that were built */
export function buildings(stage: Stage) {
  const found: Building[] = [],
    M = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    size = new THREE.Vector3(),
    turn = new THREE.Quaternion();
  for (const o of stage.engine.scene.children) {
    /* the ink outlines share the walls' places: take only one of the two */
    if (!(o instanceof THREE.InstancedMesh) || !o.geometry.attributes.aInfo) continue;
    if ((o.material as THREE.Material).side === THREE.BackSide) continue;
    for (let i = 0; i < o.count; i++) {
      o.getMatrixAt(i, M);
      M.decompose(at, turn, size);
      found.push({x: at.x, z: at.z, w: size.x, d: size.z, bottom: at.y, top: at.y + size.y});
    }
  }
  return found;
}

/** a concrete sunshade along a house front, with its row of lamps: faces the avenue */
function ledge(
  stage: Stage,
  side: number,
  face: number,
  y: number,
  z: number,
  long: number,
  gap: number,
  rained: boolean,
  size = 1,
) {
  const x = face - side * 0.17;
  stage.soft('city', box(0.36, 0.1, long, x, y - 0.05, z, 0xb9a48e));
  /* in the rain the lamps go where the shade above keeps them */
  if (rained) stage.soft('city', box(0.55, 0.1, long, face - side * 0.27, y + 0.6, z, 0xb9a48e));
  stage.lampRow(
    v(x - side * 0.08, y, z - long / 2 + 0.15),
    v(x - side * 0.08, y, z + long / 2 - 0.15),
    gap,
    size,
    !rained,
  );
}

/** the whole city outlined: ledges on the house fronts and the edges of the low roofs, ahead of every camera */
function outlineTheCity(stage: Stage, most: number) {
  const all = buildings(stage),
    stops = stage.engine.places.map(p => p.position),
    wetStop = stops[EXPERIENCE][2];
  let left = most;
  const used = new Set<Building>(),
    gap = stage.mobile ? 0.5 : 0.44;
  /* turn and turn about, so every stop gets its share before any stop gets a second helping */
  const near = stops.map(([, , z]) =>
    all.filter(b => Math.abs(b.x) - b.w / 2 < 17 && b.z < z - 8 && b.z > z - 80).sort((a, b) => b.z - a.z),
  );
  for (let round = 0; round < 10 && left > 0; round++)
    for (let s = 0; s < near.length && left > 0; s++) {
      /* a couple of floors below where that camera stands, so the row is in its picture */
      const y = stops[s][1] - [6, 2.5, 11][(s + round) % 3],
        b = near[s].find(c => !used.has(c) && c.bottom < y && c.top > y - 14);
      if (!b) continue;
      used.add(b);
      /* a stop's own roof has its rows already */
      if (stops.some(([x, , z]) => Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2)) continue;
      const side = Math.sign(b.x),
        face = b.x - (side * b.w) / 2,
        long = b.d - 0.8,
        rained = Math.abs(b.z - wetStop) < 60;
      if (b.top > y + 1.5) {
        /* two floors of one front */
        ledge(stage, side, face, y, b.z, long, gap, rained);
        if (b.bottom < y - 3.1) ledge(stage, side, face, y - 3.1, b.z, long, gap, rained);
        left -= Math.round(long / gap);
      } else if (!rained) {
        const edge = face + side * 0.2,
          front = b.z + b.d / 2 - 0.2;
        stage.lampRow(v(edge, b.top, b.z - long / 2), v(edge, b.top, b.z + long / 2), gap);
        stage.lampRow(v(edge, b.top, front), v(b.x, b.top, front), gap);
      }
      left -= Math.round(long / gap);
    }
}

/** sunshades with lamp rows on the fronts the cameras of the middle stops look straight at */
function inTheirPicture(stage: Stage) {
  const wall = makeWalls(stage),
    gap = stage.mobile ? 0.55 : 0.46;
  /* side of the avenue, z, how long, the heights */
  for (const [side, z, long, heights] of [
    /* clear of the banners at the first stop */
    [1, -46, 10, [14, 17.2, 24.5, 28.5]],
    [1, -58, 8, [13, 18, 23, 28]],
    [1, -94, 14, [12, 16, 29]],
    [1, -121, 10, [21.5, 25, 28.5]],
    [-1, -510, 12, [24.5, 28, 31.5]],
    [1, -510, 12, [24.5, 28, 31.5]],
    [1, -627, 11, [12, 17, 22, 27]],
  ] as const)
    for (const y of heights) if (wall(side, y, z)) ledge(stage, side, side * AVE, y, z, long, gap, false, 1.35);

  /* along the top edge of the steel beam he sits on, either side of him */
  const beam = stage.stopFrame(OPPAM),
    yaw = (stage.engine.places[OPPAM].turn * Math.PI) / 180,
    on = (x: number) =>
      v(x * Math.cos(yaw) + 0.55 * Math.sin(yaw), 0, 0.55 * Math.cos(yaw) - x * Math.sin(yaw)).applyMatrix4(beam);
  stage.lampRow(on(-4.2), on(-1.5), 0.36);
  stage.lampRow(on(1.6), on(4.2), 0.36);

  /* a shelf under the ledger */
  const frame = stage.stopFrame(TRACE);
  /* under the board, which is smaller and nearer to him on an upright phone (stops/trace/ledger.ts) */
  const x = NARROW ? -1.75 : -3.9,
    w = NARROW ? 3.2 : 4.6;
  const y = NARROW ? -0.9 : -0.3;
  stage.soft(TRACE, box(w, 0.12, 0.4, x, y, -4.1, 0xb9a48e), frame);
  const [a, b] = points(frame, [x - w / 2 + 0.1, y + 0.06, -4.05], [x + w / 2 - 0.1, y + 0.06, -4.05]);
  stage.lampRow(a, b, 0.34);
}

export const karthika: Dress = stage => {
  headline(stage, claim(stage), ['THRIKKARTHIKA'], {
    bg: '#4a1220',
    fg: '#ffc94a',
    trim: '#d8902e',
    words: karthikaWords,
  });
  inTheirPicture(stage);
  stalls(stage, 'lamps');
  /* the big lamp is lit first, and the small ones from it */
  brassLamp(stage, atTheDoor(stage, -1.5, 2.9), 0, 0, 1.7);
  brassLamp(stage, onTheLid(stage, 0.6), 0, 0, 1.6);
  const house = stage.houseFrame(),
    row = (a: number[], b: number[], gap = GAP, open = false) => {
      const [p, q] = points(house, a, b);
      stage.lampRow(p, q, gap, 1, open);
    };
  /* the step and the sills of the house are under its eave */
  row([-2.75, 0.32, 1.8], [-0.2, 0.32, 1.8]);
  row([0.25, 0.16, 2.3], [1.7, 0.16, 2.3], GAP, true);
  row([-1.8, 1.31, 1.83], [-0.7, 1.31, 1.83], 0.28);

  /* the avenue side and the front of the home roof, and the ledge he sits on */
  const home = roofOf(stage, CONTACT),
    x = home.street - home.side * 0.05;
  stage.lampRow(v(x, home.wall, home.off + 0.4), v(x, home.wall, home.near - 0.4), GAP);
  const [px, py, pz] = stage.engine.places[CONTACT].position,
    e = 1.18;
  stage.lampRow(v(px - e, py, pz + e), v(px + e, py, pz + e), 0.36);
  stage.lampRow(v(px - e, py, pz - 0.6), v(px - e, py, pz + e - 0.36), 0.36);
  stage.lampRow(v(px + e, py, pz - 0.6), v(px + e, py, pz + e - 0.36), 0.36);

  /* the low walls round the team roof */
  const team = roofOf(stage, UNITIDE),
    front = team.near + 0.05;
  stage.lampRow(
    v(team.street + team.side * 0.3, team.wall, front),
    v(team.street + team.side * 14, team.wall, front),
    GAP,
  );
  stage.lampRow(v(team.street, team.wall, team.off + 0.4), v(team.street, team.wall, team.near - 0.6), 0.45);

  /* the rim of the water tank; the pigeons keep its sides */
  const tower = stage.stopFrame(COVER);
  for (let i = 0; i <= 14; i++) {
    const a = -0.84 + i * 0.12;
    stage.lamp(v(Math.sin(a) * 1.43, 0, Math.cos(a) * 1.43).applyMatrix4(tower), 0.9);
  }
  /* sparks off the end of the tank's row, beside him, and off the lamps on the step at home */
  stage.embers(v(Math.sin(0.84) * 1.43, 0.1, Math.cos(0.84) * 1.43).applyMatrix4(tower));
  stage.embers(points(house, [1, 0.25, 2.3])[0]);
  /* the edges of the jetty */
  const jetty = stage.stopFrame(TRAVALET);
  for (const jx of [-2.35, 2.35]) {
    const [a, b] = points(jetty, [jx, 0, -1.9], [jx, 0, 1.6]);
    stage.lampRow(a, b, GAP);
  }
  /* the chai counters, under their awnings */
  CHAI.forEach(spot => {
    const [a, b] = points(chaiFrame(spot), [-1.1, 1.29, 0.72], [1.1, 1.29, 0.72]);
    stage.lampRow(a, b, 0.35, 1, false);
  });

  outlineTheCity(stage, stage.mobile ? 800 : 1600);
};

/** boxes from the sweet shop, open: laddu, jalebi and the halwa this town is known for, on a stool beside the door,
 * and on the lid of the tank with two lamps */
function sweets(stage: Stage) {
  const door = atTheDoor(stage, -1.25, 2.6, 1.15),
    kinds = ['laddu', 'halwa', 'jalebi'] as const;
  lay(stage, door, block(1.95, 0.07, 0.6, 0x6b3f26, WOOD, 0.025), 0, 0.5, 0, 0, 1.1);
  for (const x of [-0.85, 0.85])
    for (const z of [-0.22, 0.22]) lay(stage, door, block(0.08, 0.48, 0.08, 0x4a2a1c, WOOD, 0.02), x, 0.24, z);
  kinds.forEach((kind, i) =>
    lay(stage, door, sweetBox(kind, [0xa8182e, 0x1f6f5a, 0x7a2468][i]), -0.62 + i * 0.62, 0.535, 0, 0.06 * (1 - i)),
  );
  const lid = onTheLid(stage, 0.8);
  lay(stage, lid, sweetBox('laddu'), -0.32, 0, -0.05, 0.35, 0.42);
  lay(stage, lid, sweetBox('halwa', 0x1f6f5a), 0.3, 0, -0.12, -0.1, 0.42);
  for (const [x, z] of [
    [-0.12, 0.34],
    [0.24, 0.32],
  ])
    stage.lamp(points(lid.frame, [x, 0, z])[0], 1.25);
}

/** the squat clay pot a fountain burns in, its paper torn at the mouth */
const firePot = () =>
  turned(
    [
      [0, 0],
      [0.13, 0],
      [0.17, 0.08],
      [0.13, 0.19],
      [0.06, 0.25],
      [0.055, 0.28],
      [0, 0.27],
    ],
    p => (p.y > 0.235 ? 0x2a1a14 : p.y > 0.12 && p.y < 0.17 ? 0xd8a03a : 0x9a4a30),
    CLAY,
    12,
    2,
  );

/** flower-pot fountains: sparks thrown up about two metres, falling under their own weight. All of them are one
 * drawing call for the sparks and one for the pots */
function fountains(stage: Stage, count: number) {
  const rnd = makeRandom(41),
    n = stage.mobile ? 50 : 90,
    life = 1.1,
    /* each spark: how late it starts, and its speed out and up */
    sparks = Array.from({length: n}, (_, i) => ({
      late: (i / n) * life,
      way: v(rnd(-1.6, 1.6), rnd(5.5, 8.5), rnd(-1.6, 1.6)),
    })),
    geo = new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(count * n * 3), 3),
    ),
    mat = new THREE.PointsMaterial({
      map: softDot(),
      color: 0xffc868,
      size: 1.15,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
    fire = new THREE.Points(geo, mat),
    pots = new THREE.InstancedMesh(firePot(), toon(0xffffff, {vertexColors: true}), count),
    p = geo.attributes.position,
    spots: (THREE.Vector3 | undefined)[] = Array.from({length: count}),
    M = new THREE.Matrix4(),
    none = new THREE.Matrix4().makeScale(0, 0, 0);
  spots.forEach((_, i) => pots.setMatrixAt(i, none));
  fire.frustumCulled = pots.frustumCulled = false;
  stage.root.add(fire, pots);
  return {
    place(i: number, spot: THREE.Vector3) {
      spots[i] = spot.clone();
      pots.setMatrixAt(i, M.makeTranslation(spot.x, spot.y, spot.z));
      pots.instanceMatrix.needsUpdate = true;
    },
    update(t: number) {
      fire.visible = stage.sky.lit > 0.5 && stage.sky.wet < 0.5;
      if (!fire.visible) return;
      spots.forEach((at, k) => {
        sparks.forEach((s, i) => {
          if (!at) return p.setXYZ(k * n + i, 0, -100, 0);
          const age = (t + s.late + k * 0.37) % life;
          p.setXYZ(
            k * n + i,
            at.x + s.way.x * age,
            at.y + 0.26 + s.way.y * age - (GRAVITY / 2) * age * age,
            at.z + s.way.z * age,
          );
        });
      });
      p.needsUpdate = true;
    },
  };
}

/** a far roof the camera of a stop can really see, chosen the first time he stands there */
function farRoof(stage: Stage, all: ReturnType<typeof buildings>) {
  const {camera, scene} = stage.engine,
    walls = scene.children.filter(o => o instanceof THREE.InstancedMesh && !!o.geometry.attributes.aInfo),
    ray = new THREE.Raycaster(),
    spot = v(0, 0, 0),
    seen = v(0, 0, 0);
  const open = (b: ReturnType<typeof buildings>[number]) => {
    /* its corner toward the camera and the street */
    spot.set(b.x - Math.sign(b.x) * (b.w / 2 - 0.6), b.top, b.z + b.d / 2 - 0.6);
    const far = camera.position.distanceTo(spot);
    /* an upright phone has a thin, tall picture and no card to the left of its middle */
    const narrow = camera.aspect < 1;
    if (far < 35 || far > (narrow ? 220 : 120)) return false;
    seen
      .copy(spot)
      .setY(spot.y + 1)
      .project(camera);
    /* left of the card's gap on a wide screen; beside him on a phone, where he has the middle */
    const off = Math.abs(seen.x + 0.02);
    if (seen.z > 1 || off > (narrow ? 0.9 : 0.22) || (narrow && off < 0.45)) return false;
    if (seen.y < (narrow ? -0.1 : -0.75) || seen.y > (narrow ? 0.65 : 0.25)) return false;
    ray.set(
      camera.position,
      seen
        .copy(spot)
        .setY(spot.y + 0.9)
        .sub(camera.position)
        .normalize(),
    );
    ray.far = far - 1;
    return !ray.intersectObjects(walls, false).length;
  };
  return all.some(open) ? spot.clone() : null;
}

/** boxes of sweets from the shop, 30 by 20 cm, stacked in steps on a counter */
function stacked(stage: Stage, frame: THREE.Matrix4) {
  const shades = [0xc4203a, 0xf0b436, 0x8a2a8a, 0x1f8f7a, 0xe8690f];
  stage.add('city', box(7.4, 1.5, 0.9, 0, 0.75, 1.55, 0x6b3f26), frame);
  let n = 0;
  for (let pile = 0; pile < 5; pile++)
    for (let tier = 0; tier < 3; tier++)
      for (let k = 0; k < 3 - tier; k++, n++) {
        const x = -2.9 + pile * 1.45 + (k - (2 - tier) / 2) * 0.54;
        stage.soft('city', box(0.5, 0.2, 0.36, x, 1.61 + tier * 0.21, 1.9, shades[(pile + tier) % 5]), frame);
        stage.soft('city', box(0.52, 0.05, 0.38, x, 1.68 + tier * 0.21, 1.9, 0xffe9a8), frame);
      }
}

/** a sparkler on its wire: short bright needles that change many times a second, gold at the tips */
function sparklers(stage: Stage, at: THREE.Vector3[]) {
  const each = stage.mobile ? 22 : 34,
    rnd = makeRandom(77),
    ways = Array.from({length: 180}, () =>
      v(rnd(-1, 1), rnd(-1, 1), rnd(-1, 1)).normalize().multiplyScalar(rnd(0.15, 1)),
    ),
    geo = new THREE.BufferGeometry().setAttribute(
      'position',
      new THREE.BufferAttribute(new Float32Array(at.length * each * 3), 3),
    ),
    mat = new THREE.PointsMaterial({
      map: softDot(),
      color: 0xffdc8a,
      size: 0.55,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
    fire = new THREE.Points(geo, mat),
    p = geo.attributes.position;
  fire.frustumCulled = false;
  stage.mesh('city', fire);
  stage.tick(t => {
    fire.visible = stage.sky.lit > 0.5 && stage.sky.wet < 0.5;
    if (!fire.visible) return;
    const beat = stage.calm ? 0 : (t * 14) | 0;
    at.forEach((spot, k) => {
      for (let i = 0; i < each; i++) {
        /* the first few are the burning head itself */
        const way = ways[(i * 7 + k * 31 + beat * 13) % ways.length],
          far = i < 4 ? 0.08 : 0.85;
        p.setXYZ(k * each + i, spot.x + way.x * far, spot.y + way.y * far, spot.z + way.z * far);
      }
    });
    p.needsUpdate = true;
  });
}

/** what the first stop sees of Deepavali in north Kerala: the sweet counters, two lamps to a window, and on a few
 * terraces and along the pavement, sparklers and flower-pot fountains once it is dark */
function firstStop(stage: Stage, others: THREE.Vector3[]) {
  headline(stage, claim(stage), ['HAPPY DEEPAVALI'], {
    bg: '#a3142c',
    fg: '#ffe08a',
    trim: '#f0b436',
    words: deepavaliWords,
  });
  const spots: THREE.Vector3[] = [];
  for (const [z, y] of spotsOf(0)) {
    const frame = balcony(stage, z, y);
    awning(stage, frame, 0xa3142c, 0xf0b436);
    stacked(stage, frame);
    for (const x of [-3.7, 3.7]) stage.lamp(points(frame, [x, 0, 2.1])[0], 1.6, false);
    spots.push(points(frame, [-2.2, 1.76, 2.5])[0]);
  }
  /* two lamps here and there at windows up and down the fronts */
  const wall = makeWalls(stage);
  for (const [y, z] of [
    [21, -40],
    [27, -55],
    [9, -52],
    [24, -90],
    [19, -116],
    [27, -126],
  ]) {
    if (!wall(1, y, z)) continue;
    stage.soft('city', box(0.35, 0.12, 1.6, AVE - 0.18, y - 0.06, z, 0xb9a48e));
    for (const dz of [-0.5, 0.5]) stage.lamp(v(AVE - 0.26, y, z + dz), 1.5, false);
  }
  for (const z of [-99, -112, -126]) spots.push(v(AVE - 2.2, GY, z));
  /* sparklers stuck in the railings and on the window ledges */
  sparklers(stage, [
    v(AVE - 2.4, 15.4, -44),
    v(AVE - 2.4, 15.4, -50),
    v(AVE - 0.6, 27.6, -41),
    v(AVE - 0.6, 28, -55),
    v(AVE - 2.4, 15.4, -104),
    v(AVE - 0.6, 24.6, -90),
    v(AVE - 0.6, 19.6, -116),
    ...others,
  ]);
  return spots;
}

/** the middle stops: a lit window sill or two with lamps and a couple of boxes from the sweet shop, and one
 * sparkler where a roof or a ledge shows. Returns where the sparklers burn */
function elsewhere(stage: Stage) {
  const fires: THREE.Vector3[] = [];
  for (const stop of [1, TRACE, TRAVALET, UNITIDE, 5, EXPERIENCE]) {
    /* only well behind him: a ledge of lamps between him and the camera reads as a shelf hung in the air */
    const near = (stage.engine.view.shots[stop]?.offset.length() ?? 6) + 10,
      sills = seenAt(stage, stop, 3, ...picks(stage, stop), undefined, {near, far: 85, apart: 5});
    for (const seen of sills) {
      const frame = frameOf(stage, stop, seen),
        /* out from a wall on a sill; straight on a floor */
        z = seen.floor ? 0 : 0.4,
        y = seen.floor ? 0 : 0.02;
      if (!seen.floor) stage.soft('city', box(3.6, 0.14, 0.8, 0, -0.07, 0.36, 0xb9a48e), frame);
      /* a row along the ledge: one lamp alone is lost among the lit windows */
      for (let i = 0; i < 5; i++) stage.lamp(v(-1.6 + i * 0.5, y, z).applyMatrix4(frame), 2.2, false);
      [0.95, 1.5].forEach((x, k) => {
        stage.soft('city', box(0.5, 0.22, 0.36, x, y + 0.11, z, k ? 0x8a2a8a : 0xc4203a), frame);
        stage.soft('city', box(0.52, 0.06, 0.38, x, y + 0.2, z, 0xffe9a8), frame);
      });
    }
    const first = sills[0];
    if (!first) continue;
    const frame = frameOf(stage, stop, first),
      at = v(2, 0.8, first.floor ? 0 : 0.6).applyMatrix4(frame);
    stage.soft('city', rod(v(2, 0, first.floor ? 0 : 0.4).applyMatrix4(frame), at, 0.025, 0x8a8a90, 4));
    fires.push(at);
  }
  return fires;
}

export const deepavali: Dress = stage => {
  const near = firstStop(stage, elsewhere(stage));
  const house = stage.houseFrame(),
    lamp = (x: number, y: number, z: number) => stage.lamp(points(house, [x, y, z])[0], 1, false);
  /* two on the sill by the door, three along the step in front of it */
  lamp(-0.15, 0.32, 1.84);
  lamp(0.3, 0.32, 1.84);
  for (const x of [0.35, 0.7, 1.62]) stage.lamp(points(house, [x, 0.16, 2.3])[0], 1, false);
  stage.embers(points(house, [0.65, 0.25, 2.3])[0], false);
  sweets(stage);

  /* fountains: the ones the first stop looks at, and one on a roof far off from four other stops */
  const all = buildings(stage),
    {motion} = stage.engine,
    far = [COVER, CONTACT, UNITIDE, EXPERIENCE].map((stop, i) => ({stop, i: near.length + i, placed: false})),
    fire = fountains(stage, near.length + far.length);
  near.forEach((at, i) => fire.place(i, at));
  stage.tick(t => {
    for (const pot of far) {
      if (!pot.placed && motion.shown === pot.stop && stage.engine.trip.since > 0.5) {
        const at = farRoof(stage, all);
        pot.placed = true;
        if (at) fire.place(pot.i, at);
      }
    }
    fire.update(stage.calm ? 0.55 : t);
  });
};
