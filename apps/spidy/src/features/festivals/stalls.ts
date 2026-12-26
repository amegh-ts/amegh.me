/* one plain thing each in the first stop's picture for the days that would otherwise be told by a banner alone: clay
 * lamps being set out with their oil and wicks; new clothes, caps and attar for sale; books and the board that
 * announces a talk. All of it on the shopfront the first stop looks across at. All painted boxes and turned shapes, no people, no one's name */
import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';
import {balcony, spotsOf} from './first';
import {box, cyl, lathe, paint, rod, v} from './shapes';
import {AVE} from '@/engine/city/layout';
import type {Stage} from './stage';

const WOOD = 0x5a3324,
  BRASS = 0xf0b436;

/** a table 75 cm high, 3 long, its cloth to the front */
const table = (cloth: number) => [
  box(3.2, 0.1, 1.3, 0, 1.23, 0, 0xc49a6c),
  box(3.16, 0.75, 0.05, 0, 0.85, 0.66, cloth),
  ...[-1.5, 1.5].flatMap(x => [-0.55, 0.55].map(z => box(0.1, 1.2, 0.1, x, 0.6, z, WOOD))),
];

/** rows of unlit clay lamps, the oil pot and a bundle of wicks */
function lamps() {
  const parts = table(0x6b2f55);
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 7; i++)
      parts.push(
        lathe(
          [
            [0.001, 0],
            [0.08, 0.008],
            [0.15, 0.09],
            [0.12, 0.1],
            [0.001, 0.06],
          ],
          row % 2 ? 0xc0663c : 0xd8784a,
          7,
        ).translate(-1.35 + i * 0.34 + (row % 2) * 0.1, 1.28, -0.4 + row * 0.38),
      );
  parts.push(
    lathe(
      [
        [0.001, 0],
        [0.2, 0],
        [0.3, 0.18],
        [0.24, 0.38],
        [0.09, 0.46],
        [0.13, 0.54],
        [0.001, 0.56],
      ],
      BRASS,
      12,
    ).translate(1.3, 1.28, -0.2),
    rod(v(1.3, 1.6, -0.2), v(0.95, 1.86, -0.05), 0.035, BRASS, 6),
  );
  for (let i = 0; i < 9; i++)
    parts.push(rod(v(1.0 + i * 0.045, 1.31, 0.22), v(1.14 + i * 0.045, 1.31, 0.58), 0.02, 0xfffaf0, 4));
  return parts;
}

/** new clothes on a rail under a striped awning, caps in rows and little bottles of attar */
function clothes() {
  const parts = table(0x1f7a58);
  for (const x of [-1.7, 1.7]) parts.push(rod(v(x, 0, -0.6), v(x, 3.9, -0.6), 0.06, WOOD));
  parts.push(rod(v(-1.7, 3.3, -0.6), v(1.7, 3.3, -0.6), 0.05, WOOD));
  for (let i = 0; i < 9; i++)
    parts.push(
      box(0.38, 0.06, 1.8, 0, 0, 0, i % 2 ? 0xfff5e1 : 0x8a2f4a)
        .rotateX(0.22)
        .translate(-1.52 + i * 0.38, 3.95, 0.1),
    );
  /* shirts and kurtas, shoulders, sleeves and body */
  [0xffffff, 0x9fd0f0, 0xfff1c8, 0x8a2f4a, 0xffffff].forEach((c, i) => {
    const x = -1.3 + i * 0.65;
    parts.push(box(0.5, 1.15, 0.07, x, 2.62, -0.55, c), box(0.08, 0.14, 0.09, x, 3.23, -0.55, 0x2a2230));
    for (const s of [-1, 1])
      parts.push(
        box(0.13, 0.75, 0.06, 0, -0.35, 0, c)
          .rotateZ(s * 0.28)
          .translate(x + s * 0.27, 3.12, -0.55),
      );
    parts.push(box(0.03, 0.9, 0.02, x, 2.7, -0.505, 0xc9992f));
  });
  for (let i = 0; i < 5; i++)
    parts.push(
      paint(
        new THREE.SphereGeometry(0.19, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2).translate(-1.3 + i * 0.4, 1.28, 0.3),
        i % 2 ? 0xfdfdf8 : 0x2a2a34,
      ),
    );
  for (let i = 0; i < 10; i++) {
    const x = 0.75 + (i % 5) * 0.17,
      z = i < 5 ? 0.35 : -0.05;
    parts.push(cyl(0.06, 0.07, 0.24, x, 1.4, z, [0xe8a020, 0x9a3a18, 0x2f8f6a, 0xf0c850, 0x6a2a50][i % 5], 6));
    parts.push(cyl(0.03, 0.03, 0.09, x, 1.56, z, 0xfff0c0, 5));
  }
  return parts;
}

