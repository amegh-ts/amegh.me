import * as THREE from 'three';
import {PAL, flat} from '@/engine/lib/materials';
import {V} from '@/engine/lib/math';
import {mesh} from '@/engine/lib/shapes';

/* web threads */
/* how much the lens magnifies, so far threads keep their drawn width in close-ups */
export const lens = {value: 1};

/* view-facing ribbon with an ink edge, used for thread lines */
export function makeLine(scene: THREE.Scene, color = 0xfff6dc) {
  const N = 24,
    mk = (c: number, o: number) => {
      const g = new THREE.BufferGeometry(),
        p = new Float32Array((N + 1) * 6),
        ix: number[] = [];
      for (let i = 0; i < N; i++) {
        const a = i * 2;
        ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3));
      g.setIndex(ix);
      const m = mesh(g, flat(c, {side: THREE.DoubleSide}), 0, 0, 0, scene);
      m.frustumCulled = false;
      m.visible = false;
      m.renderOrder = o;
      return {g, p, m};
    };
  const edge = mk(PAL.ink, 1),
    core = mk(color, 2),
    pts = Array.from({length: N + 1}, () => V()),
    t = V(),
    s = V(),
    e = V();
  return {
    hide() {
      edge.m.visible = core.m.visible = false;
    },
    set(
      a: THREE.Vector3,
      b: THREE.Vector3,
      cam: THREE.Vector3,
      {sag = 0, wave = 0, width = 0.05, phase = 0, fade = 1, edging = 1} = {},
    ) {
      edge.m.visible = core.m.visible = true;
      s.subVectors(b, a).cross(V(0, 1, 0));
      if (s.lengthSq() < 1e-4) s.set(1, 0, 0);
      s.normalize();
      pts.forEach((p, i) => {
        const f = i / N,
          bow = Math.sin(f * Math.PI);
        p.lerpVectors(a, b, f);
        p.y -= sag * bow;
        if (wave) p.addScaledVector(s, Math.sin(f * 19 - phase) * wave * bow);
      });
      for (let i = 0; i <= N; i++) {
        t.subVectors(pts[Math.min(N, i + 1)], pts[Math.max(0, i - 1)]);
        e.subVectors(cam, pts[i]);
        const d = e.length();
        e.divideScalar(d);
        const x = V().crossVectors(t, e).normalize(),
          thin = i || edging < 1 ? 1 : 0.35,
          w = Math.max(width * 0.5, d * 0.0012 * lens.value * fade) * thin;
        const q = pts[i];
        for (const [r, k, z] of [
          [edge, w + d * 0.0022 * lens.value * fade * thin * edging, -0.03],
          [core, w, 0],
        ] as const) {
          r.p.set(
            [
              q.x + x.x * k + e.x * z,
              q.y + x.y * k + e.y * z,
              q.z + x.z * k + e.z * z,
              q.x - x.x * k + e.x * z,
              q.y - x.y * k + e.y * z,
              q.z - x.z * k + e.z * z,
            ],
            i * 6,
          );
        }
      }
      edge.g.attributes.position.needsUpdate = core.g.attributes.position.needsUpdate = true;
    },
  };
}
