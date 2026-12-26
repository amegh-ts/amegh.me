/* places that are certainly in a stop's picture: found by looking through its camera at what has been built, so that a
 * lamp or a stall stands on a real wall or floor and never in the air or behind a card */
import * as THREE from 'three';
import {stopCamera} from '@/features/seasons/places';
import type {Stage} from './stage';

export interface Seen {
  at: THREE.Vector3;
  /** out of the surface, toward the camera */ out: THREE.Vector3;
  floor: boolean;
}

/** what can be stood on or hung from: the city and the stops' own solid things */
function solid(stage: Stage) {
  const list: THREE.Object3D[] = [];
  stage.engine.scene.traverse(o => {
    const m = o as THREE.Mesh,
      mat = m.material as THREE.Material | undefined;
    if (!m.isMesh || (o as THREE.SkinnedMesh).isSkinnedMesh || !mat || mat.transparent) return;
    if (mat.side === THREE.BackSide || (m.geometry.attributes.position?.count ?? 0) > 6000) return;
    for (let p: THREE.Object3D | null = o; p; p = p.parent) if (p === stage.root) return;
    list.push(o);
  });
  return list;
}

/**
 * Up to `count` places seen at a stop, well apart. `wide` and `tall` are points of the picture (-1 to 1, y up) to look
 * through on a wide screen and on a phone, in order of preference; `want` takes only floors or only walls
 */
export function seenAt(
  stage: Stage,
  stop: number,
  count: number,
  wide: [number, number][],
  tall: [number, number][],
  want?: 'floor' | 'wall',
  {near = 10, far = 80, apart = 5} = {},
): Seen[] {
  const {engine} = stage,
    {camera, shot} = stopCamera(engine, stop),
    floors = solid(stage),
    ray = new THREE.Raycaster(),
    way = new THREE.Vector3(),
    found: Seen[] = [];
  engine.scene.updateMatrixWorld();
  ray.camera = camera;
  ray.near = near;
  ray.far = far;
  for (const [x, y] of engine.view.narrow ? tall : wide) {
    if (found.length >= count) break;
    way
      .set(x - (shot?.x ?? 0), y - (shot?.y ?? 0), 0.5)
      .unproject(camera)
      .sub(camera.position)
      .normalize();
    ray.set(camera.position, way);
    /* the first thing in the way, however near: nothing is put behind something else */
    ray.near = 0.5;
    const hit = ray.intersectObjects(floors, false)[0];
    if (!hit?.face || hit.distance < near) continue;
    const m = new THREE.Matrix4().copy(hit.object.matrixWorld);
    if (hit.instanceId !== undefined) {
      const own = new THREE.Matrix4();
      (hit.object as THREE.InstancedMesh).getMatrixAt(hit.instanceId, own);
      m.multiply(own);
    }
    const out = hit.face.normal.clone().applyNormalMatrix(new THREE.Matrix3().getNormalMatrix(m));
    if (out.dot(way) > 0) out.negate();
    const floor = out.y > 0.8;
    if (!floor && Math.abs(out.y) > 0.3) continue;
    if (want && (want === 'floor') !== floor) continue;
    if (found.some(f => f.at.distanceTo(hit.point) < apart)) continue;
    found.push({at: hit.point.clone(), out, floor});
  }
  return found;
}

/** a frame standing on a seen place: +z out of a wall or toward the camera on a floor, y 0 the point */
export function frameOf(stage: Stage, stop: number, {at, out, floor}: Seen) {
  const turn = floor ? (stage.engine.places[stop].azimuth * Math.PI) / 180 : Math.atan2(out.x, out.z);
  return new THREE.Matrix4().compose(
    at,
    new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), turn),
    new THREE.Vector3(1, 1, 1),
  );
}

/** points of a stop's picture that are clear of the card, of him and of the controls, the best first. Wide screens
 * have the card on one side; a phone has it below */
export function picks(stage: Stage, stop: number, low = -0.55): [[number, number][], [number, number][]] {
  const {engine} = stage,
    {side} = engine.places[stop],
    him = engine.view.shots[stop]?.x ?? 0,
    wide: [number, number][] = [],
    tall: [number, number][] = [];
  for (const y of [-0.05, -0.28, 0.2, low, 0.42]) {
    for (const x of [0.34, 0.55, 0.14, 0.76, 0.9, -0.04]) if (Math.abs(x * side - him) > 0.22) wide.push([x * side, y]);
    for (const x of [0.7, -0.7, 0.86, -0.86, 0.55, -0.55]) if (y > -0.12 && Math.abs(x - him) > 0.42) tall.push([x, y]);
  }
  return [wide, tall];
}
