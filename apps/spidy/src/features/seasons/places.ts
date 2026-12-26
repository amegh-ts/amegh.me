/* where the city has room for a season's things, read from what the city has already built */
import * as THREE from 'three';
import type {Engine} from '@/engine/core/engine';
import {makeRandom} from '@/engine/lib/random';

export interface Spot {
  /** stop it is seen from */ stop: number;
  at: THREE.Vector3;
  yaw: number;
}

const M = new THREE.Matrix4(),
  P = new THREE.Vector3(),
  Q = new THREE.Quaternion(),
  S = new THREE.Vector3();

interface Box {
  x: number;
  z: number;
  w: number;
  d: number;
  y0: number;
  top: number;
}

const instanced = (engine: Engine) =>
  engine.scene.children.filter((o): o is THREE.InstancedMesh => o instanceof THREE.InstancedMesh);

/** every block of every building, read back from the walls the city drew */
function buildings(engine: Engine): Box[] {
  const boxes: Box[] = [];
  for (const m of instanced(engine)) {
    if (!m.geometry.attributes.aInfo) continue;
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, M);
      M.decompose(P, Q, S);
      boxes.push({x: P.x, z: P.z, w: S.x, d: S.z, y0: P.y, top: P.y + S.y});
    }
  }
  return boxes;
}

/** whether a building stands between two points, a little short of the far one */
function hidden(boxes: Box[], from: THREE.Vector3, to: THREE.Vector3) {
  const d = [to.x - from.x, to.y - from.y, to.z - from.z],
    o = [from.x, from.y, from.z],
    stop = 1 - 1.5 / from.distanceTo(to);
  return boxes.some(b => {
    const low = [b.x - b.w / 2, b.y0, b.z - b.d / 2],
      high = [b.x + b.w / 2, b.top, b.z + b.d / 2];
    let near = 0,
      far = stop;
    for (let k = 0; k < 3 && near <= far; k++) {
      const a = (low[k] - o[k]) / d[k],
        c = (high[k] - o[k]) / d[k];
      near = Math.max(near, Math.min(a, c));
      far = Math.min(far, Math.max(a, c));
    }
    return near <= far;
  });
}

/** how far ahead of a stop's camera a point lies, and how far to the side */
function seen(engine: Engine, i: number, x: number, z: number) {
  const {position: p, azimuth} = engine.places[i],
    a = (azimuth * Math.PI) / 180,
    dx = x - p[0],
    dz = z - p[2];
  return {ahead: -(dx * Math.sin(a) + dz * Math.cos(a)), aside: dx * Math.cos(a) - dz * Math.sin(a)};
}

/** a stop's camera as framing.ts will stand it; `shot` is how far its picture is pushed aside */
export function stopCamera(engine: Engine, i: number) {
  const {position, azimuth, elevation, middle = 1.6} = engine.places[i],
    shot = engine.view.shots[i],
    hero = new THREE.Vector3(...position).setY(position[1] + middle),
    camera = new THREE.PerspectiveCamera(engine.view.fov, engine.view.width / engine.view.height, 1, 900),
    a = (azimuth * Math.PI) / 180,
    e = (elevation * Math.PI) / 180,
    far = shot?.offset.length() ?? 14;
  camera.position
    .set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
    .multiplyScalar(far)
    .add(hero);
  camera.lookAt(hero);
  camera.updateMatrixWorld();
  return {camera, shot};
}

/** where on a stop's picture a point falls; null when hidden or off it */
function viewer(engine: Engine, boxes: Box[], i: number) {
  const {camera, shot} = stopCamera(engine, i),
    {side} = engine.places[i];
  const spot = new THREE.Vector3(),
    narrow = engine.view.narrow;
  /** the point of a floor at height `y` that shows at (x, y) of the picture */
  const onFloor = (x: number, y: number, floor: number) => {
    const way = new THREE.Vector3(x - (shot?.x ?? 0), y - (shot?.y ?? 0), 0.5).unproject(camera).sub(camera.position);
    return way.multiplyScalar((floor - camera.position.y) / way.y).add(camera.position);
  };
  const look = (point: THREE.Vector3) => {
    spot.copy(point).project(camera);
    const x = spot.x + (shot?.x ?? 0),
      y = spot.y + (shot?.y ?? 0),
      far = camera.position.distanceTo(point);
    /* on the picture, below the menu; on a phone above the card */
    if (spot.z > 1 || Math.abs(x) > 0.94 || y > 0.7 || y < (narrow ? -0.15 : -0.96)) return null;
    /* the card lies over the half he does not stand in, and nothing should crowd him */
    const under = !narrow && x * side < -0.1 && y > -0.62 && y < 0.6,
      crowding = Math.abs(x - (shot?.x ?? 0)) < 0.16;
    const to = point.clone();
    /* asked only of the places worth having, nearest first: the dearest part of the search */
    return {
      x,
      y,
      far,
      cost: far + (under ? 80 : 0) + (crowding ? 30 : 0),
      open: () => !hidden(boxes, camera.position, to),
    };
  };
  return Object.assign(look, {onFloor});
}

/** UniTide's own roof is all its camera sees of the ground: two places on its floor, in front of him */
export function teamRoof(engine: Engine): Spot[] {
  const stop = engine.stops.findIndex(s => s.id === 'unitide');
  if (stop < 0) return [];
  const {position, azimuth} = engine.places[stop],
    {onFloor} = viewer(engine, [], stop),
    narrow = engine.view.narrow;
  return (
    narrow
      ? /* clear of the board, above the card */
        [[-0.42, -0.1]]
      : [
          [-0.34, -0.58],
          [0.34, -0.72],
        ]
  ).map(([x, y]) => ({
    stop,
    at: onFloor(x, y, position[1]),
    yaw: (azimuth * Math.PI) / 180,
  }));
}

