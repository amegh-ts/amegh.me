/* what stands on the flat roofs below the stops that are no stop's own: parapet walls, patches of newer felt, air
   units, vents, a hatch and a black water tank. Three instanced drawings for the whole city. Not a swap itself */
import * as THREE from 'three/webgpu';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {toon} from '@/engine/lib/materials';
import {makeRandom} from '@/engine/lib/random';
import type {StopPlace} from '@/engine/core/types';

function paint(geo: THREE.BufferGeometry, color: number) {
  const out = geo.index ? geo.toNonIndexed() : geo,
    c = new THREE.Color(color),
    n = out.attributes.position!.count,
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  out.setAttribute('color', new THREE.BufferAttribute(a, 3));
  out.deleteAttribute('uv');
  return out;
}
const box = (w: number, h: number, d: number, x: number, y: number, z: number, c: number) =>
  paint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c);
const drum = (top: number, foot: number, h: number, x: number, y: number, z: number, c: number, sides = 8) =>
  paint(new THREE.CylinderGeometry(top, foot, h, sides).translate(x, y + h / 2, z), c);

/** a weathered air unit on two feet, with its fan and grille: stands in for the original's bare pale blocks */
export const airBox = () =>
  mergeGeometries([
    box(0.14, 0.14, 1.3, -0.6, 0, 0, 0x2e2f31),
    box(0.14, 0.14, 1.3, 0.6, 0, 0, 0x2e2f31),
    box(1.6, 0.82, 1.05, 0, 0.14, 0, 0x6c6e6a),
    drum(0.36, 0.36, 0.08, 0.34, 0.96, 0, 0x232527, 6),
    box(0.6, 0.55, 0.05, -0.4, 0.27, 0.53, 0x333537),
  ])!;

/** an air unit with its fan, a pair of vents and a roof hatch */
const plant = () =>
  mergeGeometries([
    box(0.14, 0.14, 1, -0.6, 0, 0, 0x2e2f31),
    box(0.14, 0.14, 1, 0.6, 0, 0, 0x2e2f31),
    box(1.7, 0.85, 1.1, 0, 0.14, 0, 0x8b8d88),
    drum(0.4, 0.4, 0.07, 0.3, 0.99, 0, 0x232527, 10),
    drum(0.09, 0.09, 0.1, 0.3, 1.04, 0, 0x6d6f6c, 6),
    box(0.55, 0.5, 0.04, -0.45, 0.3, 0.57, 0x3b3d3f),
    drum(0.13, 0.13, 0.75, 1.55, 0, -0.5, 0x6f7072),
    drum(0.28, 0.24, 0.14, 1.55, 0.75, -0.5, 0x55575a),
    drum(0.09, 0.09, 0.45, 1.9, 0, 0.2, 0x6f5548),
    box(1.1, 0.3, 1.1, -2, 0, 0.3, 0x6c6a66),
    box(1, 0.08, 1, -2, 0.3, 0.3, 0x474240),
    box(0.3, 0.06, 0.08, -2, 0.38, 0.7, 0x9a9c9d),
  ])!;

/** a black tank on a low stand with its pipe, and a short duct */
const tank = () =>
  mergeGeometries([
    box(1.7, 0.35, 1.7, 0, 0, 0, 0x74716b),
    drum(0.72, 0.75, 1.3, 0, 0.35, 0, 0x26282a, 10),
    drum(0.77, 0.77, 0.07, 0, 0.7, 0, 0x1b1d1f, 10),
    drum(0.77, 0.77, 0.07, 0, 1.2, 0, 0x1b1d1f, 10),
    drum(0.28, 0.72, 0.3, 0, 1.65, 0, 0x26282a, 10),
    drum(0.3, 0.3, 0.1, 0, 1.93, 0, 0x1b1d1f, 8),
    box(0.1, 0.1, 2.2, 0.82, 0.05, 1, 0x6e7478),
    box(0.1, 1.1, 0.1, 0.82, 0.05, 0, 0x6e7478),
    box(2.4, 0.4, 0.5, -1.9, 0.08, -0.6, 0x7f8486),
    box(0.6, 0.7, 0.6, -3, 0, -0.6, 0x7f8486),
  ])!;

