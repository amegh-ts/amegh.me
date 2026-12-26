/* the things a season puts out, each drawn once and placed many times. 1 m is 1.7 units; the foot is at y 0 */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {canvasTex} from '@/engine/lib/canvas';
import {makeRandom} from '@/engine/lib/random';

function paint(geo: THREE.BufferGeometry, color: number) {
  const out = geo.index ? geo.toNonIndexed() : geo,
    c = new THREE.Color(color);
  out.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
      Array.from({length: out.attributes.position.count}, () => [c.r, c.g, c.b]).flat(),
      3,
    ),
  );
  out.deleteAttribute('uv');
  return out;
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) =>
  paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
const pole = (r: number, h: number, x: number, y: number, z: number, c: number) =>
  paint(new THREE.CylinderGeometry(r * 0.8, r, h, 5, 1, true).translate(x, y, z), c);
const blob = (r: number, x: number, y: number, z: number, c: number, flat = 1) =>
  paint(new THREE.IcosahedronGeometry(r, 0).scale(1, flat, 1).translate(x, y, z), c);

/* ---- on the roofs ---- */

/** a woven mat with a cloth hem, 1.2 by 1.8 m, with red chillies heaped on it or white pappadam laid out to dry */
export function dryingMat(pappadam: boolean) {
  const rnd = makeRandom(pappadam ? 91 : 17),
    tex = canvasTex(384, 256, (g, w, h) => {
      /* screwpine strips, over and under */
      g.fillStyle = '#9c8254';
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 12)
        for (let x = 0; x < w; x += 12) {
          const over = ((x + y) / 12) % 2 === 0;
          g.fillStyle = over ? '#b29866' : '#85693f';
          g.fillRect(x + 1, y + 1, over ? 11 : 9, over ? 9 : 11);
        }
      g.strokeStyle = '#4a2f3a';
      g.lineWidth = 18;
      g.strokeRect(9, 9, w - 18, h - 18);
      g.lineCap = 'round';
      if (pappadam) {
        for (let y = 52; y < h - 40; y += 50)
          for (let x = 52; x < w - 40; x += 50) {
            g.fillStyle = '#e8d8ae';
            g.beginPath();
            g.arc(x + rnd(-4, 4), y + rnd(-4, 4), 20, 0, 7);
            g.fill();
          }
        return;
      }
      /* one chilli: a thin bent body tapering to its tip, a pale stalk at the other end */
      const chilli = (x: number, y: number, a: number, color: string) => {
        const long = rnd(17, 26),
          bend = rnd(-7, 7),
          c = Math.cos(a),
          s = Math.sin(a),
          at = (u: number, v: number): [number, number] => [x + c * u - s * v, y + s * u + c * v];
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(...at(0, -3.4));
        g.quadraticCurveTo(...at(long * 0.6, bend - 4), ...at(long, bend));
        g.quadraticCurveTo(...at(long * 0.55, bend + 3), ...at(0, 3.4));
        g.fill();
        g.strokeStyle = '#6f6430';
        g.lineWidth = 2.2;
        g.beginPath();
        g.moveTo(...at(0, 0));
        g.lineTo(...at(-6, rnd(-3, 3)));
        g.stroke();
      };
      const reds = ['#7c1d14', '#8e2a18', '#66140f', '#9a3a1e', '#54100d'];
      /* spread by hand: thick in the middle, ragged at the edge, a few strays */
      const edge = (a: number) => 1 + 0.16 * Math.sin(a * 3 + 1) + 0.1 * Math.sin(a * 7) + 0.07 * Math.sin(a * 13 + 2);
      for (let i = 0; i < 620; i++) {
        const a = rnd(0, 6.283),
          r = Math.sqrt(rnd()) * edge(a);
        const x = w / 2 + Math.cos(a) * r * w * 0.36,
          y = h / 2 + Math.sin(a) * r * h * 0.35,
          turn = rnd(0, 7);
        /* the shade each one throws on those under it */
        chilli(x + 2.5, y + 3, turn, 'rgba(30,10,8,0.45)');
        chilli(x, y, turn, reds[i % reds.length]);
      }
      for (let i = 0; i < 9; i++) chilli(rnd(34, w - 34), rnd(32, h - 32), rnd(0, 7), reds[i % reds.length]);
    });
  return {geo: new THREE.BoxGeometry(3.06, 0.05, 2.04).translate(0, 0.04, 0), tex};
}

