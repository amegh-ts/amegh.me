/* the tank he stands on: weathered staves bound by iron hoops, a worn painted steel lid, a galvanised ladder and braced
   legs. Place, size and height as the original */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {canvasTex} from '@/engine/lib/canvas';
import {toon} from '../../engine/lib/materials';
import {makeRandom} from '@/engine/lib/random';
import {mesh} from '@/engine/lib/shapes';

/** one part of a merged shape, painted in its corners */
function piece(geo: THREE.BufferGeometry, color: number, x = 0, y = 0, z = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.translate(x, y, z);
  const n = g.attributes.position.count,
    c = new THREE.Color(color),
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** a rod from one point to another */
function rod(a: THREE.Vector3, b: THREE.Vector3, r: number, color: number) {
  const way = b.clone().sub(a),
    g = new THREE.CylinderGeometry(r, r, way.length(), 8);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.normalize()));
  return piece(g, color, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
}

const STAVES = 52,
  TOP = -0.22,
  FOOT = -2.52;

/** the drum: one narrow board after another, each a little rounded, with a dark joint between */
function staves() {
  const rnd = makeRandom(8),
    pos: number[] = [],
    uv: number[] = [],
    colour: number[] = [],
    index: number[] = [],
    tones = [0x8a6450, 0x77594a, 0x6c5c54, 0x8c6c56, 0x7d746b],
    c = new THREE.Color(),
    ROWS = [0, 0.1, 0.45, 0.8, 1],
    /* across one board: joint, face, face, joint */
    ACROSS = [
      [0, -0.026],
      [0.12, 0],
      [0.5, 0.008],
      [0.88, 0],
      [1, -0.026],
    ];
  for (let i = 0; i < STAVES; i++) {
    const tone = tones[Math.floor(rnd(0, tones.length))],
      shift = rnd(0, 0.8),
      start = pos.length / 3;
    for (const v of ROWS)
      for (const [f, out] of ACROSS) {
        const a = ((i + f) / STAVES) * Math.PI * 2,
          r = 1.4 + 0.05 * v + out;
        pos.push(Math.sin(a) * r, FOOT + (TOP - FOOT) * v, Math.cos(a) * r);
        uv.push(shift + f * 0.16, v);
        /* damp and green at the foot, bleached toward the top, black in the joints */
        c.setHex(tone).multiplyScalar((0.62 + 0.42 * v) * (out < 0 ? 0.45 : 1));
        colour.push(c.r, c.g, c.b);
      }
    for (let row = 0; row < ROWS.length - 1; row++)
      for (let k = 0; k < ACROSS.length - 1; k++) {
        const n = start + row * ACROSS.length + k;
        index.push(n, n + 1, n + ACROSS.length, n + 1, n + ACROSS.length + 1, n + ACROSS.length);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colour, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** grain that runs up the boards, with runs of damp */
function boards() {
  return canvasTex(512, 512, (g, w, h) => {
    const rnd = makeRandom(21);
    g.fillStyle = '#ece0d4';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 520; i++) {
      const x = rnd(0, w),
        y = rnd(-60, h);
      g.strokeStyle = rnd(0, 1) > 0.25 ? `rgba(50,30,18,${rnd(0.1, 0.4)})` : 'rgba(255,250,240,.35)';
      g.lineWidth = rnd(0.7, 2.6);
      g.beginPath();
      g.moveTo(x, y);
      g.bezierCurveTo(x + rnd(-4, 4), y + 40, x + rnd(-4, 4), y + 90, x + rnd(-3, 3), y + rnd(80, 260));
      g.stroke();
    }
    for (let i = 0; i < 46; i++) {
      const long = rnd(60, 340),
        run = g.createLinearGradient(0, 0, 0, long);
      run.addColorStop(0, 'rgba(40,34,30,.4)');
      run.addColorStop(1, 'rgba(40,34,30,0)');
      g.fillStyle = run;
      g.fillRect(rnd(0, w), rnd(0, 40), rnd(3, 16), long);
    }
  });
}

/** the lid from above: painted plate with seams, the two rings, rust and the scuffs of his feet */
function lid() {
  return canvasTex(512, 512, g => {
    const rnd = makeRandom(33),
      unit = 256 / 1.5;
    g.fillStyle = '#453e49';
    g.fillRect(0, 0, 512, 512);
    g.translate(256, 256);
    for (let i = 0; i < 200; i++) {
      g.fillStyle = rnd(0, 1) > 0.5 ? 'rgba(150,140,150,.08)' : 'rgba(10,8,14,.14)';
      g.beginPath();
      g.ellipse(rnd(-250, 250), rnd(-250, 250), rnd(6, 44), rnd(4, 24), rnd(0, 3), 0, 7);
      g.fill();
    }
    g.strokeStyle = 'rgba(14,10,18,.7)';
    g.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(Math.cos(a) * 1.32 * unit, Math.sin(a) * 1.32 * unit);
      g.stroke();
    }
    for (const [r, paint] of [
      [1.39, '#b4232c'],
      [0.59, '#8a8088'],
    ] as const) {
      g.strokeStyle = paint;
      g.lineWidth = 0.065 * unit;
      g.beginPath();
      g.arc(0, 0, r * unit, 0, 7);
      g.stroke();
      /* worn through in places */
      g.strokeStyle = 'rgba(69,62,73,.85)';
      for (let i = 0; i < 30; i++) {
        const a = rnd(0, 6.3);
        g.lineWidth = rnd(2, 9);
        g.beginPath();
        g.arc(0, 0, r * unit + rnd(-5, 5), a, a + rnd(0.02, 0.12));
        g.stroke();
      }
    }
    for (let i = 0; i < 46; i++) {
      g.fillStyle = `rgba(${Math.floor(rnd(100, 150))},${Math.floor(rnd(50, 80))},30,${rnd(0.15, 0.55)})`;
      const a = rnd(0, 6.3),
        d = rnd(0, 1) > 0.5 ? rnd(1.25, 1.5) : rnd(0, 1.3);
      g.beginPath();
      g.arc(Math.cos(a) * d * unit, Math.sin(a) * d * unit, rnd(2, 15), 0, 7);
      g.fill();
    }
    g.strokeStyle = 'rgba(205,200,210,.22)';
    for (let i = 0; i < 90; i++) {
      const x = rnd(-160, 160),
        y = rnd(-160, 160);
      g.lineWidth = rnd(0.8, 2);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + rnd(-26, 26), y + rnd(-12, 12));
      g.stroke();
    }
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      g.fillStyle = '#8d8792';
      g.beginPath();
      g.arc(Math.cos(a) * 1.28 * unit, Math.sin(a) * 1.28 * unit, 3.5, 0, 7);
      g.fill();
    }
  });
}

