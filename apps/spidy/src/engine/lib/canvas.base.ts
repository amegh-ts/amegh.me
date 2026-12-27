import * as THREE from 'three';

/* pictures drawn at start-up, no files to load */
export type Draw = (g: CanvasRenderingContext2D, w: number, h: number) => void;
export function canvasTex(w: number, h: number, draw: Draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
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
