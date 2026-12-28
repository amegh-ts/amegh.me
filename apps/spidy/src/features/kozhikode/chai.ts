import * as THREE from 'three';
import * as sound from '@/engine/audio/sound';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {glow} from '@/engine/lib/canvas';
import {makeFigure} from '@/engine/lib/figure';
import {flat, toon} from '@/engine/lib/materials';
import {arc, part, prop} from '@/engine/lib/poke';
import {box, cyl, label} from '@/engine/lib/props';
import {mesh, shaded} from '@/engine/lib/shapes';
import {wind, windIn} from '@/engine/sky/wind';

/* on the pavement, open side to the street: x, z */
const SPOTS = [
  [11.6, -52],
  [-11.6, -640],
];

/** a cart with a striped roof, a kettle that steams, and somebody pouring tea from up high */
export function makeChai({scene, trip, pokes}: Engine): CityExtra {
  const stalls = SPOTS.map(([x, z]) => {
    const home = new THREE.Group();
    home.position.set(x, 0.5, z);
    home.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
    home.scale.setScalar(1.5);
    scene.add(home);
    const stall = prop(home),
      g = stall.body;
    box(2.6, 0.9, 1, 0x2f7f8f, 0, 0.75, 0.2, g, 1.2);
    box(2.8, 0.1, 1.2, 0xe8c48a, 0, 1.24, 0.2, g, 1);
    for (const s of [-1.25, 1.25]) box(0.08, 2.2, 0.08, 0x4a3024, s, 1.9, -0.2, g, 0.7);
    const awning = Array.from({length: 6}, (_, i) => {
      const stripe = box(0.5, 0.08, 1.9, i % 2 ? 0xfff5e1 : 0xd81f30, -1.25 + i * 0.5, 2.98, 0.15, g, 0.8);
      stripe.rotation.x = 0.16;
      return stripe;
    });
    const sign = label('CHAI', 1.5, '#ffd76a', '#8c1420');
    sign.position.set(0, 2.68, 1.05);
    g.add(sign);
    const kettle = new THREE.Group();
    kettle.position.set(-0.75, 1.46, 0.25);
    g.add(kettle);
    cyl(0.2, 0.26, 0.34, 0xb8bcc8, 0, 0, 0, kettle, 14);
    [0, 1, 2, 3].forEach(i => cyl(0.055, 0.045, 0.14, 0xb5652e, 0.35 + i * 0.2, 1.37, 0.45, g, 8));
    const man = makeFigure(g, {skin: toon(0x8f5a3a), body: toon(0xfff5e1), arms: toon(0x8f5a3a), legs: toon(0xffffff)});
    man.root.position.set(-0.1, 0.98, -0.75);
    man.armR.upper.rotation.set(-2.5, 0, -0.3);
    man.armL.upper.rotation.set(-0.7, 0, 0.1);
    man.armL.lower.rotation.x = -0.7;
    const tea = mesh(new THREE.CylinderGeometry(0.018, 0.018, 1, 5), flat(0xc98046), 0.02, 1.75, -0.28, g);
    const steam = [0, 1, 2].map(i => glow(0xffffff, 0.5, 0.2, g, -0.75, 1.8 + i * 0.3, 0.25));
    const puffs = [0, 1, 2, 3, 4].map(() => glow(0xffffff, 1, 0, g, -0.75, 1.8, 0.4));
    glow(0xffb860, 3.2, 0.35, g, 0, 2.3, 0.4);
    shaded(home);

    pokes.add({
      id: 'chai',
      spot(out) {
        out.set(x, 2.9, z);
        return true;
      },
      r: 2.4,
      light: stall.light,
      web: true,
      moves: [
        {
          /* the kettle comes to the boil: one long breath of steam */
          time: 1.4,
          sound: sound.whistle,
          step(k) {
            puffs.forEach((p, i) => {
              const f = part(k, i * 0.11, 0.56 + i * 0.11);
              /* out past the front of the awning, or nobody across the city would see it */
              const way = windIn(home.rotation.y),
                off = 1.8 * wind.strength * f * f;
              p.position.set(
                -0.75 + 0.35 * f + 0.12 * Math.sin(i * 2) + way.x * off,
                1.75 + f * 2.6,
                0.5 + 1.3 * Math.min(1, f * 2.5) + way.z * off,
              );
              p.scale.setScalar(0.6 + f * 1.9);
              p.material.opacity = 0.75 * arc(f);
            });
          },
        },
        {
          /* a gust gets under the awning, and the cloth lifts and settles */
          time: 1.3,
          sound: sound.swish,
          step(k) {
            const gust = arc(k);
            awning.forEach((s, i) => {
              const w = gust * Math.sin(k * 16 - i * 0.6);
              s.position.y = 2.98 + 0.07 * w;
              s.rotation.x = 0.16 - 0.13 * w;
            });
            sign.rotation.z = 0.05 * gust * Math.sin(k * 14);
          },
        },
      ],
    });
    return {tea, steam, arm: man.armR.upper, yaw: home.rotation.y};
  });
  return {
    update() {
      const {time} = trip;
      for (const {tea, steam, arm, yaw} of stalls) {
        const way = windIn(yaw);
        const pour = 0.5 + 0.5 * Math.sin(time * 1.6);
        arm.rotation.x = -2.0 - 0.6 * pour;
        tea.scale.y = 0.35 + 0.55 * pour;
        tea.position.y = 1.5 + 0.28 * pour;
        steam.forEach((s, i) => {
          const f = (time * 0.4 + i / 3) % 1;
          /* it rises, and the wind bends it over as it goes */
          const off = 1.4 * wind.strength * f * f;
          s.position.set(-0.75 + way.x * off, 1.7 + f * 1.1, 0.25 + way.z * off);
          s.material.opacity = 0.26 * Math.sin(f * Math.PI);
        });
      }
    },
  };
}
