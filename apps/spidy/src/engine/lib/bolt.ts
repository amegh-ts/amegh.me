/* the bolt as in the original, but one drawn in web white is silk, like every other web: a strand that keeps a light
   belly. Any other colour is lightning and stays as it was */
import * as THREE from 'three/webgpu';
import {makeBolt as original, type Bolt} from '@/engine/lib/bolt.base';
import {makeStrand, RADIUS} from '@/engine/webs/silk';

export type {Bolt};

const WEBS = [0xffffff, 0xfff5e1, 0xfff6dc, 0xf2efe6];

export function makeBolt(parent: THREE.Object3D, color: number, n = 18, width = 0.12): Bolt {
  const bolt = original(parent, color, n, width);
  if (!WEBS.includes(color)) return bolt;
  const pts = Array.from({length: 21}, () => new THREE.Vector3()),
    strand = makeStrand(bolt);
  /* the original mesh is only the handle: what is drawn hangs under it, so hiding it hides the silk */
  (bolt.material as THREE.Material).visible = false;
  bolt.set = (a, b, _jag = 0, _seed = 1, w = width) => {
    const long = a.distanceTo(b),
      /* slack nowhere: only the weight of it */
      belly = Math.min(0.25, long * 0.012);
    for (let i = 0; i < pts.length; i++) {
      const f = i / (pts.length - 1);
      pts[i]!.lerpVectors(a, b, f).y -= belly * 4 * f * (1 - f);
    }
    strand.draw(pts, w > 0.06 ? w * 0.36 : Math.min(w * 0.45, RADIUS * 1.4), 1, long > 2);
  };
  return bolt;
}
