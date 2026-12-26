/* December in Kozhikode: paper stars outside homes and shops, and strings of small lights. No snow, no pines */
import type * as THREE from 'three';
import {AVE} from '@/engine/city/layout';
import {NARROW} from '@/engine/lib/props';
import {streetLine, STREET_LINES} from './props';
import {
  blocksView,
  CHAI,
  chaiFrame,
  CONTACT,
  COVER,
  EXPERIENCE,
  makeWalls,
  OPPAM,
  roofOf,
  TRACE,
  TRAVALET,
  UNITIDE,
} from './spots';
import {rod, v} from './shapes';
import type {Dress, Stage} from './stage';

const RED = 0xff4438,
  GOLD = 0xffc531,
  CREAM = 0xfff0cc,
  BLUE = 0x55a8ff,
  GREEN = 0x45d68c,
  PINK = 0xff6fb4;
const STARS = [RED, CREAM, BLUE, GOLD, PINK, GREEN];
const LIGHTS = [0xffd76a, 0xff5a4a, 0xfff3d0, 0x6fe39a, 0x6fb8ff];
const WOOD = 0x4a3024;

/** a star tied at the end of a bracket out of a wall */
function onABracket(stage: Stage, side: number, at: THREE.Vector3, size: number, color: number) {
  stage.bracket('city', v(side * AVE, at.y - 0.05, at.z), at);
  stage.star(at, size, color);
}

/** big stars down both sides of the avenue, as shops and public buildings hang them */
function alongTheAvenue(stage: Stage) {
  const {rnd, mobile} = stage,
    wall = makeWalls(stage);
  /* on the fronts the first stop looks at: beside him on a phone, and further down */
  for (const [y, z, size, color] of [
    [23.5, -43, 0.95, RED],
    [16.5, -47, 0.85, CREAM],
    [28.5, -52, 1, BLUE],
    [23, -101, 1.6, GOLD],
    [16, -92, 1.35, PINK],
  ]) {
    if (wall(1, y, z)) onABracket(stage, 1, v(AVE - 2, y, z), size, color);
  }
  let n = 0;
  for (let z = -9; z > -940; z -= mobile ? 27 : 17) {
    const side = n % 2 ? -1 : 1,
      y = rnd(17, 30),
      /* 1.8 to 2.9 units across: 1 to 1.7 m */
      size = rnd(0.9, 1.45),
      at = v(side * (AVE - 1.5), y, z + rnd(-4, 4));
    if (!wall(side, y, at.z) || blocksView(stage, at)) continue;
    onABracket(stage, side, at, size, STARS[n++ % STARS.length]);
  }
}

/** the water tower he stands on: one home-sized star on its rim */
function tower(stage: Stage) {
  const frame = stage.stopFrame(COVER),
    at = (x: number, y: number, z: number) => v(x, y, z).applyMatrix4(frame),
    ring = (y: number, r: number) =>
      Array.from({length: 9}, (_, i) => {
        const a = -2.1 + (i * 4.2) / 8;
        return at(Math.sin(a) * r, y, Math.cos(a) * r);
      });
  stage.lights(ring(-0.2, 1.62), LIGHTS, 0.1, 0.22);
  /* on a cane leaning out from the rim, high enough to stay in the picture */
  const a = NARROW ? -0.4 : -0.72,
    p = at(Math.sin(a) * 2.05, 0.75, Math.cos(a) * 2.05);
  stage.add(COVER, rod(at(Math.sin(a) * 1.45, -0.12, Math.cos(a) * 1.45), p, 0.03, WOOD));
  stage.star(p, NARROW ? 0.34 : 0.55, GOLD);
}

