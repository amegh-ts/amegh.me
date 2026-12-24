import * as THREE from 'three';
import {canvasTex, glow} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {box} from '@/engine/lib/props';
import {im, mesh} from '@/engine/lib/shapes';

/** a Kerala houseboat: a long dark hull with raised ends under a woven roof. About 13 long, bow along +x */
export function houseboat(parent: THREE.Object3D) {
  const g = new THREE.Group();
  parent.add(g);
  const rows = 22,
    pos: number[] = [],
    idx: number[] = [];
  for (let i = 0; i <= rows; i++) {
    const f = (i / rows) * 2 - 1,
      half = 1.35 * (1 - Math.abs(f) ** 3.2) + 0.04,
      rise = 1.7 * Math.abs(f) ** 4;
    for (const [y, w] of [
      [-0.5 + rise * 0.7, 0.35],
      [0.15 + rise * 0.9, 0.9],
      [0.75 + rise, 1],
    ])
      for (const s of [-1, 1]) pos.push(f * 6.6, y, s * half * w);
    if (i)
      for (const [a, b] of [
        [0, 2],
        [2, 4],
        [3, 1],
        [5, 3],
        [4, 5],
        [1, 0],
      ]) {
        const p = (i - 1) * 6;
        idx.push(p + a, p + b, p + 6 + a, p + b, p + 6 + b, p + 6 + a);
      }
  }
  const hull = new THREE.BufferGeometry();
  hull.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  hull.setIndex(idx);
  hull.computeVertexNormals();
  im(hull, toon(0x4a2f20, {side: THREE.DoubleSide}), 0, 0, 0, g, 1);
  /* woven palm mats bent over the cabin */
  const weave = canvasTex(256, 128, (c, w, h) => {
    c.fillStyle = '#b98a4e';
    c.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 8)
      for (let x = 0; x < w; x += 16) {
        c.fillStyle = (x / 16 + y / 8) % 2 ? '#a5763d' : '#cda063';
        c.fillRect(x, y, 15, 7);
      }
  });
  weave.wrapS = weave.wrapT = THREE.RepeatWrapping;
  weave.repeat.set(3, 2);
  const roof = (long: number, r: number, x: number, y: number) => {
    const shell = new THREE.CylinderGeometry(r, r, long, 20, 1, true, 0, Math.PI)
      .rotateZ(Math.PI / 2)
      .rotateX(-Math.PI / 2);
    shell.scale(1, 0.82, 1);
    im(shell, toon(0xffffff, {map: weave, side: THREE.DoubleSide}), x, y, 0, g, 1);
  };
  roof(6.4, 1.32, -0.7, 1.75);
  roof(2.2, 1.16, 3.4, 1.62);
  box(6.2, 1.1, 2.2, 0x8a5a34, -0.7, 1.25, 0, g, 1);
  for (let i = 0; i < 5; i++) {
    box(0.72, 0.62, 0.06, 0x5a3820, -3.1 + i * 1.2, 1.4, 1.12, g, 0.6);
    mesh(new THREE.PlaneGeometry(0.56, 0.46), flat(0xffd48a), -3.1 + i * 1.2, 1.4, 1.16, g);
  }
  for (const x of [2.5, 3.4, 4.3]) box(0.07, 1.1, 0.07, 0x5a3820, x, 1.2, 1.0, g, 0.5);
  glow(0xffb860, 3.4, 0.4, g, 3.4, 1.7, 0.6);
  return g;
}
