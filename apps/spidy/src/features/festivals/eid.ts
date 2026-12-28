/* Eid al-Fitr and Bakrid as Kozhikode shows them: the shopping street dressed and lit the night before, green and
 * warm serial lights down the shopfronts, textile shops open late with white cloth and caps, a stall with dates and
 * attar, and at home a tray of dates and a covered biryani pot by the door. Nothing religious is used as decoration */
import * as THREE from 'three';
import {AVE, GY} from '@/engine/city/layout';
import {canvasTex} from '@/engine/lib/canvas';
import {makeRandom} from '@/engine/lib/random';
import {DOOR, EAVE, homeWall, inFrame, points, streetLine, STREET_LINES, tankRim} from './props';
import {box, cyl, lathe, merge, paint, rod, v} from './shapes';
import {cloth, many, offPath, place, type Placed} from './bits';
import {stalls} from './stalls';
import {awning, balcony, claim, headline, spotsOf} from './first';
import {blocksView, CHAI, chaiFrame, CONTACT, EXPERIENCE, makeWalls, roofOf, UNITIDE} from './spots';
import {softDot, type Dress, type Stage, type Zone} from './stage';

const WARM = [0xffd76a, 0xffc46a, 0xfff0c8],
  GREEN = 0x37c46a,
  MILK = 0xf4fff6,
  WOOD = 0x5a3324;

/* the fronts each stop looks at: side of the avenue, z, height of the top run */
const SHOPS: [number, number, number][] = [
  [1, -32, 24],
  [-1, -48, 19],
  [1, -62, 20],
  [1, -112, 20],
  [-1, -118, 18],
  [1, -152, 19],
  [1, -184, 21],
  [-1, -252, 20],
  [-1, -274, 24],
  [-1, -418, 21],
  [-1, -444, 24],
  [1, -628, 20],
  [-1, -652, 22],
  [-1, -690, 19],
  [1, -748, 21],
  [1, -778, 24],
];

/** serial lights as they read from across the street: a lit run with falls hanging from it, every other one short */
function paintFalls(g: CanvasRenderingContext2D, w: number, h: number) {
  const bulb = (x: number, y: number, color: string) => {
    const glow = g.createRadialGradient(x, y, 0, x, y, 11);
    glow.addColorStop(0, color);
    glow.addColorStop(0.32, color);
    glow.addColorStop(0.4, `${color}66`);
    glow.addColorStop(1, `${color}00`);
    g.fillStyle = glow;
    g.fillRect(x - 11, y - 11, 22, 22);
  };
  g.strokeStyle = 'rgba(16,12,24,.55)';
  g.lineWidth = 2;
  for (let i = 0; i < 9; i++) {
    const x = 12 + (i * (w - 24)) / 8,
      low = i % 2 ? h * 0.72 : h - 12;
    g.beginPath();
    g.moveTo(x, 12);
    g.lineTo(x, low);
    g.stroke();
    for (let y = 34; y <= low; y += 22) bulb(x, y, ['#3be07a', '#f4fff6', '#ffc04a'][i % 3]);
  }
  for (let x = 12; x < w; x += 19) bulb(x, 12, (x / 19) % 2 < 1 ? '#f4fff6' : '#3be07a');
}

/** every front's falls in one drawing call, flat against the walls: 9 units wide, 11 long */
function falls(stage: Stage, at: THREE.Matrix4[]) {
  if (!at.length) return;
  const mat = new THREE.MeshBasicMaterial({
    map: canvasTex(256, 320, paintFalls),
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    forceSinglePass: true,
  });
  stage.mesh('city', new THREE.Mesh(merge(at.map(m => new THREE.PlaneGeometry(9, 11).applyMatrix4(m))), mat));
  stage.tick(() => mat.color.setScalar(0.72 + 0.5 * stage.sky.lit));
}

/* one picture for every lit face on the street: the shelves above, two sign boards below. [x, y, w, h] in pixels */
const SHEET = {shelves: [0, 0, 512, 272], textiles: [0, 280, 256, 56], dates: [256, 280, 256, 56]} as const;
type Panel = {from: keyof typeof SHEET; at: THREE.Matrix4; w: number; h: number};

