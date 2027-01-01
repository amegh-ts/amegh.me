/* fallen leaves as thin curved blades with veins, which let a little light through; the drops among them shine */
import * as THREE from 'three/webgpu';
import {abs, diffuseColor, float, fract, mix, smoothstep, step, uv, vec3, vec4} from 'three/tsl';
import {caught as original} from '@/features/seasons/caught.base';

/** 1 long, lying flat like the original: midrib raised, sides curling up toward the tips */
function blade() {
  const g = new THREE.PlaneGeometry(1, 1, 6, 4).rotateX(-Math.PI / 2),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      across = p.getZ(i) * 2,
      half = 0.25 * Math.sin(Math.PI * Math.min(0.98, Math.max(0.02, x + 0.5))) ** 0.85;
    p.setXYZ(
      i,
      x,
      0.085 * (1 - Math.abs(across)) * (1 - 4 * x * x) + 0.1 * x * x * 4 * Math.abs(across) + 0.04 * x * x,
      across * half,
    );
  }
  g.computeVertexNormals();
  return g;
}

let geo: THREE.BufferGeometry | undefined, look: THREE.MeshStandardNodeMaterial | undefined;
function paint() {
  const m = new THREE.MeshStandardNodeMaterial({side: THREE.DoubleSide}),
    side = abs(uv().y.sub(0.5)),
    rib = smoothstep(0.012, 0.03, side).oneMinus(),
    veins = smoothstep(0.04, 0.12, abs(fract(uv().x.mul(5).sub(side.mul(6))).sub(0.5))).oneMinus(),
    wet = step(diffuseColor.r, diffuseColor.b);
  m.colorNode = vec4(vec3(float(0.92).add(rib.mul(0.35)).add(veins.mul(0.22)).sub(side.mul(0.25))), 1);
  m.roughnessNode = mix(float(0.62), float(0.06), wet);
  m.emissiveNode = diffuseColor.rgb.mul(0.1);
  return m;
}

/* the drops come nearly white, which a lit roof turns into glowing ovals: water is mostly what lies under it, so they
   are made dim and small */
function dull(mesh: THREE.InstancedMesh) {
  const c = new THREE.Color(),
    m = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    size = new THREE.Vector3();
  for (let i = 0; i < mesh.count; i++) {
    mesh.getColorAt(i, c);
    /* only the water is bluer than it is red */
    if (c.b <= c.r) continue;
    mesh.setColorAt(i, c.set(0x4a5a66));
    mesh.getMatrixAt(i, m);
    m.decompose(at, turn, size);
    mesh.setMatrixAt(i, m.compose(at, turn, size.multiplyScalar(0.7)));
  }
}

export function caught(...args: Parameters<typeof original>): ReturnType<typeof original> {
  const out = original(...args);
  for (const {mesh} of out) {
    mesh.geometry.dispose();
    /* a fresh copy each time: the season's dispose throws its geometry away */
    mesh.geometry = (geo ||= blade()).clone();
    mesh.material = look ||= paint();
    dull(mesh);
  }
  return out;
}
