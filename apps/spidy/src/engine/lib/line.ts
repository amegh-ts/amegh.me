/* web threads held or thrown by somebody else's code (the yo-yo, the cover maker): a line between two points, or a smooth
   one through several, drawn as silk */
import * as THREE from 'three/webgpu';
import {V} from '@/engine/lib/math';
import {smooth} from '@/engine/webs/loose';
import {makeStrand, RADIUS} from '@/engine/webs/silk';

/* how much the lens magnifies. The silk reads that off the camera itself; kept for those who set it */
export const lens = {value: 1};

/** how near him, in world units at his distance, a loose line starts to go out */
const CLEAR = 1.3,
  N = 24;
const PLAIN = {} as const;

export function makeLine(scene: THREE.Scene, _color = 0xfff6dc, thin = false) {
  const strand = makeStrand(scene),
    pts = Array.from({length: N + 1}, () => V()),
    side = V();

  return {
    hide: () => strand.hide(),
    set(
      a: THREE.Vector3,
      b: THREE.Vector3,
      _cam: THREE.Vector3,
      look: {sag?: number; wave?: number; width?: number; phase?: number; fade?: number; edging?: number} = PLAIN,
    ) {
      const {sag = 0, wave = 0, width = 0.05, phase = 0, fade = 1} = look;
      side.subVectors(b, a).cross(THREE.Object3D.DEFAULT_UP).normalize();
      for (let i = 0; i <= N; i++) {
        const p = pts[i]!,
          f = i / N,
          bow = Math.sin(f * Math.PI);
        p.lerpVectors(a, b, f);
        p.y -= sag * bow;
        if (wave) p.addScaledVector(side, Math.sin(f * 19 - phase) * wave * bow);
      }
      strand.draw(pts, Math.min(RADIUS, width * 0.25), fade, width > 0.04);
    },
    path(
      points: THREE.Vector3[],
      count: number,
      _cam: THREE.Vector3,
      {width = 0.05, alpha = 1, behind = null as THREE.Vector3 | null} = {},
    ) {
      smooth(points, count, pts);
      const clear = (s: number) => {
        if (!behind) return thin ? alpha : 1;
        const d = pts[Math.round(s * N)]!.distanceTo(behind);
        return Math.max(0, Math.min(1, (d - CLEAR) / CLEAR)) * (thin ? alpha : 1);
      };
      strand.draw(pts, Math.min(RADIUS, width * 0.3), clear, false);
    },
  };
}
