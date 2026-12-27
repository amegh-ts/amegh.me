/* the pumpkins with one ribbed, mottled skin each in place of seven balls; faces, candles and pokes are the original's */
import * as THREE from 'three/webgpu';
import {atan, cos, float, mix, positionGeometry, texture, vec3, vec4} from 'three/tsl';
import {makePumpkins as original} from '@/features/city-life/pumpkins.base';
import {NOISE} from '@/engine/core/shared';
import {added, isPaint} from '@/features/festivals/surface';

/** as big as the seven lobes were, the seven furrows between them cut in */
function gourd(r: number) {
  const g = new THREE.SphereGeometry(r * 1.02, 56, 16),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      z = p.getZ(i),
      y = p.getY(i) / (r * 1.02),
      rib = 0.9 + 0.1 * Math.sqrt(Math.abs(Math.cos(Math.atan2(x, z) * 3.5)));
    /* sunk at the stalk and the foot */
    p.setXYZ(i, x * rib, y * r * 0.82 * (1 - 0.16 * Math.abs(y) ** 8), z * rib);
  }
  g.computeVertexNormals();
  return g;
}

/* a new material for each, so a touch brightens only the one; the graph is the same for all */
function skin() {
  const m = new (class extends THREE.MeshPhysicalNodeMaterial {
      static get type() {
        return 'MeshToonMaterial';
      }
    })({color: 0xf58220, clearcoat: 0.35, clearcoatRoughness: 0.3}),
    at = positionGeometry,
    round = atan(at.x, at.z.add(0.00001)),
    furrow = float(1).sub(cos(round.mul(3.5)).abs().sqrt()),
    mottle = texture(NOISE, at.xy.add(at.z).mul(1.7)).r.sub(0.5),
    speck = texture(NOISE, at.xy.add(at.z).mul(7)).g.sub(0.5);
  m.colorNode = vec4(
    mix(vec3(1), vec3(0.55, 0.42, 0.35), furrow.mul(0.8)).mul(mottle.mul(0.35).add(speck.mul(0.18)).add(1)),
    1,
  ).mul(vec4(m.color.r, m.color.g, m.color.b, 1));
  m.roughnessNode = float(0.46).add(speck.mul(0.3)).add(furrow.mul(0.2));
  return m;
}

export function makePumpkins(...args: Parameters<typeof original>): ReturnType<typeof original> {
  const [out, meshes] = added(args[0].scene, () => original(...args)),
    lobes = new Map<THREE.Object3D, THREE.Mesh[]>();
  for (const m of meshes) {
    const g = m.geometry as THREE.SphereGeometry;
    if (!isPaint(m) || g.type !== 'SphereGeometry' || !m.parent) continue;
    lobes.set(m.parent, [...(lobes.get(m.parent) ?? []), m]);
  }
  for (const list of lobes.values()) {
    const [first, ...rest] = list,
      r = (first!.geometry as THREE.SphereGeometry).parameters.radius / 0.62;
    first!.geometry = gourd(r);
    first!.position.set(0, 0, 0);
    first!.scale.set(1, 1, 1);
    first!.material = skin();
    rest.forEach(m => m.removeFromParent());
  }
  return out;
}
