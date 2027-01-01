/* a strip of sand just off the jetty, for what has to stand on land at the bay. In the stop's own frame the jetty is at
 * y 0 and the sea 2.4 below it */
import * as THREE from 'three';
import {makeRandom} from '@/engine/lib/random';
import type {Stage, Zone} from './stage';

export const SEA = -2.4,
  SAND_TOP = -1.95;

/** a low spit of sand, `rx` by `rz` units from its middle, in a stop's own frame: wind-blown and trodden on top,
 * running out flat, dark where the water has just been */
export function sandbank(stage: Stage, key: Zone, frame: THREE.Matrix4, x: number, z: number, rx: number, rz: number) {
  const rnd = makeRandom(Math.round(x * 13 + z * 7) + 400),
    round = stage.mobile ? 48 : 96,
    rings = stage.mobile ? 14 : 26,
    turns = Array.from({length: 5}, (_, k) => [rnd(0.02, 0.09) / (1 + k * 0.4), rnd(6.28)]),
    shore = (a: number) => turns.reduce((s, [w, p], k) => s + w * Math.sin(a * (k + 2) + p), 1),
    geo = new THREE.PlaneGeometry(1, 1, round, rings),
    p = geo.attributes.position,
    dry = new THREE.Color(0xdcbf8c),
    pale = new THREE.Color(0xe8d0a2),
    wet = new THREE.Color(0x8a6c48),
    color = new Float32Array(p.count * 3),
    surf = new Float32Array(p.count * 3),
    c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const a = (p.getX(i) + 0.5) * Math.PI * 2,
      f = (0.5 - p.getY(i)) * 1.5,
      far = f * shore(a),
      px = x + Math.cos(a) * rx * far,
      pz = z + Math.sin(a) * rz * far,
      /* level where things stand, then a long slope under the water */
      slope = THREE.MathUtils.smoothstep(f, 0.8, 1.5),
      ripple =
        Math.sin(px * 5.1 + Math.sin(pz * 2.3) * 1.4) * 0.016 + Math.sin(px * 13 + pz * 17) * Math.sin(pz * 11) * 0.02,
      y = SAND_TOP + 0.03 - Math.pow(slope, 1.25) * 1.15 + ripple * (1 - slope);
    p.setXYZ(i, px, y, pz);
    const damp = THREE.MathUtils.smoothstep(SEA + 0.2 - y, 0, 0.18);
    c.copy(dry)
      .lerp(pale, 0.5 + ripple * 14)
      .lerp(wet, damp)
      .toArray(color, i * 3);
    surf.set([0.95 - 0.6 * damp, 0, 0], i * 3);
  }
  geo.computeVertexNormals();
  /* the seam where the ring closes */
  const n = geo.attributes.normal;
  for (let r = 0; r <= rings; r++) {
    const i = r * (round + 1);
    n.setXYZ(i + round, n.getX(i), n.getY(i), n.getZ(i));
  }
  geo.deleteAttribute('uv');
  geo.setAttribute('color', new THREE.BufferAttribute(color, 3));
  geo.setAttribute('aSurf', new THREE.BufferAttribute(surf, 3));
  stage.fine(key, geo.toNonIndexed(), frame);
}
