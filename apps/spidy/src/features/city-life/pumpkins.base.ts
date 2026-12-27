import * as THREE from 'three';
import * as sound from '@/engine/audio/sound';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {glow} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {rad} from '@/engine/lib/math';
import {arc, shiner} from '@/engine/lib/poke';
import {NARROW} from '@/engine/lib/props';
import {im, mesh, shaded} from '@/engine/lib/shapes';

/** somebody left these on the roof of the team board */
export function makePumpkins({scene, stops, trip, pokes}: Engine): CityExtra {
  const stop = stops.find(s => s.id === 'unitide')!,
    index = stops.indexOf(stop),
    g = new THREE.Group();
  g.position.fromArray(stop.place.position);
  g.rotation.y = rad(stop.place.azimuth);
  g.userData.far = true;
  scene.add(g);
  /* a desktop sees them whole. An upright phone has no free floor in its picture, so it has none */
  if (NARROW) return {update() {}};
  const lights = [
    [1.6, -2.3, 0.42],
    [2.2, -2, 0.32],
    [1.95, -3, 0.28],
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
    const candle = {shine: glow(0xff8a20, r * 4, 0.5, p, 0, 0, r * 0.6), more: 0};
    /* the flame behind the face, 1 as it always is */
    const burn = (k: number, by: number) => {
      fire.color.setHex(0xffe04a).multiplyScalar(by);
      candle.more = k < 1 ? (by - 1) * 0.6 : 0;
    };
    let shine: ((k: number) => void) | null = null;
    pokes.add({
      id: 'pumpkin',
      spot(out) {
        p.getWorldPosition(out);
        return trip.at === index;
      },
      r: r * 1.35,
      light: k => (shine ??= shiner(p))(k),
      web: true,
      moves: [
        {
          /* the candle inside gutters and catches again */
          time: 1.4,
          sound: sound.tick,
          step: k => burn(k, k < 1 ? 1 - 0.55 * arc(k) * Math.abs(Math.sin(k * 23) * Math.sin(k * 9)) : 1),
        },
        {
          /* it flares up and settles */
          time: 1.2,
          sound: sound.tick,
          step: k => burn(k, k < 1 ? 1 + 0.45 * arc(k) : 1),
        },
      ],
    });
    return candle;
  });
  shaded(g);
  return {
    update() {
      g.visible = trip.at === index || trip.leg === index || trip.leg === index - 1;
      lights.forEach((l, i) => (l.shine.material.opacity = 0.42 + 0.14 * Math.sin(trip.time * 5 + i * 2) + l.more));
    },
  };
}