export function roofKit(scene: THREE.Scene, boxes: number[][], places: StopPlace[], mobile: boolean) {
  const rand = makeRandom(5099),
    range = mobile ? 48 : 85;
  rand();
  const inside = ([x, z, w, d, a, b]: number[], px: number, py: number, pz: number) =>
    Math.abs(px - x!) < w! / 2 && Math.abs(pz - z!) < d! / 2 && py > a! && py < b!;
  /* flat things as one box stretched: walls round the edge, and felt */
  const slabs: {at: [number, number, number]; size: [number, number, number]; tint: number}[] = [],
    plants: [number, number, number, number][] = [],
    tanks: [number, number, number, number][] = [];
  for (const b of boxes) {
    const [x, z, w, d, , top] = b as [number, number, number, number, number, number];
    const near = places.some(
      ({position: [sx, sy, sz]}) =>
        Math.hypot(x - sx, z - sz) < range && top < sy - 0.5 && top > sy - 48 && !inside(b, sx, b[4]! + 0.1, sz),
    );
    if (!near || w < 5 || d < 5) continue;
    const open = (px: number, pz: number) => !boxes.some(o => o !== b && inside(o, px, top + 0.3, pz));
    const tone = [0x8a857c, 0x79746c, 0x8f7f70, 0x6f7276][(rand() * 4) | 0]!,
      high = rand(0.45, 0.85);
    for (const [px, pz, sw, sd] of [
      [x, z - d / 2 + 0.17, w, 0.34],
      [x, z + d / 2 - 0.17, w, 0.34],
      [x - w / 2 + 0.17, z, 0.34, d - 0.68],
      [x + w / 2 - 0.17, z, 0.34, d - 0.68],
    ] as const) {
      if (!open(px, pz)) continue;
      slabs.push({at: [px, top, pz], size: [sw, high, sd], tint: tone});
      slabs.push({at: [px, top + high, pz], size: [sw + 0.14, 0.09, sd + 0.14], tint: 0xa39c8e});
    }
    for (let i = 0; i < 2; i++) {
      const sw = rand(1.6, w * 0.5),
        sd = rand(1.4, d * 0.4),
        px = x + rand(-1, 1) * (w / 2 - sw / 2 - 0.5),
        pz = z + rand(-1, 1) * (d / 2 - sd / 2 - 0.5);
      if (open(px, pz))
        slabs.push({at: [px, top, pz], size: [sw, 0.025 + i * 0.008, sd], tint: i ? 0x3c3d40 : 0x66615a});
    }
    /* one in each of two far corners, so nothing meets */
    const side = rand() < 0.5 ? -1 : 1,
      a: [number, number] = [x + side * (w / 2 - 3.4), z - d / 2 + 2],
      c: [number, number] = [x - side * (w / 2 - 2), z + d / 2 - 2.4];
    if (w > 8 && open(...a)) plants.push([a[0], top, a[1], rand() < 0.5 ? 0 : Math.PI]);
    if (rand() < 0.65 && w > 8 && open(...c)) tanks.push([c[0], top, c[1], side < 0 ? 0 : Math.PI]);
  }
  const M = new THREE.Matrix4(),
    P = new THREE.Vector3(),
    Q = new THREE.Quaternion(),
    S = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0),
    C = new THREE.Color();
  const mat = toon(0xffffff, {vertexColors: true, surface: 'stone'} as Parameters<typeof toon>[1]),
    out: THREE.InstancedMesh[] = [];
  const add = (geo: THREE.BufferGeometry, n: number, each: (i: number, mesh: THREE.InstancedMesh) => void) => {
    if (!n) return;
    const m = new THREE.InstancedMesh(geo, mat, n);
    for (let i = 0; i < n; i++) each(i, m);
    m.frustumCulled = false;
    m.receiveShadow = true;
    m.matrixAutoUpdate = false;
    scene.add(m);
    out.push(m);
  };
  add(box(1, 1, 1, 0, 0, 0, 0xffffff), slabs.length, (i, m) => {
    const {at, size, tint} = slabs[i]!;
    m.setMatrixAt(i, M.compose(P.set(...at), Q.identity(), S.set(...size)));
    m.setColorAt(i, C.set(tint));
  });
  for (const [geo, list] of [
    [plant(), plants],
    [tank(), tanks],
  ] as const)
    add(geo, list.length, (i, m) => {
      const [x, y, z, yaw] = list[i]!;
      m.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(up, yaw), S.set(1, 1, 1)));
    });
  return out;
}
