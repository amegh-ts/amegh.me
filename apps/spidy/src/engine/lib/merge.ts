/* things that never move apart are drawn together, and things that never move at all are worked out once */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {inkMat} from './materials';

/** the layer of outlines a weak machine does without: thin, small or far ones. The city's camera switches it */
export const FINE = 1;

export interface Part {
  /** already where it belongs */ geo: THREE.BufferGeometry;
  /** painted into the corners, for a material with vertex colours */ color?: number;
  /** width of its ink outline, if it has one */ ink?: number;
}

function paint(geo: THREE.BufferGeometry, color: number) {
  const n = geo.attributes.position.count,
    a = new Float32Array(n * 3),
    c = new THREE.Color(color);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
}

/** only what every part has can be joined */
function join(list: THREE.BufferGeometry[]) {
  const loose = list.some(g => !g.index),
    out = mergeGeometries(
      list.map(g => {
        const h = loose && g.index ? g.toNonIndexed() : g.clone();
        h.deleteAttribute('uv');
        return h;
      }),
    );
  return out;
}

/** one shape for all the parts, and one for the outlines of each width */
export function joined(parts: Part[]) {
  for (const {geo, color} of parts) if (color !== undefined) paint(geo, color);
  const widths = [...new Set(parts.flatMap(p => (p.ink === undefined ? [] : [p.ink])))];
  return {
    body: join(parts.map(p => p.geo)),
    inks: widths.map(width => ({width, geo: join(parts.filter(p => p.ink === width).map(p => p.geo))})),
  };
}

/** puts a joined shape into the city. `fine`: a weak machine may leave its outlines out */
export function place(
  parent: THREE.Object3D,
  {body, inks}: ReturnType<typeof joined>,
  material: THREE.Material,
  fine = false,
) {
  const m = new THREE.Mesh(body, material);
  parent.add(m);
  for (const {width, geo} of inks) {
    const o = new THREE.Mesh(geo, inkMat(width));
    o.name = 'ink';
    if (fine) o.layers.set(FINE);
    m.add(o);
  }
  return m;
}

/** this and everything in it stays where it is: matrices are worked out this once. Anything marked
    `userData.moves` is left alone, with all it carries */
export function still(o: THREE.Object3D) {
  if (o.userData.moves) return;
  o.updateMatrix();
  o.matrixAutoUpdate = false;
  o.children.forEach(still);
}

/** a group out of sight is not walked every frame. It is walked once first, so everything in it has a place */
export function restWhileHidden(g: THREE.Object3D) {
  const walk = g.updateMatrixWorld;
  let walked = false;
  g.updateMatrixWorld = function (force?: boolean) {
    if (walked && !this.visible) return;
    walked = true;
    walk.call(this, force);
  };
}