export function waterTower(g: THREE.Group) {
  const steel: THREE.BufferGeometry[] = [];
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  /* the rim of the lid, its edges turned over, and its rivets */
  const rim = new THREE.LatheGeometry(
    [
      [1.42, -0.22],
      [1.53, -0.22],
      [1.55, -0.2],
      [1.55, -0.03],
      [1.53, -0.008],
      [1.48, 0],
    ].map(([x, y]) => new THREE.Vector2(x, y)),
    72,
  );
  steel.push(piece(rim, 0x35303b));
  const rivet = new THREE.SphereGeometry(0.022, 6, 4);
  for (let i = 0; i < 56; i++) {
    const a = (i / 56) * Math.PI * 2;
    steel.push(piece(rivet, 0x6b6472, Math.sin(a) * 1.553, -0.11, Math.cos(a) * 1.553));
  }
  /* the hatch */
  steel.push(piece(new THREE.CylinderGeometry(0.29, 0.31, 0.08, 24), 0x26222c, -0.85, 0.04, -0.55));
  steel.push(piece(new THREE.CylinderGeometry(0.25, 0.27, 0.025, 24), 0x3b3542, -0.85, 0.09, -0.55));
  steel.push(piece(new THREE.TorusGeometry(0.08, 0.012, 6, 16, Math.PI), 0x77727c, -0.85, 0.102, -0.55));

  /* three iron hoops, each drawn tight by a lug */
  for (const [y, a] of [
    [-0.55, 0.9],
    [-1.4, 1.25],
    [-2.25, 0.7],
  ]) {
    const r = 1.4 + 0.05 * ((y - FOOT) / (TOP - FOOT)) + 0.022;
    const band = new THREE.TorusGeometry(r, 0.028, 8, 96).scale(1, 1, 2.1).rotateX(Math.PI / 2);
    steel.push(piece(band, 0x54403a, 0, y, 0));
    const lug = new THREE.BoxGeometry(0.16, 0.16, 0.09).rotateY(a);
    steel.push(piece(lug, 0x3f302c, Math.sin(a) * (r + 0.02), y, Math.cos(a) * (r + 0.02)));
  }

  /* the ladder, held off the boards */
  for (const x of [-0.22, 0.22]) steel.push(rod(v(x, -2.9, 1.53), v(x, 0.1, 1.53), 0.028, 0xc4c8c6));
  for (let y = -2.8; y < 0; y += 0.34) steel.push(rod(v(-0.22, y, 1.53), v(0.22, y, 1.53), 0.018, 0xb4b8b8));
  for (const y of [-2.45, -1.05, -0.12])
    for (const x of [-0.22, 0.22]) steel.push(rod(v(x, y, 1.53), v(x * 0.9, y, 1.42), 0.016, 0x8f9294));

  /* the ring the tank sits on, the legs and their braces */
  steel.push(piece(new THREE.CylinderGeometry(1.65, 1.65, 0.05, 56), 0x24202c, 0, -2.545, 0));
  steel.push(piece(new THREE.CylinderGeometry(1.65, 1.65, 0.05, 56), 0x24202c, 0, -2.715, 0));
  steel.push(piece(new THREE.CylinderGeometry(1.56, 1.56, 0.13, 56, 1, true), 0x1c1924, 0, -2.63, 0));
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    steel.push(piece(rivet, 0x57505f, Math.sin(a) * 1.57, -2.63, Math.cos(a) * 1.57));
  }
  const feet = [0, 1, 2, 3].map(i => {
    const a = (i * Math.PI) / 2 + 0.6;
    return [Math.cos(a) * 1.15, Math.sin(a) * 1.15, a];
  });
  feet.forEach(([x, z, a], i) => {
    for (const s of [-1, 1]) {
      const flange = new THREE.BoxGeometry(0.035, 2.9, 0.2).translate(s * 0.08, 0, 0);
      steel.push(piece(flange.rotateY(-a), 0x2b2734, x, -4.15, z));
    }
    steel.push(piece(new THREE.BoxGeometry(0.13, 2.9, 0.04).rotateY(-a), 0x1f1c27, x, -4.15, z));
    const [bx, bz] = feet[(i + 1) % 4];
    for (const [y0, y1] of [
      [-2.8, -4.3],
      [-4.3, -5.55],
    ]) {
      steel.push(rod(v(x, y0, z), v(bx, y1, bz), 0.022, 0x3a3340));
      steel.push(rod(v(bx, y0, bz), v(x, y1, z), 0.022, 0x3a3340));
      steel.push(rod(v(x, y1, z), v(bx, y1, bz), 0.035, 0x2b2734));
    }
  });

  mesh(mergeGeometries(steel), toon(0xffffff, {vertexColors: true, surface: 'paint', metalness: 0.55}), 0, 0, 0, g);
  mesh(staves(), toon(0xffffff, {map: boards(), vertexColors: true, surface: 'wood'}), 0, 0, 0, g);
  const top = mesh(new THREE.CircleGeometry(1.5, 72), toon(0xffffff, {map: lid(), surface: 'paint'}), 0, 0.004, 0, g);
  top.rotation.x = -Math.PI / 2;
}
