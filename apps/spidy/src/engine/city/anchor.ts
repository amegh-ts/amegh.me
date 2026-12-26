import type {Leg} from '@/engine/flight/leg';
import * as THREE from 'three';
import {reduced} from '@/app/store';
import {U} from '@/engine/sky/uniforms';
import {hung, wind} from '@/engine/sky/wind';
import {AVE, LOT, type Lot} from '@/engine/city/layout';
import {toon} from '@/engine/lib/materials';
import {still} from '@/engine/lib/merge';
import {ink, mesh} from '@/engine/lib/shapes';

/** longest a flagpole can be */
const POLE = 8;
/** which side's facade a flagpole to an anchor at `x` may come from, or 0: only the near one, never across the avenue */
export function poleSide(x: number) {
  const out = AVE - Math.abs(x);
  return out >= 1 && out <= POLE ? Math.sign(x) : 0;
}

/* a flagpole off a facade, or a dock crane where there is no wall, so every thread has an anchor */
export function anchorArm(scene: THREE.Scene, leg: Leg, n: number, lots: Lot[], craneFallback: () => THREE.Group) {
  const a = leg.anchors[n],
    s = poleSide(a.x),
    l = lots.find(l => l.front && l.side === s && Math.abs(l.z - a.z) <= LOT / 2);
  /* nothing hangs over a wall run */
  if ((leg.wall && n === 0) || !l || Math.min(l.h!, l.steps ? l.steps[0] : 999) < a.y + 1) return craneFallback();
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
    /* measured from the pole it hangs on, so it swings from there */
    cloth = new THREE.BoxGeometry(w, 4.6, 0.07).translate(0, -2.3, 0),
    f = ink(mesh(cloth, toon(n ? 0x1f6f6a : 0xc8452a), X - s * (w / 2 + 1), a.y - 0.2, a.z, g), 1);
  f.name = 'flag';
  f.userData.moves = true;
  /* the wind holds it over and it swings as its drop says; only while it is drawn */
  if (!reduced) f.onBeforeRender = () => (f.rotation.x = -hung(2.3, U.uTime.value, a.z, wind.z, 0.22, 0.09));
  still(g);
  return g;
}
