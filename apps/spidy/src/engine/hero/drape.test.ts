import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {describe, expect, it, vi} from 'vitest';
import * as THREE from 'three';
import {wind} from '@/engine/sky/wind';
import type {Kit} from '@/engine/hero/suit';
import {holds} from './collide.kit';
import {box, distance, settle} from '@/engine/solids/shapes';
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

  it.each([25, 60, 120])(
    'holds together through a flight at %i frames a second',
    fps => {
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
    },
    30_000,
  );

  /** stands him for `seconds`, and says how fast the loose cloth then moves, metres a second */
  function stand(h: ReturnType<typeof hang>, seconds: number, strength: number) {
    Object.assign(wind, {x: 1, z: 0, strength});
    const {points, away, like} = h.drape,
      was = new Float32Array(points.length);
    let sum = 0,
      count = 0;
    for (let i = 0; i < seconds * 60; i++) {
      was.set(points);
      h.rig.pose(POSES.stand, 0, look, holds(), 0, 1 / 60);
      /* the last second is measured */
      if (i < (seconds - 1) * 60) continue;
      for (let n = 0; n < away.length; n++) {
        if (!away[n] || like[n] !== TROUSERS) continue;
        point.fromArray(points, n * 3);
        sum += point.distanceTo(near.fromArray(was, n * 3)) * 60;
        count++;
      }
    }
    return sum / count;
  }

  it('lies still in still air and stirs in a breeze', () => {
    const h = hang();
    h.rig.pose(POSES.stand, 0, look, holds(), 0, 0);
    expect(stand(h, 10, 0)).toBeLessThan(0.003);
    /* the trousers are what is left to stir: they hold more than the pleats did */
    expect(stand(h, 3, 0.3)).toBeGreaterThan(0.004);
    expect(h.look().inside).toBeLessThan(0.01);
    expect(h.look().pulled).toBeLessThan(0.01);
  }, 30_000);

  it('comes through a frame of half a second', () => {
    const h = hang();
    h.rig.pose(POSES.stand, 0, look, holds(), 0, 0);
    h.rig.root.position.set(0, 0, 20);
    h.rig.pose(POSES.leap, 0, look, holds(), 0, 0.5);
    for (let i = 0; i < 30; i++) h.rig.pose(POSES.leap, 0, look, holds(), 0, 1 / 60);
    const is = h.look();
    expect(is.lost).toBe(0);
    expect(is.inside).toBeLessThan(0.02);
    expect(is.pulled).toBeLessThan(0.03);
  }, 30_000);

  it.each([
    ['sits on the girder', 'sit', box(0, -0.33, 0, 8.4, 0.66, 1.05, {seat: true})],
    ['crouches on a ledge', 'ledge', box(0, -0.25, 0, 2.6, 0.5, 2.6, {seat: true})],
  ] as const)(
    'lies over what he %s, never in it',
    (_, name, under) => {
      const h = hang(),
        {points, away} = h.drape,
        way = new THREE.Vector3();
      h.rig.root.scale.setScalar(1.7);
      h.drape.around.push([under]);
      Object.assign(wind, {x: 0, z: -1, strength: 0.6});
      let deep = 0;
      for (let i = 0; i <= 240; i++) {
        h.rig.pose(POSES[name], 0, look, holds(), 0, i ? 1 / 60 : 0);
        h.rig.root.updateMatrixWorld(true);
        settle(under);
        for (let n = 0; n < away.length; n++) {
          if (!away[n]) continue;
          point.fromArray(points, n * 3).applyMatrix4(h.rig.root.matrixWorld);
          deep = Math.max(deep, -distance(under, point.x, point.y, point.z, way) / 1.7);
        }
      }
      expect(deep).toBeLessThanOrEqual(0.005);
      expect(h.look().pulled).toBeLessThan(0.05);
    },
    30_000,
  );
});
