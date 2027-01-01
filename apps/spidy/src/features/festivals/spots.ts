/* where the city has room for decorations, seen from the camera of each stop */
import * as THREE from 'three';
import {AVE, BLOCK, LOT, Z0} from '@/engine/city/layout';
import {v} from './shapes';
import type {Stage} from './stage';

/** stops, by number */
export const COVER = 0,
  OPPAM = 1,
  TRACE = 2,
  TRAVALET = 3,
  UNITIDE = 4,
  EXPERIENCE = 6,
  CONTACT = 7;

/** pavement chai stalls of features/kozhikode/chai.ts: x, z */
export const CHAI = [
  [11.6, -52],
  [-11.6, -640],
];

/** the stall's own frame: front to +z, toward the street */
export const chaiFrame = ([x, z]: number[]) =>
  new THREE.Matrix4().compose(
    v(x, 0.5, z),
    new THREE.Quaternion().setFromAxisAngle(v(0, 1, 0), x > 0 ? -Math.PI / 2 : Math.PI / 2),
    v(1.5, 1.5, 1.5),
  );

/** the roof a stop stands on: the whole lot, its top and the top of its low wall */
export function roofOf(stage: Stage, stop: number) {
  const {position, roof} = stage.engine.places[stop],
    [x, y, z] = position,
    side = Math.sign(x),
    back = Z0 - z,
    block = Math.floor(back / BLOCK),
    plot = Math.floor((back - block * BLOCK) / LOT),
    top = y - (roof?.ledge ? 0.5 : 0);
  return {
    side,
    /** toward the avenue */ street: side * AVE,
    far: side * 30,
    near: Z0 - block * BLOCK - plot * LOT,
    off: Z0 - block * BLOCK - (plot + 1) * LOT,
    floor: top,
    wall: top + 0.5,
  };
}

/** the line strung behind the task board: two poles, their feet on the deck and clear of the parapet round it. It ends
    left of where he stands: he leaves this roof backwards over its middle, and would go through a longer one.
    `at` is a point of the line, `x` along it in the stop's frame and `y` over the deck */
export function teamLine(stage: Stage) {
  const r = roofOf(stage, UNITIDE),
    frame = stage.stopFrame(UNITIDE),
    back = frame.clone().invert(),
    /* half the coping of the parapet on the roof's edge, and room to spare */
    inset = 0.28 + 0.5,
    clamp = THREE.MathUtils.clamp,
    x0 = Math.min(r.street, r.far) + inset,
    x1 = Math.max(r.street, r.far) - inset,
    feet = [
      [-11, -3.4],
      [-3.4, -4.2],
    ].map(([x, z]) => {
      const p = v(x, 0, z).applyMatrix4(frame);
      return v(clamp(p.x, x0, x1), r.floor, clamp(p.z, r.off + inset, r.near - inset));
    }),
    [a, b] = feet.map(p => p.clone().applyMatrix4(back));
  return {
    feet,
    tops: feet.map(p => v(p.x, p.y + 6, p.z)),
    at: (x: number, y: number) => v(x, y, a.z + ((b.z - a.z) * (x - a.x)) / (b.x - a.x)).applyMatrix4(frame),
  };
}

/** finds the faces of the buildings that front the avenue */
export function makeWalls(stage: Stage) {
  const city = stage.engine.scene.children.filter(
      o => o instanceof THREE.InstancedMesh && !!o.geometry.attributes.aInfo,
    ),
    ray = new THREE.Raycaster(),
    from = v(0, 0, 0),
    way = v(0, 0, 0);
  ray.far = AVE + 2;
  /** whether a building stands at the kerb here, on side -1 or 1, as high as `y` */
  return (side: number, y: number, z: number) => {
    ray.set(from.set(0, y, z), way.set(side, 0, 0));
    const hit = ray.intersectObjects(city, false)[0];
    return !!hit && Math.abs(hit.point.x) < AVE + 0.6;
  };
}

/** true when something put here would stand between a stop's camera and him */
export function blocksView(stage: Stage, p: THREE.Vector3, room = 6) {
  return stage.engine.places.some(({position: [x, y, z], azimuth}) => {
    if (Math.abs(p.y - y) > 9) return false;
    const a = (azimuth * Math.PI) / 180,
      t = Math.max(0, Math.min(14, (p.x - x) * Math.sin(a) + (p.z - z) * Math.cos(a)));
    return Math.hypot(p.x - x - Math.sin(a) * t, p.z - z - Math.cos(a) * t) < room;
  });
}
