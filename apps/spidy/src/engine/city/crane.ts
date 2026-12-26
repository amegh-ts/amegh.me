import type {Leg} from '@/engine/flight/leg';
import * as THREE from 'three';
import {toon} from '@/engine/lib/materials';
import {joined, place, still, type Part} from '@/engine/lib/merge';

/** how far the mast stands from the anchor */
const X = 9;
const STEEL = 0xb8202c,
  CAB = 0x1b1820;

/* cranes of one height are the same crane: built once, shared */
const shapes = new Map<number, ReturnType<typeof joined>>();
let paint: THREE.Material | null = null;

/** the whole crane, joined: it has no moving part */
function shape(H: number) {
  let made = shapes.get(H);
  if (made) return made;
  const parts: Part[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: number, ink = 1.4, tip = 0) =>
    parts.push({
      geo: new THREE.BoxGeometry(w, h, d).rotateZ(tip).translate(x, y, z),
      color,
      ink,
    });
  for (const x of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) box(0.16, H + 3, 0.16, X + x, H / 2 - 1, z, STEEL, 1);
  for (let y = 1.5; y < H; y += 2.2) {
    box(1.1, 0.1, 0.1, X, y, 0.5, STEEL, 0.7);
    box(0.08, 2.3, 0.08, X, y + 1.1, 0.5, STEEL, 0.7, ((y / 2.2) | 0) % 2 ? 0.45 : -0.45);
  }
  box(X + 5, 0.18, 0.18, X / 2 + 1.5, H, -0.35, STEEL, 1);
  box(X + 5, 0.18, 0.18, X / 2 + 1.5, H, 0.35, STEEL, 1);
  box(X + 3, 0.14, 0.14, X / 2 + 1, H + 1.1, 0, STEEL, 1);
  for (let x = 0; x < X + 3; x += 1.5) box(0.07, 1.5, 0.07, x, H + 0.55, 0, STEEL, 0.6, (x / 1.5) % 2 ? 0.75 : -0.75);
  box(1.5, 1.3, 1.3, X, H - 0.8, 0, CAB);
  box(1.4, 1.2, 1.2, X + 3.8, H - 0.5, 0, 0x56607c);
  box(0.5, 0.6, 0.9, 0, H - 0.45, 0, CAB);
  parts.push({geo: new THREE.TorusGeometry(0.24, 0.07, 8, 18).translate(0, H - 0.9, 0), color: 0xc8202c, ink: 1});
  shapes.set(H, (made = joined(parts)));
  return made;
}

/* cranes that carry the swing anchors, so every thread is tied to something */
export function crane(scene: THREE.Scene, leg: Leg, n: number) {
  const g = new THREE.Group(),
    an = leg.anchors[n],
    /* a wall run takes the place of the first swing, so that crane holds no line: its mast stands on the other side,
       out of the camera's way */
    s = leg.wall && n === 0 ? -leg.sides[n] : leg.sides[n];
  scene.add(g);
  g.position.set(an.x, 0, an.z);
  g.rotation.y = Math.atan2(-leg.left.z * s, leg.left.x * s);
  paint ||= toon(0xffffff, {vertexColors: true});
  place(g, shape(an.y + 0.9), paint, true);
  still(g);
  return g;
}
