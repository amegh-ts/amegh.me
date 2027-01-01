/* a soft dark plum veil just behind the web: the street stays in sight but stops competing with what hangs before it.
   Its strength is in the ring where the things are, and it is gone well before its edge */
import * as THREE from 'three/webgpu';
import {float, length, smoothstep, uniform, uv} from 'three/tsl';
import {HUB} from './web';

export function makeVeil(parent: THREE.Object3D) {
  const shown = uniform(0),
    paint = new THREE.MeshBasicNodeMaterial({color: 0x1d0e30, transparent: true, depthWrite: false, fog: false});
  const r = length(uv().sub(0.5).mul(2)),
    /* lighter behind him, strongest where the things hang */
    ring = smoothstep(0.05, 0.42, r).mul(0.1).add(0.8);
  paint.opacityNode = float(1)
    .sub(smoothstep(0.46, 1, r))
    .mul(ring)
    .mul(shown);
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), paint);
  veil.position.copy(HUB).z -= 0.45;
  parent.add(veil);
  return {
    /** to the reach of the web in this window */
    fit: (x: number, y: number) => veil.scale.set(x * 4.1, y * 3.8, 1),
    fade: (k: number) => void (shown.value = k),
    dispose() {
      veil.geometry.dispose();
      paint.dispose();
    },
  };
}
