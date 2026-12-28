/* the whole act, on a phone and on a desktop, with the real model: neither cloth nor steel may pass through anything */
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {describe, expect, it, vi} from 'vitest';
import * as THREE from 'three';
import type {Holds} from '@/engine/core/types';
import type {Kit} from '@/engine/hero/suit';
import {himShapes} from '@/engine/solids/him';
import {box, capsule, capsuleDistance, distance, settle, shown} from '@/engine/solids/shapes';

vi.mock('@/engine/lib/canvas', () => ({canvasTex: () => new THREE.Texture(), glow: () => new THREE.Sprite()}));
vi.mock('@/engine/hero/suit', async () => {
  const {makeDrape} = await import('@/engine/hero/drape');
  return {
    dress(kit: Kit, bones: Record<string, THREE.Object3D>, body: THREE.Object3D) {
      const {p, nr, si, sw, i, n, m, far, kind} = kit.parts.cloth!,
        at = (o: number) => kit.base + o,
        geometry = new THREE.BufferGeometry();
      geometry.setAttribute(
        'position',
        new THREE.BufferAttribute(
          Float32Array.from(new Int16Array(kit.data, at(p), n * 3), x => x / 15000),
          3,
        ),
      );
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
  };
});

const bin = readFileSync(fileURLToPath(new URL('../../../assets/hero.bin', import.meta.url))),
  size = bin.readUInt32LE(0),
  kit = {
    ...JSON.parse(bin.toString('utf8', 4, 4 + size)),
    data: bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length),
    base: 4 + size,
  } as Kit;

