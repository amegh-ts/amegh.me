/* the city as the original builds it, then: what is out of the picture is not drawn, the street's trees and the season's
   are grown from leaf cards in two levels of detail, and the roofs below the stops get their plant */
import * as THREE from 'three/webgpu';
import {build as original} from '@/engine/city/build.base';
import {live} from '@/engine/core/shared';
import {farTree, grownTree} from './grow';
import {followLamps} from './lamps';
import {scatter} from './scatter';
import {leafPaint} from './tree';
import {seasonTrees} from './seasonTrees';
import {airBox, roofKit} from './roofkit';
import {thinTraffic} from './traffic';

export function build(...args: Parameters<typeof original>): ReturnType<typeof original> {
  const [scene, , places, mobile] = args,
    first = scene.children.length,
    out = original(...args),
    made = scene.children.slice(first);
  followLamps(scene, out.moved);
  const traffic = thinTraffic(made, scene, mobile) ?? out.traffic;
  const kit = roofKit(scene, out.boxes, places, mobile);
  /* after the walls have asked for their fronts and paints, which they do when they are made */
  live.ready.add(() => {
    const own = new THREE.Group();
    own.name = 'near';
    scene.add(own);
    /* how far each thing is drawn, by the triangles it has: what is left out is a few pixels in the haze */
    const reach = (tris: number) => (mobile ? 0.55 : 1) * (tris > 100 ? 300 : tris > 40 ? 220 : 420);
    const tris = (g: THREE.BufferGeometry) => (g.index ? g.index.count : g.attributes.position!.count) / 3;
    const meshes: THREE.InstancedMesh[] = [];
    for (const o of [...made, ...kit])
      o.traverse(m => {
        const mesh = m as THREE.InstancedMesh;
        if (!mesh.isInstancedMesh || !mesh.count || mesh.geometry.attributes.aInfo) return;
        if (mesh.name === 'sign' || mesh.name === 'contact' || mesh.name === 'bridge') return;
        /* the traffic puts only what is in view into its own meshes */
        if (mesh.name === 'traffic') return;
        const paint = mesh.material as THREE.Material;
        if (paint.visible && !paint.transparent) meshes.push(mesh);
      });
    const unit = airBox(),
      size = new THREE.Vector3();
    for (const mesh of meshes) {
      /* the original's roof blocks are known by their footprint */
      mesh.geometry.computeBoundingBox();
      mesh.geometry.boundingBox!.getSize(size);
      if (Math.abs(size.x - 1.8) < 0.01 && Math.abs(size.z - 1.4) < 0.01) mesh.geometry = unit;
      if (mesh.name === 'street-trees') {
        mesh.castShadow = !mobile;
        const paint = leafPaint();
        scatter(
          mesh,
          [
            {geo: grownTree(41), material: paint, to: mobile ? 20 : 55},
            {geo: farTree(41), material: paint, to: mobile ? 130 : 260},
          ],
          own,
        );
        continue;
      }
      scatter(
        mesh,
        [{geo: mesh.geometry, material: mesh.material as THREE.Material, to: reach(tris(mesh.geometry))}],
        own,
      );
    }
  });
  seasonTrees(scene, mobile);
  return {...out, traffic};
}
