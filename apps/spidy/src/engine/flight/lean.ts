import * as THREE from 'three';
import {V} from '@/engine/lib/math';

const way = V(),
  left = V();
/** lean along the travel and toward the anchor, in radians */
export function lean(from: THREE.Vector3, to: THREE.Vector3, heading: THREE.Vector3): [number, number] {
  way.subVectors(to, from);
  left.set(heading.z, 0, -heading.x);
  return [Math.atan2(way.dot(heading), way.y) * 0.92, Math.atan2(way.dot(left), way.y) * 0.9];
}