function paintSheet(g: CanvasRenderingContext2D) {
  const rnd = makeRandom(33),
    [, , W, H] = SHEET.shelves;
  /* bolts of white and cream cloth, caps on the top shelf */
  g.fillStyle = '#ffdf9c';
  g.fillRect(0, 0, W, H);
  for (let row = 0; row < 3; row++) {
    const y = H * (0.2 + row * 0.27);
    g.fillStyle = '#7a4a2a';
    g.fillRect(0, y + H * 0.17, W, H * 0.03);
    if (!row) {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 3 ? '#ffffff' : '#e8efe4';
        g.beginPath();
        g.arc((W * (i + 0.5)) / 8, y + H * 0.17, W * 0.045, Math.PI, 0);
        g.fill();
        g.strokeStyle = '#6b5a40';
        g.lineWidth = 3;
        g.stroke();
      }
      continue;
    }
    for (let x = 6; x < W - 10;) {
      const bw = rnd(W * 0.05, W * 0.09);
      g.fillStyle = ['#ffffff', '#f6f0e0', '#ffffff', '#dfeee6', '#2f8f5a'][(rnd(5) | 0) % 5];
      g.fillRect(x, y + rnd(0, H * 0.02), bw - 4, H * 0.15);
      g.fillStyle = 'rgba(120,80,30,.35)';
      for (let k = 1; k < 4; k++) g.fillRect(x, y + (k * H * 0.17) / 4, bw - 4, 2);
      x += bw;
    }
  }
  const board = ([x, y, w, h]: readonly number[], text: string, bg: string, fg: string) => {
    g.fillStyle = bg;
    g.fillRect(x, y, w, h);
    g.fillStyle = fg;
    g.font = `${h * 0.72}px Bangers, Impact, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, x + w / 2, y + h * 0.56, w * 0.92);
  };
  board(SHEET.textiles, 'TEXTILES', '#0f5c40', '#fff5e1');
  board(SHEET.dates, 'DATES · ATTAR', '#fff5e1', '#0f5c40');
}

/** all the lit faces and boards in one drawing call */
function panels(stage: Stage, list: Panel[]) {
  const size = 512,
    geos = list.map(({from, at, w, h}) => {
      const [x, y, pw, ph] = SHEET[from],
        g = new THREE.PlaneGeometry(w, h),
        uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++)
        uv.setXY(i, (x + uv.getX(i) * pw) / size, 1 - (y + (1 - uv.getY(i)) * ph) / size);
      return g.applyMatrix4(at);
    }),
    map = canvasTex(size, size, paintSheet);
  stage.mesh('city', new THREE.Mesh(merge(geos), new THREE.MeshBasicMaterial({map})));
}

const panel = (from: keyof typeof SHEET, frame: THREE.Matrix4, w: number, h: number, y: number, z: number) => ({
  from,
  w,
  h,
  at: frame.clone().multiply(new THREE.Matrix4().makeTranslation(0, y, z)),
});

/** a textile shop at street level, 6.4 units wide, its awning 2.1 m up. Its back is at z 0, the street is +z */
function textiles(stage: Stage, frame: THREE.Matrix4, faces: Panel[]) {
  faces.push(panel('shelves', frame, 6.2, 3.3, 1.85, 0.08), panel('textiles', frame, 3.4, 0.75, 4.15, 0.35));
  const parts = [box(6.4, 0.3, 0.3, 0, 3.65, 0.15, WOOD), box(6.4, 1.4, 0.7, 0, 0.7, 0.8, 0x1f7a58)];
  for (const x of [-3.15, 3.15]) parts.push(box(0.22, 3.6, 0.3, x, 1.8, 0.15, WOOD));
  for (let i = 0; i < 10; i++)
    parts.push(
      box(0.68, 0.07, 1.6, 0, 0, 0, i % 2 ? 0xfff5e1 : 0x1f8f5a)
        .rotateX(0.28)
        .translate(-3.06 + i * 0.68, 3.5, 1.1),
      box(0.68, 0.36, 0.05, -3.06 + i * 0.68, 3.1, 1.86, i % 2 ? 0x1f8f5a : 0xfff5e1),
    );
  /* bolts of new cloth on the counter, and caps */
  for (let i = 0; i < 9; i++) {
    const x = -2.8 + i * 0.5;
    for (let k = 0; k < 2 + (i % 2); k++)
      parts.push(
        cyl(0.13, 0.13, 0.8, 0, 0, 0, k % 2 ? 0xf3ead2 : 0xffffff, 8)
          .rotateX(Math.PI / 2)
          .translate(x, 1.53 + k * 0.2, 0.75),
      );
  }
  for (let i = 0; i < 5; i++)
    parts.push(
      lathe(
        [
          [0.2, 0],
          [0.19, 0.11],
          [0.1, 0.18],
          [0.001, 0.19],
        ],
        0xfdfdf8,
        10,
      ).translate(1.9 + (i % 3) * 0.45, 1.4 + ((i / 3) | 0) * 0.2, 1.05),
    );
  for (const part of parts) stage.soft('city', part, frame);
  const run = points(frame, [-3.3, 4.65, 0.5], [3.3, 4.65, 0.5]);
  stage.lights(run, [MILK, GREEN], 0.1, 0.5);
}

/** a stall on the pavement at full size: counter 80 cm, awning over 2 m. Dates, attar and caps. Front to +z */
function stall(stage: Stage, key: Zone, frame: THREE.Matrix4, faces: Panel[]) {
  faces.push(panel('dates', frame, 2.5, 0.55, 3.15, 0.8));
  const parts = [box(2.6, 1.3, 0.9, 0, 0.66, 0, 0x2b6f63), box(2.8, 0.1, 1.1, 0, 1.36, 0, 0xe8c48a)];
  for (const x of [-1.3, 1.3]) for (const z of [-0.45, 0.45]) parts.push(rod(v(x, 0, z), v(x, 3.5, z), 0.05, WOOD));
  for (let i = 0; i < 8; i++)
    parts.push(
      box(0.35, 0.06, 1.5, 0, 0, 0, i % 2 ? 0xfff5e1 : 0x1f8f5a)
        .rotateX(0.18)
        .translate(-1.22 + i * 0.35, 3.55, 0.05),
    );
  /* heaps of dates in trays */
  for (const [x, dark] of [
    [-0.85, 0x5a2410],
    [-0.1, 0x7a3614],
  ] as const) {
    parts.push(cyl(0.36, 0.32, 0.08, x, 1.45, 0.15, 0xd9b45a, 10));
    for (let i = 0; i < 16; i++) {
      const a = i * 2.4,
        r = 0.27 * Math.sqrt(i / 16);
      parts.push(
        paint(new THREE.OctahedronGeometry(0.085, 0), dark)
          .scale(1.4, 0.8, 0.8)
          .rotateY(a)
          .translate(x + Math.cos(a) * r, 1.52 + (0.27 - r) * 0.5, 0.15 + Math.sin(a) * r),
      );
    }
  }
  /* little bottles of attar in rows */
  for (let i = 0; i < 10; i++) {
    const x = 0.55 + (i % 5) * 0.15,
      z = i < 5 ? 0.25 : -0.05;
    parts.push(cyl(0.05, 0.06, 0.18, x, 1.5, z, [0xe8a020, 0x9a3a18, 0x2f8f6a, 0xf0c850, 0x6a2a50][i % 5], 6));
    parts.push(cyl(0.025, 0.025, 0.07, x, 1.62, z, 0xfff0c0, 5));
  }
  for (const part of parts) stage.soft(key, part, frame);
  stage.lights(points(frame, [-1.3, 3.3, 0.7], [1.3, 3.3, 0.7]), WARM, 0.15, 0.4);
}

/* what hangs for sale on a rail: white cloth with a coloured edge */
const forSale = (edge: string) => (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = '#fdfdf6';
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(90,100,120,.14)';
  for (let x = 0; x < W; x += 14) g.fillRect(x, 0, 3, H);
  g.fillStyle = edge;
  g.fillRect(0, H * 0.86, W, H * 0.08);
  g.fillRect(0, 0, W, H * 0.05);
};

/** the two clothes shops the first stop looks at: awning out, new white cloth on the rail, caps along the floor */
function firstShops(stage: Stage, slot: number, stripe: number, edge: string) {
  const caps: Placed[] = [],
    shirts: Placed[] = [];
  for (const [z, y] of spotsOf(slot)) {
    const frame = balcony(stage, z, y);
    awning(stage, frame, stripe, 0xfff5e1);
    for (let i = 0; i < 5; i++) shirts.push({at: frame.clone().multiply(place(v(-3.1 + i * 1.55, 2.9, 1.9)))});
    stage.add('city', rod(v(-3.9, 2.95, 1.9), v(3.9, 2.95, 1.9), 0.06, WOOD), frame);
    for (let i = 0; i < 12; i++) caps.push({at: frame.clone().multiply(place(v(-3.6 + i * 0.65, 1.78, 2.2)))});
  }
  /* one length of cloth, hung ten times */
  const shirt = cloth(1.25, 2.3, forSale(edge), 128, 0.06, 2);
  many(stage, 'city', shirt.geometry, shirt.material as THREE.Material, shirts);
  /* joined with the rest of the painted things, not a drawing call of their own */
  const dome = new THREE.SphereGeometry(0.23, 6, 3, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.85, 1);
  for (const c of caps) stage.soft('city', paint(dome.clone(), 0xfafaf2), c.at);
}

/** serial lights let down the fronts in strands, one colour to a strand, with a run along their heads */
function curtain(
  stage: Stage,
  glows: {at: THREE.Vector3[]; tint: number[]},
  from: number,
  to: number,
  step: number,
  top: number,
  foot: number,
  colors: number[],
) {
  const wall = makeWalls(stage),
    c = new THREE.Color();
  let n = 0;
  for (let z = from; z > to; z -= step, n++) {
    if (!wall(1, top - 3, z)) continue;
    const low = foot + (n % 2) * 2.4;
    stage.lights(
      [v(AVE - 0.25, top, z), v(AVE - 0.25, low, z)],
      [colors[n % colors.length]],
      0,
      stage.mobile ? 2 : 0.9,
      2.1,
    );
    stage.lights([v(AVE - 0.3, top, z), v(AVE - 0.3, top, z - step)], colors, 0.35, 0.6, 1.8);
    for (let y = top; y > low; y -= 2.6) {
      glows.at.push(v(AVE - 0.4, y - (n % 3) * 0.5, z));
      c.set(colors[n % colors.length]).toArray(glows.tint, glows.tint.length);
    }
  }
}

/** the glow of a whole curtain, which single bulbs are too small to give from across the street */
function curtainGlow(stage: Stage, {at, tint}: {at: THREE.Vector3[]; tint: number[]}) {
  const g = new THREE.BufferGeometry().setFromPoints(at);
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const mat = new THREE.PointsMaterial({
      map: softDot(),
      size: 2.2,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
    glow = new THREE.Points(g, mat);
  stage.mesh('city', glow);
  stage.tick(() => {
    mat.opacity = 0.75 * stage.sky.lit;
    glow.visible = stage.sky.lit > 0.02;
  });
}

/** by the door: a brass tray of dates on a low stool and the biryani pot, its lid sealed on */
function atHome(stage: Stage, house: THREE.Matrix4) {
  const parts = [
    cyl(0.34, 0.38, 0.45, -0.35, 0.23, 2.55, WOOD, 10),
    cyl(0.5, 0.47, 0.06, -0.35, 0.48, 2.55, 0xf0b436, 18),
  ];
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4,
      r = 0.34 * Math.sqrt(i / 18);
    parts.push(
      paint(new THREE.OctahedronGeometry(0.075, 0), i % 3 ? 0x5a2410 : 0x7a3614)
        .scale(1.45, 0.85, 0.85)
        .rotateY(a)
        .translate(-0.35 + Math.cos(a) * r, 0.56 + (0.34 - r) * 0.25, 2.55 + Math.sin(a) * r),
    );
  }
  for (const p of parts) stage.soft(CONTACT, p, house);
  stage.soft(
    CONTACT,
    lathe(
      [
        [0.01, 0],
        [0.3, 0],
        [0.46, 0.18],
        [0.47, 0.34],
        [0.36, 0.52],
        [0.42, 0.56],
        [0.42, 0.62],
        [0.28, 0.72],
        [0.06, 0.76],
        [0.08, 0.84],
        [0.01, 0.86],
      ],
      0xc7ccd6,
      18,
    ).translate(-1.3, 0.02, 2.6),
    house,
  );
  /* the dough that seals the lid */
  stage.soft(CONTACT, cyl(0.435, 0.435, 0.05, -1.3, 0.59, 2.6, 0xe8d3a0, 18), house);
  stage.shadow(v(-0.35, 0, 2.55).applyMatrix4(house), 0.55);
  stage.shadow(v(-1.3, 0, 2.6).applyMatrix4(house), 0.65);
}

function dress(stage: Stage, quiet: boolean) {
  const house = stage.houseFrame(),
    wall = makeWalls(stage),
    slot = claim(stage);
  if (quiet) {
    headline(stage, slot, ['BAKRID', 'GREETINGS'], {bg: '#fff1d6', fg: '#7a1230', trim: '#7a1230'});
    /* the quieter night: warm swags, not long curtains */
    for (const [z, y] of [
      [-39, 24.5],
      [-47, 24.5],
      [-55, 24.5],
      [-96, 22],
    ] as const)
      stage.lights([v(AVE - 0.3, y, z), v(AVE - 0.3, y, z - 8)], [0xffd76a, 0xffc46a], 2.6, 0.5, 2);
    firstShops(stage, slot, 0x8a2f4a, '#8a2f4a');
    stalls(stage, 'clothes');
  } else {
    headline(stage, slot, ['EID', 'MUBARAK'], {bg: '#0f6b45', fg: '#fff8e6', trim: '#ffd76a'});
    const gap = stage.mobile ? 3 : 1.3;
    const glows: {at: THREE.Vector3[]; tint: number[]} = {at: [], tint: []};
    curtain(stage, glows, -37, -68, gap, 31, 17, [GREEN, MILK, 0xffc04a]);
    curtain(stage, glows, -82, -140, gap * 1.6, 31, 9, [GREEN, MILK, 0xffc04a]);
    curtainGlow(stage, glows);
    firstShops(stage, slot, 0x1f8f5a, '#1f8f5a');
  }

  /* shopfronts down the avenue, lit from the upper floors down, shop lights on below */
  const faces: Panel[] = [],
    hung: THREE.Matrix4[] = [];
  SHOPS.forEach(([side, z, top], i) => {
    /* a quieter night: fewer of them */
    /* the near right front is the first stop's own */
    if ((quiet && i % 3 === 2) || !wall(side, top - 2, z) || (side > 0 && z > -70)) return;
    /* nothing where he swings by */
    const clear = [-4, 0, 4].every(dz =>
      [0, -5, -10].every(dy => offPath(stage, v(side * (AVE - 0.5), top + dy, z + dz), 3)),
    );
    if (!clear || blocksView(stage, v(side * AVE, top - 5, z), 4)) return;
    const turn = (-side * Math.PI) / 2,
      front = inFrame(new THREE.Matrix4(), side * (AVE - 0.15), GY, z, turn);
    hung.push(inFrame(new THREE.Matrix4(), side * (AVE - 0.45), top - 5.5, z, turn));
    faces.push(panel('shelves', front, 7, 3.6, 1.9, 0.05));
  });
  falls(stage, hung);
  STREET_LINES.forEach((line, i) => stage.lights(streetLine(line, i), i % 2 ? [GREEN, MILK] : WARM, 0.8, 0.8));

  /* textile shops, open late */
  for (const [side, z] of [
    [1, -108],
    [-1, -205],
    [1, -757],
  ]) {
    if (quiet && z === -205) continue;
    textiles(stage, inFrame(new THREE.Matrix4(), side * (AVE - 0.15), GY, z, (-side * Math.PI) / 2), faces);
  }
  for (const spot of CHAI)
    stall(stage, 'city', inFrame(chaiFrame(spot), spot[0] > 0 ? 2.6 : -2.6, -0.02, 0, 0, 1 / 1.5), faces);
  /* a row of shops open late at street level, which the tank looks down on */
  for (let z = -82; z > -146; z -= quiet ? 16 : 8) {
    if (!wall(1, 3, z)) continue;
    const front = inFrame(new THREE.Matrix4(), AVE - 0.2, GY, z, -Math.PI / 2);
    faces.push(panel('shelves', front, 7, 3.8, 2, 0.1));
    stage.add(
      'city',
      box(7.4, 0.14, 2.6, 0, 0, 0, z % 16 ? 0xfff5e1 : 0x1f8f5a)
        .rotateX(0.3)
        .translate(0, 4.4, 1.3),
      front,
    );
  }
  panels(stage, faces);

  stage.lights(tankRim(stage, -0.45, 1.62), [MILK, GREEN, WARM[0]], 0.1, 0.24);

  stage.lights(points(house, ...EAVE), [MILK, GREEN], 0.22, 0.3);
  stage.lights(points(house, ...DOOR), WARM, 0.03, 0.3);
  stage.lights(homeWall(stage), [GREEN, WARM[0], MILK], 0.42, 0.34);
  atHome(stage, house);

  for (const stop of [UNITIDE, EXPERIENCE]) {
    const r = roofOf(stage, stop);
    stage.lights(
      Array.from({length: 6}, (_, i) => v(r.street + r.side * i * 2.8, r.wall - 0.02, r.near + 0.42)),
      [WARM[0], GREEN, MILK],
      0.45,
      0.5,
    );
  }
  const team = stage.stopFrame(UNITIDE);
  for (const x of [-7, 5.4]) stage.soft(UNITIDE, cyl(0.07, 0.07, 6, x, 3, -4.4, 0xb08a4a), team);
  stage.lights(
    points(team, [-7, 5.95, -4.4], [-2.6, 5.35, -4.4], [1.6, 5.35, -4.4], [5.4, 5.95, -4.4]),
    [MILK, GREEN, WARM[0]],
    0.35,
    0.4,
  );
}

export const eid: Dress = (stage, about) => {
  dress(stage, false);
  about.festoon = [0xffd76a, GREEN, 0xfff0c8];
};
/* a quieter night: fewer shopfronts lit */
export const bakrid: Dress = (stage, about) => {
  dress(stage, true);
  about.festoon = [0xffd76a, 0xfff0c8, GREEN];
};