/** a blue plastic sheet lashed over whatever stands under it, weighted with bricks at the corners */
export function tarp() {
  const sheet = new THREE.PlaneGeometry(6, 4.6, 8, 6).rotateX(-Math.PI / 2),
    p = sheet.attributes.position,
    rnd = makeRandom(33);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      edge = Math.max(Math.abs(x) / 3, Math.abs(z) / 2.3);
    p.setY(i, 0.08 + (edge < 0.99 ? 1.15 * (1 - edge * edge) + rnd(-0.16, 0.16) : rnd(0, 0.08)));
  }
  sheet.computeVertexNormals();
  const parts = [paint(sheet, 0x1463d6)];
  for (const x of [-2.8, 2.8]) for (const z of [-2.1, 2.1]) parts.push(box(0.55, 0.3, 0.34, x, 0.25, z, 0xa9472c));
  return mergeGeometries(parts.map(g => (g.attributes.normal ? g : (g.computeVertexNormals(), g))));
}

/** water standing on a flat roof: an uneven patch about 3 across */
export function puddle() {
  const geo = new THREE.CircleGeometry(1.6, 18).rotateX(-Math.PI / 2),
    p = geo.attributes.position;
  for (let i = 1; i < p.count; i++) {
    const a = Math.atan2(p.getZ(i), p.getX(i)),
      r = 0.72 + 0.28 * Math.sin(a * 3 + 1) * Math.sin(a * 5);
    p.setX(i, p.getX(i) * r);
    p.setZ(i, p.getZ(i) * r * 0.7);
  }
  return geo.translate(0, 0.05, 0);
}

/** blue plastic drums and two buckets set out under the afternoon sky, brimming */
export function rainDrums() {
  const drum = (r: number, h: number, x: number, z: number, side: number) => [
    paint(new THREE.CylinderGeometry(r, r * 0.94, h, 12, 1, true).translate(x, h / 2, z), side),
    paint(new THREE.TorusGeometry(r, r * 0.08, 4, 12).rotateX(Math.PI / 2).translate(x, h, z), side),
    paint(new THREE.CircleGeometry(r * 0.93, 12).rotateX(-Math.PI / 2).translate(x, h - 0.08, z), 0x9fc4dc),
  ];
  const geo = mergeGeometries([
    ...drum(0.62, 1.5, -0.7, 0, 0x1560c8),
    ...drum(0.62, 1.5, 0.75, -0.2, 0x1560c8),
    ...drum(0.34, 0.55, 0.1, 0.95, 0xd8301e),
    ...drum(0.3, 0.48, 1.35, 0.85, 0x2f8f5b),
  ]);
  geo.computeVertexNormals();
  return geo;
}

/* ---- on the pavement ---- */

/** a tender coconut cart under a big umbrella */
export function coconutCart() {
  const parts = [
    box(3, 0.8, 1.6, 0, 0.95, 0, 0x2f7f6f),
    box(3.2, 0.1, 1.8, 0, 1.4, 0, 0xc9a06a),
    pole(0.07, 4.2, -1.2, 2.1, -0.6, 0x4a3a30),
    paint(new THREE.ConeGeometry(2.5, 0.9, 10, 1, true).translate(-0.6, 4.3, -0.2), 0xe23b24),
    paint(new THREE.ConeGeometry(1.25, 0.47, 10, 1, true).translate(-0.6, 4.55, -0.2), 0xfff1d0),
  ];
  for (const x of [-1.1, 1.1])
    for (const z of [-0.85, 0.85])
      parts.push(
        paint(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 8).rotateX(Math.PI / 2).translate(x, 0.45, z), 0x1d1822),
      );
  const rnd = makeRandom(8);
  for (let i = 0; i < 16; i++) {
    const row = i < 9 ? 0 : i < 14 ? 1 : 2;
    parts.push(
      blob(
        0.27,
        rnd(-1.2, 1.2) * (1 - row * 0.3),
        1.68 + row * 0.38,
        rnd(-0.6, 0.6) * (1 - row * 0.3),
        i % 3 ? 0x6fae2a : 0x9dbf35,
      ),
    );
  }
  /* what has been drunk, heaped on the ground */
  for (let i = 0; i < 9; i++)
    parts.push(blob(0.3, 2 + rnd(-0.6, 0.6), 0.25 + (i > 5 ? 0.4 : 0), rnd(-0.6, 0.6), 0x8fa043));
  return mergeGeometries(parts.map(g => (g.computeVertexNormals(), g)));
}

