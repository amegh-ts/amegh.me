import * as THREE from 'three';
import {reduced} from '@/app/store';
import * as sound from '@/engine/audio/sound';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {V} from '@/engine/lib/math';
import {arc, part} from '@/engine/lib/poke';
import {U} from '@/engine/sky/uniforms';
import {hung, wind} from '@/engine/sky/wind';

/* festoon lamps over the avenue, as on a festival night: z of each string and its height at the walls */
const STRINGS = [
    [-520, 24],
    [-535, 27],
    [-552, 23],
    [-700, 26],
    [-716, 29],
    [-734, 25],
    [-752, 28],
  ],
  WALL = 13.8,
  BULBS = 22;

export function makeLamps({scene, trip, motion, pokes}: Engine): CityExtra {
  const wire: THREE.Vector3[] = [],
    spots: THREE.Vector3[] = [];
  for (const [z, y] of STRINGS) {
    const at = (f: number) => V((f * 2 - 1) * WALL, y - 3.2 * 4 * f * (1 - f), z + 5 * Math.sin(f * 3));
    for (let i = 0; i < BULBS; i++) {
      spots.push(at((i + 0.5) / BULBS));
      wire.push(at(i / BULBS), at((i + 1) / BULBS));
    }
  }
  const lines = new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints(wire),
    new THREE.LineBasicMaterial({color: 0x15101c}),
  );
  const colors = [0xffd76a, 0xff6a5c, 0xfff3d0, 0x7fd6a0].map(c => new THREE.Color(c)),
    look = new THREE.MeshBasicMaterial({color: 0xffffff}),
    bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 8, 6), look, spots.length),
    place = new THREE.Matrix4();
  spots.forEach((p, i) => {
    bulbs.setMatrixAt(i, place.makeTranslation(p.x, p.y - 0.2, p.z));
    bulbs.setColorAt(i, colors[i % colors.length]);
  });
  lines.frustumCulled = bulbs.frustumCulled = false;
  /* on festival days features/festivals repaints them, found by this name */
  bulbs.name = 'festoon';
  lines.userData.far = bulbs.userData.far = true;
  scene.add(lines, bulbs);
  /* each string swings out from the two walls, most in the middle, as a thing that hangs by its sag */
  const points = lines.geometry.attributes.position,
    bulbAt = bulbs.instanceMatrix.array as Float32Array,
    home = wire.map(p => p.z),
    belly = (f: number) => 4 * f * (1 - f);
  const swing = (time: number) => {
    STRINGS.forEach((_, row) => {
      const out = 3.2 * Math.sin(hung(3.2, time, row * 1.9, wind.z, 0.22, 0.09));
      for (let i = 0; i < BULBS; i++) {
        const n = row * BULBS + i;
        bulbAt[n * 16 + 14] = spots[n].z + out * belly((i + 0.5) / BULBS);
        points.setZ(n * 2, home[n * 2] + out * belly(i / BULBS));
        points.setZ(n * 2 + 1, home[n * 2 + 1] + out * belly((i + 1) / BULBS));
      }
    });
    points.needsUpdate = bulbs.instanceMatrix.needsUpdate = true;
  };

  /* each string can be touched anywhere along it, and the light runs from there */
  STRINGS.forEach((_, row) => {
    const first = row * BULBS,
      swell = new Float32Array(BULBS),
      own: THREE.Color[] = [],
      tint = new THREE.Color();
    let hover = 0,
      wave = 0,
      lit = false,
      from = 0;
    /* writes what the wave and the pointer ask of this string; its colours are kept and given back afterwards */
    const paint = () => {
      const now = hover > 0 || wave > 0;
      if (now && !lit)
        for (let i = 0; i < BULBS; i++) {
          own[i] ??= new THREE.Color();
          bulbs.getColorAt(first + i, own[i]);
        }
      for (let i = 0; i < BULBS; i++) {
        const p = spots[first + i],
          a = Math.max(swell[i], hover * 0.25),
          size = 1 + 1.1 * a;
        bulbs.setMatrixAt(first + i, place.makeScale(size, size, size).setPosition(p.x, p.y - 0.2, p.z));
        if (now || lit) bulbs.setColorAt(first + i, tint.copy(own[i]).multiplyScalar(1 + 1.2 * a));
      }
      lit = now;
      bulbs.instanceMatrix.needsUpdate = true;
      if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true;
    };
    /** `front(i)` says when, 0 to 1, the light reaches a bulb */
    const run = (k: number, front: (i: number) => number) => {
      wave = k < 1 ? 1 : 0;
      for (let i = 0; i < BULBS; i++) swell[i] = arc(part(k, front(i) * 0.6, front(i) * 0.6 + 0.4));
      paint();
    };
    const moves = [
      {
        /* a ripple of brightness from where it was touched */
        time: 1.4,
        sound: sound.chime,
        step: (k: number) => run(k, i => Math.abs(i - from) / Math.max(from, BULBS - 1 - from)),
      },
      {
        /* from both walls to the middle */
        time: 1.4,
        sound: sound.chime,
        step: (k: number) => run(k, i => Math.min(i, BULBS - 1 - i) / (BULBS / 2)),
      },
    ];
    for (const at of [2, 7, 11, 15, 19])
      pokes.add({
        id: 'lamps',
        spot(out) {
          out.copy(spots[first + at]);
          return bulbs.visible;
        },
        r: 2,
        moves: moves.map(m => ({
          ...m,
          step(k: number) {
            if (!wave) from = at;
            m.step(k);
          },
        })),
        light(k) {
          hover = k;
          paint();
        },
        web: true,
      });
  });
  return {
    update() {
      lines.visible = bulbs.visible = motion.shown > 3.6;
      if (lines.visible && !reduced) swing(trip.time);
      /* brighter after dark, with a slow breath */
      look.color.setScalar(0.72 + 0.28 * U.uNight.value + 0.05 * Math.sin(trip.time * 1.4));
    },
  };
}
