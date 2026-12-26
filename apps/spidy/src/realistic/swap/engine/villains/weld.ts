/* parts that never move against each other, drawn as one: one mesh for the paint, one for the ink. Colour, light
   along the outline and ink width ride on the points, so it looks as it did in pieces */
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {toon} from '@/engine/lib/materials';

type Painted = THREE.MeshBasicMaterial | THREE.MeshToonMaterial;

const toons = new Map<string, THREE.MeshToonMaterial>();
/** toon paint that takes colour and rim light from each point */
function paint(side: THREE.Side, many = false) {
  /* copies get paint of their own: one material shared by both kinds would swap programs at every draw */
  const key = `${side} ${many}`;
  let m = toons.get(key);
  if (m) return m;
  m = toon(0xffffff, {vertexColors: true, side});
  toons.set(key, m);
  return m;
}

/** the same number or numbers on every point */
function fill(geo: THREE.BufferGeometry, name: string, values: number[]) {
  const n = geo.attributes.position.count,
    all = new Float32Array(n * values.length);
  for (let i = 0; i < n; i++) all.set(values, i * values.length);
  geo.setAttribute(name, new THREE.BufferAttribute(all, values.length));
}

/** a copy of one part, moved to where it sits and cut down to what every part can share */
export function part(mesh: THREE.Mesh, place: THREE.Matrix4) {
  const geo = mesh.geometry.clone().applyMatrix4(place),
    m = mesh.material as Painted,
    map = !!m.map;
  for (const name of Object.keys(geo.attributes))
    if (name !== 'position' && name !== 'normal' && !(map && name === 'uv')) geo.deleteAttribute(name);
  if (!geo.index) geo.setIndex([...Array(geo.attributes.position.count).keys()]);
  geo.clearGroups();
  fill(geo, 'color', m.color.toArray());
  return geo;
}

/** merges every mesh under `piece`, leaving alone whatever is in `moves` (and all below it) */
export function weld(piece: THREE.Object3D, moves: THREE.Object3D[] = []) {
  const found = new Map<string, {sample: Painted; geos: THREE.BufferGeometry[]}>(),
    gone: THREE.Object3D[] = [];
  const walk = (o: THREE.Object3D, above: THREE.Matrix4) => {
    for (const child of o.children) {
      if (moves.includes(child)) continue;
      child.updateMatrix();
      const place = above.clone().multiply(child.matrix),
        mesh = child as THREE.Mesh;
      if (mesh.isMesh && !(mesh.material as THREE.Material).userData.ink) {
        const m = mesh.material as Painted,
          map = 'map' in m ? (m.map as THREE.Texture | null)?.uuid : undefined,
          /* paint with a surface of its own keeps it: joined only with itself */
          key = m.userData.worn ? m.uuid : `${m.type} ${m.side} ${map}`;
        if (!found.has(key)) found.set(key, {sample: m, geos: []});
        found.get(key)!.geos.push(part(mesh, place));
      }
      walk(child, place);
      if (mesh.isMesh || child.type === 'Group') gone.push(child);
    }
  };
  walk(piece, new THREE.Matrix4());
  /* a group is kept while anything that moves still hangs from it */
  for (const o of gone) if ((o as THREE.Mesh).isMesh || !o.children.length) o.removeFromParent();
  for (const {sample, geos} of found.values()) {
    const material = sample.userData.worn
      ? sample
      : sample.type === 'MeshToonMaterial'
        ? paint(sample.side)
        : new THREE.MeshBasicMaterial({vertexColors: true, side: sample.side, map: sample.map ?? null});
    const whole = new THREE.Mesh(mergeGeometries(geos), material);
    piece.add(whole);
    geos.forEach(g => g.dispose());
  }
  return piece;
}

/** `count` copies of a welded piece, one matrix each. Returns the meshes and the matrices they share */
export function copies(welded: THREE.Object3D, count: number) {
  const meshes = (welded.children as THREE.Mesh[]).map(({geometry, material, name}) => {
    const toonPaint =
        (material as THREE.Material).type === 'MeshToonMaterial' && !(material as THREE.Material).userData.worn,
      m = new THREE.InstancedMesh(
        geometry,
        toonPaint ? paint((material as THREE.Material).side, true) : material,
        count,
      );
    m.name = name;
    m.frustumCulled = false;
    return m;
  });
  for (const m of meshes) m.instanceMatrix = meshes[0].instanceMatrix;
  return {meshes, matrices: meshes[0].instanceMatrix};
}
