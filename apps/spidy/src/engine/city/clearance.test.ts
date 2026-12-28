/* today's flights past the city as built: neither he nor his web goes through a building or anything fixed to one */
import * as THREE from 'three';
import {describe, expect, it, vi} from 'vitest';
import {arrival, makeLeg, PERIOD} from '@/engine/flight/leg';
import {makeLoad, pullOf} from '@/engine/flight/load';
import {V} from '@/engine/lib/math';
import {stops} from '@/stops/scenes';
import {build} from './build';
import {plan} from './layout';

/* no page here to paint on */
vi.mock('@/engine/lib/canvas', () => ({canvasTex: () => new THREE.Texture(), glow: () => new THREE.Sprite()}));

const places = stops.map(s => s.place),
  legs = places.slice(0, -1).map((p, i) => {
    const next = places[i + 1];
    return makeLeg(p.position, next.position, i, p.wallRun, p.stance === 'cling', [arrival(p), arrival(next)]);
  });
/** half his width, and the seconds at each end where he stands on a roof */
const BODY = 1.3,
  GROUND = 0.25;

/** buildings, and the facade pieces, signs and trees on and beside them */
function solids(mobile: boolean) {
  const scene = new THREE.Scene(),
    {boxes} = build(scene, plan(places, legs, mobile), places, mobile),
    all = boxes.map(([x, z, w, d, a, b]) => new THREE.Box3(V(x - w / 2, a, z - d / 2), V(x + w / 2, b, z + d / 2))),
    M = new THREE.Matrix4();
  scene.updateMatrixWorld(true);
  scene.traverse(o => {
    const m = o as THREE.InstancedMesh;
    if (!m.isInstancedMesh || (m.parent?.name !== 'facades' && m.name !== 'sign' && m.name !== 'street-trees')) return;
    m.geometry.computeBoundingBox();
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, M);
      all.push(m.geometry.boundingBox!.clone().applyMatrix4(M));
    }
  });
  return all;
}

describe.each([
  ['a desktop', false],
  ['a phone', true],
])('the flights on %s', (_, mobile) => {
  const all = solids(mobile);

  it('pass clear of everything built', () => {
    const p = V(),
      hits: string[] = [];
    legs.forEach((l, i) => {
      for (const back of [false, true])
        for (let t = GROUND; t < l.T - GROUND; t += 0.02) {
          l.flown(t, back, p);
          if (all.some(b => b.distanceToPoint(p) < BODY)) hits.push(`leg ${i} at ${t.toFixed(2)}`);
        }
    });
    expect(hits).toEqual([]);
  });

  it('pass clear of it also where the line gives under him', () => {
    const p = V(),
      hits: string[] = [];
    legs.forEach((l, i) => {
      const load = makeLoad();
      for (let t = 0; t < l.T - GROUND; t += PERIOD / 60) {
        const n = [0, 1].find(k => t >= l.ends[k * 2]! && t <= l.ends[k * 2 + 1]! && !(l.wall && !k)),
          end = n === undefined ? null : l.anchors[n]!;
        l.flown(t, false, p);
        load.step(1 / 60, end ? pullOf((q, out) => l.flown(q, false, out), t, PERIOD, end) : 0, p, end, 1);
        load.move(p, 1);
        if (t > GROUND && all.some(b => b.distanceToPoint(p) < BODY)) hits.push(`leg ${i} at ${t.toFixed(2)}`);
      }
    });
    expect(hits).toEqual([]);
  });

  it('keep every web in the open, from his hand to what it hangs on', () => {
    const ray = new THREE.Ray(),
      hand = V(),
      hit = V(),
      hits: string[] = [];
    legs.forEach((l, i) => {
      for (const n of [0, 1]) {
        if (l.wall && n === 0) continue;
        for (let t = l.ends[n * 2]; t <= l.ends[n * 2 + 1]; t += 0.02) {
          l.at(t, hand);
          hand.y += 1;
          const long = hand.distanceTo(l.anchors[n]);
          ray.set(hand, ray.direction.subVectors(l.anchors[n], hand).normalize());
          if (all.some(b => ray.intersectBox(b, hit) && hit.distanceTo(hand) < long - 1))
            hits.push(`leg ${i} web ${n} at ${t.toFixed(2)}`);
        }
      }
    });
    expect(hits).toEqual([]);
  });
});
