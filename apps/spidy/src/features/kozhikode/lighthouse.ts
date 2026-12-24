import * as THREE from 'three';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {glow} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {cyl} from '@/engine/lib/props';
import {im, mesh, shaded} from '@/engine/lib/shapes';

/** the lighthouse at the beach, on the headland across the bay */
export function makeLighthouse({scene, trip, motion}: Engine): CityExtra {
  const g = new THREE.Group();
  g.position.set(-118, 10, -284);
  g.scale.setScalar(0.66);
  scene.add(g);
  cyl(3.2, 4.4, 4, 0x8a6a58, 0, -0.6, 0, g, 12);
  /* white with red bands */
  for (let i = 0; i < 6; i++)
    cyl(1.62 - i * 0.12, 1.74 - i * 0.12, 2, i % 2 ? 0xd81f30 : 0xfff5e1, 0, 2.4 + i * 2, 0, g, 20);
  cyl(1.6, 1.4, 0.3, 0x1b1820, 0, 13.5, 0, g, 20);
  mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 14), flat(0xfff0b0), 0, 14.3, 0, g);
  im(new THREE.ConeGeometry(1.15, 1.1, 16), toon(0xd81f30), 0, 15.5, 0, g, 1);
  const lamp = glow(0xffe9a0, 7, 0.7, g, 0, 14.3, 0),
    beam = new THREE.Group();
  g.add(beam);
  beam.position.y = 14.3;
  for (const s of [-1, 1]) {
    const cone = new THREE.ConeGeometry(2.4, 26, 18, 1, true).rotateZ((s * Math.PI) / 2).translate(s * 13, 0, 0);
    mesh(
      cone,
      flat(0xfff2c0, {
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
      0,
      0,
      0,
      beam,
    );
  }
  shaded(g);
  return {
    update() {
      g.visible = motion.shown > 1.6 && motion.shown < 4.2;
      beam.rotation.y = trip.time * 0.5;
      lamp.material.opacity = 0.55 + 0.3 * Math.abs(Math.cos(trip.time * 0.5));
    },
  };
}
