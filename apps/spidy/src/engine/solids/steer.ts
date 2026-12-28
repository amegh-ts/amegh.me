/* Bends an arm's curve round what it would pass through. The pose says where the arm should go; what is in the way
   pushes its two middle control points, and where only the end is in it, the end. What was added is kept and slowly let
   go, so the arm stays on the side it took and nothing shivers */
import * as THREE from 'three';
import {distance, near, shown, type Shape} from './shapes';

/** places along the arm that are looked at, and rounds of pushing */
const SAMPLES = 24,
  ROUNDS = 10,
  /** how fast a push is let go, a second */ LET = 2.5,
  /** the most that is ever added */ MOST = 3;

export function makeSteer() {
  const d1 = new THREE.Vector3(),
    d2 = new THREE.Vector3(),
    end = new THREE.Vector3(),
    at = new THREE.Vector3(),
    out = new THREE.Vector3();

  return {
    /** `curve` as the pose wants it, changed in place. `thick(t)`: the arm's radius there. The claw is a ball of radius
        `claw` a little way past the end, along `into`, and minds only what wants real room (him). The shapes are
        settled already, in the curve's space. dt 0: from nothing, at once */
    apply(
      curve: THREE.CubicBezierCurve3,
      thick: (t: number) => number,
      into: THREE.Vector3,
      claw: number,
      lists: readonly (readonly Shape[])[],
      dt: number,
    ) {
      const keep = dt > 0 ? Math.exp(-dt * LET) : 0;
      d1.multiplyScalar(keep);
      d2.multiplyScalar(keep);
      end.multiplyScalar(keep);
      const {v0, v1, v2, v3} = curve;
      for (let round = 0; round < ROUNDS; round++) {
        let hit = false;
        for (let i = 3; i <= SAMPLES + 2; i++) {
          /* past the arm's end come two places in the claw */
          const past = Math.max(0, i - SAMPLES),
            t = Math.min(1, i / SAMPLES),
            r = past ? claw : thick(t),
            k = 1 - t,
            b1 = 3 * k * k * t,
            b2 = 3 * k * t * t,
            b3 = t * t * t;
          for (const list of lists)
            for (let j = 0; j < list.length; j++) {
              const s = list[j]!;
              if (past ? s.room < 0.05 : t > s.upto || t < s.from) continue;
              at.set(0, 0, 0)
                .addScaledVector(v0, k * k * k)
                .addScaledVector(v1, b1)
                .addScaledVector(v2, b2)
                .addScaledVector(v3, b3)
                .addScaledVector(d1, b1)
                .addScaledVector(d2, b2)
                .addScaledVector(end, b2 + b3)
                .addScaledVector(into, past * claw);
              const want = r + s.room;
              if (!near(s, at.x, at.y, at.z, want) || !shown(s)) continue;
              const need = want - distance(s, at.x, at.y, at.z, out);
              if (need <= 0.002) continue;
              hit = true;
              if (t > 0.82) end.addScaledVector(out, (need * 0.8) / (b2 + b3));
              else {
                const share = (need * 0.8) / (b1 * b1 + b2 * b2);
                d1.addScaledVector(out, share * b1);
                d2.addScaledVector(out, share * b2);
              }
            }
        }
        d1.clampLength(0, MOST);
        d2.clampLength(0, MOST);
        end.clampLength(0, MOST);
        if (!hit) break;
      }
      v1.add(d1);
      v2.add(d2).add(end);
      v3.add(end);
    },
  };
}
