/* fewer cars than the original drives, for the load's sake: its meshes are kept, and only the cars in view are put
   into them. The original's own seeded row of cars is left as it was. Not a swap itself */
import * as THREE from 'three/webgpu';
import {drive, spaceOut, type Mover} from '@/engine/city/following';
import {GY} from '@/engine/city/layout';
import {U} from '@/engine/sky/uniforms';
import {makeDelta} from '@/engine/core/show';
import {makeRandom} from '@/engine/lib/random';
import {live, type Tier} from '@/engine/core/shared';

const LANES = [-7, -2.8, 2.8, 7];
const LOOP = 1000;
/** cars on the whole street at each level: on a desktop half of the original's 84, on a phone a third of its 40 */
const MANY: Record<'desktop' | 'phone', Record<Tier, number>> = {
  desktop: {full: 42, medium: 28, low: 8, still: 8},
  phone: {full: 13, medium: 13, low: 6, still: 6},
};
/** a car this far off the picture is left alone: room for its length, its headlight pool and a frame's drive */
const ROOM = 14;
const FAR = 450;

interface Car extends Mover {
  lane: number;
  kind: number;
  /** its place among the cars of its lane, which says at which levels it is out */ rank: number;
  on: boolean;
}

export function thinTraffic(made: THREE.Object3D[], scene: THREE.Scene, mobile: boolean) {
  const meshes = made.filter(o => o.name === 'traffic') as THREE.InstancedMesh[];
  if (!meshes.length) return null;
  const rows = mobile ? MANY.phone : MANY.desktop,
    most = rows.full,
    originals = meshes.reduce((n, m) => n + m.count, 0);
  /* whatever shares a fleet's places: its outline and its headlight pools */
  const sharing = meshes.map(m =>
    scene.children.filter(
      (o): o is THREE.InstancedMesh => (o as THREE.InstancedMesh).instanceMatrix === m.instanceMatrix,
    ),
  );
  const beams = sharing.flat().filter(o => (o.material as THREE.Material).blending === THREE.AdditiveBlending);
  const contact = made.find(o => o.name === 'contact') as THREE.InstancedMesh | undefined,
    fixed = contact ? contact.count - originals : 0;

  const rnd = makeRandom(5231),
    cars: Car[] = [];
  LANES.forEach((_, lane) => {
    const n = Math.floor((most + 3 - lane) / 4);
    for (let j = 0; j < n; j++) {
      const cruise = 6.2 + lane * 0.7 + (rnd(6, 9) - 7.5) * 0.6,
        pick = rnd(),
        /* evenly along the road, each moved a good way off its mark */
        s = ((j + 0.15 + 0.7 * rnd() + lane * 0.29) * LOOP) / n;
      cars.push({
        lane,
        kind: pick < 0.62 ? 0 : pick < 0.83 ? 1 : 2,
        rank: j,
        on: true,
        s,
        v: cruise,
        cruise,
        long: 4.2,
      });
    }
  });
  const lanes = LANES.map((_, l) => cars.filter(c => c.lane === l));
  lanes.forEach(lane => spaceOut(lane, LOOP));

  const frustum = new THREE.Frustum(),
    view = new THREE.Matrix4(),
    ball = new THREE.Sphere(new THREE.Vector3(), ROOM),
    M = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    one = new THREE.Vector3(1, 1, 1),
    up = new THREE.Vector3(0, 1, 0),
    counts = meshes.map(() => 0),
    since = makeDelta();
  for (const m of meshes) m.receiveShadow = true;

  /** `all`: every car is put out, for the start, when there is no view yet (and for calm visitors, who get no more) */
  function place(all: boolean) {
    const camera = live.camera;
    if (camera && !all) {
      camera.updateMatrixWorld();
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      frustum.setFromProjectionMatrix(view, camera.coordinateSystem);
    }
    const share = rows[live.tier] / most;
    counts.fill(0);
    let patches = 0;
    for (const car of cars) {
      const way = car.lane < 2 ? 1 : -1,
        z = ((((way * car.s) % LOOP) + LOOP) % LOOP) - 900;
      at.set(LANES[car.lane]!, GY, z);
      ball.center.copy(at);
      const seen = !all && !!camera && at.distanceTo(camera.position) < FAR && frustum.intersectsSphere(ball),
        wanted = Math.floor((car.rank + 1) * share) > Math.floor(car.rank * share);
      /* a change of level never takes a car away or brings one in while it is looked at */
      if (all || !seen) car.on = wanted;
      if (!car.on || (!all && !seen)) continue;
      M.compose(at, turn.setFromAxisAngle(up, way > 0 ? 0 : Math.PI), one);
      meshes[car.kind]!.setMatrixAt(counts[car.kind]!++, M);
      contact?.setMatrixAt(fixed + patches++, M.makeScale(2.9, 1, 5.8).setPosition(at.x, GY + 0.02, z));
    }
    sharing.forEach((set, k) => set.forEach(o => (o.count = counts[k]!)));
    for (const m of meshes) m.instanceMatrix.needsUpdate = true;
    if (!contact) return;
    contact.count = fixed + patches;
    const range = contact.instanceMatrix;
    range.clearUpdateRanges();
    if (patches) range.addUpdateRange(fixed * 16, patches * 16);
    else range.addUpdateRange(0, 16);
    range.needsUpdate = true;
  }
  place(true);

  return (t: number) => {
    const dt = since(t);
    for (const lane of lanes) drive(lane, LOOP, dt);
    const dark = U.uNight.value;
    for (const beam of beams) {
      (beam.material as THREE.MeshBasicMaterial).opacity = Math.max(0, dark - 0.35) * 0.8;
      beam.visible = dark > 0.36;
    }
    place(false);
  };
}
