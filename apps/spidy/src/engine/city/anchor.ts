import type {Leg} from '@/engine/flight/leg';
import * as THREE from 'three';
import {AVE, LOT, type Lot} from '@/engine/city/layout';
import {toon} from '@/engine/lib/materials';
import {ink, mesh} from '@/engine/lib/shapes';

/* a flagpole off a facade, or a dock crane where there is no wall, so every thread has an anchor */
export function anchorArm(scene: THREE.Scene, leg: Leg, n: number, lots: Lot[], craneFallback: () => THREE.Group) {
  const a = leg.anchors[n],
    s = Math.sign(leg.left.x * leg.sides[n]) || 1;
  const l = lots.find(l => l.front && l.side === s && Math.abs(l.z - a.z) <= LOT / 2);
  if (!l || Math.min(l.h!, l.steps ? l.steps[0] : 999) < a.y + 1) return craneFallback();
  const g = new THREE.Group();
  scene.add(g);
  const X = s * AVE,
    len = Math.abs(X - a.x) + 0.4;
  const p = ink(
    mesh(new THREE.CylinderGeometry(0.13, 0.2, len, 8), toon(0xe2b04a), (X + a.x) / 2, a.y + 0.1, a.z, g),
    1,
  );
  p.rotation.z = (s * Math.PI) / 2;
  ink(mesh(new THREE.SphereGeometry(0.32, 12, 8), toon(0xffcf5a), a.x, a.y + 0.1, a.z, g), 1);
  ink(mesh(new THREE.BoxGeometry(0.5, 1.6, 1.6), toon(0x4a4050), X - s * 0.2, a.y, a.z, g), 1);
  const w = Math.min(3.2, len * 0.45),
    f = ink(
      mesh(new THREE.BoxGeometry(w, 4.6, 0.07), toon(n ? 0x1f6f6a : 0xc8452a), X - s * (w / 2 + 1), a.y - 2.5, a.z, g),
      1,
    );
  f.name = 'flag';
  return g;
}
