/* the literature festival and City of Literature Day. Kozhikode is a UNESCO City of Literature, and its festival is
 * held on the beach: tents on the sand, tables of books, a small stage with rows of chairs. Everything is under cover,
 * since City of Literature Day falls in the monsoon */
import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';
import {card, NARROW} from '@/engine/lib/props';
import {toon} from '@/engine/lib/materials';
import {makeRandom} from '@/engine/lib/random';
import {SAND_TOP, sandbank} from './beach';
import {many, place, type Placed} from './bits';
import {stalls} from './stalls';
import {balcony, awning, claim, headline, spotsOf} from './first';
import {inFrame, points} from './props';
import {box, cyl, merge, paint, rod, v} from './shapes';
import {CONTACT, TRAVALET} from './spots';
import type {Dress, Stage, Zone} from './stage';

const COVERS = [0xc92a35, 0x2f7f8f, 0xf0b436, 0x4a2a66, 0x3f8f52, 0xe8690f],
  WOOD = 0x5a3324,
  WARM = [0xffd76a, 0xffc46a, 0xfff0c8];
/* a bay of 3 m, its eave 2.3 m up */
const BAY = 5.1,
  EAVE = 3.9;

/** books are one shape, copied: the colour of the cover is all that differs */
function stacks(shelf: Placed[], frame: THREE.Matrix4, y: number, spots: [number, number, number][]) {
  const rnd = makeRandom(shelf.length + 623);
  for (const [x, z, n] of spots)
    for (let i = 0; i < n; i++)
      shelf.push({
        at: frame.clone().multiply(place(v(x + rnd(-0.03, 0.03), y + 0.05 + i * 0.1, z), 0, rnd(-0.3, 0.3))),
        color: COVERS[(rnd(COVERS.length) | 0) % COVERS.length],
      });
}
const book = () => merge([box(0.42, 0.095, 0.3, 0, 0, 0, 0xffffff), box(0.39, 0.06, 0.012, 0, 0, 0.151, 0xd8d0c0)]);
const shelve = (stage: Stage, key: Zone, list: Placed[]) =>
  many(stage, key, book(), toon(0xffffff, {vertexColors: true}), list);

/** a table 75 cm high with a cloth, books in piles on it and some stood up to show their covers */
function table(stage: Stage, key: Zone, frame: THREE.Matrix4, shelf: Placed[], long = 3) {
  stage.add(key, box(long, 0.1, 1.2, 0, 1.23, 0, 0xc49a6c), frame);
  stage.soft(key, box(long - 0.04, 0.72, 0.04, 0, 0.84, 0.6, 0x1f6f6a), frame);
  for (const x of [-long / 2 + 0.15, long / 2 - 0.15])
    for (const z of [-0.45, 0.45]) stage.soft(key, box(0.09, 1.2, 0.09, x, 0.6, z, WOOD), frame);
  const piles: [number, number, number][] = [];
  for (let i = 0; i < Math.floor(long / 0.55); i++) piles.push([-long / 2 + 0.4 + i * 0.55, -0.15, 2 + ((i * 3) % 4)]);
  stacks(shelf, frame, 1.28, piles);
  for (let i = 0; i < Math.floor(long / 0.75); i++)
    shelf.push({
      at: frame
        .clone()
        .multiply(place(v(-long / 2 + 0.5 + i * 0.75, 1.48, 0.36), Math.PI / 2 - 0.25, 0, 0, 1, 1, 1.35)),
      color: COVERS[(i * 2 + 1) % COVERS.length],
    });
}

/** four poles and a peaked cloth roof with a hanging edge, one bay square. Front to +z */
function tent(stage: Stage, key: Zone, frame: THREE.Matrix4, color: number) {
  const h = BAY / 2;
  for (const x of [-h, h])
    for (const z of [-h, h]) stage.soft(key, rod(v(x, 0, z), v(x, EAVE, z), 0.07, 0xdfe2ea, 6), frame);
  const apex = v(0, EAVE + 1.5, 0),
    corners = [v(-h, EAVE, h), v(h, EAVE, h), v(h, EAVE, -h), v(-h, EAVE, -h)];
  corners.forEach((a, side) => {
    const b = corners[(side + 1) % 4];
    for (let i = 0; i < 4; i++) {
      const p = a.clone().lerp(b, i / 4),
        q = a.clone().lerp(b, (i + 1) / 4),
        roof = new THREE.BufferGeometry().setFromPoints([p, q, apex]),
        tab = new THREE.BufferGeometry().setFromPoints([
          p,
          p
            .clone()
            .add(q)
            .multiplyScalar(0.5)
            .add(v(0, -0.45, 0)),
          q,
        ]),
        stripe = i % 2 ? 0xfff5e1 : color;
      roof.computeVertexNormals();
      tab.computeVertexNormals();
      stage.add(key, paint(roof, stripe), frame);
      stage.soft(key, paint(tab, stripe === color ? 0xfff5e1 : color), frame);
    }
    stage.lights(points(frame, [a.x, EAVE - 0.05, a.z], [b.x, EAVE - 0.05, b.z]), WARM, 0.18, 0.55);
  });
  stage.soft(key, cyl(0.08, 0.08, 0.35, 0, EAVE + 1.65, 0, 0xf0b436, 8), frame);
}

