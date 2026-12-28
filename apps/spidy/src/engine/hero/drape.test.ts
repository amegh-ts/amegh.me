import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {describe, expect, it, vi} from 'vitest';
import * as THREE from 'three';
import type {Kit} from '@/engine/hero/suit';
import {holds} from './collide.kit';
import {makeDrape, OUTER, TROUSERS} from './drape';
import {track} from './motion';
import {POSES, type Pose} from './poses';
import {makeRunner} from './skeleton';

/* the cloth alone, cut from the real model: what it looks like is not asked here */
vi.mock('@/engine/hero/suit', () => ({
  dress(kit: Kit, bones: Record<string, THREE.Object3D>, body: THREE.Object3D) {
    const {p, nr, si, sw, i, n, m, far, kind} = kit.parts.cloth!,
      at = (o: number) => kit.base + o,
      geometry = new THREE.BufferGeometry();
    const places = Float32Array.from(new Int16Array(kit.data, at(p), n * 3), x => x / 15000);
    geometry.setAttribute('position', new THREE.BufferAttribute(places, 3));
    geometry.setAttribute(
      'normal',
      new THREE.BufferAttribute(new Float32Array(new Int8Array(kit.data, at(nr), n * 4)), 4),
    );
    geometry.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(kit.data, at(si), n * 4), 4));
    geometry.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(kit.data, at(sw), n * 4), 4, true));
    geometry.setIndex(new THREE.BufferAttribute(new Uint16Array(kit.data, at(i), m), 1));
    const cut = {far: new Uint8Array(kit.data, at(far!), n), kind: new Uint8Array(kit.data, at(kind!), n)};
    return {mood: null, drape: makeDrape(geometry, cut, kit.names, kit.rest, bones, body)};
  },
}));

const bin = readFileSync(fileURLToPath(new URL('../../assets/hero.bin', import.meta.url))),
  size = bin.readUInt32LE(0);
const kit = {
  ...JSON.parse(bin.toString('utf8', 4, 4 + size)),
  data: bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length),
  base: 4 + size,
} as Kit;
const look = {x: 0, y: 0},
  line = new THREE.Line3(),
  near = new THREE.Vector3(),
  point = new THREE.Vector3();

function hang() {
  const rig = makeRunner(kit),
    drape = rig.drape!;
  return {
    rig,
    drape,
    /** what is wrong with it: points that are no number, points of the trousers 2 cm or more inside a leg and edges
        pulled to more than twice their length, both as shares, and how far any point is past where it may be */
    look() {
      const {points, skin, away, like, inner, pairs, lengths, stiff} = drape;
      let lost = 0,
        inside = 0,
        trousers = 0,
        past = 0,
        pulled = 0,
        edges = 0;
      for (let n = 0; n < away.length; n++) {
        point.fromArray(points, n * 3);
        if (!Number.isFinite(point.x + point.y + point.z)) lost++;
        past = Math.max(past, point.distanceTo(near.fromArray(skin, n * 3)) - away[n]!);
        if (like[n] !== TROUSERS || !away[n]) continue;
        trousers++;
        if (
          inner.some(({p, q, ra, rb}) => {
            const t = line.set(p, q).closestPointToPointParameter(point, true);
            return line.at(t, near).distanceTo(point) < ra + (rb - ra) * t - 0.02;
          })
        )
          inside++;
      }
      for (let e = 0; e < lengths.length; e++) {
        if (stiff[e]! < 0) continue;
        edges++;
        point.fromArray(points, pairs[e * 2]! * 3);
        if (point.distanceTo(near.fromArray(points, pairs[e * 2 + 1]! * 3)) > lengths[e]! * 2 + 0.01) pulled++;
      }
      return {lost, inside: inside / trousers, pulled: pulled / edges, past};
    },
  };
}

describe('the dhoti', () => {
  it('hangs clear of his legs in every pose', () => {
    const {rig, look: see} = hang(),
      bad: string[] = [];
    for (const [name, pose] of Object.entries(POSES)) {
      rig.pose(pose, 0, look, holds(), 1, 0);
      const is = see();
      if (is.lost || is.inside > 0.01 || is.pulled > 0.03)
        bad.push(`${name}: ${is.lost} lost, ${is.inside.toFixed(3)} inside, ${is.pulled.toFixed(3)} pulled`);
    }
    expect(bad).toEqual([]);
  }, 30_000);

  it.each([25, 60, 120])('holds together through a flight at %i frames a second', fps => {
    const {rig, look: see} = hang(),
      path = track(
        (
          [
            [0, 'coil'],
            [0.35, 'leap'],
            [0.8, 'catch'],
            [1.2, 'low'],
            [1.7, 'kick'],
            [2.1, 'fling'],
            [2.5, 'tuck'],
            [2.9, 'sprawl'],
            [3.3, 'drop'],
            [3.7, 'touch'],
            [3.95, 'land'],
            [4.8, 'stand'],
          ] as const
        ).map(([t, name]) => [t, POSES[name]]),
      ),
      pose = {} as Pose;
    let inside = 0,
      pulled = 0,
      past = 0;
    for (let i = 0; i <= 5.5 * fps; i++) {
      const t = i / fps,
        on = Math.min(1, t / 3.95);
      path(t, pose);
      rig.root.position.set(0, Math.sin(on * Math.PI * 2) * -3, on * 60);
      /* once round, forwards */
      rig.root.rotation.x = Math.min(1, Math.max(0, (t - 2.3) / 0.65)) * Math.PI * 2;
      rig.pose(pose, t, look, holds(), 1, i ? 1 / fps : 0);
      const is = see();
      expect(is.lost).toBe(0);
      inside = Math.max(inside, is.inside);
      pulled = Math.max(pulled, is.pulled);
      past = Math.max(past, is.past);
    }
    expect(inside).toBeLessThan(0.02);
    expect(pulled).toBeLessThan(0.05);
    /* a leg may push it further than it would go by itself, but by no more than the leg is thick */
    expect(past).toBeLessThan(Math.max(...OUTER.map(o => o.ra)));
    /* and at the end it hangs as if nothing had happened */
    expect(see().pulled).toBeLessThan(0.01);
  });
});
