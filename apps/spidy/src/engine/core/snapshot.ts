/* one picture of the present frame at any size, for whoever wants to keep it. Nothing on screen changes and the clock
   does not move */
import * as THREE from 'three';
import {TALL} from '@/engine/camera/framing';
import {lens} from '@/engine/lib/line';
import {inkK} from '@/engine/lib/materials';
import {clamp, deg, rad, V} from '@/engine/lib/math';
import {darkness} from '@/engine/sky/day';
import type {Engine} from './engine';

export interface Snapshot {
  picture: ImageData;
  /** one byte a pixel, 255 where the pixel is him */
  him: Uint8Array;
  /** stop he rests at, or null while he is in the air */
  at: number | null;
}
type Take = (width: number, height: number) => Snapshot;

let taker: Take | null = null;
/** null when there is no city to photograph */
export const takeSnapshot: (width: number, height: number) => Snapshot | null = (w, h) => taker?.(w, h) ?? null;

/* In mid air the camera of the page trails him, so the photographer finds a spot of their own: beside or ahead of him,
   with the city running away behind and nothing in between. Spots are tried in order of preference */

/* degrees from the way he travels: three quarters from the front first, then side on, then behind. Head on
   and from the back come last: they win where he runs along a wall and only they look down the street */
const AROUND = [50, -50, 75, -75, 30, -30, 100, -100, 125, -125, 12, -12, 150, -150, 165, -165];
const UPWARD = [8, -10, 24];
const AWAY = [12, 8];
/** part of the picture's height, and of its width, that his joints span. The body around them adds a little */
const HIGH = 0.31,
  WIDE = 0.34;
/** places in the picture, -1 to 1, looked through for walls in front and for distance behind */
const LOOK: [number, number][] = [-0.85, 0, 0.85].flatMap(x => [-0.7, 0, 0.7].map(y => [x, y] as [number, number]));

/** what can stand in the way: solid, shown, and not him. Copies of one shape (the buildings) are kept as plain boxes,
    hundreds of rays through their triangles would hold the shutter for seconds */
function solids(scene: THREE.Object3D, not: THREE.Object3D) {
  const meshes: THREE.Mesh[] = [],
    boxes: THREE.Box3[] = [],
    matrix = new THREE.Matrix4();
  const gather = (o: THREE.Object3D) => {
    if (!o.visible || o === not) return;
    const mesh = o as THREE.Mesh,
      copies = o as THREE.InstancedMesh;
    const m = mesh.isMesh && (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material);
    if (m && m.visible && m.depthWrite && !m.transparent) {
      if (!copies.isInstancedMesh) meshes.push(mesh);
      else {
        if (!copies.geometry.boundingBox) copies.geometry.computeBoundingBox();
        for (let i = 0; i < copies.count; i++) {
          copies.getMatrixAt(i, matrix);
          matrix.premultiply(copies.matrixWorld);
          boxes.push(copies.geometry.boundingBox!.clone().applyMatrix4(matrix));
        }
      }
    }
    o.children.forEach(gather);
  };
  gather(scene);
  return {meshes, boxes};
}

