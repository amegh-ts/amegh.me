import * as THREE from 'three';
import {joined, place} from './merge';
import {toon} from './materials';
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
  const capsules = new Map<string, THREE.CapsuleGeometry>(),
    capsule = (r: number, l: number) => {
      const key = `${r} ${l}`;
      let g = capsules.get(key);
      if (!g) capsules.set(key, (g = new THREE.CapsuleGeometry(r, l, 4, 10)));
      return g;
    };
  const limb = (side: number, x: number, y: number, r: number, l: number, mat: THREE.Material, on: THREE.Object3D) => {
    const upper = new THREE.Group(),
      lower = new THREE.Group(),
      foot = on === root,
      end = new THREE.Group();
    upper.position.set(side * x, y, 0);
    on.add(upper);
    im(capsule(r, l - r), mat, 0, -l / 2, 0, upper, 0.8);
    lower.position.y = -l;
    upper.add(lower);
    end.position.set(0, -l - r * 0.3, foot ? 0.05 : 0);
    lower.add(end);
    const calf = capsule(r * 0.8, l - r)
        .clone()
        .translate(0, -l / 2, 0),
      tip = new THREE.SphereGeometry(r * 1.15, 10, 8);
    if (foot) tip.scale(0.95, 0.7, 1.9);
    tip.translate(0, end.position.y, end.position.z);
    /* the lower limb and what it ends in never move apart: one shape, each painted its own colour */
    const paints = [mat, foot ? mat : skin] as THREE.MeshToonMaterial[];
    if (paints.every(p => p.type === 'MeshToonMaterial' && !p.map)) {
      const color = paints.map(p => p.color.getHex());
      place(
        lower,
        joined([
          {geo: calf, color: color[0], ink: 0.8},
          {geo: tip, color: color[1], ink: 0.8},
        ]),
        toon(0xffffff, {vertexColors: true}),
      );
    } else {
      im(calf, paints[0], 0, 0, 0, lower, 0.8);
      im(tip, paints[1], 0, 0, 0, lower, 0.8);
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
