/* country fishing boats drawn up on the sand, some under blue sheets: the trawling ban and the monsoon */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {inkMat, toon} from '@/engine/lib/materials';
import {makeRandom} from '@/engine/lib/random';

const paint = (geo: THREE.BufferGeometry, color: number) => {
  const c = new THREE.Color(color),
    out = geo.index ? geo.toNonIndexed() : geo;
  out.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
      Array.from({length: out.attributes.position.count}, () => [c.r, c.g, c.b]).flat(),
      3,
    ),
  );
  out.deleteAttribute('uv');
  return out;
};

/** a vallam about 6 long with its raised ends; `top` is painted along the gunwale */
function hull(top: number, covered: boolean) {
  const side = (w: number, h: number, y: number, color: number) => {
    const shape = new THREE.Shape();
    shape.moveTo(-3, 0);
    shape.quadraticCurveTo(0, -w, 3, 0);
    shape.quadraticCurveTo(0, w, -3, 0);
    const geo = new THREE.ExtrudeGeometry(shape, {depth: h, bevelEnabled: false, curveSegments: 8})
      .rotateX(-Math.PI / 2)
      .translate(0, y, 0);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + 0.42 * (p.getX(i) / 3) ** 4);
    geo.computeVertexNormals();
    return paint(geo, color);
  };
  const parts = [side(1.0, 0.32, 0, 0x3a2a22), side(1.25, 0.3, 0.32, top), side(1.3, 0.08, 0.62, 0xf1e6cf)];
  parts.push(
    covered
      ? paint(
          new THREE.CylinderGeometry(0.55, 0.55, 3.6, 10, 1, false, 0, Math.PI)
            .rotateZ(Math.PI / 2)
            .scale(1, 0.6, 1)
            .translate(0, 0.66, 0),
          0x1f62c4,
        )
      : side(0.85, 0.04, 0.68, 0x6d4a30),
  );
  return mergeGeometries(parts);
}

export function hauled(
  parent: THREE.Object3D,
  height: (x: number, z: number) => number,
  count: number,
  reach: number,
  seed: number,
) {
  const group = new THREE.Group(),
    rnd = makeRandom(seed),
    colors = [0x1d7fa8, 0xd8442a, 0xe9a719, 0x2c8a57],
    put = new THREE.Object3D(),
    fleet: THREE.BufferGeometry[] = [],
    placed: THREE.Vector2[] = [];
  group.visible = false;
  group.name = 'hauled-boats';
  parent.add(group);
  /* on the dry sand on the side the camera looks at */
  for (let i = 0, tries = 0; i < count && tries < 600; tries++) {
    const x = rnd(-reach * 2, reach * 2),
      z = rnd(-reach * 0.3, reach * 2),
      y = height(x, z);
    if (y < 0.12 || y > 0.9 || placed.some(b => Math.hypot(b.x - x, b.y - z) < 2.6)) continue;
    placed.push(new THREE.Vector2(x, z));
    put.position.set(x, y - 0.08, z);
    /* bows up the beach, none quite straight */
    put.rotation.set(rnd(-0.08, 0.08), Math.atan2(-z, x) + rnd(-0.35, 0.35), rnd(-0.05, 0.05));
    put.scale.setScalar(reach < 5 ? 0.6 : 1.15);
    put.updateMatrix();
    fleet.push(hull(colors[i % 4], i % 3 === 1).applyMatrix4(put.matrix));
    i++;
  }
  if (!fleet.length) return group;
  /* they never move: one shape for the lot */
  const geo = mergeGeometries(fleet),
    boats = new THREE.Mesh(geo, toon(0xffffff, {vertexColors: true}));
  boats.add(new THREE.Mesh(geo, inkMat(0.5)));
  group.add(boats);
  return group;
}

/** covered boats on the water, at `[x, z, heading]` in the stop's frame; the coast rides them on the swell */
export function moored(parent: THREE.Object3D, at: number[][]) {
  const look = toon(0xffffff, {vertexColors: true});
  return at.map(([x, z, heading], i) => {
    const geo = hull(i ? 0xd8442a : 0x1d7fa8, true),
      boat = new THREE.Mesh(geo, look);
    boat.add(new THREE.Mesh(geo, inkMat(0.6)));
    boat.position.set(x, 0, z);
    boat.rotation.order = 'YXZ';
    boat.scale.setScalar(0.85);
    boat.visible = false;
    boat.name = 'moored-boat';
    parent.add(boat);
    return {boat, x, z, heading};
  });
}
