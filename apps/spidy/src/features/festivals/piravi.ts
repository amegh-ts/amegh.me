/* Kerala Piravi, the state's birthday. It has no decoration custom: it is a day for Malayalam and for dressing in
 * kasavu, off-white handloom with a gold border. So that is what hangs: at the door, on the stall fronts, and as a
 * plain banner over the avenue */
import * as THREE from 'three';
import {AVE} from '@/engine/city/layout';
import {toon} from '@/engine/lib/materials';
import {canvasTex} from '@/engine/lib/canvas';
import {makeRandom} from '@/engine/lib/random';
import {avenueBanner, cloth, hang, many} from './bits';
import {awning, balcony, claim, headline, spotsOf} from './first';
import {bunting} from './national';
import {inFrame, streetLine, STREET_LINES} from './props';
import {rod, v} from './shapes';
import {CHAI, chaiFrame, CONTACT, COVER, makeWalls} from './spots';
import words from './letters/piravi';
import type {Dress, Stage} from './stage';
import {nirapara} from './models';
import {atTheDoor, brassLamp, lay, onTheLid} from './setpiece';

const GOLD = '#c99a2e',
  DEEP = '#8a6418';

/** off-white weave, a broad gold border along the foot with a fine line above it, a narrow one down each side */
function kasavu(g: CanvasRenderingContext2D, W: number, H: number) {
  const rnd = makeRandom(1101),
    band = Math.max(10, H * 0.14);
  g.fillStyle = '#f7f1df';
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(150,120,70,.09)';
  for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  for (let x = 0; x < W; x += rnd(5, 9)) g.fillRect(x, 0, 1, H);
  const stripe = (y: number, h: number, color: string) => {
    g.fillStyle = color;
    g.fillRect(0, y, W, h);
  };
  stripe(H - band, band, GOLD);
  stripe(H - band * 0.62, band * 0.12, DEEP);
  stripe(H - band * 0.3, band * 0.07, '#f2d27a');
  stripe(H - band * 1.45, band * 0.16, GOLD);
  g.fillStyle = GOLD;
  g.fillRect(0, 0, Math.max(3, W * 0.018), H);
  g.fillRect(W - Math.max(3, W * 0.018), 0, Math.max(3, W * 0.018), H);
}

/** the same cloth with the state's name on it, in Latin letters */
const named =
  (name: string, date: string) =>
  (g: CanvasRenderingContext2D, W: number, H: number): void => {
    kasavu(g, W, H);
    g.fillStyle = '#5a2a10';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${H * 0.42}px Bangers, Impact, sans-serif`;
    g.fillText(name, W / 2, H * 0.3, W * 0.85);
    g.font = `${H * 0.19}px Bangers, Impact, sans-serif`;
    g.fillText(date, W / 2, H * 0.6, W * 0.8);
  };

/** what the first stop sees: kasavu over the railings and round the tank, white and gold bunting down the fronts */
function firstStop(stage: Stage, slot: number) {
  headline(stage, slot, ['1 NOVEMBER 1956'], {bg: '#f7f1df', fg: '#6a3410', trim: '#c99a2e', words});
  const drapes: THREE.Matrix4[] = [];
  for (const [z, y] of spotsOf(slot)) {
    const frame = balcony(stage, z, y);
    awning(stage, frame, 0xf7f1df, 0xc99a2e);
    drapes.push(inFrame(frame, 0, 1.75, 2.34));
  }
  const drape = cloth(7.6, 3.4, kasavu, 512, 0.09, 7);
  many(
    stage,
    'city',
    drape.geometry,
    drape.material as THREE.Material,
    drapes.map(at => ({at})),
  );
  /* a length of it wound round the tank below the rim */
  const ring = new THREE.CylinderGeometry(1.66, 1.7, 0.62, stage.mobile ? 90 : 220, 5, true, -2.1, 4.2),
    q = ring.attributes.position;
  /* gathered into pleats, tighter at the top where it is tied */
  for (let i = 0; i < q.count; i++) {
    const a = Math.atan2(q.getX(i), q.getZ(i)),
      down = 0.5 - q.getY(i) / 0.62,
      r =
        Math.hypot(q.getX(i), q.getZ(i)) +
        (0.012 + 0.035 * down) * (Math.sin(a * 46) + 0.4 * Math.sin(a * 71 + down * 2));
    q.setXYZ(i, Math.sin(a) * r, q.getY(i) - 0.03 * Math.abs(Math.sin(a * 5)), Math.cos(a) * r);
  }
  ring.computeVertexNormals();
  const wound = new THREE.Mesh(
    ring,
    toon(0xffffff, {
      map: canvasTex(1024, 128, (g, w, h) => {
        kasavu(g, w, h);
        /* the upper edge is what the tank shows over the card: it has its gold too */
        g.fillStyle = GOLD;
        g.fillRect(0, 0, w, h * 0.2);
        g.fillStyle = DEEP;
        g.fillRect(0, h * 0.09, w, h * 0.035);
      }),
      side: THREE.DoubleSide,
    }),
  );
  wound.position.set(0, -0.75, 0);
  stage.mesh(COVER, wound, stage.stopFrame(COVER));

  const wall = makeWalls(stage),
    strings: [THREE.Vector3[], number][] = [];
  for (const [z, long, y] of [
    [-38, 12, 29],
    [-38, 12, 23],
    [-52, 12, 26],
    [-86, 18, 27],
    [-104, 18, 22],
  ])
    if (wall(1, y, z)) strings.push([[v(AVE - 0.3, y, z), v(AVE - 0.3, y - 1, z - long)], 1.8]);
  strings.push(...STREET_LINES.map((line, i): [THREE.Vector3[], number] => [streetLine(line, i), 0.9]));
  bunting(stage, strings, ['#fbf6e6', '#d9a62e'], 2);
}

export const piravi: Dress = stage => {
  firstStop(stage, claim(stage));
  /* the full measure and the lit lamp, by which a good day is marked here */
  const door = atTheDoor(stage, -1.3, 2.75),
    lid = onTheLid(stage, 0.5);
  for (const [table, size] of [
    [door, 1],
    [lid, 1],
  ] as const) {
    lay(stage, table, nirapara(0.36 * size), -0.4, 0, 0, 0, 0.6);
    brassLamp(stage, table, 0.5, 0.05, 1.5 * size);
  }
  const house = stage.houseFrame(),
    banner = named('KERALA', '1 NOVEMBER');
  avenueBanner(stage, 1, 17, -178, 5, 2.8, banner);
  avenueBanner(stage, -1, 24, -440, 5, 2.8, banner);

  /* a length of it over the door and another under the window */
  const front = 5 * (Math.PI / 180);
  for (const [x, y, z, w, h] of [
    [0.95, 3.02, 1.9, 2.1, 0.85],
    [-1.25, 1.24, 1.93, 1.8, 0.75],
  ]) {
    stage.soft(CONTACT, rod(v(x - w / 2 - 0.1, y + 0.02, z), v(x + w / 2 + 0.1, y + 0.02, z), 0.04, 0x5a3324), house);
    hang(stage, CONTACT, cloth(w, h, kasavu, 256, 0.04, 4), inFrame(house, x, y, z), front, h);
  }

  for (const spot of CHAI) {
    const frame = chaiFrame(spot),
      yaw = spot[0] > 0 ? -Math.PI / 2 : Math.PI / 2,
      drape = cloth(2.5, 0.8, kasavu, 256, 0.025, 5);
    hang(stage, 'city', drape, inFrame(frame, 0, 1.22, 0.74), yaw, 0.8);
  }
};
