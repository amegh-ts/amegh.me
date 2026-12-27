/* the autos in car paint with glass, rubber and lamps that light after dark. The original drives them all; fewer are
   drawn, for the load's sake, and only those in view. Touching one is the original's, for those that are drawn */
import * as THREE from 'three/webgpu';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {makeAutos as original} from '@/features/kozhikode/autos.base';
import {live, type Tier} from '@/engine/core/shared';
import {added, painter, type Rule} from '@/features/festivals/surface';

const PARTS: Rule[] = [
  [0x1a1720, [0.3, 0.1, 0]],
  [0xffc61a, [0.28, 0, 0]],
  [0xa8d4e6, [0.05, 0.75, 0]],
  [0x0f0d14, [0.92, 0, 0]],
  [0xfff3c4, [0.15, 0, 1]],
  [0xd81f12, [0.2, 0, 0.6]],
];

function paint(g: THREE.BufferGeometry, color: number) {
  const flat = g.index ? g.toNonIndexed() : g,
    c = new THREE.Color(color),
    all = new Float32Array(flat.attributes.position.count * 3);
  for (let i = 0; i < all.length; i += 3) c.toArray(all, i);
  flat.setAttribute('color', new THREE.BufferAttribute(all, 3));
  flat.deleteAttribute('uv');
  return flat;
}
const block = (w: number, h: number, d: number, x: number, y: number, z: number, c: number, round = 0) =>
  paint((round ? new RoundedBoxGeometry(w, h, d, 1, round) : new THREE.BoxGeometry(w, h, d)).translate(x, y, z), c);

/** the original's boxes at the original's sizes, the body, nose and hood rounded off, two tail lamps added */
const auto = () =>
  mergeGeometries([
    block(1.3, 0.62, 2.1, 0, 0.62, -0.2, 0x1a1720, 0.14),
    block(0.8, 0.7, 0.6, 0, 0.62, 1.0, 0x1a1720, 0.22),
    block(1.24, 0.75, 0.1, 0, 1.3, -1.15, 0x1a1720),
    block(1.34, 0.16, 2.2, 0, 1.75, -0.15, 0xffc61a, 0.075),
    block(1.1, 0.62, 0.06, 0, 1.32, 0.86, 0xa8d4e6),
    block(1.32, 0.12, 2.12, 0, 0.98, -0.2, 0xffc61a),
    block(0.22, 0.18, 0.06, 0, 0.8, 1.32, 0xfff3c4),
    ...[-0.48, 0.48].map(x => block(0.14, 0.1, 0.04, x, 0.72, -1.26, 0xd81f12)),
    /* the two front posts of the hood */
    ...[-0.56, 0.56].map(x => block(0.07, 0.66, 0.07, x, 1.34, 0.86, 0x1a1720)),
    ...[
      [-0.6, -0.8],
      [0.6, -0.8],
      [0, 1.05],
    ].map(([x, z]) =>
      paint(new THREE.CylinderGeometry(0.28, 0.28, 0.16, 10).rotateZ(Math.PI / 2).translate(x!, 0.28, z!), 0x0f0d14),
    ),
  ]);

/** moving autos on the whole street at each level, of the original's 30 (on a phone, 14) */
const MANY: Record<'desktop' | 'phone', Record<Tier, number>> = {
  desktop: {full: 10, medium: 6, low: 2, still: 2},
  phone: {full: 3, medium: 3, low: 2, still: 2},
};

/** packs what the original has just placed: those in view and in the level's number, and the one that waits */
function thin(mesh: THREE.InstancedMesh, mobile: boolean) {
  const total = mesh.count,
    moving = total - 1,
    rows = mobile ? MANY.phone : MANY.desktop,
    on = new Array<boolean>(total).fill(false),
    drawn = new Array<boolean>(total).fill(false),
    shade = new Float32Array(total * 3).fill(1),
    frustum = new THREE.Frustum(),
    view = new THREE.Matrix4(),
    M = new THREE.Matrix4(),
    ball = new THREE.Sphere(new THREE.Vector3(), 9);
  /* a touched auto is lit by its own number, which the packing moves */
  mesh.setColorAt = (i: number, c: THREE.Color) => {
    c.toArray(shade, i * 3);
    return mesh;
  };
  let first = true;
  return () => {
    const camera = live.camera;
    if (!camera) return;
    camera.updateMatrixWorld();
    view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    frustum.setFromProjectionMatrix(view, camera.coordinateSystem);
    const share = rows[live.tier] / moving;
    let n = 0;
    for (let i = 0; i < total; i++) {
      mesh.getMatrixAt(i, M);
      ball.center.setFromMatrixPosition(M);
      const seen = frustum.intersectsSphere(ball) && ball.center.distanceTo(camera.position) < 320,
        rank = i >> 1,
        wanted = i === moving || Math.floor((rank + 1) * share) > Math.floor(rank * share);
      /* none is taken away or brought in while it is looked at */
      if (first || !seen) on[i] = wanted;
      drawn[i] = on[i]! && seen;
      if (!drawn[i]) continue;
      mesh.setMatrixAt(n, M);
      mesh.instanceColor!.array.set(shade.subarray(i * 3, i * 3 + 3), n * 3);
      n++;
    }
    first = false;
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor!.needsUpdate = true;
    return drawn;
  };
}

export function makeAutos(...args: Parameters<typeof original>): ReturnType<typeof original> {
  const [engine] = args;
  let drawn: boolean[] | undefined,
    index = 0;
  const pokes: typeof engine.pokes = {
    ...engine.pokes,
    add(poke) {
      const i = index++;
      engine.pokes.add({...poke, spot: out => (drawn?.[i] ?? false) && poke.spot(out)});
    },
  };
  const [out, meshes] = added(engine.scene, () => original({...engine, pokes})),
    lacquer = painter(PARTS, [0.4, 0, 0], 1);
  let pack: ReturnType<typeof thin> | undefined;
  for (const mesh of meshes) {
    if (mesh.name !== 'autos') continue;
    mesh.geometry.dispose();
    mesh.geometry = auto();
    lacquer(mesh);
    pack = thin(mesh as THREE.InstancedMesh, engine.mobile);
  }
  return {
    ...out,
    update() {
      out.update?.();
      drawn = pack?.() ?? drawn;
    },
  };
}
