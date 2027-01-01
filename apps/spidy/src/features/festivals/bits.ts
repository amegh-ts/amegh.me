/* small private helpers of the flower and cloth dressings: things repeated by the hundred in one drawing call,
 * painted things too small for an ink line, hanging cloth, and the hour the city is showing */
import {query} from '@/app/forced';
import * as THREE from 'three';
import {AVE} from '@/engine/city/layout';
import {canvasTex, type Draw} from '@/engine/lib/canvas';
import {toon} from '@/engine/lib/materials';
import {hung, windIn} from '@/engine/sky/wind';
import {kozhikodeToday} from '@/content/festivals';
import {merge, rod, v} from './shapes';
import type {Stage, Zone} from './stage';

/** the hour the city is showing: the address may say, else Kozhikode's clock */
export function hourNow() {
  const asked = new URLSearchParams(query()).get('hour');
  return asked === null || Number.isNaN(Number(asked)) ? kozhikodeToday().hour : Number(asked);
}
export interface Placed {
  at: THREE.Matrix4;
  color?: number;
}
const Q = new THREE.Quaternion(),
  E = new THREE.Euler();
export const place = (p: THREE.Vector3, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) =>
  new THREE.Matrix4().compose(p, Q.setFromEuler(E.set(rx, ry, rz)), v(sx, sy, sz));

/** one shape many times over */
export function many(stage: Stage, key: Zone, geo: THREE.BufferGeometry, mat: THREE.Material, list: Placed[]) {
  const m = new THREE.InstancedMesh(geo, mat, list.length),
    c = new THREE.Color();
  list.forEach((p, i) => {
    m.setMatrixAt(i, p.at);
    if (p.color !== undefined) m.setColorAt(i, c.set(p.color));
  });
  m.computeBoundingSphere();
  stage.mesh(key, m);
  return m;
}

/** painted parts too small or too many for an ink outline */
export function plain(stage: Stage, key: Zone, parts: THREE.BufferGeometry[], frame?: THREE.Matrix4) {
  const geo = merge(parts);
  if (frame) geo.applyMatrix4(frame);
  const m = new THREE.Mesh(geo, toon(0xffffff, {vertexColors: true, side: THREE.DoubleSide}));
  m.receiveShadow = true;
  stage.mesh(key, m);
  return m;
}

/** a hanging cloth, its top edge at y 0, front to +z. `draw` paints it; it keeps its folds */
export function cloth(w: number, h: number, draw: Draw, px = 256, folds = 0.05, waves = 3) {
  const geo = new THREE.PlaneGeometry(w, h, Math.min(48, waves * 10), 6).translate(0, -h / 2, 0),
    p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const down = -p.getY(i) / h;
    const x = p.getX(i) / w + 0.5,
      a = x * waves * Math.PI * 2;
    /* folds that run a little askew and are never quite alike */
    p.setZ(
      i,
      (Math.sin(a + down * 0.9) + 0.45 * Math.sin(a * 1.7 + 1.3 - down * 1.4)) * folds * (0.3 + 0.7 * down) * 0.8,
    );
  }
  geo.computeVertexNormals();
  const tex = canvasTex(px, Math.max(16, Math.round((px * h) / w)), draw);
  /* cut out, not blended: a blended cloth with two sides is drawn twice */
  const m = new THREE.Mesh(geo, toon(0xffffff, {map: tex, side: THREE.DoubleSide, alphaTest: 0.4}));
  m.receiveShadow = true;
  return m;
}

/** a cloth that hangs from its top edge and stirs a little with the wind. `yaw`: the way its front faces */
export function hang(stage: Stage, key: Zone, mesh: THREE.Mesh, frame: THREE.Matrix4, yaw: number, long = 1) {
  const pivot = new THREE.Group();
  pivot.applyMatrix4(frame);
  pivot.add(mesh);
  stage.mesh(key, pivot);
  if (!stage.calm) stage.tick(t => (mesh.rotation.x = -hung(long, t, frame.elements[14], windIn(yaw).z, 0.08, 0.05)));
}

/** a cloth banner on a pole that stands out of a wall over the pavement, facing back down the avenue */
export function avenueBanner(
  stage: Stage,
  side: 1 | -1,
  y: number,
  z: number,
  w: number,
  h: number,
  draw: Draw,
  key: Zone = 'city',
) {
  const x = side * (AVE - 0.3 - w / 2);
  /* no ink line on the poles: one drawing call fewer */
  stage.soft(key, rod(v(side * AVE, y, z), v(side * (AVE - 0.5 - w), y, z), 0.1, 0x5a3324));
  stage.soft(key, rod(v(side * AVE, y + 1.4, z), v(side * (AVE - w * 0.8), y, z), 0.05, 0x5a3324));
  const banner = cloth(w, h, draw, 512, 0.06, 2);
  hang(stage, key, banner, place(v(x, y - 0.08, z)), 0, h);
  return banner;
}

/** true when no flight passes within `room` of `p` */
export function offPath(stage: Stage, p: THREE.Vector3, room: number) {
  const at = v(0, 0, 0);
  return stage.engine.legs.every(leg => {
    for (let i = 0; i <= 60; i++) {
      leg.at((leg.T * i) / 60, at);
      if (at.distanceToSquared(p) < room * room) return false;
    }
    return true;
  });
}
