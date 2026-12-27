/* the lamps of the city as built, against today's flights */
import * as THREE from 'three';
import {instancedBufferAttribute} from 'three/tsl';
import * as GPU from 'three/webgpu';
import {expect, it} from 'vitest';
import {arrival, makeLeg} from '@/engine/flight/leg';
import {V} from '@/engine/lib/math';
import {lampPosts} from '@/engine/sky/night';
import {stops} from '@/stops/scenes';
import {BLOCK, INLET, Z0} from './layout';
import {CLEARANCE, clearLamps, distanceToLamp, followLamps, type Spot} from './lamps';

const places = stops.map(s => s.place);

/** as `build.base.ts` lays them out */
function street() {
  const lamps: Spot[] = [],
    trees: Spot[] = [];
  for (let z = 84; z > -960; z -= 13.7)
    for (const s of [-1, 1]) {
      if ((((Z0 - z) % BLOCK) + BLOCK) % BLOCK > 69) continue;
      if (s < 0 && z < INLET[1] && z > INLET[0]) continue;
      (((z * 7) | 0) % 2 ? lamps : trees).push([s, z]);
    }
  return {lamps, trees};
}

it('keeps every lamp out of every flight, and leaves the others where they were', () => {
  const {lamps, trees} = street(),
    before = lamps.map(l => [...l]),
    moves = clearLamps(lamps, trees, places),
    p = V();
  let nearest = Infinity;
  places.slice(0, -1).forEach((a, i) => {
    const b = places[i + 1],
      leg = makeLeg(a.position, b.position, i, a.wallRun, a.stance === 'cling', [arrival(a), arrival(b)]);
    for (const back of [false, true])
      for (let t = 0; t <= leg.T; t += 0.005) {
        leg.flown(t, back, p);
        for (const [s, z] of lamps) nearest = Math.min(nearest, distanceToLamp(p, s, z));
      }
  });
  expect(nearest).toBeGreaterThan(CLEARANCE - 0.01);
  const moved = (s: number, z: number) => moves.some(m => m.side === s && m.from === z);
  expect(moves.length).toBeLessThan(3);
  for (const [s, z] of before) if (!moved(s, z)) expect(lamps).toContainEqual([s, z]);
  expect(lamps).toHaveLength(before.length - moves.filter(m => m.to === null).length);
});

it('takes the glow, the cone and the light with the post', () => {
  const post = lampPosts()[20],
    side = Math.sign(post.x),
    from = post.z,
    to = from - 4,
    scene = new THREE.Scene(),
    at = new GPU.InstancedBufferAttribute(new Float32Array(post.toArray()), 3),
    glow = new GPU.SpriteNodeMaterial(),
    cones = new THREE.InstancedMesh(new THREE.BufferGeometry(), new THREE.Material(), 1);
  glow.positionNode = instancedBufferAttribute<'vec3'>(at, 'vec3');
  cones.name = 'lamp-cones';
  cones.setMatrixAt(0, new THREE.Matrix4().makeTranslation(post.x, post.y, post.z));
  scene.add(new GPU.Sprite(glow) as unknown as THREE.Sprite, cones);
  followLamps(scene, [{side, from, to}]);
  const m = new THREE.Matrix4();
  cones.getMatrixAt(0, m);
  expect(at.getZ(0)).toBeCloseTo(to, 3);
  expect(m.elements[14]).toBeCloseTo(to, 3);
  expect(post.z).toBe(to);
  const zs = lampPosts().map(q => q.z);
  expect(zs).toEqual([...zs].sort((a, b) => b - a));
});