/** the first thing anybody sees: lines of lights over the street ahead, each with a star in the middle */
function overTheStreet(stage: Stage) {
  STREET_LINES.forEach((line, i) => {
    const [a, middle, b] = streetLine(line, i);
    stage.lights([a, middle, b], LIGHTS, 0.8, 0.75);
    stage.star(middle.clone(), 1.1, [RED, CREAM, GOLD][i]);
  });
  /* two big ones high on the walls, where the first camera looks up the avenue */
  const wall = makeWalls(stage);
  for (const [y, z, size, color] of [
    [33, -30, 1.4, GOLD],
    [36, -58, 1.45, RED],
  ]) {
    const side = wall(1, y, z) ? 1 : -1,
      at = v(side * (AVE - 1.8), y, z);
    if (wall(side, y, z)) onABracket(stage, side, at, size, color);
  }
}

/** the steel beam at Oppam */
function beam(stage: Stage) {
  const frame = stage.stopFrame(OPPAM),
    yaw = (stage.engine.places[OPPAM].turn * Math.PI) / 180,
    at = (x: number, y: number, z: number) =>
      v(x * Math.cos(yaw) + z * Math.sin(yaw), y, z * Math.cos(yaw) - x * Math.sin(yaw)).applyMatrix4(frame);
  stage.lights(
    [at(-4.2, -0.62, 0.58), at(-1.4, -0.62, 0.58), at(1.4, -0.62, 0.58), at(4.2, -0.62, 0.58)],
    LIGHTS,
    0.22,
    0.34,
  );
  stage.star(at(-3.2, -0.66, 0.2), 0.55, RED);
}

/** under the ledger at Trace */
function ledger(stage: Stage) {
  const frame = stage.stopFrame(TRACE),
    at = (x: number, y: number, z: number) => v(x, y, z).applyMatrix4(frame);
  stage.lights([at(-5.9, -0.35, -4.2), at(-3.9, -0.35, -4.2), at(-1.9, -0.35, -4.2)], LIGHTS, 0.3, 0.34);
  stage.star(at(-4.2, -0.4, -4.2), 0.62, GOLD);
}

/** two bamboo poles at the back of the jetty with a line between them */
function jetty(stage: Stage) {
  const frame = stage.stopFrame(TRAVALET),
    at = (x: number, y: number, z: number) => v(x, y, z).applyMatrix4(frame);
  for (const x of [-2.45, 2.45]) stage.add(TRAVALET, rod(v(x, 0, -2.25), v(x, 4.3, -2.25), 0.07, 0xb08a4a), frame);
  const line = [at(-2.45, 4.25, -2.25), at(0, 4.05, -2.25), at(2.45, 4.25, -2.25)];
  stage.lights(line, LIGHTS, 0.42, 0.3);
  stage.star(at(-1.75, 3.95, -2.2), 0.55, RED);
  stage.star(at(1.7, 3.95, -2.2), 0.45, CREAM);
  stage.lights([at(-2.45, 0.78, -2.25), at(-2.6, 0.78, 1.6)], LIGHTS, 0.3, 0.3);
  stage.lights([at(2.45, 0.78, -2.25), at(2.45, 0.78, 1.6)], LIGHTS, 0.3, 0.3);
}

/** the roof with the task board */
function teamRoof(stage: Stage) {
  const r = roofOf(stage, UNITIDE),
    frame = stage.stopFrame(UNITIDE),
    at = (x: number, y: number, z: number) => v(x, y, z).applyMatrix4(frame);
  /* along the top of the low wall, both sides that show */
  stage.lights(
    Array.from({length: 7}, (_, i) => v(r.street + r.side * i * 2.6, r.wall + 0.13, r.near)),
    LIGHTS,
    0.07,
  );
  stage.lights(
    Array.from({length: 6}, (_, i) => v(r.street, r.wall + 0.13, r.near - i * 2.8)),
    LIGHTS,
    0.07,
  );
  /* a line strung high behind the board */
  for (const [x, z] of [
    [-11, -3.4],
    [5.4, -5],
  ])
    stage.add(UNITIDE, rod(v(x, 0, z), v(x, 6, z), 0.08, 0xb08a4a), frame);
  const line = [at(-11, 5.9, -3.4), at(-6.8, 5.3, -3.7), at(-2.6, 5.6, -4), at(1.6, 5.4, -4.5), at(5.4, 5.9, -5)];
  stage.lights(line, LIGHTS, 0.35, 0.36);
  /* where the camera has wall behind them: left of the board, and past his head */
  stage.star(line[1], 0.68, CREAM);
  stage.star(at(2.3, 5.4, -4.5), 0.6, RED);
}

