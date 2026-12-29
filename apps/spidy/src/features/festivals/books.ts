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
import {box, cyl, merge, rod, v} from './shapes';
import {CONTACT, TRAVALET} from './spots';
import type {Dress, Stage, Zone} from './stage';
import festWords from './letters/litfest';
import cityWords from './letters/cityoflit';
import {bent, block, chair, CLAY, CLOTH, fine, STEEL, turned} from './models';
import {lay, onTheLid} from './setpiece';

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
/** a paperback lying flat: covers, a rounded spine, the block of pages a little inside them */
const bookShape = (color: number) => {
  const pages = block(0.5, 0.078, 0.36, 0xeadfc4, CLAY, 0.004).translate(0.012, 0, 0),
    cover = [-1, 1].map(s => block(0.54, 0.01, 0.39, color, [0.32, 0, 0], 0.003).translate(0.01, s * 0.045, 0)),
    spine = turned(
      [
        [0.05, -0.195],
        [0.05, 0.195],
      ],
      color,
      [0.32, 0, 0],
      12,
      1,
    )
      .rotateX(Math.PI / 2)
      .scale(0.5, 1, 1)
      .translate(-0.255, 0, 0),
    label = block(0.3, 0.002, 0.1, 0xfff4dc, CLOTH, 0.0005).translate(0.03, 0.051, 0.06);
  return merge([pages, ...cover, spine, label]);
};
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
    for (const z of [-h, h]) {
      stage.fine(key, bent([v(x, 0, z), v(x, EAVE, z)], 0.065, 0xc8ccd2, STEEL, 1, 10), frame);
      /* a stay to a peg in the sand */
      stage.fine(key, bent([v(x, EAVE, z), v(x * 1.42, 0, z * 1.42)], 0.014, 0xe8e0cc, CLOTH, 1, 4), frame);
    }
  /* one skin drawn up to the pole's head: steep at the peak, flat toward the edge, pulled in between the corners */
  const corners = [v(-h, EAVE, h), v(h, EAVE, h), v(h, EAVE, -h), v(-h, EAVE, -h)],
    N = stage.mobile ? 6 : 10,
    UP = stage.mobile ? 5 : 8;
  corners.forEach((a, side) => {
    const b = corners[(side + 1) % 4],
      roof = new THREE.PlaneGeometry(1, 1, N, UP),
      p = roof.attributes.position,
      hem = new THREE.PlaneGeometry(1, 1, N * 4, 2),
      q = hem.attributes.position,
      edge = (f: number) => {
        const e = a.clone().lerp(b, f),
          pull = Math.sin(Math.PI * f);
        e.multiplyScalar(1 - 0.045 * pull);
        e.y = EAVE + 0.07 * pull;
        return e;
      };
    for (let i = 0; i < p.count; i++) {
      const f = p.getX(i) + 0.5,
        u = p.getY(i) + 0.5,
        e = edge(f);
      p.setXYZ(i, e.x * (1 - u * 0.98), e.y + 1.75 * Math.pow(u, 2.1) + 0.25 * u, e.z * (1 - u * 0.98));
    }
    for (let i = 0; i < q.count; i++) {
      const f = q.getX(i) + 0.5,
        t = 0.5 - q.getY(i),
        e = edge(f);
      q.setXYZ(i, e.x * 1.004, e.y - t * (0.26 + 0.17 * Math.abs(Math.sin(f * Math.PI * 5))), e.z * 1.004);
    }
    for (const g of [roof, hem]) {
      g.computeVertexNormals();
      const band = (i: number) => (Math.floor(i * 5) % 2 ? 0xfff8ea : color);
      stage.fine(
        key,
        fine(
          g,
          point => {
            const f = side % 2 ? point.z : point.x,
              /* along the eave, whatever the height */
              wide = g === hem ? h : h * Math.max(0.02, 1 - 0.98 * Math.pow(Math.max(0, (point.y - EAVE) / 2), 0.55));
            return g === hem
              ? band(((f / wide) * 0.5 + 0.5) * 0.9999)
              : color === 0xfff8ea
                ? color
                : band(((f / wide) * 0.5 + 0.5) * 0.9999);
          },
          CLOTH,
        ),
        frame,
      );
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
      stage.fine(
        key,
        chair(row % 2 ? 0xb8202c : 0xd8262f),
        inFrame(frame, x * 1.12, 0, z + row * 0.12, Math.PI + ((i * 7 + row * 3) % 5) * 0.06 - 0.12, 0.88),
      );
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
  if (rains)
    headline(stage, slot, ['CITY OF LITERATURE'], {bg: '#1a4f9c', fg: '#fff8e6', trim: '#e8b84a', words: cityWords});
  else
    headline(stage, slot, ['LITERATURE FESTIVAL'], {bg: '#f2d9a0', fg: '#2a1a14', trim: '#a8382a', words: festWords});
  fronts(stage, slot, rains);
  /* what he is reading, left on the lid of the tank */
  const lid = onTheLid(stage, 0.95);
  for (const [i, turn] of [0.2, -0.25, 0.5, 0.05].entries())
    lay(stage, lid, bookShape(COVERS[(i * 2 + 1) % 6]), 0, 0.055 + i * 0.105, 0, turn, i ? 0 : 0.42);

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
