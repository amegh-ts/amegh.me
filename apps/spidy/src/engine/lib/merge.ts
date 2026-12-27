/* as the original, without outlines: nothing is joined or drawn for them */
import * as THREE from 'three';
import {joined as whole, type Part} from '@/engine/lib/merge.base';

export {FINE, place, restWhileHidden, still, type Part} from '@/engine/lib/merge.base';

export function joined(parts: Part[]) {
  return whole(parts.map(p => ({...p, ink: undefined}))) as {
    body: THREE.BufferGeometry;
    inks: {width: number; geo: THREE.BufferGeometry}[];
  };
}
