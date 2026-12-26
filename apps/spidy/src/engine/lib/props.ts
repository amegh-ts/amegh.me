import * as THREE from 'three';
import {makeBolt} from '@/engine/lib/bolt';
import {canvasTex, type Draw} from '@/engine/lib/canvas';
import {toon} from '@/engine/lib/materials';
import {FINE} from '@/engine/lib/merge';
import {ink, mesh} from '@/engine/lib/shapes';

/* shorthand for set pieces: boxes, cylinders, threads, signs */
export const NARROW = matchMedia('(max-width:820px)').matches;
/* parts of one size share one shape; nobody reshapes a box or a cylinder once it is made */
const shapes = new Map<string, THREE.BufferGeometry>();
function shared(key: string, make: () => THREE.BufferGeometry) {
  let g = shapes.get(key);
  if (!g) shapes.set(key, (g = make()));
  return g;
}
/** under this size a weak machine leaves the outline out */
const SMALL = 0.6;
function outlined(m: THREE.Mesh, size: number, width: number) {
  ink(m, width);
  if (size < SMALL) m.children[m.children.length - 1].layers.set(FINE);
  return m;
}
export const box = (
  w: number,
  h: number,
  d: number,
  c: number | THREE.Material,
  x: number,
  y: number,
  z: number,
  p: THREE.Object3D,
  width = 1.4,
) =>
  outlined(
    mesh(
      shared(`b ${w} ${h} ${d}`, () => new THREE.BoxGeometry(w, h, d)),
      typeof c === 'number' ? toon(c) : c,
      x,
      y,
      z,
      p,
    ),
    Math.max(w, h, d),
    width,
  );
export const cyl = (
  r0: number,
  r1: number,
  h: number,
  c: number | THREE.Material,
  x: number,
  y: number,
  z: number,
  p: THREE.Object3D,
  n = 16,
) =>
  outlined(
    mesh(
      shared(`c ${r0} ${r1} ${h} ${n}`, () => new THREE.CylinderGeometry(r0, r1, h, n)),
      typeof c === 'number' ? toon(c) : c,
      x,
      y,
      z,
      p,
    ),
    Math.max(r0 * 2, r1 * 2, h),
    1.4,
  );
/* taut thread between two points, with a light natural sag */
export const strand = (g: THREE.Object3D, c = 0xfff5e1, n = 18, w = 0.03) => {
  const m = makeBolt(g, c, n, w),
    set = m.set;
  m.set = (a, b) => set(a, b, 0, 1);
  return m;
};
export function card(w: number, h: number, draw: Draw, px = 256) {
  const t = canvasTex(px, Math.round((px * h) / w), draw);
  return new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({map: t, transparent: true, side: THREE.DoubleSide}),
  );
}
export const label = (text: string, w: number, bg = '#fff5e1', fg = '#0d0b1a') =>
  card(
    w,
    w * 0.3,
    (g: CanvasRenderingContext2D, W: number, H: number) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, W, H);
      g.strokeStyle = '#0d0b1a';
      g.lineWidth = 16;
      g.strokeRect(0, 0, W, H);
      g.fillStyle = fg;
      g.font = `${H * 0.66}px Bangers, Impact, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, W / 2, H * 0.55, W * 0.9);
    },
    512,
  );
