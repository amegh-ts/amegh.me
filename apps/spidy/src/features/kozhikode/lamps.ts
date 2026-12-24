import * as THREE from 'three';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {V} from '@/engine/lib/math';
import {U} from '@/engine/sky/uniforms';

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

export function makeLamps({scene, trip, motion}: Engine): CityExtra {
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
  scene.add(lines, bulbs);
  return {
    update() {
      lines.visible = bulbs.visible = motion.shown > 3.6;
      /* brighter after dark, with a slow breath */
      look.color.setScalar(0.72 + 0.28 * U.uNight.value + 0.05 * Math.sin(trip.time * 1.4));
    },
  };
}
