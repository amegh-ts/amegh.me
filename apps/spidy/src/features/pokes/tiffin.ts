/* lunch left on the beam: a steel tiffin carrier, three tiers and a lid */
import * as THREE from 'three';
import * as sound from '@/engine/audio/sound';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {glow} from '@/engine/lib/canvas';
import {toon} from '@/engine/lib/materials';
import {rad} from '@/engine/lib/math';
import {arc, part, prop} from '@/engine/lib/poke';
import {NARROW, box, cyl} from '@/engine/lib/props';
import {ink, mesh, shaded} from '@/engine/lib/shapes';
import {atStop} from './at';

export function makeTiffin(e: Engine): CityExtra {
  const home = atStop(e, 'oppam'),
    beam = new THREE.Group();
  /* in the beam's own direction, so it stands square on the steel */
  beam.rotation.y = rad(e.stops.find(s => s.id === 'oppam')!.place.turn);
  home.group.add(beam);
  const p = prop(beam, NARROW ? -1.45 : -2.5, 0, 0.12),
    {body} = p;
  /* a lunch carrier is about this high beside a man of his size */
  p.holder.scale.setScalar(0.7);
  [0, 1, 2].forEach(i => {
    const tier = new THREE.Group();
    body.add(tier);
    cyl(0.25, 0.23, 0.17, 0x9aa4b4, 0, 0, 0, tier, 24);
    cyl(0.262, 0.262, 0.035, 0xc9d0dc, 0, 0.085, 0, tier, 24);
    tier.position.y = 0.09 + i * 0.18;
  });
  const lid = new THREE.Group();
  body.add(lid);
  lid.position.y = 0.58;
  cyl(0.1, 0.25, 0.07, 0xb6bfcd, 0, 0, 0, lid, 24);
  cyl(0.05, 0.05, 0.05, 0xc8202c, 0, 0.055, 0, lid, 12);
  const handle = new THREE.Group();
  body.add(handle);
  for (const s of [-1, 1]) box(0.035, 0.66, 0.07, 0x7d879a, s * 0.285, 0.34, 0, handle, 0.8);
  ink(mesh(new THREE.TorusGeometry(0.285, 0.028, 8, 24, Math.PI), toon(0x7d879a), 0, 0.66, 0, handle), 0.8);
  const steam = [0, 1, 2].map(() => glow(0xffffff, 0.4, 0, body, 0, 0.7, 0));
  shaded(p.holder);
  e.pokes.add({
    id: 'tiffin',
    spot: out => home.spot(p.holder, out, 0.32),
    r: 0.45,
    light: p.light,
    web: true,
    moves: [
      {
        /* the lid lifts and the warmth gets out */
        time: 1.6,
        sound: sound.clink,
        step(k) {
          const up = arc(part(k, 0, 0.85));
          lid.position.y = 0.58 + up * 0.09;
          lid.rotation.z = 0.22 * up;
          steam.forEach((s, i) => {
            const f = part(k, 0.1 + i * 0.14, 0.72 + i * 0.14);
            s.position.set(0.07 * Math.sin(f * 5 + i), 0.66 + f * 0.7, 0);
            s.scale.setScalar(0.25 + f * 0.45);
            s.material.opacity = 0.6 * arc(f);
          });
        },
      },
      {
        /* knocked, it rocks on the steel and comes to rest */
        time: 1.1,
        sound: sound.clink,
        step(k) {
          body.rotation.z = 0.13 * Math.sin(k * Math.PI * 5) * (1 - k);
        },
      },
    ],
  });
  return {
    update() {
      home.near();
    },
  };
}
