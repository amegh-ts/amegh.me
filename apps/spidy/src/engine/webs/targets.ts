/* picks what a web may stick to: nothing in the way, in view, and never across his own body */
import * as THREE from 'three';
import {AVE, GY, INLET, SHORE_X} from '@/engine/city/layout';
import type {Solid} from '@/engine/core/types';
import {clamp, V} from '@/engine/lib/math';
import {trace, type End} from './rays';

/** how he stands when the shot is asked for */
export interface ShotStance {
  from: THREE.Vector3;
  yaw: number;
  hanging: boolean;
  /** he clings to a web and shoots along it: he keeps his grip and only the arm on that side points there */
  fixed?: THREE.Vector3;
  /** a thing in the city he means to tap: the web goes exactly there, leaves no mark, and calls when it lands */
  mark?: {at: THREE.Vector3; hit(): void};
  /** sideways on screen, toward the click */ side: THREE.Vector3;
  /** can this point be seen, clear of the page */ sees: (p: THREE.Vector3) => boolean;
}

/* the street `trace` finds is water out past the shore and in the inlet */
const wet = ({x, y, z}: THREE.Vector3) => y < GY + 0.01 && (x < SHORE_X || (x < -AVE && z > INLET[0] && z < INLET[1]));

export function makeTargets(boxes: Solid[]) {
  const tmp = V();
  /* what a web can stick to along a ray: silk does not stick to water */
  const stick = (ray: THREE.Ray) => {
    const hit = trace(ray, boxes);
    return hit && !wet(hit.point) ? hit : null;
  };
  const clear = (a: THREE.Vector3, b: THREE.Vector3) => {
    const d = V().subVectors(b, a),
      far = d.length(),
      hit = trace(new THREE.Ray(a.clone(), d.normalize()), boxes);
    return !hit || hit.distance > far - 0.4;
  };
  /* how much a thread from a to b covers his body as seen by the camera, 0 to 1 */
  const covers = (a: THREE.Vector3, b: THREE.Vector3, body: THREE.Vector3, cam: THREE.Vector3) => {
    const to = V().subVectors(body, cam),
      size = 1.25 / to.length(),
      p = V();
    let near = 9;
    for (let k = 0; k <= 40; k++)
      near = Math.min(
        near,
        p
          .lerpVectors(a, b, (k / 40) ** 2)
          .sub(cam)
          .angleTo(to),
      );
    return clamp(1 - near / size);
  };
  /* where the bangle goes: well off the straight line, so the web really changes direction there,
     but not so far that it doubles back, and never across his own body */
  const corner = (from: THREE.Vector3, goal: THREE.Vector3, ray: THREE.Ray, {sees, side}: ShotStance) => {
    const d = V().subVectors(goal, from),
      far = d.length();
    d.normalize();
    const u = V().crossVectors(d, V(0, 1, 0));
    if (u.lengthSq() < 0.01) u.set(1, 0, 0);
    u.normalize();
    const v = V().crossVectors(u, d),
      out = Math.min(4.6, far * 0.45);
    let best: {p: THREE.Vector3; axis: THREE.Vector3} | null = null,
      least = Infinity;
    for (const [along, off] of [
      [0.72, 0.7],
      [0.88, 0.48],
      [0.6, 0.3],
      [0.5, 0],
    ])
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2,
          c = V().addScaledVector(u, Math.cos(a)).addScaledVector(v, Math.sin(a));
        const p = from
            .clone()
            .addScaledVector(d, out * along)
            .addScaledVector(c, out * off),
          there = V().subVectors(p, from),
          on = V().subVectors(goal, p),
          turn = there.angleTo(on);
        /* a bend only shows when it lies across the view, not along it */
        const seen =
          Math.abs(V().crossVectors(there.normalize(), on.normalize()).normalize().dot(ray.direction)) *
          Math.min(1, turn / 0.7);
        const cost =
          3 * covers(p, goal, from, ray.origin) +
          Math.max(0, turn - 1.3) * 2 +
          (1 - seen) * 1.2 +
          (sees(p) ? 0 : 4) +
          0.25 * (1 - there.dot(side)) +
          0.15 * (1 - c.y);
        if (cost < least && clear(from, p) && clear(p, goal)) {
          least = cost;
          best = {p, axis: V().crossVectors(d, c).normalize().addScaledVector(c, 0.75)};
        }
      }
    return best;
  };
  /* other walls for a split web, spread around the first one as seen from the bangle */
  const others = (from: THREE.Vector3, first: End, ray: THREE.Ray, {sees, from: body}: ShotStance) => {
    const right = V()
        .crossVectors(ray.direction, V(0, 1, 0))
        .normalize(),
      up = V().crossVectors(right, ray.direction),
      list = [first],
      probe = new THREE.Ray(ray.origin.clone());
    /* first the walls in plain view, then, rather than not splitting at all, any wall */
    for (const strict of [true, false])
      for (const q of [0.2, 0.13, 0.28, 0.4, 0.55])
        for (const a of [2.6, 0.5, -0.6, -2.5, 1.57]) {
          if (list.length > (strict ? 2 : 1)) break;
          probe.direction
            .copy(ray.direction)
            .addScaledVector(right, Math.cos(a) * q)
            .addScaledVector(up, Math.sin(a) * q)
            .normalize();
          const hit = stick(probe);
          if (
            !hit ||
            !clear(from, hit.point) ||
            (strict && (!sees(hit.point) || covers(from, hit.point, body, ray.origin) > 0.35))
          )
            continue;
          const way = V().subVectors(hit.point, from);
          if (list.every(e => way.angleTo(tmp.subVectors(e.point, from)) > (strict ? 0.2 : 0.1))) list.push(hit);
        }
    return list;
  };

  /* a web needs something to stick to: open sky and water fall back to the closest building around the pointer */
  const find = (ray: THREE.Ray) => {
    const first = stick(ray);
    if (first) return first;
    const side = V()
        .crossVectors(ray.direction, V(0, 1, 0))
        .normalize(),
      up = V().crossVectors(side, ray.direction),
      probe = new THREE.Ray(ray.origin.clone());
    for (let ring = 1; ring <= 14; ring++)
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2,
          q = Math.tan(ring * 0.045);
        probe.direction
          .copy(ray.direction)
          .addScaledVector(side, Math.cos(a) * q)
          .addScaledVector(up, Math.sin(a) * q)
          .normalize();
        const hit = stick(probe);
        if (hit) return hit;
      }
    return null;
  };

  return {corner, others, find};
}
