import * as THREE from 'three';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {glow} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {rad} from '@/engine/lib/math';
import {im, mesh, shaded} from '@/engine/lib/shapes';

/** somebody left these on the roof of the team board */
export function makePumpkins({scene, stops, trip}: Engine): CityExtra {
  const stop = stops.find(s => s.id === 'unitide')!,
    index = stops.indexOf(stop),
    g = new THREE.Group();
  g.position.fromArray(stop.place.position);
  g.rotation.y = rad(stop.place.azimuth);
  scene.add(g);
  const lights = [
    [2.6, -2.6, 0.42],
    [3.35, -2.2, 0.32],
    [3.0, -3.3, 0.28],
  ].map(([x, z, r], i) => {
    const p = new THREE.Group();
    p.position.set(x, r * 0.8, z);
    p.rotation.y = -0.3 + i * 0.35;
    g.add(p);
    const peel = toon(0xf58220);
    for (let k = 0; k < 7; k++) {
      const a = (k / 7) * Math.PI * 2;
      im(
        new THREE.SphereGeometry(r * 0.62, 12, 10),
        peel,
        Math.sin(a) * r * 0.42,
        0,
        Math.cos(a) * r * 0.42,
        p,
        0.7,
      ).scale.y = 1.3;
    }
    im(new THREE.CylinderGeometry(r * 0.08, r * 0.14, r * 0.4, 6), toon(0x3d5a2a), 0, r * 0.95, 0, p, 0.7);
    const fire = flat(0xffe04a),
      tri = new THREE.CircleGeometry(r * 0.2, 3);
    for (const s of [-1, 1]) mesh(tri, fire, s * r * 0.34, r * 0.2, r * 1.04, p).rotation.z = Math.PI / 2;
    const grin = mesh(new THREE.CircleGeometry(r * 0.42, 5, Math.PI, Math.PI), fire, 0, -r * 0.12, r * 1.05, p);
    grin.scale.y = 0.7;
    return glow(0xff8a20, r * 4, 0.5, p, 0, 0, r * 0.6);
  });
  shaded(g);
  return {
    update() {
      g.visible = trip.at === index || trip.leg === index || trip.leg === index - 1;
      lights.forEach((l, i) => (l.material.opacity = 0.42 + 0.14 * Math.sin(trip.time * 5 + i * 2)));
    },
  };
}
