import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';

/* spider-sense: the tingle around his head */
const INK = '#0d0b1a',
  WHITE = '#fffaf0';

/* wavy lines fanned over the head, drawn three times so they shiver */
const tingleTex = (seed: number) =>
  canvasTex(512, 512, g => {
    g.translate(256, 256);
    g.lineCap = g.lineJoin = 'round';
    for (const [color, width] of [
      [INK, 19],
      [WHITE, 9],
    ] as const)
      for (let i = 0; i < 9; i++) {
        const a = ((-196 + i * 26.5) * Math.PI) / 180,
          long = i % 2 ? 218 : 248,
          start = 128;
        g.strokeStyle = color === WHITE && i % 2 ? '#ff5c52' : color;
        g.lineWidth = width;
        g.beginPath();
        for (let q = 0; q <= 26; q++) {
          const f = q / 26,
            r = start + (long - start) * f,
            side = Math.sin(f * 13 + seed * 2.1 + i) * 11 * (1 - f * 0.3);
          g.lineTo(Math.cos(a) * r - Math.sin(a) * side, Math.sin(a) * r + Math.cos(a) * side);
        }
        g.stroke();
      }
  });
export function makeTingle(scene: THREE.Scene) {
  const maps = [0, 1, 2].map(tingleTex),
    m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({map: maps[0], transparent: true, depthWrite: false, fog: false}),
    );
  m.visible = false;
  m.renderOrder = 3;
  scene.add(m);
  const away = new THREE.Vector3();
  return (amount: number, head: THREE.Vector3, turn: number, time: number, camera: THREE.Camera) => {
    m.visible = amount > 0.01;
    if (!m.visible) return;
    m.material.map = maps[Math.floor(time * 11) % 3];
    m.material.opacity = Math.min(1, amount * 1.6);
    m.quaternion.copy(camera.quaternion);
    m.rotateZ(turn);
    m.position.copy(head).addScaledVector(away.subVectors(head, camera.position).normalize(), 0.3);
    m.scale.setScalar(1.25 * (0.75 + 0.25 * amount) * (1 + 0.035 * Math.sin(time * 26)));
  };
}
