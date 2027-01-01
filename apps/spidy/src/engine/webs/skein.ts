/* one web as it is seen: not a cord but a few fine threads side by side, now apart and now touching. On the way out the
   front end is frayed; where it has struck it splays into fingers that hold on */
import * as THREE from 'three';
import {smoothstep as ss, V} from '@/engine/lib/math';
import {POINTS} from './shape';
import {makeRibbon, shade, weak} from './silk';

const FINE = 3,
  FINGERS = 5,
  BITS = 7,
  /** units the fine threads stand off the middle one, and how far more at a frayed front */
  APART = 0.034,
  FRAY = 0.2,
  /** units before the end at which it parts into fingers, and how far these reach round it */
  PART = 1.1,
  REACH = 0.42;

export interface Skein {
  /** 0 to 1: how frayed the front is, and how far its fingers have opened */
  fray?: number;
  splay?: number;
  /** which way the wall it is stuck to faces. Without one they open square to the line */
  normal?: THREE.Vector3 | null;
}
const PLAIN: Skein = {};

export function makeSkein(parent: THREE.Object3D) {
  const ribbon = makeRibbon(parent, 1 + FINE + FINGERS, POINTS),
    /* the same ribbon again, wider and dark, drawn first */
    under = new THREE.Mesh(ribbon.mesh.geometry, shade),
    pts = Array.from({length: POINTS}, () => V()),
    dir = V(),
    u = V(),
    v = V(),
    fu = V(),
    fv = V(),
    root = V(),
    to = V();
  under.frustumCulled = false;
  under.renderOrder = -1;
  ribbon.mesh.add(under);
  ribbon.mesh.visible = false;

  /** two directions square to `n` */
  const square = (n: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) => {
    a.set(-n.z, 0, n.x);
    if (a.lengthSq() < 1e-3) a.set(1, 0, 0);
    a.normalize();
    b.crossVectors(n, a).normalize();
  };

  return {
    hide() {
      ribbon.mesh.visible = false;
    },
    /** through `line`, from his hand to its far end. `alpha`: how much is seen, along it */
    draw(line: readonly THREE.Vector3[], radius: number, alpha: (s: number) => number, look: Skein = PLAIN) {
      const {fray = 0, splay = 0, normal = null} = look,
        last = POINTS - 1,
        end = line[last]!,
        long = line[0]!.distanceTo(end),
        few = weak(),
        size = radius / 0.0145;
      ribbon.mesh.visible = true;
      dir.subVectors(end, line[0]!).normalize();
      square(dir, u, v);
      ribbon.strand(0, line, POINTS, radius * 0.65, alpha);
      for (let k = 0; k < FINE; k++) {
        if (long < 0.5 || (few && k)) {
          ribbon.none(1 + k);
          continue;
        }
        for (let i = 0; i < POINTS; i++) {
          const x = (i / last) * long,
            left = long - x,
            turn = k * 2.1 + x * 0.33,
            /* together in his hand and at the far end, and here and there on the way */
            off =
              APART * size * ss(0, 1.5, x) * ss(0, 1, left + fray) * (0.35 + 0.65 * Math.sin(x * 0.55 + k * 2.4) ** 2) +
              FRAY * fray * ss(2.6, 0, left) * ss(0, 3, x);
          pts[i]!.copy(line[i]!)
            .addScaledVector(u, Math.cos(turn) * off)
            .addScaledVector(v, Math.sin(turn) * off);
          /* the front ends are not all equally far out */
          if (fray && i === last) pts[i]!.addScaledVector(dir, -0.35 * k * fray);
        }
        ribbon.strand(1 + k, pts, POINTS, radius * (0.5 - 0.07 * k), alpha);
      }
      const open = splay > 0 && long > 1;
      if (open) {
        square(normal ?? dir, fu, fv);
        const x = Math.max(0, 1 - Math.min(PART, long * 0.3) / long) * last,
          i = Math.min(last - 1, Math.floor(x));
        root.lerpVectors(line[i]!, line[i + 1]!, x - i);
      }
      for (let k = 0; k < FINGERS; k++) {
        if (!open || (few && k > 2)) {
          ribbon.none(1 + FINE + k);
          continue;
        }
        const a = k * 1.257 + 0.5,
          r = REACH * (0.65 + 0.35 * Math.sin(k * 2.7 + 1)) * splay;
        to.copy(end)
          .addScaledVector(fu, Math.cos(a) * r)
          .addScaledVector(fv, Math.sin(a) * r);
        for (let i = 0; i < BITS; i++) {
          const q = i / (BITS - 1);
          /* along the line at first, then out */
          pts[i]!.lerpVectors(root, end, q)
            .addScaledVector(to, q * q)
            .addScaledVector(end, -q * q);
        }
        ribbon.strand(1 + FINE + k, pts, BITS, radius * 0.45, () => alpha(1) * 0.9);
      }
      ribbon.commit();
    },
  };
}
