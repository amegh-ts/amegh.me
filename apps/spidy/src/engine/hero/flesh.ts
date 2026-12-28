import * as THREE from 'three';
import type {Kit} from '@/engine/hero/suit';
import {smoothstep} from '@/engine/lib/math';

/* What his skin does over his joints, on top of what his bones do with it: the shoulder muscle that bunches when an arm
   goes up, the armpit and side that stretch, the biceps and the point of the elbow. hero-build/arms.py lays his body out
   afresh in each of these poses and writes down how far off the bones alone are */
export const SHAPES = ['side', 'front', 'up', 'bend'] as const;
export type Flesh = {
  /** which points move, and by how much in each shape, then how the skin faces there */
  at: number;
  n: number;
  scale: number[];
  move: number;
  turn: number;
};

const DEG = Math.PI / 180;
/** how much of each shape an arm shows. `to`: where the upper arm points, seen from the chest, x away from the body.
    `fold`: how far the elbow is bent, radians */
export function shown(to: {x: number; y: number; z: number}, fold: number, out: number[]) {
  const raised = Math.acos(Math.max(-1, Math.min(1, -to.y))),
    up = smoothstep(95 * DEG, 162 * DEG, raised),
    level = smoothstep(4 * DEG, 88 * DEG, raised) * (1 - up),
    front = smoothstep(12 * DEG, 78 * DEG, Math.atan2(to.z, Math.max(0.05, to.x))),
    /* an arm laid across the chest takes the shoulder with it and rounds it off again */
    over = smoothstep(-0.05, 0.4, -to.x);
  out[0] = level * (1 - front);
  out[1] = level * front * (1 - 0.75 * over);
  out[2] = up;
  out[3] = smoothstep(12 * DEG, 112 * DEG, fold);
  return out;
}

/** gives a part its shapes, one set for each arm. Returns false when it has none */
export function fleshed(kit: Kit, part: {n: number; flesh?: Flesh}, g: THREE.BufferGeometry) {
  const f = part.flesh;
  if (!f) return false;
  const index = new Uint16Array(kit.data, kit.base + f.at, f.n),
    move = new Int8Array(kit.data, kit.base + f.move, f.n * 3 * SHAPES.length),
    turn = new Int8Array(kit.data, kit.base + f.turn, f.n * 3 * SHAPES.length),
    x = g.attributes.position!,
    sets = {position: [] as THREE.BufferAttribute[], normal: [] as THREE.BufferAttribute[]};
  for (const side of [1, -1])
    SHAPES.forEach((_, k) => {
      const p = new Float32Array(part.n * 3),
        q = new Float32Array(part.n * 3);
      for (let i = 0; i < f.n; i++) {
        const v = index[i]!;
        if (x.getX(v) * side <= 0) continue;
        for (let j = 0; j < 3; j++) {
          const from = (k * f.n + i) * 3 + j;
          p[v * 3 + j] = (move[from]! / 127) * f.scale[k]!;
          q[v * 3 + j] = (turn[from]! / 127) * 2;
        }
      }
      sets.position.push(new THREE.BufferAttribute(p, 3));
      sets.normal.push(new THREE.BufferAttribute(q, 3));
    });
  g.morphAttributes.position = sets.position;
  g.morphAttributes.normal = sets.normal;
  g.morphTargetsRelative = true;
  return true;
}
