/* where on a surface the strands of a web that bursts on it go: irregular arms, cross threads and a knot. Nothing is
   laid past an edge: an arm that runs off a face bends round it on to the next, or stops at the edge */
import * as THREE from 'three';
import type {Solid} from '@/engine/core/types';
import {V} from '@/engine/lib/math';
import {rnd} from '@/engine/lib/random';
import {trace} from '@/engine/webs/rays';

export const ARMS = 11,
  KNOT = 14,
  P = 9,
  LIFT = 0.07,
  /* on a wall: built fronts stand a quarter of a unit proud of their box, and their sills a little more */
  PROUD = 0.34,
  THIN = 0.013;
export const pts = () => Array.from({length: P}, () => V());

export interface Strand {
  /** along the surface, from the hit to where it holds */ way: THREE.Vector3[];
  radius: number;
  /** when it starts and how long it takes to get there */ from: number;
  takes: number;
  /** how far its middle may sag, and give with age */ sag: number;
}

/** how far off its box a hit must lie: clear of the built front where there is one (a facing wall of a house near the
    avenue, near enough to be built), else close on the face. `built`: how far off fronts are built at this level */
export function standOff(p: THREE.Vector3, n: THREE.Vector3, boxes: Solid[], far: number, built: number) {
  if (Math.abs(n.y) > 0.5 || far > built) return LIFT;
  const house = boxes.find(
    b =>
      /* a house has its seed and style; a stop's own solids do not */
      b.length > 6 &&
      Math.abs(Math.abs(n.x ? p.x - b[0]! : p.z - b[1]!) - (n.x ? b[2]! : b[3]!) / 2) < 0.05 &&
      Math.abs(n.x ? p.z - b[1]! : p.x - b[0]!) <= (n.x ? b[3]! : b[2]!) / 2 + 0.05 &&
      p.y >= b[4]! &&
      p.y <= b[5]!,
  );
  if (!house) return LIFT;
  const x = house[0]!,
    faces = n.x ? Math.sign(n.x) === -Math.sign(x) && Math.abs(x) <= 70 : Math.abs(x) <= (n.z > 0 ? 70 : 34);
  return faces && house[1]! > -930 ? PROUD : LIFT;
}

