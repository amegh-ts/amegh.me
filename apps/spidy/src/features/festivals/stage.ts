/* the original stage; once a dressing is built, its props are given real surfaces and its little lights and flames
   are made to shine */
import * as THREE from 'three/webgpu';
import {float, materialColor, mix, normalView, positionViewDirection, vec4} from 'three/tsl';
import {makeStage as original} from '@/features/festivals/stage.base';
import {BAMBOO, BRASS, WOOD} from '@/features/festivals/props';
import {painter, solid, type Rule} from './surface';

export * from '@/features/festivals/stage.base';

const PROPS: Rule[] = [
  [BRASS, [0.26, 0.95, 0]],
  [0xf0ae35, [0.26, 0.95, 0]],
  [BAMBOO, [0.55, 0, 0]],
  [WOOD, [0.68, 0, 0]],
  [0x4a3024, [0.68, 0, 0]],
  [0x6b3f26, [0.68, 0, 0]],
  [0x6b4a2a, [0.68, 0, 0]],
  [0xd8d2c4, [0.32, 0.8, 0]],
  [0x8a8a90, [0.3, 0.9, 0]],
];

/** a small glass bulb, longer than it is wide, brightest where the filament is seen through it */
function glass(bulbs: THREE.InstancedMesh, far: boolean) {
  const old = bulbs.material as THREE.MeshBasicNodeMaterial,
    geo = new THREE.IcosahedronGeometry(far ? 0.056 : 0.047, 0).scale(0.9, 1.35, 0.9),
    m = new THREE.MeshBasicNodeMaterial(),
    facing = normalView.dot(positionViewDirection).abs();
  geo.setAttribute('aSway', bulbs.geometry.getAttribute('aSway'));
  m.colorNode = vec4(materialColor.rgb.mul(mix(float(0.55), float(1.6), facing.pow(3))), 1);
  m.positionNode = old.positionNode;
  bulbs.geometry.dispose();
  bulbs.geometry = geo;
  bulbs.material = m;
}

/** a ruffled marigold: three rosettes crossed, each a ring of petals with a ragged rim, darker toward the heart. The
    copy's own colour comes on top */
function marigold(r: number) {
  const position: number[] = [],
    normal: number[] = [],
    color: number[] = [],
    p = new THREE.Vector3(),
    PETALS = 9;
  const turns = [new THREE.Euler(), new THREE.Euler(Math.PI / 2, 0.4, 0), new THREE.Euler(0.3, 0, Math.PI / 2 + 0.3)];
  turns.forEach((turn, k) => {
    for (let i = 0; i < PETALS * 2; i++) {
      for (const n of [0, i, i + 1]) {
        const heart = n === 0 && position.length % 9 === 0,
          a = ((n + k * 0.7) / (PETALS * 2)) * Math.PI * 2,
          out = heart ? 0 : r * (n % 2 ? 1.18 : 0.78),
          lift = heart ? r * 0.45 : r * (n % 2 ? -0.12 : 0.2);
        p.set(Math.cos(a) * out, lift, Math.sin(a) * out).applyEuler(turn);
        position.push(p.x, p.y, p.z);
        const up = p.clone().normalize();
        normal.push(up.x, up.y, up.z);
        const shade = heart ? 0.5 : n % 2 ? 1.1 : 0.82;
        color.push(shade, shade, shade);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  return g;
}

/** the threaded heads come as twenty-faced balls of one size */
function flowers(mesh: THREE.InstancedMesh) {
  const {radius, detail} = (mesh.geometry as THREE.IcosahedronGeometry).parameters ?? {};
  if (mesh.geometry.type !== 'IcosahedronGeometry' || detail || Math.abs(radius! - 0.052) > 0.001) return;
  const m = (mesh.material as THREE.MeshStandardNodeMaterial).clone();
  m.vertexColors = true;
  m.side = THREE.DoubleSide;
  m.roughness = 0.82;
  mesh.geometry = marigold(radius!);
  mesh.material = m;
}

function finishOff(root: THREE.Object3D, mobile: boolean) {
  const paint = painter(PROPS),
    keep = new Map<string, THREE.Material>(),
    meshes: THREE.Mesh[] = [];
  root.traverse(o => void ((o as THREE.Mesh).isMesh && meshes.push(o as THREE.Mesh)));
  for (const mesh of meshes) {
    const m = mesh.material as THREE.MeshStandardNodeMaterial,
      instanced = (mesh as THREE.InstancedMesh).isInstancedMesh;
    if (m.type === 'MeshBasicMaterial' || m.type === 'MeshBasicNodeMaterial') {
      if (instanced && mesh.geometry.attributes.aSway) glass(mesh as THREE.InstancedMesh, mobile);
      /* flames: over white, so that the finishing pass lets them bloom */
      else if (instanced && mesh.geometry.type === 'LatheGeometry' && !m.toneMapped) m.color.setScalar(1.8);
      continue;
    }
    if (m.type !== 'MeshToonMaterial' || m.positionNode) continue;
    if (instanced && !m.map && !m.vertexColors) {
      flowers(mesh as THREE.InstancedMesh);
      if ((mesh.material as THREE.MeshStandardNodeMaterial).vertexColors) continue;
    }
    if (m.map) {
      /* cloth and paper with a picture: matt, and a little light comes through it */
      m.roughness = 0.86;
      m.emissive.setScalar(0.05);
      m.emissiveMap = m.map;
    } else if (m.vertexColors) paint(mesh);
    else if (mesh.geometry.type === 'LatheGeometry') {
      /* unglazed clay */
      m.roughness = 0.93;
      m.metalness = 0;
    } else if (instanced) solid(mesh, keep, 0.72, 0);
  }
}

export function makeStage(...args: Parameters<typeof original>): ReturnType<typeof original> {
  const stage = original(...args),
    finish = stage.finish;
  stage.finish = () => {
    finish();
    finishOff(stage.root, stage.mobile);
  };
  return stage;
}
