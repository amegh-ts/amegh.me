import * as THREE from 'three';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {glow} from '@/engine/lib/canvas';
import {makeFigure} from '@/engine/lib/figure';
import {toon} from '@/engine/lib/materials';
import {box, cyl, label} from '@/engine/lib/props';
import {shaded} from '@/engine/lib/shapes';

/** a rider in a red cap, a stack of boxes, twenty-one blocks, eight minutes. He keeps a few cars behind the hero */
export function makePizza({scene, trip, motion}: Engine): CityExtra {
  const g = new THREE.Group();
  g.scale.setScalar(1.7);
  scene.add(g);
  const red = 0xd81f30;
  box(0.32, 0.16, 1.3, red, 0, 0.42, 0, g, 1);
  box(0.36, 0.55, 0.14, red, 0, 0.72, 0.62, g, 1).rotation.x = -0.25;
  box(0.62, 0.05, 0.05, 0x1b1820, 0, 1.06, 0.56, g, 0.8);
  box(0.34, 0.2, 0.62, 0x1b1820, 0, 0.62, -0.25, g, 0.8);
  for (const z of [-0.6, 0.7]) cyl(0.26, 0.26, 0.12, 0x17141f, 0, 0.26, z, g, 14).rotation.z = Math.PI / 2;
  for (let i = 0; i < 3; i++) box(0.62, 0.12, 0.62, i % 2 ? 0xe8d2a8 : 0xfff5e1, 0, 0.84 + i * 0.13, -0.78, g, 0.8);
  const sign = label('PIZZA TIME', 0.95, '#fff5e1', '#c4142a');
  sign.position.set(0, 1.42, -0.78);
  /* read from behind, the way visitors follow him */
  sign.rotation.y = Math.PI;
  g.add(sign);
  const man = makeFigure(g, {skin: toon(0xc98d63), body: toon(0x3f7fd0), arms: toon(0x3f7fd0), legs: toon(0x2b2440)});
  man.root.position.set(0, 0.86, -0.18);
  man.chest.rotation.x = 0.22;
  for (const leg of [man.legL, man.legR]) {
    leg.upper.rotation.x = -1.35;
    leg.lower.rotation.x = 1.25;
  }
  for (const arm of [man.armL, man.armR]) {
    arm.upper.rotation.x = -1.05;
    arm.lower.rotation.x = -0.35;
  }
  const helmet = cyl(0.15, 0.16, 0.13, red, 0, 0.12, 0, man.head, 14);
  helmet.scale.z = 1.1;
  glow(0xfff0c0, 1.6, 0.7, g, 0, 0.8, 0.95);
  shaded(g);
  let z = 60;
  return {
    update() {
      /* he heads down the avenue and turns up again in front of the visitor */
      z -= trip.dt * 13;
      if (z < motion.center.z - 210 || z > motion.center.z + 130) z = motion.center.z + 20;
      g.position.set(0.6 + 0.35 * Math.sin(z * 0.06), 0.5 + 0.03 * Math.sin(trip.time * 23), z);
      g.rotation.set(0, Math.PI, 0.12 * Math.cos(z * 0.06));
    },
  };
}
