import * as THREE from 'three';
import {makeBolt} from '@/engine/lib/bolt';
import {canvasTex, type Draw} from '@/engine/lib/canvas';
import {toon} from '@/engine/lib/materials';
import {ink, mesh} from '@/engine/lib/shapes';

/* shorthand for set pieces: boxes, cylinders, threads, signs */
export const NARROW = matchMedia('(max-width:820px)').matches;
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
) => ink(mesh(new THREE.BoxGeometry(w, h, d), typeof c === 'number' ? toon(c) : c, x, y, z, p), width);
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
) => ink(mesh(new THREE.CylinderGeometry(r0, r1, h, n), typeof c === 'number' ? toon(c) : c, x, y, z, p), 1.4);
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