async function play(narrow: boolean) {
  vi.resetModules();
  vi.stubGlobal('matchMedia', () => ({matches: narrow}));
  const {docOck} = await import('.'),
    {CUE} = await import('./act'),
    {beam} = await import('../beam'),
    {makeRunner} = await import('@/engine/hero/skeleton'),
    {POSES} = await import('@/engine/hero/poses');

  /* as scene.ts and the city put them together */
  const scene = new THREE.Scene(),
    group = new THREE.Group(),
    ride = new THREE.Group(),
    rad = Math.PI / 180;
  group.position.set(0, 31, -94);
  group.rotation.y = -14 * rad;
  ride.rotation.y = group.rotation.y;
  scene.add(group);
  const slung = beam(group, 24 * rad);
  group.add(ride);
  const shapes = [...slung.shapes],
    stop = docOck(ride, 24 * rad - group.rotation.y, shapes),
    rig = makeRunner(kit),
    drape = rig.drape!;
  rig.root.scale.setScalar(1.7);
  rig.root.position.copy(group.position);
  rig.root.rotation.y = 10 * rad;
  scene.add(rig.root);
  drape.around.push(shapes);
  const him = himShapes(rig.bones),
    load = group.getObjectByName('beamLoad')!,
    girder = box(0, -0.33, 0, 8.4, 0.66, 1.05, {on: load}),
    slings = [-1, 1].map(x =>
      capsule(new THREE.Vector3(x * 3.6, 0, -0.35), new THREE.Vector3(0, 9.5, -0.35), 0.05, {on: load}),
    ),
    card = box(0, 0, 0, 1.82, 1.87, 0.1, {on: group.getObjectByName('schedule')}),
    flanges = [-0.06, -0.6].map(y => box(0, y, 0, 8.4, 0.12, 1.05, {on: load}));

  const worst = {
      cloth: 0,
      clothDrawn: 0,
      arms: Infinity,
      armsBeam: Infinity,
      claws: 0,
      clawsHim: Infinity,
      coat: 0,
      sling: Infinity,
      card: Infinity,
      armsDoc: Infinity,
      clawsDoc: Infinity,
      docHim: Infinity,
    },
    out = new THREE.Vector3(),
    p = new THREE.Vector3(),
    s = new THREE.Vector3(),
    q = new THREE.Quaternion(),
    one = new THREE.Matrix4(),
    all = new THREE.Matrix4();
  const holds = (): Holds => ({L: {w: 0, dir: new THREE.Vector3(0, 1, 0)}, R: {w: 0, dir: new THREE.Vector3(0, 1, 0)}}),
    points = {
      handL: new THREE.Vector3(),
      handR: new THREE.Vector3(),
      palmL: new THREE.Vector3(),
      palmR: new THREE.Vector3(),
      chest: new THREE.Vector3(),
      head: new THREE.Vector3(),
    };

  /** how deep the worst free point of the cloth is in the girder or a claw, metres */
  function sunk() {
    let deep = 0;
    const solids = [girder, ...(shapes as (typeof girder)[]).slice(-4)].filter(shown).map(o => settle(o));
    rig.root.updateMatrixWorld(true);
    for (let n = 0; n < drape.away.length; n++) {
      if (!drape.away[n]) continue;
      p.fromArray(drape.points, n * 3).applyMatrix4(rig.root.matrixWorld);
      for (const o of solids) deep = Math.max(deep, -distance(o, p.x, p.y, p.z, out) / 1.7);
    }
    return deep;
  }

  let frames = 0;
  const dt = 1 / 30;
  const act = stop.performer as unknown as {
    step(dt: number, free: boolean): void;
    pose(o: typeof POSES.sit): number;
    hold(h: Holds): void;
  };
  /* the doctor's own head, chest and hands */
  const docShapes = stop.doctor;
  for (let t = 0; t < CUE.gone + 6; t += dt, frames++) {
    act.step(dt, true);
    const pose = structuredClone(t < 4 ? POSES.sit : POSES.sitB),
      hands = holds(),
      shoulder = new THREE.Vector3();
    act.pose(pose);
    act.hold(hands);
    if (hands.L.w > 0) {
      rig.arms.L.up.getWorldPosition(shoulder);
      hands.L.dir.subVectors(hands.L.to!, shoulder).normalize().applyQuaternion(rig.root.quaternion.clone().invert());
    }
    rig.pose(pose, t, {x: 0, y: 0}, hands, 1, t ? dt : 0);
    if (frames % 2 === 0) worst.cloth = Math.max(worst.cloth, sunk());
    rig.root.updateMatrixWorld(true);
    rig.bones.handL!.getWorldPosition(points.handL);
    stop.update!({time: t, hero: points, calm: false, near: true, him});
    slung.update(t, false, ride);
    scene.updateMatrixWorld(true);
    if (frames % 2 === 0) worst.clothDrawn = Math.max(worst.clothDrawn, sunk());

    const body = him.map(o => settle(o)),
      block = settle(girder),
      him2 = docShapes.filter(shown).map(o => settle(o));
    for (const d of him2)
      for (const b of body) {
        const a = new THREE.Vector3(d.at[0], d.at[1], d.at[2]),
          e = new THREE.Vector3(d.at[3], d.at[4], d.at[5]);
        worst.docHim = Math.min(worst.docHim, capsuleDistance(b, a, e, d.at[15]!, out));
      }
    scene.traverseVisible(o => {
      if (!(o instanceof THREE.InstancedMesh)) return;
      if (o.geometry.type === 'LatheGeometry' && o.castShadow) {
        /* an arm: its ribs as drawn */
        for (let i = 0; i < o.count; i++) {
          o.getMatrixAt(i, one);
          all.multiplyMatrices(o.matrixWorld, one).decompose(p, q, s);
          const r = 0.12 * s.x;
          for (const b of body) worst.arms = Math.min(worst.arms, distance(b, p.x, p.y, p.z, out) - r);
          for (const d of him2)
            if (i >= (o.count - 1) * d.from)
              worst.armsDoc = Math.min(worst.armsDoc, distance(d, p.x, p.y, p.z, out) - r);
          worst.armsBeam = Math.min(worst.armsBeam, distance(block, p.x, p.y, p.z, out) - r);
          for (const c of slings) worst.sling = Math.min(worst.sling, distance(settle(c), p.x, p.y, p.z, out) - r);
          /* the far end of an arm has its claw on the sheet's edge */
          if (i < o.count * 0.7) worst.card = Math.min(worst.card, distance(settle(card), p.x, p.y, p.z, out) - r);
        }
      } else if (o.count === 4 && frames % 2 === 0) {
        /* a claw's talons, point by point */
        const at = o.geometry.attributes.position!;
        for (let i = 0; i < 4; i++) {
          o.getMatrixAt(i, one);
          all.multiplyMatrices(o.matrixWorld, one);
          for (let v = 0; v < at.count; v += 3) {
            p.fromBufferAttribute(at, v).applyMatrix4(all);
            worst.claws = Math.max(worst.claws, -distance(block, p.x, p.y, p.z, out) / 1.7);
            for (const d of him2) worst.clawsDoc = Math.min(worst.clawsDoc, distance(d, p.x, p.y, p.z, out));
            for (const b of body) worst.clawsHim = Math.min(worst.clawsHim, distance(b, p.x, p.y, p.z, out));
          }
        }
      }
    });
    /* the doctor and his coat against the two flanges and what is between */
    if (frames % 4 === 0)
      scene.traverseVisible(o => {
        if (!(o instanceof THREE.Mesh) || o instanceof THREE.InstancedMesh) return;
        let root: THREE.Object3D | null = o;
        while (root && !root.userData.doctor) root = root.parent;
        if (!root) return;
        const at = o.geometry.attributes.position!;
        for (let v = 0; v < at.count; v += 5) {
          p.fromBufferAttribute(at, v).applyMatrix4(o.matrixWorld);
          for (const f of flanges) worst.coat = Math.max(worst.coat, -distance(settle(f), p.x, p.y, p.z, out) / 1.7);
        }
      });
  }
  stop.dispose?.();
  return worst;
}

describe.each([
  ['a desktop', false],
  ['a phone', true],
])('the act on %s', (_, narrow) => {
  it('passes through nothing', async () => {
    const worst = await play(narrow);
    console.log(narrow ? 'phone' : 'desktop', JSON.stringify(worst));
    expect(worst.cloth).toBeLessThanOrEqual(0.005);
    expect(worst.arms).toBeGreaterThanOrEqual(0);
    expect(worst.claws).toBeLessThanOrEqual(0.01);
    expect(worst.coat).toBeLessThanOrEqual(0.01);
    expect(worst.armsDoc).toBeGreaterThanOrEqual(0);
    expect(worst.clawsDoc).toBeGreaterThanOrEqual(0);
    expect(worst.docHim).toBeGreaterThanOrEqual(0);
    expect(worst.clawsHim).toBeGreaterThanOrEqual(0);
    expect(worst.sling).toBeGreaterThanOrEqual(-0.02);
    expect(worst.card).toBeGreaterThanOrEqual(-0.02);
  }, 180_000);
});
