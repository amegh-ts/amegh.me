import * as THREE from 'three';
import {strand} from '@/engine/lib/props';
import {canvasTex} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {V} from '@/engine/lib/math';
import {im, mesh} from '@/engine/lib/shapes';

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
  im(new THREE.BoxGeometry(WIDE + 0.12, TALL + 0.12, 0.08), toon(0x2b2438), 0, 0, 0, sheet, 1.2);
  mesh(new THREE.PlaneGeometry(WIDE, TALL), flat(0xffffff, {map: page()}), 0, 0, 0.05, sheet);
  const threads = [strand(parent), strand(parent)],
    corner = V(),
    top = V();
  return {
    sheet,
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
