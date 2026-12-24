import * as THREE from 'three';
import type {SceneFrame} from '@/engine/core/types';
import {store} from '@/app/store';
import {glow} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {V} from '@/engine/lib/math';
import {NARROW, label} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';
import {im, ink, mesh} from '@/engine/lib/shapes';
import {HUB, makeWeb, onWeb, TALL, WIDE} from './web';

/** name, colour, and the spoke of the web it is stuck to, in degrees clockwise from the top */
const LIST: [string, number, number][] = [
  ['FRONTEND', 0xc8202c, -128],
  ['BACKEND', 0xf0a020, -90],
  ['MOBILE', 0xff5c52, -52],
  ['DATA', 0x1b1820, 35],
  ['CLOUD', 0x2f74d0, 72],
  ['PAYMENTS', 0xff5c52, 108],
  ['QUALITY', 0x8c1420, 145],
];
const R = 0.34;

/** powers as charged orbs, caught in a great web: each one glued on with silk and wrapped in a few threads */
export function orbs(g: THREE.Group) {
  const web = makeWeb(g),
    rnd = makeRandom(5),
    silk = flat(0xfffaf2, {side: THREE.DoubleSide}),
    gob = new THREE.IcosahedronGeometry(1, 2),
    wrap = new THREE.TorusGeometry(R * 1.015, 0.011, 5, 40);
  const items = LIST.map(([name, c, spoke]) => {
    const o = new THREE.Group(),
      at = onWeb(spoke, 1);
    g.add(o);
    ink(
      mesh(
        new THREE.SphereGeometry(R, 24, 16),
        toon(c, {emissive: c, emissiveIntensity: 0.3, rim: 0.9, rimColor: 0xffffff}),
        0,
        0,
        0,
        o,
      ),
      1.6,
    );
    glow(c, 1.5, 0.4, o);
    /* splayed fingers of silk hold it to the web behind it */
    const arms = 11;
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2 + rnd(-0.12, 0.12),
        long = R + rnd(0.12, 0.25),
        w = rnd(0.035, 0.06),
        s = new THREE.Shape();
      s.moveTo(R * 0.72, -w);
      s.quadraticCurveTo(R * 1.12, -w * 0.3, long, -0.008);
      s.lineTo(long, 0.008);
      s.quadraticCurveTo(R * 1.12, w * 0.3, R * 0.72, w);
      mesh(new THREE.ShapeGeometry(s, 5), silk, 0, 0, -0.13, o).rotation.z = a;
      mesh(gob, silk, Math.cos(a) * long, Math.sin(a) * long, -0.13, o).scale.set(0.022, 0.022, 0.012);
    }
    /* a few turns of thread across it, crossing off the middle */
    for (let i = 0; i < 4; i++)
      mesh(wrap, silk, 0, 0, 0, o).rotation.set(rnd(-0.5, 0.5), Math.PI / 2 + rnd(-0.75, 0.75), i * 0.8 + rnd(0.4));
    const wide = NARROW ? (Math.min(innerWidth, innerHeight * 0.6) < 350 ? 1.45 : 1.25) : 1.15,
      plate = new THREE.Group(),
      l = label(name, wide);
    plate.position.set(0, -0.6, 0.12);
    plate.rotation.z = rnd(-0.045, 0.045);
    plate.add(l);
    o.add(plate);
    /* the name is stuck on too: a gob of web on each upper corner, with a thread up to the orb */
    for (const s of [-1, 1]) {
      const x = s * (wide / 2 - 0.07),
        y = wide * 0.15 - 0.03;
      im(gob, silk, x, y, 0.02, plate, 0.6).scale.set(0.062, 0.05, 0.03);
      mesh(gob, silk, x + s * 0.05, y - 0.05, 0.02, plate).scale.set(0.03, 0.04, 0.02);
      const from = V(x, y, 0.01),
        to = V(s * R * 0.75, 0.6 - R * 0.62, -0.1),
        line = mesh(new THREE.CylinderGeometry(0.009, 0.014, from.distanceTo(to), 5), silk, 0, 0, 0, plate);
      line.position.lerpVectors(from, to, 0.5);
      line.quaternion.setFromUnitVectors(V(0, 1, 0), to.sub(from).normalize());
    }
    return {o, at, wide};
  });
  const spot = V(),
    /** his own web on its way to the big one: where it lands and when */ shot = {
      x: 0,
      y: 0,
      at: Infinity,
      fired: false,
    };
  let before: number | null = null,
    here = false,
    /** the moment his hands reach the web */ lands = Infinity;
  return {
    items: items.map(it => it.o),
    /** which one is under a point of the screen: the orb itself or its name plate */
    pick(x: number, y: number, toScreen: (p: THREE.Vector3) => readonly number[]) {
      let best: number | null = null,
        least = Infinity;
      items.forEach(({o, wide}, i) => {
        const on = (px: number, py: number) => toScreen(o.localToWorld(spot.set(px, py, 0.1))),
          [cx, cy] = on(0, 0),
          [ex, ey] = on(R * 1.4, 0),
          [l, t] = on(-wide / 2, -0.6 + wide * 0.17),
          [r, b] = on(wide / 2, -0.6 - wide * 0.17),
          far = Math.hypot(x - cx, y - cy),
          hit = far < Math.max(22, Math.hypot(ex - cx, ey - cy)) || (x > l && x < r && y > t && y < b);
        if (hit && far < least) {
          least = far;
          best = i;
        }
      });
      return best;
    },
    /** he shoots along the web he sits on: the point under the pointer, never through himself nor past the rim */
    target(ray: THREE.Ray) {
      const from = g.worldToLocal(ray.origin.clone()).sub(HUB),
        way = ray.direction.clone().transformDirection(g.matrixWorld.clone().invert());
      from.addScaledVector(way, -from.z / way.z).setZ(0);
      const out = Math.max(0.01, Math.hypot(from.x / WIDE, from.y / TALL));
      from.multiplyScalar(Math.min(1.5, Math.max(0.62, out)) / out);
      Object.assign(shot, {x: from.x, y: from.y, fired: true});
      return g.localToWorld(from.add(HUB));
    },
    dispose: web.dispose,
    update: ({time: t, calm, near}: SceneFrame) => {
      const {power} = store.get();
      /* the web shivers where he grabs it, and where the visitor points */
      if (near && !here) lands = t + 0.4;
      if (shot.fired) Object.assign(shot, {at: t + 0.32, fired: false});
      if (t > shot.at) {
        web.pluck(shot.x, shot.y);
        shot.at = Infinity;
      }
      if (near && t > lands) {
        web.pluck(0, 0);
        lands = Infinity;
      } else if (power !== before && power !== null) web.pluck(items[power].at.x, items[power].at.y);
      here = near;
      before = power;
      web.update(t, calm);
      items.forEach(({o, at}, i) => {
        const k = o.scale.x + ((power === i ? 1.2 : 1) - o.scale.x) * 0.2,
          tilt = calm ? 0 : 0.03 * Math.sin(t * 0.9 + i * 1.7);
        o.position.copy(HUB).add(at);
        o.position.z += (calm ? 0 : web.sway(at.x, at.y)) + 0.16 + (k - 1) * 1.6;
        o.rotation.set(tilt, tilt * 1.4, 0);
        o.scale.setScalar(k);
      });
    },
  };
}
