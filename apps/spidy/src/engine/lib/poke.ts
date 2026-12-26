/* what props that can be touched share: the shape of a movement over time, and a slightly brighter look */
import * as THREE from 'three';

/** 0, up to 1, back to 0 */
export const arc = (k: number) => Math.sin(Math.PI * k);
/** a swing that dies away: `n` half turns */
export const shake = (k: number, n = 4) => Math.sin(k * Math.PI * n) * (1 - k);
/** the part of `k` between `a` and `b`, as 0 to 1 */
export const part = (k: number, a: number, b: number) => Math.max(0, Math.min(1, (k - a) / (b - a)));

const WARM = new THREE.Color(0xffd9a0);
/** brightens every painted part under these, 0 to 1 */
export function shiner(...objects: THREE.Object3D[]) {
  const paints = new Map<THREE.MeshToonMaterial, THREE.Color>();
  for (const o of objects)
    o.traverse(child => {
      const m = (child as THREE.Mesh).material as THREE.MeshToonMaterial | undefined;
      if (m?.type === 'MeshToonMaterial' && !paints.has(m)) paints.set(m, m.emissive.clone());
    });
  return (k: number) => paints.forEach((own, m) => m.emissive.copy(own).lerp(WARM, 0.2 * k));
}

/** `body` is what a reaction moves, inside a holder that stays where it was put */
export function prop(parent: THREE.Object3D, x = 0, y = 0, z = 0) {
  const holder = new THREE.Group(),
    body = new THREE.Group();
  holder.position.set(x, y, z);
  holder.add(body);
  parent.add(holder);
  let shine: ((k: number) => void) | null = null;
  return {
    holder,
    body,
    light(k: number) {
      (shine ??= shiner(body))(k);
    },
  };
}