/** a low stage with a lectern and a microphone, and rows of chairs before it */
function platform(stage: Stage, key: Zone, frame: THREE.Matrix4) {
  const parts = [
    box(4.4, 0.6, 1.5, 0, 0.3, -1.6, 0x7a3b2c),
    box(4.4, 0.08, 1.55, 0, 0.64, -1.6, 0xc49a6c),
    box(4.2, 2.3, 0.08, 0, 1.8, -2.4, 0x2f3f6a),
    box(0.55, 1.5, 0.45, -1.4, 1.43, -1.5, WOOD),
    rod(v(0.5, 0.68, -1.3), v(0.5, 2.4, -1.3), 0.025, 0x222230, 5),
    cyl(0.07, 0.05, 0.16, 0.5, 2.44, -1.3, 0x222230, 6),
  ];
  for (let row = 0; row < (stage.mobile ? 2 : 3); row++)
    for (let i = 0; i < 5; i++) {
      const x = -1.6 + i * 0.8,
        z = 0.1 + row * 0.9;
      parts.push(box(0.6, 0.07, 0.55, x, 0.77, z, 0xe8e4da), box(0.6, 0.65, 0.06, x, 1.13, z + 0.27, 0xe8e4da));
      for (const s of [-0.25, 0.25]) parts.push(box(0.05, 0.75, 0.5, x + s, 0.38, z, 0xbfb9ac));
    }
  for (const p of parts) stage.soft(key, p, frame);
}

/** shelves full of books, spines out, under a row of posters of covers: painted once, shared by every stall */
function spines(g: CanvasRenderingContext2D, W: number, H: number) {
  const rnd = makeRandom(623);
  g.fillStyle = '#3a2418';
  g.fillRect(0, 0, W, H);
  for (let row = 0; row < 3; row++) {
    const foot = ((row + 1) * H) / 3 - 10;
    g.fillStyle = '#e8c48a';
    g.fillRect(0, foot, W, 10);
    for (let x = 8; x < W - 14;) {
      const wide = rnd(12, 30),
        high = rnd(H * 0.2, H * 0.29);
      g.fillStyle = `#${COVERS[(rnd(COVERS.length) | 0) % COVERS.length].toString(16).padStart(6, '0')}`;
      g.fillRect(x, foot - high, wide - 3, high);
      g.fillStyle = '#fff1d0';
      g.fillRect(x, foot - high * 0.78, wide - 3, 5);
      x += wide;
    }
  }
}

const TARP = 0x1b6fe0;

/** the book stalls the first stop sees: shelves and a table of books; in the June rains, tarpaulin over everything */
function fronts(stage: Stage, slot: number, rains: boolean) {
  const shelf: Placed[] = [],
    map = canvasTex(512, 384, spines),
    mat = new THREE.MeshBasicMaterial({map}),
    faces: THREE.BufferGeometry[] = [];
  for (const [z, y] of spotsOf(slot)) {
    const frame = balcony(stage, z, y);
    faces.push(new THREE.PlaneGeometry(7.6, 3.8).translate(0, 2.2, 0.12).applyMatrix4(frame));
    table(stage, 'city', inFrame(frame, 0, 0, 1.6), shelf, 6.4);
    if (rains) {
      /* one blue sheet over the top, hanging down the front and the sides, sagging between its ties */
      for (let i = 0; i < 6; i++) {
        const x = -3.75 + i * 1.5,
          c = i % 2 ? TARP : 0x2f86f0;
        stage.add('city', box(1.52, 0.1, 3.4, 0, 0, 0, c).rotateX(0.36).translate(x, 4.6, 1.5), frame);
        stage.soft('city', box(1.52, 1.1 + (i % 2) * 0.35, 0.08, x, 3.5 - (i % 2) * 0.17, 3.14, c), frame);
      }
      for (const s of [-1, 1]) stage.soft('city', box(0.08, 2.6, 1.3, s * 4.5, 3, 2.4, TARP), frame);
    } else awning(stage, frame, 0xc8452a, 0xfff5e1);
  }
  stage.mesh('city', new THREE.Mesh(merge(faces), mat));
  shelve(stage, 'city', shelf);
}

