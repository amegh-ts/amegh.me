import * as THREE from 'three';
import type {SceneFrame} from '@/engine/core/types';
import {flat, toon} from '@/engine/lib/materials';
import {V} from '@/engine/lib/math';
import {NARROW, box, cyl, label} from '@/engine/lib/props';
import {rnd} from '@/engine/lib/random';
import {ink, mesh} from '@/engine/lib/shapes';
import {hung, windIn} from '@/engine/sky/wind';

/* messages drop into the ledger and become rows, clear of the hero */
export type Ledger = ReturnType<typeof ledger>;
export function ledger(g: THREE.Group) {
  const wall = new THREE.Group();
  /* an upright phone sees far less to his left: smaller and nearer to him, so the whole board is in, and lower, so
     that whoever stands on it is under the menu */
  wall.position.set(NARROW ? -1.75 : -3.9, NARROW ? 0.55 : 1.45, -4.4);
  wall.rotation.y = 0.24;
  wall.scale.setScalar(NARROW ? 0.64 : 0.84);
  wall.name = 'ledgerWall';
  g.add(wall);
  /* nothing joins it to him or to his thread, so only the wind moves it: a small swing on its two long cables */
  const home = wall.position.clone(),
    /** from the middle of the board up to where the cables are tied */ drop = 42.4 * wall.scale.x,
    tied = V(),
    sway = (time: number, calm: boolean) => {
      const wind = windIn(g.rotation.y + wall.rotation.y);
      wall.rotation.x = calm ? 0 : -hung(drop, time, 1.7, wind.z, 0.004, 0.003);
      wall.rotation.z = calm ? 0 : hung(drop, time, 0, wind.x, 0.004, 0.003);
      /* turned about the ties at the top, not about its own middle */
      tied.set(0, drop, 0).applyQuaternion(wall.quaternion).negate();
      wall.position.copy(home).add(tied);
      wall.position.y += drop;
    };
  box(4.6, 5, 0.2, 0xfff5e1, 0, 0, -0.14, wall, 2);
  box(4.6, 0.7, 0.24, 0xc8202c, 0, 2.15, -0.12, wall);
  for (const x of [-2, 2]) cyl(0.05, 0.05, 40, 0x0d0b1a, x, 22.4, -0.14, wall, 6);
  const head = label('THE LEDGER', 2.6, '#1b1820', '#fff5e1');
  head.position.set(0, 2.15, 0.04);
  wall.add(head);
  const cols = [0xc8202c, 0x1b1820, 0xff5c52, 0x8a8088];
  const slot = (i: number) => V(0, 1.4 - i * 0.55, 0.06);
  for (let i = 0; i < 7; i++) {
    const p = slot(i);
    mesh(new THREE.BoxGeometry(4.1, 0.03, 0.02), flat(0xb9a98a), 0, p.y - 0.27, 0, wall);
  }
  const bubble = (c: number) => {
    const s = new THREE.Shape(),
      w = 0.62,
      h = 0.36,
      r = 0.16;
    s.moveTo(-w + r, h);
    s.lineTo(w - r, h);
    s.quadraticCurveTo(w, h, w, h - r);
    s.lineTo(w, -h + r);
    s.quadraticCurveTo(w, -h, w - r, -h);
    s.lineTo(-w * 0.25, -h);
    s.lineTo(-w * 0.62, -h - 0.24);
    s.lineTo(-w * 0.55, -h);
    s.lineTo(-w + r, -h);
    s.quadraticCurveTo(-w, -h, -w, -h + r);
    s.lineTo(-w, h - r);
    s.quadraticCurveTo(-w, h, -w + r, h);
    const geo = new THREE.ExtrudeGeometry(s, {depth: 0.12, bevelEnabled: false, curveSegments: 5});
    geo.translate(0, 0, -0.06);
    const m = ink(mesh(geo, toon(0x8fe0ff, {emissive: 0x1c6f9c, emissiveIntensity: 0.5}), 0, 0, 0, g), 1.6);
    for (let k = 0; k < 2; k++)
      mesh(
        new THREE.BoxGeometry(k ? 0.5 : 0.82, 0.085, 0.02),
        flat(k ? c : 0x1b1820),
        k ? -0.16 : 0,
        0.11 - k * 0.22,
        0.075,
        m,
      );
    return m;
  };
  const row = (c: number) => {
    const r = new THREE.Group();
    mesh(new THREE.CircleGeometry(0.17, 16), flat(c), -1.7, 0, 0.02, r);
    mesh(new THREE.PlaneGeometry(1.7, 0.11), flat(0x1b1820), -0.45, 0.08, 0.02, r);
    mesh(new THREE.PlaneGeometry(1.1, 0.08), flat(0x9a8fb8), -0.75, -0.11, 0.02, r);
    mesh(new THREE.PlaneGeometry(0.7, 0.2), flat(c), 1.45, 0, 0.02, r);
    wall.add(r);
    return r;
  };
  const items = Array.from({length: 7}, (_, i) => ({
    b: bubble(cols[i % 4]),
    r: row(cols[i % 4]),
    x: rnd(-1.3, 1.3),
    s: rnd(-0.2, 0.2),
  }));
  items.forEach(it => {
    g.remove(it.b);
    it.b.userData.airy = true;
    wall.add(it.b);
  });
  const off = V();
  const update = ({time: t, calm, near, hero}: SceneFrame) => {
    sway(t, calm);
    /* on an upright phone the board would fill the picture behind him as he leaves: it is hauled up out of the way */
    if (NARROW) {
      g.worldToLocal(off.copy(hero.chest));
      const gone = Math.min(1, Math.max(0, (Math.hypot(off.x, off.z) - 0.8) / 2.2));
      wall.position.y += 7 * gone * gone * (3 - 2 * gone);
    }
    items.forEach((it, i) => {
      const q = calm ? (i < 5 ? 0.9 : 0) : (t * 0.12 + i / 7) % 1,
        p = slot(i),
        done = q > 0.42;
      it.r.position.copy(p);
      it.r.visible = done && q < 0.985;
      it.b.visible = near && q < 0.45 && !calm;
      if (done) {
        const k = Math.min(1, (q - 0.42) * 16);
        it.r.scale.setScalar(1 + Math.sin(k * Math.PI) * 0.12);
      }
      const k = Math.min(1, q / 0.42),
        e = k * k * (3 - 2 * k),
        out = Math.max(0, (q - 0.42) / 0.03);
      /* down past the side of the board, then in under the title */
      {
        const z = 1 - e;
        it.b.position.set(
          (NARROW ? -1 : 1) * (z * z * (3 + it.x * 0.3) + 2 * z * e * 3.1) - 0.2 * e * e,
          z * z * 8 + 2 * z * e * (p.y + 0.2) + p.y * e * e,
          0.55 - 0.2 * e,
        );
      }
      it.b.rotation.set(0, 0, it.s * (1 - e) + Math.sin(t * 2.4 + i) * 0.06 * (1 - e));
      it.b.scale.setScalar(Math.max(0.001, (0.95 - 0.3 * e) * (1 - out)));
    });
  };
  /** `carried`: the message on its way right now, 0 to 1, if there is one, and where it is on the board */
  const carried = (t: number, out: THREE.Vector3) => {
    for (const [i, it] of items.entries()) {
      const q = (t * 0.12 + i / 7) % 1;
      if (q > 0.24 && q < 0.4) {
        out.copy(it.b.position);
        return (q - 0.24) / 0.16;
      }
    }
    return null;
  };
  return {wall, update, carried};
}