function aerial({camera, motion, scene, hero}: Engine, width: number, height: number) {
  hero.root.updateMatrixWorld(true);
  const joints = Object.values(hero.bones).map(b => (b as THREE.Object3D).getWorldPosition(V())),
    box = new THREE.Box3().setFromPoints(joints),
    middle = box.getCenter(V()),
    /* head, hands, feet and the rest: all of him has to be seen */
    ends = [middle, ...[0, 1, 2].flatMap(k => extremes(joints, k))];
  const facing = V(0, 0, 1).applyQuaternion(motion.rotation).setY(0),
    ahead = facing.length() > 0.5 ? facing : motion.velocity.clone().setY(0);
  const heading = Math.atan2(ahead.x, ahead.z),
    {meshes, boxes} = solids(scene, hero.root),
    ray = new THREE.Raycaster(),
    hit = V();
  ray.camera = camera;
  /** how far a look goes before a building stops it, at most `far` */
  const built = (from: THREE.Vector3, to: THREE.Vector3, far: number) => {
    ray.set(from, to);
    let near = far;
    for (const b of boxes) if (ray.ray.intersectBox(b, hit)) near = Math.min(near, hit.distanceTo(from));
    return near;
  };
  /** the same for everything else: cranes, props, the things of a stop. Much slower */
  const other = (from: THREE.Vector3, to: THREE.Vector3, far: number) => {
    ray.set(from, to);
    ray.far = far;
    return ray.intersectObjects(meshes, false)[0]?.distance ?? far;
  };

  const eye = camera.clone() as THREE.PerspectiveCamera;
  eye.clearViewOffset();
  eye.aspect = width / height;
  eye.up.set(0, 1, 0);

  /** stands the camera at one spot and frames him from there */
  const stand = (around: number, upward: number, away: number) => {
    const a = heading + rad(around),
      e = rad(upward);
    eye.position
      .set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e))
      .multiplyScalar(away)
      .add(middle);
    eye.position.y = Math.max(eye.position.y, 2);
    eye.lookAt(middle);
    eye.fov = 40;
    eye.clearViewOffset();
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    const flat = new THREE.Box2().setFromPoints(
        joints.map(p => {
          const q = p.clone().project(eye);
          return new THREE.Vector2(q.x, q.y);
        }),
      ),
      size = flat.getSize(new THREE.Vector2()),
      grow = Math.max(size.y / 2 / HIGH, size.x / 2 / WIDE);
    eye.fov = clamp(deg(2 * Math.atan(Math.tan(rad(20)) * grow)), 14, 58);
    /* a little off the middle, with more room in front of him than behind */
    const lead = Math.sign(ahead.dot(V(1, 0, 0).applyQuaternion(eye.quaternion)));
    eye.setViewOffset(width, height, lead * 0.07 * width, -0.02 * height, width, height);
    eye.updateProjectionMatrix();
  };
  const hidden = (look: typeof built) =>
    ends.some(p => {
      const to = p.clone().sub(eye.position),
        far = to.length() - 0.5;
      return look(eye.position, to.normalize(), far) < far;
    });
  /** more for more distance behind him, less for walls in the foreground, far less when a building hides him */
  const judge = (away: number) => {
    if (hidden(built)) return -1;
    let depth = 0,
      near = 0;
    for (const [x, y] of LOOK) {
      const to = V(x, y, 0.5).unproject(eye).sub(eye.position).normalize(),
        seen = built(eye.position, to, 120);
      depth += seen / 120;
      if (seen < away * 0.75) near++;
    }
    return depth / LOOK.length - near * 0.2;
  };

  let best: [number, number, number] = [AROUND[0], UPWARD[0], AWAY[0]],
    most = -Infinity,
    order = 0;
  search: for (const away of AWAY)
    for (const upward of UPWARD)
      for (const around of AROUND) {
        stand(around, upward, away);
        const worth = judge(away) - order++ * 0.003;
        /* the slow look is kept for spots that would win */
        if (worth <= most || hidden(other)) continue;
        most = worth;
        best = [around, upward, away];
        /* clear, deep and nothing big in front: good enough */
        if (worth > 0.45) break search;
      }
  stand(...best);
  eye.updateMatrixWorld();
  return eye;
}

/** the two joints farthest apart along one axis */
function extremes(points: THREE.Vector3[], axis: number) {
  const sorted = [...points].sort((a, b) => a.getComponent(axis) - b.getComponent(axis));
  return [sorted[0], sorted[sorted.length - 1]];
}

/** returns a cleanup */
export function installSnapshot(engine: Engine) {
  const {camera, motion, trip, post, scene, hero} = engine;
  /* at a stop: a second lens at the same spot, turned and zoomed so that he is the news */
  const resting = (width: number, height: number) => {
    const eye = camera.clone() as THREE.PerspectiveCamera,
      away = eye.position.distanceTo(motion.center),
      share = 0.62;
    eye.clearViewOffset();
    eye.aspect = width / height;
    eye.fov = clamp(deg(2 * Math.atan(TALL / (2 * away * share))), 9, 52);
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld();
    const spot = motion.center.clone().project(eye);
    eye.setViewOffset(width, height, (spot.x * width) / 2, (-spot.y - 0.04) * (height / 2), width, height);
    return eye;
  };
  taker = (width, height) => {
    /* in the air the camera of the page trails him, so the photographer finds a spot of his own */
    const eye = trip.at === null ? aerial(engine, width, height) : resting(width, height);
    const half = Math.tan(rad(eye.fov / 2)),
      ink = inkK.value,
      long = lens.value;
    inkK.value = (4 * half) / 900;
    lens.value = half / Math.tan(rad(20));
    /* after dark the photographer brings a lamp: he is lit, the city stays night */
    const dark = darkness(),
      lamps = scene.children.filter(o => (o as THREE.Light).isLight) as THREE.Light[],
      was = lamps.map(l => l.intensity);
    for (const l of lamps) l.intensity *= 1 + 1.3 * dark;
    const picture = post.read(scene, eye, width, height),
      /* the same picture without him: whatever changed is him */
      seen = hero.root.visible;
    hero.root.visible = false;
    const empty = post.read(scene, eye, width, height).data;
    hero.root.visible = seen;
    lamps.forEach((l, i) => (l.intensity = was[i]));
    inkK.value = ink;
    lens.value = long;
    const him = new Uint8Array(width * height);
    for (let p = 0, i = 0; p < him.length; p++, i += 4) {
      const changed =
        Math.abs(picture.data[i] - empty[i]) +
        Math.abs(picture.data[i + 1] - empty[i + 1]) +
        Math.abs(picture.data[i + 2] - empty[i + 2]);
      if (changed > 18) him[p] = 255;
    }
    return {picture, him, at: trip.at};
  };
  return () => {
    taker = null;
  };
}