/** the banner's words, on any width */
const words = (text: string) => (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = '#ffd76a';
  g.fillRect(0, 0, W, H);
  g.strokeStyle = '#0d0b1a';
  g.lineWidth = H * 0.12;
  g.strokeRect(0, 0, W, H);
  g.fillStyle = '#0d0b1a';
  g.font = `${H * 0.62}px Bangers, Impact, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, W / 2, H * 0.55, W * 0.9);
};

function banner(stage: Stage, key: Zone, frame: THREE.Matrix4, w: number, h: number, y: number, z: number) {
  const m = card(w, h, words('KOZHIKODE READS'), 512);
  m.position.set(0, y, z);
  stage.mesh(key, m, frame);
}

function dressBooks(stage: Stage, rains: boolean) {
  const shore = stage.stopFrame(TRAVALET),
    shelf: Placed[] = [],
    slot = claim(stage);
  if (rains) headline(stage, slot, ['CITY OF', 'LITERATURE'], {bg: '#1b6fe0', fg: '#fff8e6', trim: '#0d0b1a'});
  else headline(stage, slot, ['BOOK', 'FESTIVAL'], {bg: '#ffd76a', fg: '#0d0b1a', trim: '#c8452a'});
  fronts(stage, slot, rains);
  if (!rains) stalls(stage, 'books');
  /* the sand lies on both sides of the jetty, this side of the ferry */
  const [stageAt, booksAt] = NARROW
    ? [
        [5.8, -16.5],
        [-4.6, -16.5],
      ]
    : [
        [7, -12],
        [-4.7, -13],
      ];
  sandbank(stage, TRAVALET, shore, stageAt[0] + 0.6, stageAt[1], 4.6, 3.8);
  sandbank(stage, TRAVALET, shore, booksAt[0] - 1, booksAt[1], 5.4, 3.8);
  const up = (x: number, z: number, turn: number) => inFrame(shore, x, SAND_TOP, z, turn);

  const talks = up(stageAt[0], stageAt[1], -0.25);
  tent(stage, TRAVALET, talks, rains ? TARP : 0x2f7f8f);
  platform(stage, TRAVALET, talks);

  const stall = up(booksAt[0], booksAt[1], 0.3);
  tent(stage, TRAVALET, stall, rains ? 0x2f86f0 : 0xc8452a);
  table(stage, TRAVALET, inFrame(stall, 0, 0, 1.2), shelf, 4);
  table(stage, TRAVALET, inFrame(stall, -1.4, 0, -1.2, 0.2), shelf, 2.4);

  if (NARROW) {
    /* a phone sees little to the sides: the name hangs high, clear above his head */
    const at = inFrame(shore, 0.2, 0, -15);
    banner(stage, TRAVALET, at, 4, 0.85, 4.3, 0);
    for (const x of [-2.05, 2.05]) stage.soft(TRAVALET, rod(v(x, -3, 0), v(x, 4.95, 0), 0.07, 0xb08a4a), at);
  } else {
    /* none on the stage's tent: the card would cut it in half */
    /* up on the roof's front, or the signpost stands across the words */
    banner(stage, TRAVALET, stall, 4.9, 0.95, EAVE + 1.2, BAY / 2 + 0.1);
  }
  shelve(stage, TRAVALET, shelf);

  /* at home a table of books under a small awning */
  const home = inFrame(stage.houseFrame(), NARROW ? -0.3 : -1.3, 0, 2.75),
    homeShelf: Placed[] = [];
  table(stage, CONTACT, home, homeShelf, 1.8);
  for (const x of [-1.05, 1.05])
    for (const z of [-0.7, 0.75]) stage.soft(CONTACT, rod(v(x, 0, z), v(x, 2.7, z), 0.045, WOOD), home);
  for (let i = 0; i < 6; i++)
    stage.add(
      CONTACT,
      box(0.38, 0.07, 1.75, 0, 0, 0, i % 2 ? 0xfff5e1 : 0xc8452a)
        .rotateX(0.18)
        .translate(-0.95 + i * 0.38, 2.75, 0.02),
      home,
    );
  shelve(stage, CONTACT, homeShelf);
}

export const books: Dress = stage => dressBooks(stage, false);
/* the same books a half year on, in the monsoon */
export const cityOfLit: Dress = stage => dressBooks(stage, true);