/** piles of books and two standing boards */
function books() {
  const parts = table(0x1f6f6a),
    covers = [0xc92a35, 0x2f7f8f, 0xf0b436, 0x4a2a66, 0x3f8f52, 0xe8690f];
  for (let pile = 0; pile < 6; pile++)
    for (let i = 0; i < 2 + ((pile * 3) % 5); i++)
      parts.push(
        box(0.44, 0.1, 0.32, 0, 0, 0, covers[(pile + i * 2) % 6])
          .rotateY(((i * 7 + pile) % 5) * 0.12 - 0.24)
          .translate(-1.3 + pile * 0.52, 1.33 + i * 0.1, -0.2),
      );
  for (let i = 0; i < 4; i++) parts.push(box(0.36, 0.48, 0.07, -1.0 + i * 0.66, 1.53, 0.4, covers[(i * 2 + 1) % 6]));
  return parts;
}

/** what the board by the shopfront says: what is sold or when, nobody's name */
const SIGNS = {
  lamps: {lines: ['CLAY LAMPS', 'OIL AND WICKS'], bg: '#fff5e1', fg: '#7a2f14'},
  clothes: {lines: ['NEW CLOTHES', 'CAPS AND ATTAR'], bg: '#f4fff6', fg: '#14603f'},
  books: {lines: ['AUTHOR TALK', 'TODAY 5 PM'], bg: '#fff5e1', fg: '#0d0b1a'},
};

const sign =
  ({lines, bg, fg}: (typeof SIGNS)['lamps']) =>
  (g: CanvasRenderingContext2D, W: number, H: number) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.strokeStyle = fg;
    g.lineWidth = 14;
    g.strokeRect(7, 7, W - 14, H - 14);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${H * 0.38}px Bangers, Impact, sans-serif`;
    lines.forEach((text, i) => g.fillText(text, W / 2, H * (0.31 + i * 0.4), W * 0.88));
  };

/** the near shopfront of the first stop: its wares on the floor, its board above the banner */
export function stalls(stage: Stage, kind: keyof typeof SIGNS) {
  const [z, y] = spotsOf(0)[0],
    /* the other days build their own shopfront there first */
    frame =
      kind === 'lamps'
        ? balcony(stage, z, y)
        : new THREE.Matrix4().makeRotationY(-Math.PI / 2).setPosition(AVE - 0.05, y, z),
    wares = {lamps, clothes, books}[kind]();
  if (kind === 'lamps')
    for (const part of wares) stage.add('city', part.scale(1.9, 1.9, 1.3).translate(0, 0, 1.3), frame);
  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 2.7),
    new THREE.MeshBasicMaterial({map: canvasTex(512, 200, sign(SIGNS[kind]))}),
  );
  /* hung from an arm over the day's banner, facing up the avenue as it does: under the shopfront the tank hides it */
  board.position.set(AVE - 3.7, 27.6, -45);
  stage.mesh('city', board);
  stage.soft('city', rod(v(AVE, 29.1, -45), v(AVE - 7.3, 29.1, -45), 0.08, WOOD));
  /* after dark the board has a lamp to each side */
  for (const x of [-7.3, -0.2]) stage.lamp(v(AVE + x, 26.2, -44.8), 2.2, false);
}