/** places on the flat roofs below each stop, nearest to what its camera looks at first */
export function roofSpots(engine: Engine, perStop: number): Spot[] {
  const boxes = buildings(engine),
    clutter: THREE.Vector3[] = [];
  for (const m of instanced(engine)) {
    if (m.geometry.attributes.aInfo) continue;
    for (let i = 0; i < m.count; i++) {
      m.getMatrixAt(i, M);
      clutter.push(new THREE.Vector3().setFromMatrixPosition(M));
    }
  }
  const inside = (b: Box, x: number, z: number, room = 0) =>
    Math.abs(x - b.x) < b.w / 2 + room && Math.abs(z - b.z) < b.d / 2 + room;
  const rnd = makeRandom(701),
    taken: THREE.Vector3[] = [];
  return engine.places.flatMap(({position: [sx, sy, sz], azimuth}, stop) => {
    const found: {at: THREE.Vector3; box: Box; cost: number; open: () => boolean}[] = [],
      look = viewer(engine, boxes, stop),
      head = new THREE.Vector3();
    for (const b of boxes) {
      if (b.top > sy - 1 || b.top < sy - 45 || inside(b, sx, sz, 1)) continue;
      for (let x = b.x - b.w / 2 + 3.2; x <= b.x + b.w / 2 - 3.2; x += 2.4)
        for (let z = b.z - b.d / 2 + 3; z <= b.z + b.d / 2 - 3; z += 2.4) {
          if (Math.abs(x - sx) > 90 || Math.abs(z - sz) > 90) continue;
          const on = look(head.set(x, b.top + 0.6, z));
          if (on && on.far < 120)
            found.push({at: new THREE.Vector3(x, b.top, z), box: b, cost: on.cost, open: on.open});
        }
    }
    found.sort((a, b) => a.cost - b.cost);
    const chosen: Spot[] = [];
    for (const {at, box, open} of found) {
      if (chosen.length >= perStop) break;
      if (taken.some(t => t.distanceTo(at) < 6)) continue;
      /* nothing stands on a step of the same building, or in a tank */
      if (boxes.some(o => o !== box && o.top > box.top + 0.1 && o.y0 < box.top + 1 && inside(o, at.x, at.z, 2.5)))
        continue;
      if (clutter.some(c => Math.abs(c.y - box.top) < 2 && Math.hypot(c.x - at.x, c.z - at.z) < 2.6)) continue;
      if (!open()) continue;
      taken.push(at);
      chosen.push({stop, at, yaw: (azimuth * Math.PI) / 180 + rnd(-0.25, 0.25)});
    }
    return chosen;
  });
}

/** street trees each stop looks down on: their mesh, instance and place */
export function treeSpots(engine: Engine, perStop: number) {
  const mesh = engine.scene.getObjectByName('street-trees') as THREE.InstancedMesh | undefined;
  if (!mesh) return {mesh, spots: [] as (Spot & {index: number})[]};
  const all: THREE.Vector3[] = [];
  for (let i = 0; i < mesh.count; i++) {
    mesh.getMatrixAt(i, M);
    all.push(new THREE.Vector3().setFromMatrixPosition(M));
  }
  const taken = new Set<number>(),
    boxes = buildings(engine),
    head = new THREE.Vector3();
  const spots = engine.places.flatMap((_, stop) => {
    const look = viewer(engine, boxes, stop),
      near = all
        .map((at, index) => ({
          at,
          index,
          on: seen(engine, stop, at.x, at.z).ahead < 150 ? look(head.copy(at).setY(at.y + 6)) : null,
        }))
        .filter(t => t.on && !taken.has(t.index))
        .sort((a, b) => a.on!.cost - b.on!.cost),
      chosen: (Spot & {index: number})[] = [];
    for (const {at, index, on} of near) {
      if (chosen.length >= perStop) break;
      if (!on!.open()) continue;
      taken.add(index);
      chosen.push({stop, index, at, yaw: index * 2.4});
    }
    return chosen;
  });
  return {mesh, spots};
}

/** pavement along the avenue that a stop's camera looks down on, for a seller */
export function pavementSpots(engine: Engine, perStop: number): Spot[] {
  const taken: THREE.Vector3[] = [],
    boxes = buildings(engine),
    head = new THREE.Vector3();
  return engine.places.flatMap(({position: [, , sz]}, stop) => {
    const look = viewer(engine, boxes, stop),
      found: {at: THREE.Vector3; cost: number; open: () => boolean}[] = [];
    for (const side of [-1, 1])
      for (let z = sz + 10; z > sz - 110; z -= 9) {
        /* the harbour has no pavement on that side */
        if (side < 0 && z < -236 && z > -322) continue;
        const at = new THREE.Vector3(side * 11.3, 0.5, z),
          on = look(head.copy(at).setY(2.5));
        if (on) found.push({at, cost: on.cost, open: on.open});
      }
    found.sort((a, b) => a.cost - b.cost);
    const chosen: Spot[] = [];
    for (const f of found) {
      if (chosen.length >= perStop) break;
      if (taken.some(t => t.distanceTo(f.at) < 16) || !f.open()) continue;
      taken.push(f.at);
      chosen.push({stop, at: f.at, yaw: f.at.x > 0 ? -Math.PI / 2 : Math.PI / 2});
    }
    return chosen;
  });
}
