import type {Vec3} from '@/engine/lib/math';
import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';

/* soft contact shadow on the roof below him */
export function makeShade(scene: THREE.Scene) {
  const t = canvasTex(128, 128, g => {
    const r = g.createRadialGradient(64, 64, 4, 64, 64, 62);
    r.addColorStop(0, 'rgba(20,10,34,.6)');
    r.addColorStop(0.55, 'rgba(20,10,34,.26)');
    r.addColorStop(1, 'rgba(20,10,34,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
  });
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false}),
  );
  m.rotation.x = -Math.PI / 2;
  scene.add(m);
  return {
    update(c: THREE.Vector3 | null, p: Vec3, hip: number) {
      m.visible = false;
      if (!c) return;
      const h = c.y - hip - p[1],
        far = Math.hypot(c.x - p[0], c.z - p[2]);
      m.visible = h < 9 && h > -1 && far < 1.2;
      if (!m.visible) return;
      m.position.set(c.x, p[1] + 0.025, c.z);
      const k = Math.max(0, 1 - h / 9);
      m.scale.setScalar(2.5 * (0.55 + 0.45 * k));
      m.material.opacity = k;
    },
  };
}
