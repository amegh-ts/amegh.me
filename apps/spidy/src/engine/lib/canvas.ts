/* pictures drawn at start-up are authored as they should look, so they are marked as sRGB */
import * as THREE from 'three';
import {canvasTex as plain, type Draw} from '@/engine/lib/canvas.base';

export type {Draw};
export function canvasTex(w: number, h: number, draw: Draw) {
  const t = plain(w, h, draw);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let gt: THREE.Texture | undefined;
export function glow(color: number, size: number, opacity = 1, parent: THREE.Object3D, x = 0, y = 0, z = 0) {
  gt ||
    (gt = canvasTex(128, 128, g => {
      const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      r.addColorStop(0, 'rgba(255,255,255,1)');
      r.addColorStop(0.3, 'rgba(255,255,255,.4)');
      r.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = r;
      g.fillRect(0, 0, 128, 128);
    }));
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: gt,
      color,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    }),
  );
  s.scale.setScalar(size);
  s.position.set(x, y, z);
  parent && parent.add(s);
  return s;
}