/** the ledge in the rain */
function ledge(stage: Stage) {
  const r = roofOf(stage, EXPERIENCE),
    frame = stage.stopFrame(EXPERIENCE),
    at = (x: number, y: number, z: number) => v(x, y, z).applyMatrix4(frame),
    [px, py, pz] = stage.engine.places[EXPERIENCE].position;
  const e = 1.5;
  stage.lights(
    [
      v(px - e, py - 0.1, pz - e),
      v(px - e, py - 0.1, pz + e),
      v(px + e, py - 0.1, pz + e),
      v(px + e, py - 0.1, pz - e),
    ],
    LIGHTS,
    0.14,
    0.3,
  );
  stage.lights(
    Array.from({length: 6}, (_, i) => v(r.street + r.side * i * 2.8, r.wall - 0.02, r.near + 0.42)),
    LIGHTS,
    0.45,
  );
  /* a bamboo pole with a star, behind him */
  stage.add(EXPERIENCE, rod(v(2.7, -0.5, -2.2), v(2.7, 4.2, -2.2), 0.07, 0xb08a4a), frame);
  stage.add(EXPERIENCE, rod(v(2.7, 4.1, -2.2), v(1.7, 4.1, -2.2), 0.045, 0xb08a4a), frame);
  stage.star(at(1.75, 4.1, -2.2), 0.6, GOLD);
}

/** home: stars under the eave, lights round the roof */
function home(stage: Stage) {
  const frame = stage.houseFrame(),
    at = (x: number, y: number, z: number) => v(x, y, z).applyMatrix4(frame);
  /* along the eave, and up the two front hips to the ridge */
  stage.lights(
    [-3.1, -1.55, 0, 1.55, 3.1].map(x => at(x, 3.53, 2.19)),
    LIGHTS,
    0.16,
    0.27,
  );
  for (const s of [-1, 1]) stage.lights([at(s * 3.14, 3.62, 2.18), at(s * 1.08, 5.54, 0.06)], LIGHTS, 0.04, 0.3);
  stage.lights([at(-1.06, 5.58, 0.06), at(1.06, 5.58, 0.06)], LIGHTS, 0.05, 0.27);
  /* one star for the house, by the window: clear of where he speaks from */
  /* an upright phone sees less of the eaves */
  stage.star(at(NARROW ? 0.05 : -1.9, 3.5, 2.3), NARROW ? 0.45 : 0.62, RED);
  /* the parapet on the street side */
  const r = roofOf(stage, CONTACT),
    x = r.street - r.side * 0.45;
  stage.lights(
    Array.from({length: 6}, (_, i) => v(x, r.wall - 0.02, r.off + 0.3 + i * 2.6)),
    LIGHTS,
    0.42,
    0.3,
  );
}

function chaiStalls(stage: Stage) {
  CHAI.forEach(spot => {
    const frame = chaiFrame(spot),
      at = (x: number, y: number, z: number) => v(x, y, z).applyMatrix4(frame);
    stage.lights([at(-1.5, 2.9, 1.14), at(0, 2.9, 1.14), at(1.5, 2.9, 1.14)], LIGHTS, 0.12, 0.2);
    stage.star(at(-1.28, 2.88, 1.3), 0.42, spot[0] > 0 ? RED : GOLD);
  });
}

export const christmas: Dress = (stage, about) => {
  for (const part of [alongTheAvenue, overTheStreet, tower, beam, ledger, jetty, teamRoof, ledge, home, chaiStalls])
    part(stage);
  about.festoon = [0xffd76a, 0xff5a4a, 0xfff3d0, 0xffb03a];
};
