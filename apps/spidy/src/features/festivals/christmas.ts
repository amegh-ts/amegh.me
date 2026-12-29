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
  teamLine,
  UNITIDE,
} from './spots';
import {rod, v} from './shapes';
import type {Dress, Stage} from './stage';
import {claim, headline} from './first';
import words from './letters/christmas';
import {pulkoodu} from './models';
import {atTheDoor, lay} from './setpiece';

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
    [27, -43, 1.6, RED],
    [17, -47, 1.5, CREAM],
    [29.5, -52, 1.6, BLUE],
    [23, -101, 2.1, GOLD],
    [16, -92, 1.9, PINK],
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

/** the water tower he stands on: a home-sized star out from its rim, and small ones hung all round it */
export function tower(stage: Stage) {
  const frame = stage.stopFrame(COVER),
    at = (x: number, y: number, z: number) => v(x, y, z).applyMatrix4(frame),
    ring = (y: number, r: number) =>
      Array.from({length: 9}, (_, i) => {
        const a = -2.1 + (i * 4.2) / 8;
        return at(Math.sin(a) * r, y, Math.cos(a) * r);
      });
  stage.lights(ring(-0.2, 1.62), LIGHTS, 0.1, 0.22);
  /* on a cane out from the side of the rim: in front it stood over the tank and its ladder, and on the left it
     passed between the camera and him as he swung in */
  const a = NARROW ? 0.8 : 1.65,
    p = at(Math.sin(a) * 2, 0.6, Math.cos(a) * 2);
  stage.add(COVER, rod(at(Math.sin(a) * 1.45, -0.12, Math.cos(a) * 1.45), p, 0.03, WOOD));
  stage.star(p, NARROW ? 0.36 : 0.48, GOLD);
  /* either side of the ladder, big and small by turns */
  const round = [-1.5, -1.12, -0.76, -0.4, 0.4, 0.76, 1.12, 1.5];
  round.forEach((b, i) =>
    stage.star(at(Math.sin(b) * 1.72, -0.2, Math.cos(b) * 1.72), i % 2 ? 0.17 : 0.23, STARS[i % STARS.length]),
  );
}

/** the first thing anybody sees: lines of lights over the street ahead, each with a star in the middle */
function overTheStreet(stage: Stage) {
  STREET_LINES.forEach((line, i) => {
    const [a, middle, b] = streetLine(line, i);
    stage.lights([a, middle, b], LIGHTS, 0.8, 0.75);
    stage.star(middle.clone(), 1.5, [RED, CREAM, GOLD][i]);
  });
  /* a big one high on a wall, where the first camera looks up the avenue */
  const wall = makeWalls(stage),
    [y, z] = [36, -58],
    side = wall(1, y, z) ? 1 : -1;
  if (wall(side, y, z)) onABracket(stage, side, v(side * (AVE - 1.8), y, z), 1.45, RED);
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
  /* from corner to corner of the board's foot (stops/trace/ledger.ts), so the wire is tied to something */
  const {x, y, half} = NARROW ? {x: -1.75, y: -0.45, half: 1.35} : {x: -3.9, y: -0.6, half: 1.8};
  stage.lights([at(x - half, y, -4.2), at(x, y, -4.2), at(x + half, y, -4.2)], LIGHTS, 0.3, 0.34);
  stage.star(at(x - 0.3, y, -4.2), NARROW ? 0.4 : 0.5, GOLD);
}

/** one bamboo pole at the back corner of the jetty, clear of the water */
function jetty(stage: Stage) {
  const frame = stage.stopFrame(TRAVALET),
    at = (x: number, y: number, z: number) => v(x, y, z).applyMatrix4(frame);
  /* a wide screen: on the far right pile, apart from the signpost and under the ship. A phone sees only the left */
  const [x, high, side, size] = NARROW ? [-1.55, 3.2, 0.3, 0.34] : [2.45, 2.2, 0.42, 0.42];
  stage.add(TRAVALET, rod(v(x, 0, -2.25), v(x, high, -2.25), 0.07, 0xb08a4a), frame);
  stage.add(TRAVALET, rod(v(x, high - 0.05, -2.25), v(x + side, high - 0.05, -2.25), 0.04, 0xb08a4a), frame);
  stage.star(at(x + side, high - 0.1, -2.25), size, RED);
  stage.lights([at(-2.45, 0.78, -2.25), at(-2.6, 0.78, 1.6)], LIGHTS, 0.3, 0.3);
  stage.lights([at(2.45, 0.78, -2.25), at(2.45, 0.78, 1.6)], LIGHTS, 0.3, 0.3);
}

/** the roof with the task board */
function teamRoof(stage: Stage) {
  const r = roofOf(stage, UNITIDE);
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
  const {feet, tops, at} = teamLine(stage);
  feet.forEach((foot, i) => stage.add(UNITIDE, rod(foot, tops[i], 0.08, 0xb08a4a)));
  const line = [tops[0], at(-8.4, 5.5), at(-5.7, 5.5), tops[1]];
  stage.lights(line, LIGHTS, 0.35, 0.36);
  /* where the camera has wall behind them: over the board and at its left end */
  stage.star(line[2], 0.68, CREAM);
  stage.star(line[1], 0.55, RED);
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
  /* near enough that the pole is in the picture with the star */
  stage.add(EXPERIENCE, rod(v(2.25, -0.5, -2.2), v(2.25, 4.2, -2.2), 0.07, 0xb08a4a), frame);
  stage.add(EXPERIENCE, rod(v(2.25, 4.1, -2.2), v(1.45, 4.1, -2.2), 0.045, 0xb08a4a), frame);
  stage.star(at(1.5, 4.1, -2.2), 0.55, GOLD);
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
  stage.star(at(NARROW ? 0.05 : -1.45, 3.5, 2.3), NARROW ? 0.45 : 0.62, RED);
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

/** the crib by the door, its own little lights along the thatch */
function crib(stage: Stage) {
  const door = atTheDoor(stage, -1.45, 2.95, NARROW ? 0.9 : 1.15),
    at = (x: number, y: number, z: number) => v(x, y, z).applyMatrix4(door.frame);
  lay(stage, door, pulkoodu(stage.mobile ? 170 : 460), 0, 0, 0, 0, 1.1);
  stage.lights([at(-0.95, 0.74, 0.64), at(0, 1.27, 0.68), at(0.95, 0.74, 0.64)], LIGHTS, 0.03, 0.17);
  stage.halo(at(0, 0.62, 0.1), 0xffa040, 1.1, 0.4);
}

export const christmas: Dress = (stage, about) => {
  headline(stage, claim(stage), ['HAPPY CHRISTMAS'], {bg: '#a3142c', fg: '#fff6e0', trim: '#f0c050', words}, false);
  crib(stage);
  for (const part of [alongTheAvenue, overTheStreet, tower, beam, ledger, jetty, teamRoof, ledge, home, chaiStalls])
    part(stage);
  about.festoon = [0xffd76a, 0xff5a4a, 0xfff3d0, 0xffb03a];
};
