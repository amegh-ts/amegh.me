/* the original stage; once a dressing is built, its props are given real surfaces and its little lights and flames
   are made to shine */
import * as THREE from 'three/webgpu';
import {attribute, diffuseColor, float, mix, normalView, positionViewDirection, vec3} from 'three/tsl';
import {makeStage as original} from '@/features/festivals/stage.base';
import {BAMBOO, BRASS, WOOD} from '@/features/festivals/props';
import {bulbShape} from './light';
import {marigold} from './models';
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

/** a small coloured bulb in its holder: by day tinted glass with the sky in it, after dark brightest where the filament
    is seen through it */
function glass(bulbs: THREE.InstancedMesh, far: boolean) {
  const old = bulbs.material as THREE.MeshBasicNodeMaterial,
    geo = bulbShape(far ? 0.047 : 0.04, far ? 6 : 9),
    m = new THREE.MeshBasicNodeMaterial({vertexColors: true}),
    facing = normalView.dot(positionViewDirection).abs(),
    /* the sky in its shoulder, the street in its side */
    shine = normalView
      .dot(vec3(-0.38, 0.62, 0.68))
      .max(0)
      .pow(38)
      .add(
        normalView
          .dot(vec3(0.7, 0.1, 0.7))
          .max(0)
          .pow(60)
          .mul(0.35),
      ),
    own = m.setupDiffuseColor.bind(m);
  geo.setAttribute('aSway', bulbs.geometry.getAttribute('aSway'));
  m.positionNode = old.positionNode;
  m.setupDiffuseColor = (builder: THREE.NodeBuilder) => {
    own(builder);
    diffuseColor.rgb.assign(
      diffuseColor.rgb
        .mul(mix(float(0.42), float(1.7), facing.pow(2.6)))
        .add(shine.mul(attribute<'vec3'>('color', 'vec3').x).mul(0.5)),
    );
  };
  bulbs.geometry.dispose();
  bulbs.geometry = geo;
  bulbs.material = m;
}

/** the threaded heads come as twenty-faced balls of one size */
function flowers(mesh: THREE.InstancedMesh, near: boolean) {
  const {radius, detail} = (mesh.geometry as THREE.IcosahedronGeometry).parameters ?? {};
  if (mesh.geometry.type !== 'IcosahedronGeometry' || detail || Math.abs(radius! - 0.052) > 0.001) return;
  const m = (mesh.material as THREE.MeshStandardNodeMaterial).clone();
  m.vertexColors = true;
  m.side = THREE.DoubleSide;
  m.roughness = 0.82;
  mesh.geometry = marigold(radius!, near ? 5 : 3);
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
      flowers(mesh as THREE.InstancedMesh, !mobile && (mesh as THREE.InstancedMesh).count < 900);
      if ((mesh.material as THREE.MeshStandardNodeMaterial).vertexColors) continue;
    }
    if (instanced && m.vertexColors) {
      /* clay, or books: matt, in their own colours */
      m.roughness = 0.88;
      m.metalness = 0;
    } else if (m.map) {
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