/** where on the surface the strands of a hit at `p` go. Pure: the boxes are all it knows of the world */
export function burst(p: THREE.Vector3, n: THREE.Vector3, reach: number, boxes: Solid[], far = 0, built = 150) {
  const u = V()
      .crossVectors(n, Math.abs(n.y) > 0.9 ? V(1, 0, 0) : V(0, 1, 0))
      .normalize(),
    v = V().crossVectors(n, u).normalize(),
    ray = new THREE.Ray(),
    back = n.clone().negate(),
    lift = standOff(p, n, boxes, far, built),
    near = boxes.filter(
      ([x, z, w, d]) => Math.abs(x! - p.x) - w! / 2 < reach + 1 && Math.abs(z! - p.z) - d! / 2 < reach + 1,
    );
  const at = (dir: THREE.Vector3, r: number) => V().copy(p).addScaledVector(dir, r);
  /* is there surface under this spot of the face */
  const on = (q: THREE.Vector3) => {
    ray.origin.copy(q).addScaledVector(n, 0.4);
    ray.direction.copy(back);
    const hit = trace(ray, near, 0.9);
    return !!hit && Math.abs(hit.distance - 0.4) < 0.15;
  };
  /** the way of a strand: straight on the face, and round the edge where the face ends */
  const lay = (dir: THREE.Vector3, r: number) => {
    let edge = r;
    for (let i = 1; i <= 8; i++)
      if (!on(at(dir, (r * i) / 8))) {
        let lo = (r * (i - 1)) / 8,
          hi = (r * i) / 8;
        for (let k = 0; k < 6; k++) {
          const mid = (lo + hi) / 2;
          if (on(at(dir, mid))) lo = mid;
          else hi = mid;
        }
        edge = lo;
        break;
      }
    const corner = at(dir, edge).addScaledVector(n, lift);
    /* over the edge: what is left of it goes down the side face, if there is one */
    let turn: THREE.Vector3 | null = null;
    const left = r - edge;
    if (left > 0.15) {
      const q = at(dir, edge).addScaledVector(n, -Math.min(left, 0.8));
      ray.origin.copy(q).addScaledVector(dir, 0.3);
      ray.direction.copy(dir).negate();
      const hit = trace(ray, near, 0.6);
      if (hit) turn = hit.point.addScaledVector(dir, lift);
    }
    const out = pts(),
      end = at(dir, edge);
    for (let i = 0; i < P; i++) {
      const f = i / (P - 1),
        q = out[i]!;
      if (!turn) q.lerpVectors(p, end, f).addScaledVector(n, lift);
      else {
        const d = f * (edge + corner.distanceTo(turn));
        /* a hit on the very edge has no stretch of face at all, only what goes down the side */
        if (edge > 0 && d <= edge) q.lerpVectors(p, end, d / edge).addScaledVector(n, lift);
        else q.lerpVectors(corner, turn, (d - edge) / (corner.distanceTo(turn) || 1));
      }
    }
    return out;
  };

  const arms = 7 + Math.floor(rnd(ARMS - 6)),
    main: Strand[] = [],
    lean = rnd(7),
    thick = Math.min(0.03, Math.max(THIN, far * 0.0005));
  for (let i = 0; i < arms; i++) {
    const a = ((i + (rnd(1) - 0.5) * 0.9) / arms) * Math.PI * 2 + lean,
      r = reach * (0.45 + rnd(0.75)),
      dir = V().addScaledVector(u, Math.cos(a)).addScaledVector(v, Math.sin(a)),
      way = lay(dir, r);
    main.push({way, radius: thick * (0.7 + rnd(0.6)), from: rnd(0.015), takes: 0.055 + rnd(0.065), sag: rnd(0.06)});
  }
  /* threads across, from one arm to the next, hanging a little */
  const cross: Strand[] = [];
  for (let i = 0; i < arms && cross.length < ARMS; i++) {
    if (rnd(1) < 0.3) continue;
    const s = main[i]!.way[2 + Math.floor(rnd(4))]!,
      e = main[(i + 1) % arms]!.way[2 + Math.floor(rnd(4))]!,
      way = pts();
    let ok = true;
    for (let k = 0; k < P; k++) {
      const f = k / (P - 1),
        q = way[k]!.lerpVectors(s, e, f);
      /* sags toward the ground on a wall, toward the hit on a roof */
      if (Math.abs(n.y) < 0.5) q.y -= s.distanceTo(e) * 0.14 * 4 * f * (1 - f);
      else q.lerp(p, 0.16 * 4 * f * (1 - f));
      if (!on(V().copy(q).addScaledVector(n, -lift))) ok = false;
    }
    if (ok) cross.push({way, radius: thick * 0.45, from: 0.08, takes: 0.07, sag: rnd(0.09)});
  }
  /* the knot: a soft tangle of fine loops */
  const knot: Strand[] = [],
    size = Math.min(0.42, reach * 0.2);
  for (let i = 0; i < KNOT; i++) {
    const way = pts(),
      a = rnd(7),
      wide = size * (0.35 + rnd(0.65)),
      curl = wide * (0.3 + rnd(0.5)),
      off = (rnd(1) - 0.5) * size;
    let ok = true;
    for (let k = 0; k < P; k++) {
      const f = k / (P - 1) - 0.5,
        x = f * 1.6 * wide + Math.sin(f * 3.5 + a) * curl * 0.6,
        y = off + Math.cos(f * 4 + i) * curl,
        q = way[k]!.copy(p)
          .addScaledVector(u, Math.cos(a) * x - Math.sin(a) * y)
          .addScaledVector(v, Math.sin(a) * x + Math.cos(a) * y);
      if (!on(q)) ok = false;
      q.addScaledVector(n, lift + 0.02 + 0.06 * Math.cos(f * 3) * rnd(1));
    }
    if (ok) knot.push({way, radius: thick * (0.35 + rnd(0.3)), from: 0, takes: 0.05, sag: 0});
  }
  return [...main, ...cross, ...knot];
}
