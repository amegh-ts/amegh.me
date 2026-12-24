/* takes a picture of a villain with the hero's own camera and printer: cel shading, ink, light from behind */
import * as THREE from 'three';
import {inkK, NIGHT_RIM} from '@/engine/lib/materials';
import {rad} from '@/engine/lib/math';
import {shaded} from '@/engine/lib/shapes';
import {makePumpkin} from '@/engine/villains/rider';
import {RIVALS} from './index';

const FOV = 24;
export interface Shot {
  face: readonly [number, number];
  close: number;
  flip?: boolean;
}

export function makeRivalStage(renderer: THREE.WebGLRenderer) {
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(FOV, 0.8, 0.1, 80),
    hemi = new THREE.HemisphereLight(0xffffff, 0x303050, 1.35),
    key = new THREE.DirectionalLight(0xffffff, 1.9);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(1536);
  key.shadow.bias = -0.0012;
  key.shadow.normalBias = 0.02;
  scene.add(hemi, key, key.target);
  const made = new Map<number, THREE.Object3D>();
  let bomb: THREE.Object3D | null = null;

  const take = (w: number, h: number, flip = false) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    inkK.value = (4 * Math.tan(rad(FOV / 2))) / ((h / w) * 760);
    NIGHT_RIM.value = 0.8;
    renderer.render(scene, camera);
    const g = c.getContext('2d')!;
    if (flip) g.setTransform(-1, 0, 0, 1, w, 0);
    g.drawImage(renderer.domElement, 0, 0);
    return c;
  };
  const only = (o: THREE.Object3D) => {
    for (const m of made.values()) m.visible = m === o;
    if (bomb) bomb.visible = bomb === o;
  };

  return {
    /** his head lands on `face`, a share of the picture; `close` above 1 comes nearer; `flip` mirrors him */
    shoot(n: number, w: number, h: number, {face, close, flip}: Shot) {
      const who = RIVALS[n]?.who;
      if (!who) return null;
      let man = made.get(n);
      if (!man) {
        man = who.make();
        shaded(man);
        scene.add(man);
        made.set(n, man);
      }
      only(man);
      hemi.groundColor.set(who.fill);
      hemi.intensity = 1.35;
      key.color.set(who.key);
      /* as large on a wide or a tall picture as on a cover */
      const high = (who.high * (h / w / 1.25)) / close,
        far = high / 2 / Math.tan(rad(FOV / 2)),
        [x, y, z] = who.look,
        s = Math.max(1, who.high / 3);
      Object.assign(key.shadow.camera, {left: -2 * s, right: 2 * s, bottom: -2 * s, top: 2 * s, near: 0.5, far: 20});
      key.shadow.camera.updateProjectionMatrix();
      key.target.position.set(x, y, z);
      key.position.set(x - 2.2, y + 4.6, z + 4.4);
      camera.position.set(x, y - Math.sin(rad(who.up)) * far, z + Math.cos(rad(who.up)) * far);
      camera.lookAt(x, y, z);
      const u = (flip ? 1 - face[0] : face[0]) - (who.face[0] / high) * (h / w),
        v = face[1] + who.face[1] / high;
      camera.setViewOffset(w, h, (0.5 - u) * w, (0.5 - v) * h, w, h);
      return take(w, h, flip);
    },
    /** one lit pumpkin, for throwing */
    pumpkin(size: number) {
      if (!bomb) {
        bomb = makePumpkin(scene, 1);
        shaded(bomb);
        bomb.rotation.set(0.12, -0.35, 0.14);
      }
      only(bomb);
      hemi.groundColor.set(0x70301a);
      hemi.intensity = 1.7;
      key.color.set(0xfff0d0);
      key.target.position.set(0, 0, 0);
      key.position.set(-2, 4, 4);
      camera.clearViewOffset();
      camera.position.set(0, 0.1, 1.55 / Math.tan(rad(FOV / 2)));
      camera.lookAt(0, 0.1, 0);
      return take(size, size);
    },
  };
}
