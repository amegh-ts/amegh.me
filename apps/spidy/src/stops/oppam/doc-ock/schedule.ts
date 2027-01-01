/* the booking schedule as in the original, in real frame and paper */
import * as THREE from 'three';
import {strand} from '@/engine/lib/props';
import {canvasTex} from '@/engine/lib/canvas';
import {V} from '@/engine/lib/math';
import {put, rounded, worn} from '@/engine/villains/kit';
import {box} from '@/engine/solids/shapes';

const INK = '#0d0b1a',
  PAPER = '#fff5e1';
export const WIDE = 1.7,
  TALL = 1.75;

/* a week of sessions: booked ones in colour, one slot free */
const page = () =>
  canvasTex(512, 528, (g, w, h) => {
    g.fillStyle = PAPER;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d81f30';
    g.fillRect(0, 0, w, 112);
    g.fillStyle = PAPER;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '78px Bangers, Impact, sans-serif';
    g.fillText('SESSIONS', w / 2, 62);
    const left = 24,
      top = 172,
      wide = (w - left * 2) / 5,
      high = (h - top - 20) / 4;
    g.font = '700 40px "Barlow Condensed", sans-serif';
    g.fillStyle = INK;
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].forEach((d, i) => g.fillText(d, left + (i + 0.5) * wide, 142));
    const slots = ['rbry', 'yr b', 'bryb', 'r yr', 'ybrb'],
      paint: Record<string, string> = {r: '#ff5c52', b: '#3f7fd0', y: '#ffc84a'};
    g.lineWidth = 6;
    g.strokeStyle = INK;
    slots.forEach((day, i) =>
      [...day].forEach((slot, k) => {
        const x = left + i * wide + 5,
          y = top + k * high + 5;
        g.fillStyle = paint[slot] ?? '#ffffff';
        g.fillRect(x, y, wide - 10, high - 10);
        g.strokeRect(x, y, wide - 10, high - 10);
      }),
    );
  });

/** the booking schedule, hung over the beam on two threads. `home` is its middle */
export function makeSchedule(parent: THREE.Object3D, home: THREE.Vector3, size: number) {
  const sheet = new THREE.Group();
  sheet.name = 'schedule';
  parent.add(sheet);
  sheet.scale.setScalar(size);
  /* a moulded frame, and the printed week on heavy paper that does not lie quite flat */
  put(
    rounded(WIDE + 0.12, TALL + 0.12, 0.08, 0.02),
    worn(0x2b2438, {grain: [1, 7, 7], bump: 0.3, vary: 0.4, roughness: 0.4, wear: 0.25, wearColor: 0x6a5a48}),
    sheet,
  );
  const paper = new THREE.PlaneGeometry(WIDE - 0.02, TALL - 0.02, 24, 24),
    p = paper.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / WIDE,
      y = p.getY(i) / TALL;
    p.setZ(i, 0.009 * Math.sin(x * 11 + y * 3) * (0.3 - y) + 0.03 * Math.max(0, -y - 0.3) * Math.max(0, x));
  }
  paper.computeVertexNormals();
  const print = page(),
    stock = worn(0xf0ece0, {map: print, grain: [13, 13, 13], bump: 0.25, vary: 0.12, roughness: 0.75, porous: 0.3});
  stock.emissive.set(0xffffff);
  stock.emissiveMap = print;
  stock.emissiveIntensity = 0.12;
  put(paper, stock, sheet, 0, 0, 0.052);
  const pins = worn(0x9a9ca4, {roughness: 0.3, metalness: 0.9, grain: [9, 9, 9]});
  for (const x of [-1, 1]) {
    for (const y of [-1, 1])
      put(new THREE.SphereGeometry(0.026, 12, 8), pins, sheet, x * (WIDE / 2 + 0.022), y * (TALL / 2 + 0.022), 0.045);
    put(new THREE.TorusGeometry(0.045, 0.012, 8, 18), pins, sheet, x * WIDE * 0.42, TALL / 2 + 0.085, 0);
  }
  const threads = [strand(parent), strand(parent)],
    corner = V(),
    top = V();
  return {
    sheet,
    /* the arms take hold of its edge, so only their lower parts keep off it */
    shape: box(0, 0, 0, WIDE + 0.12, TALL + 0.12, 0.1, {on: sheet, room: 0.03, upto: 0.7}),
    /** a point on the sheet, from -1 to 1, in the parent's frame */
    point: (x: number, y: number, out: THREE.Vector3) =>
      out
        .set((x * WIDE) / 2, (y * TALL) / 2, 0.06)
        .multiplyScalar(size)
        .applyEuler(sheet.rotation)
        .add(sheet.position),
    update(shift: THREE.Vector3, roll: number, yaw: number) {
      sheet.position.copy(home).add(shift);
      sheet.rotation.set(0, yaw, roll);
      threads.forEach((t, i) => {
        const side = i ? 1 : -1;
        corner
          .set(side * WIDE * 0.42, TALL / 2, 0)
          .multiplyScalar(size)
          .applyEuler(sheet.rotation)
          .add(sheet.position);
        t.set(corner, top.set(home.x + side * WIDE * 0.3 * size, home.y + 11, home.z));
      });
    },
  };
}
