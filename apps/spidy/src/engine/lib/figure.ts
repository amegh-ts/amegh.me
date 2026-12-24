import * as THREE from 'three';
import {im, loft} from './shapes';

interface Paint {
  skin: THREE.Material;
  body: THREE.Material;
  arms: THREE.Material;
  legs: THREE.Material;
}
/** a simple jointed body for people other than the hero, about 1.8 high, origin at the hips, facing +z */
export function makeFigure(parent: THREE.Object3D, {skin, body, arms, legs}: Paint) {
  const root = new THREE.Group(),
    chest = new THREE.Group(),
    head = new THREE.Group();
  parent.add(root);
  root.add(chest);
  im(
    loft([
      [-0.08, 0.17, 0.12],
      [0.06, 0.16, 0.115],
      [0.24, 0.17, 0.12],
      [0.44, 0.24, 0.145],
      [0.54, 0.2, 0.12],
      [0.6, 0.07, 0.07],
    ]),
    body,
    0,
    0,
    0,
    chest,
    0.8,
  );
  head.position.y = 0.7;
  chest.add(head);
  im(new THREE.SphereGeometry(0.135, 18, 14), skin, 0, 0.03, 0, head, 0.8).scale.set(0.88, 1.12, 0.96);
  const limb = (side: number, x: number, y: number, r: number, l: number, mat: THREE.Material, on: THREE.Object3D) => {
    const upper = new THREE.Group(),
      lower = new THREE.Group();
    upper.position.set(side * x, y, 0);
    on.add(upper);
    im(new THREE.CapsuleGeometry(r, l - r, 4, 10), mat, 0, -l / 2, 0, upper, 0.8);
    lower.position.y = -l;
    upper.add(lower);
    im(new THREE.CapsuleGeometry(r * 0.8, l - r, 4, 10), mat, 0, -l / 2, 0, lower, 0.8);
    const end = im(
      new THREE.SphereGeometry(r * 1.15, 10, 8),
      on === chest ? skin : mat,
      0,
      -l - r * 0.3,
      0,
      lower,
      0.8,
    );
    if (on === root) {
      end.scale.set(0.95, 0.7, 1.9);
      end.position.z = 0.05;
    }
    return {upper, lower, end};
  };
  return {
    root,
    chest,
    head,
    armL: limb(1, 0.27, 0.48, 0.062, 0.3, arms, chest),
    armR: limb(-1, 0.27, 0.48, 0.062, 0.3, arms, chest),
    legL: limb(1, 0.1, -0.06, 0.085, 0.42, legs, root),
    legR: limb(-1, 0.1, -0.06, 0.085, 0.42, legs, root),
  };
}