/** a pavement seller under a sheet of blue tarpaulin on four poles */
export function rainStall() {
  const parts = [
    box(3, 1, 1.4, 0, 0.5, 0, 0x6d4a30),
    paint(new THREE.BoxGeometry(4.2, 0.1, 3).rotateX(0.2).translate(0, 3.5, 0.2), 0x1463d6),
    box(4.2, 0.35, 0.06, 0, 3.02, 1.68, 0x0f4aa8),
  ];
  for (const x of [-1.9, 1.9])
    for (const z of [-1.1, 1.3]) parts.push(pole(0.07, 3.5 - z * 0.2, x, (3.5 - z * 0.2) / 2, z, 0x4a3a30));
  for (let i = 0; i < 4; i++)
    parts.push(box(0.6, 0.4, 0.9, -1.05 + i * 0.7, 1.2, 0, [0xe9a719, 0xd8442a, 0x2c8a57, 0xf1e6cf][i]));
  return mergeGeometries(parts);
}

/** the sheet thrown over a chai stall's striped roof when it pours */
export function stallSheet() {
  return mergeGeometries([
    paint(new THREE.BoxGeometry(4.8, 0.09, 3.4).rotateX(0.2), 0x1463d6),
    paint(new THREE.BoxGeometry(4.8, 0.7, 0.07).translate(0, -0.65, 1.68), 0x1157c0),
  ]);
}

/* ---- street trees ---- */

/** gulmohar: a wide flat crown, red all over */
export function gulmohar() {
  const parts = [pole(0.34, 5.6, 0, 2.8, 0, 0x5a4238)],
    rnd = makeRandom(41);
  for (const x of [-1, 1])
    parts.push(
      paint(new THREE.CylinderGeometry(0.1, 0.18, 3, 4, 1, true).rotateZ(x * 0.8).translate(-x, 5.6, 0), 0x5a4238),
    );
  parts.push(blob(2.1, 0, 7, 0, 0xc7261a, 0.5));
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7,
      r = i % 2 ? 2.1 : 1.6;
    parts.push(
      blob(
        1.25,
        Math.cos(a) * r,
        6.6 + rnd(-0.2, 0.6),
        Math.sin(a) * r,
        [0xe0381c, 0xf0601a, 0xc7261a, 0x4f7a2e][i % 4],
        0.52,
      ),
    );
  }
  return mergeGeometries(parts.map(g => (g.computeVertexNormals(), g)));
}

/** kanikonna: a light crown hung all round with chains of yellow flowers */
export function kanikonna() {
  const parts = [pole(0.26, 5, 0, 2.5, 0, 0x6b5646)],
    rnd = makeRandom(14);
  for (const [x, y, z] of [
    [0, 7.2, 0],
    [1.3, 6.5, 0.4],
    [-1.3, 6.6, -0.3],
    [0.2, 6.4, -1.3],
    [-0.2, 6.5, 1.3],
  ])
    parts.push(blob(1.15, x, y, z, 0x77962f, 0.75));
  for (let i = 0; i < 46; i++) {
    const a = rnd(0, 7),
      r = rnd(0.5, 2.4),
      long = rnd(0.8, 1.8);
    parts.push(
      paint(
        new THREE.ConeGeometry(0.24, long, 3, 1, true)
          .rotateX(Math.PI)
          .translate(Math.cos(a) * r, rnd(5.6, 7.4) - long / 2, Math.sin(a) * r),
        i % 4 ? 0xffd21a : 0xffb60f,
      ),
    );
  }
  return mergeGeometries(parts.map(g => (g.computeVertexNormals(), g)));
}

/** mango in flower: a dense dark dome, pale sprays on top and copper new leaves */
export function mango() {
  const parts = [pole(0.36, 4.4, 0, 2.2, 0, 0x4e3a30)],
    rnd = makeRandom(62);
  parts.push(blob(2.2, 0, 5.8, 0, 0x1f4f2b, 0.85));
  for (const [x, y, z] of [
    [1.4, 5.2, 0.6],
    [-1.4, 5.3, -0.4],
    [0.3, 5.1, -1.5],
    [-0.4, 5.2, 1.5],
  ])
    parts.push(blob(1.35, x, y, z, 0x2a6134, 0.85));
  for (let i = 0; i < 46; i++) {
    const a = rnd(0, 7),
      up = rnd(0.1, 1.45),
      r = 2.3 * Math.cos(up);
    parts.push(
      paint(
        new THREE.ConeGeometry(0.24, 0.6, 4, 1, true).translate(
          Math.cos(a) * r,
          5.9 + 2.1 * Math.sin(up),
          Math.sin(a) * r,
        ),
        i % 5 ? 0xd9d08c : 0x9c5a32,
      ),
    );
  }
  return mergeGeometries(parts.map(g => (g.computeVertexNormals(), g)));
}
