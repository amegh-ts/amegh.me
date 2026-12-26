import * as THREE from 'three';
import * as sound from '@/engine/audio/sound';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {glow} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {arc, part, prop} from '@/engine/lib/poke';
import {cyl} from '@/engine/lib/props';
import {im, mesh, shaded} from '@/engine/lib/shapes';
import {darkness} from '@/engine/sky/day';
import {WATER} from '@/engine/sky/water';

/** the lighthouse at the beach, on the headland across the bay */
export function makeLighthouse({scene, trip, motion, pokes}: Engine): CityExtra {
  const g = new THREE.Group();
  g.position.set(-118, 10, -284);
  g.scale.setScalar(0.66);
  g.userData.far = true;
  scene.add(g);
  cyl(3.2, 4.4, 4, 0x8a6a58, 0, -0.6, 0, g, 12);
  /* the rock stays put; the tower is what answers */
  const tower = prop(g, 0, 1.4, 0),
    t = new THREE.Group();
  t.position.y = -1.4;
  tower.body.add(t);
  /* white with red bands */
  for (let i = 0; i < 6; i++)
    cyl(1.62 - i * 0.12, 1.74 - i * 0.12, 2, i % 2 ? 0xd81f30 : 0xfff5e1, 0, 2.4 + i * 2, 0, t, 20);
  cyl(1.6, 1.4, 0.3, 0x1b1820, 0, 13.5, 0, t, 20);
  mesh(new THREE.CylinderGeometry(0.75, 0.75, 1.3, 14), flat(0xfff0b0), 0, 14.3, 0, t);
  im(new THREE.ConeGeometry(1.15, 1.1, 16), toon(0xd81f30), 0, 15.5, 0, t, 1);
  const lamp = glow(0xffe9a0, 7, 0.7, t, 0, 14.3, 0),
    flare = glow(0xfff6c8, 1, 0, t, 0, 14.3, 0),
    beam = new THREE.Group();
  t.add(beam);
  beam.position.y = 14.3;
  const light = flat(0xfff2c0, {
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  for (const s of [-1, 1]) {
    const cone = new THREE.ConeGeometry(2.4, 26, 18, 1, true).rotateZ((s * Math.PI) / 2).translate(s * 13, 0, 0);
    mesh(cone, light, 0, 0, 0, beam);
  }
  shaded(g);
  /* mirrored in the bay */
  WATER.uBeacon.value.set(-118, -284, 1.1, 20);
  /* what a touch adds on top of the slow turn */
  let spin = 0,
    bright = 0,
    blink = 0;
  pokes.add({
    id: 'lighthouse',
    spot(out) {
      out.set(-118, 16, -284);
      return g.visible;
    },
    r: 3,
    tall: 2.2,
    light: tower.light,
    web: true,
    moves: [
      {
        /* the beam sweeps once round */
        time: 1.8,
        sound: sound.swish,
        step(k) {
          spin = k < 1 ? Math.PI * 2 * (k * k * (3 - 2 * k)) : 0;
          bright = 0.6 * arc(k);
        },
      },
      {
        /* the big lamp swells twice, slowly */
        time: 1.8,
        step(k) {
          blink = arc(part(k, 0, 0.46)) + arc(part(k, 0.52, 0.98));
        },
      },
    ],
  });
  return {
    update() {
      g.visible = motion.shown > 1.6 && motion.shown < 4.2;
      beam.rotation.y = trip.time * 0.5 + spin;
      beam.scale.set(1, 1 + 0.8 * bright, 1 + 0.8 * bright);
      /* dark by day, or it reads as a second sun; a touch still lights it */
      const night = darkness();
      light.opacity = 0.16 * night + 0.34 * bright + 0.3 * blink;
      beam.visible = light.opacity > 0.01;
      lamp.material.opacity = night * (0.55 + 0.3 * Math.abs(Math.cos(trip.time * 0.5)) - 0.4 * blink);
      flare.material.opacity = blink;
      flare.scale.setScalar(6 + 12 * blink);
    },
  };
}
