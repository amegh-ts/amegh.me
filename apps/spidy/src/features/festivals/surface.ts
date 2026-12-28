/* real surfaces for things the dressings, seasons and street have already built: the builders stay the original's, and
   what they made is looked over once. Not a swap: nothing in the site has this path */
import * as THREE from 'three/webgpu';
import {attribute, materialColor, positionGeometry, texture, uniform, vec4} from 'three/tsl';
import {U} from '@/engine/sky/uniforms';
import {NOISE, live} from '@/engine/core/shared';

/* lamps on things light after dark */
const night = uniform(0);
live.before.add(() => void (night.value = U.uDarkness.value));

/* a poke finds the paint it may brighten by this name */
class Paint extends THREE.MeshPhysicalNodeMaterial {
  static get type() {
    return 'MeshToonMaterial';
  }
}

/** roughness, metalness, own light after dark */
export type Surf = [rough: number, metal: number, glow: number];
export type Rule = [color: number, surf: Surf];

const grain = texture(NOISE, positionGeometry.xy.add(positionGeometry.z.mul(0.7)).mul(1.9)).g.sub(0.5);
const surf = attribute<'vec3'>('aSurf', 'vec3');
const colorNode = vec4(materialColor as unknown as THREE.Node<'vec4'>).mul(
  vec4(grain.mul(0.14).add(1), grain.mul(0.14).add(1), grain.mul(0.14).add(1), 1),
);
const roughnessNode = surf.x.add(grain.mul(0.2)).clamp(0.04, 1);

function lacquered(side: THREE.Side, coat: number) {
  const m = new Paint({vertexColors: true, side});
  m.clearcoat = coat;
  m.clearcoatRoughness = 0.12;
  m.colorNode = colorNode;
  m.roughnessNode = roughnessNode;
  m.metalnessNode = surf.y;
  m.emissiveNode = attribute<'vec3'>('color', 'vec3').mul(surf.z).mul(night).mul(2.2);
  return m;
}

/** writes `aSurf` for every point, by the colour it was painted */
function mark(geo: THREE.BufferGeometry, rules: Rule[], rest: Surf) {
  if (geo.attributes.aSurf) return;
  const paint = geo.attributes.color as THREE.BufferAttribute,
    out = new Float32Array(paint.count * 3),
    c = new THREE.Color(),
    wants = rules.map(([hex, s]) => [new THREE.Color(hex), s] as const);
  for (let i = 0; i < paint.count; i++) {
    c.fromBufferAttribute(paint, i);
    const hit = wants.find(([w]) => Math.abs(w.r - c.r) + Math.abs(w.g - c.g) + Math.abs(w.b - c.b) < 0.012);
    out.set(hit ? hit[1] : rest, i * 3);
  }
  geo.setAttribute('aSurf', new THREE.BufferAttribute(out, 3));
}

/** a maker of one material for each side and each swaying shape, for meshes painted by vertex colour */
export function painter(rules: Rule[], rest: Surf = [0.62, 0, 0], coat = 0) {
  const made = new Map<string, Paint>();
  return (mesh: THREE.Mesh) => {
    const old = mesh.material as THREE.MeshStandardNodeMaterial;
    if (!mesh.geometry.attributes.color) return;
    mark(mesh.geometry, rules, rest);
    const key = `${old.side} ${old.positionNode ? old.uuid : ''}`;
    let m = made.get(key);
    if (!m) {
      made.set(key, (m = lacquered(old.side, coat)));
      m.positionNode = old.positionNode;
    }
    mesh.material = m;
  };
}

/** a plain surface of one colour in place of a mesh's own. `keep` is shared by those that glow together */
export function solid(
  mesh: THREE.Mesh,
  keep: Map<string, THREE.Material>,
  roughness: number,
  metalness: number,
  o: {coat?: number; glow?: number} = {},
) {
  const old = mesh.material as THREE.MeshStandardNodeMaterial,
    key = `${old.color.getHex()} ${old.side} ${roughness} ${metalness}`;
  let m = keep.get(key) as Paint | undefined;
  if (!m) {
    keep.set(key, (m = new Paint({color: old.color, side: old.side, roughness, metalness})));
    m.clearcoat = o.coat ?? 0;
    if (o.glow) {
      m.emissive.copy(old.color);
      m.emissiveIntensity = o.glow;
    }
  }
  mesh.material = m;
}

/** runs `make`, and returns the meshes it put into the scene */
export function added<T>(scene: THREE.Object3D, make: () => T): [T, THREE.Mesh[]] {
  const before = new Set<THREE.Object3D>();
  scene.traverse(o => void before.add(o));
  const out = make(),
    fresh: THREE.Mesh[] = [];
  scene.traverse(o => {
    if (!before.has(o) && (o as THREE.Mesh).isMesh) fresh.push(o as THREE.Mesh);
  });
  return [out, fresh];
}

export const isPaint = (m: THREE.Mesh) => (m.material as THREE.Material).type === 'MeshToonMaterial';

/** paint that is still the plain kind, with a sheen read from its colour: metal for greys, rubber for near black */
export function dress(meshes: THREE.Mesh[], keep = new Map<string, THREE.Material>()) {
  const hsl = {h: 0, s: 0, l: 0};
  for (const mesh of meshes) {
    if (!isPaint(mesh)) continue;
    const m = mesh.material as THREE.MeshStandardNodeMaterial;
    if (m.map || m.vertexColors || m.positionNode) continue;
    m.color.getHSL(hsl, THREE.SRGBColorSpace);
    if (hsl.l < 0.12) solid(mesh, keep, 0.88, 0);
    else if (hsl.s < 0.3 && hsl.l > 0.45 && hsl.l < 0.85 && hsl.h > 0.5 && hsl.h < 0.72) solid(mesh, keep, 0.26, 0.92);
    else if (hsl.s > 0.55 && hsl.l < 0.72) solid(mesh, keep, 0.42, 0, {coat: 0.4});
  }
}
