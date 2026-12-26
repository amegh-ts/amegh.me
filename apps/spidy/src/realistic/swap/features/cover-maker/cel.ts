/* the cover maker keeps the comic look: whatever it draws is put back into flat cel paint with an ink outline, on its
   own renderer only. Only which material a mesh of the studio wears is changed, never a material the city shares.
   Not a swap: nothing in the site has this path */
import * as THREE from 'three/webgpu';
import {
  attribute,
  float,
  fwidth,
  materialColor,
  mix,
  modelScale,
  modelViewMatrix,
  normalLocal,
  normalView,
  output,
  positionLocal,
  positionViewDirection,
  smoothstep,
  sRGBTransferEOTF,
  sRGBTransferOETF,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
  vertexColor,
} from 'three/tsl';
import {inkK, NIGHT_RIM, PAL} from '@/engine/lib/materials';
import {U} from '@/engine/sky/uniforms';

/* The original draws with no colour management: every number is the shade seen on screen, and light is reckoned on
   those numbers. This renderer works in linear light, so the cel paint turns its albedo back into screen numbers, is
   lit by lamps given as screen numbers, and hands the result on as linear light */

/** what a mesh may say about itself */
export interface Cel {
  width?: number;
  map?: THREE.Texture;
  rim?: number;
  rimColor?: number;
  /** the hero's mask, whose eyes are drawn live */ mask?: boolean;
  /** one of the hero's parts: lit from the street after dark, as the original lights him */ hero?: boolean;
}

/* the original's four steps */
const ramp = new THREE.DataTexture(
  new Uint8Array([92, 92, 92, 255, 150, 150, 150, 255, 214, 214, 214, 255, 255, 255, 255, 255]),
  4,
  1,
);
ramp.minFilter = ramp.magFilter = THREE.NearestFilter;
ramp.needsUpdate = true;

const width = uniform(0),
  up = uniform(0),
  night = uniform(0),
  /* how he narrows and widens his eyes, -1 to 1 */ mood = uniform(0),
  inks = new Map<string, THREE.MeshBasicNodeMaterial>();

export function setMood(m: number) {
  mood.value = Math.max(-1, Math.min(1, m));
}

/** the outline of one lens of his mask, as suit.ts draws it */
function lens() {
  const a = [0.0225, 1.69],
    b = [0.0715, 1.7435],
    out: [number, number][] = [];
  const curve = (from: number[], by: number[], to: number[]) => {
    for (let i = 0; i < 8; i++) {
      const t = i / 8,
        q = (k: number) => (1 - t) ** 2 * from[k]! + 2 * t * (1 - t) * by[k]! + t * t * to[k]!;
      out.push([q(0), q(1)]);
    }
  };
  curve(a, [0.057, 1.6945], b);
  curve(b, [0.045, 1.7195], a);
  return out;
}
/** signed distance to that outline */
function eye(p: THREE.Node<'vec2'>) {
  const rim = lens();
  let d: THREE.Node<'float'> = float(1e9),
    inside: THREE.Node<'float'> = float(0);
  rim.forEach(([x, y], i) => {
    const [px, py] = rim[(i + rim.length - 1) % rim.length]!,
      e = vec2(px - x, py - y),
      w = p.sub(vec2(x, y)),
      near = w.sub(e.mul(w.dot(e).div(e.dot(e)).clamp(0, 1)));
    d = d.min(near.dot(near));
    const spans = float(y).greaterThan(p.y).select(1, 0).add(float(py).greaterThan(p.y).select(1, 0)).equal(1),
      crosses = p.x.lessThan(
        p.y
          .sub(y)
          .mul((px - x) / (py - y || 1e-6))
          .add(x),
      );
    inside = inside.add(spans.and(crosses).select(1, 0));
  });
  return inside.mod(2).greaterThan(0.5).select(d.sqrt().negate(), d.sqrt()).sub(0.0012);
}
/** the mask's picture with the white of the eyes drawn over it, in screen numbers. Its own, because the city's mask
    also goes dark and wet in the rain */
function maskColor(map: THREE.Texture) {
  const face = attribute<'vec3'>('face', 'vec3'),
    q = vec2(face.x.abs(), face.y),
    c = vec2(0.043, 1.7105),
    a = vec2(0.72, 0.69).normalize(),
    b = vec2(a.y.negate(), a.x),
    d = q.sub(c),
    k = mood.lessThan(0).select(mood.mul(0.5).add(1), mood.mul(0.2).add(1)),
    open = c.add(a.mul(d.dot(a))).add(b.mul(d.dot(b).div(k))),
    o = eye(q),
    e = eye(open),
    w = fwidth(o).max(0.0002),
    on = face.z.greaterThan(0.5).and(face.y.greaterThan(1.64)).and(face.y.lessThan(1.78)).select(1, 0),
    ring = o.sub(0.0022).smoothstep(w.negate(), w).oneMinus().mul(on),
    glass = e.smoothstep(w.negate(), w).oneMinus().mul(on),
    base = sRGBTransferOETF(texture(map).rgb as unknown as THREE.Node<'vec3'>) as unknown as THREE.Node<'vec3'>;
  return mix(mix(base, vec3(0.045, 0.035, 0.055), ring), vec3(1), glass);
}

/** an outline of an even width on the sheet: the back faces, pushed out along the normals */
function ink(w: number, shade: number = PAL.ink) {
  const key = `${w} ${shade}`;
  let m = inks.get(key);
  if (!m) {
    inks.set(key, (m = new THREE.MeshBasicNodeMaterial({color: shade, side: THREE.BackSide, toneMapped: false})));
    const far = modelViewMatrix.mul(vec4(positionLocal, 1)).z.negate().min(60);
    m.positionNode = positionLocal.add(normalLocal.normalize().mul(width.mul(w).mul(far).div(modelScale.x)));
  }
  return m;
}

const paints = new WeakMap<THREE.Material, Map<string, THREE.Material>>();
/** a number given as seen on screen */
const shown = (hex: number) => {
  const c = new THREE.Color(hex).convertLinearToSRGB();
  return vec3(c.r, c.g, c.b);
};

/** the colour a mesh has of its own, in screen numbers, whatever kind of surface it wears */
function albedo(from: THREE.MeshStandardNodeMaterial, {map, mask}: Cel): THREE.Node<'vec4'> {
  if (mask && map) return vec4(maskColor(map), 1);
  let c: THREE.Node<'vec4'>;
  if (map) c = texture(map);
  /* the city's plain paint carries grain of its own, which a flat comic does not want */ else if (
    from.type !== 'MeshToonMaterial' &&
    from.colorNode
  )
    c = vec4(from.colorNode as THREE.Node<'vec4'>);
  else {
    const plain = vec4(materialColor as unknown as THREE.Node<'vec4'>);
    c = from.map ? plain : vec4(plain.rgb, float(from.opacity));
  }
  if (from.vertexColors) c = c.mul(vec4((vertexColor() as unknown as THREE.Node<'vec4'>).rgb, 1));
  const encoded = sRGBTransferOETF(c.rgb as unknown as THREE.Node<'vec3'>) as unknown as THREE.Node<'vec3'>;
  return vec4(encoded, c.a);
}

function paint(from: THREE.MeshStandardNodeMaterial, say: Cel) {
  const {map, rim = 0.3, rimColor = 0x9fdfff, mask, hero} = say,
    key = `${map?.uuid} ${rim} ${rimColor} ${mask} ${hero}`;
  let made = paints.get(from);
  if (!made) paints.set(from, (made = new Map()));
  let m = made.get(key) as THREE.MeshToonNodeMaterial | undefined;
  if (m) return m;
  made.set(key, (m = new THREE.MeshToonNodeMaterial()));
  m.gradientMap = ramp;
  m.color.copy(from.color);
  m.map = from.map;
  for (const k of ['side', 'transparent', 'opacity', 'alphaTest', 'depthWrite'] as const)
    Object.assign(m, {[k]: from[k]});
  const c = albedo(from, say);
  m.colorNode = c;
  m.positionNode = from.positionNode;
  /* light along the outline, as the original draws it */
  const edge = normalView.dot(positionViewDirection).abs().oneMinus(),
    side = smoothstep(-0.15, 0.35, normalView.x.add(normalView.y.mul(0.6))),
    strong = smoothstep(0.56, 0.64, edge)
      .mul(up.mul(1.3).add(1).mul(rim).min(1))
      .mul(side.mul(0.55).add(0.45).add(up.mul(0.25)));
  let lit = mix(
    output.rgb,
    mix(shown(0xff3d80), shown(rimColor), side),
    strong.min(1),
  ) as unknown as THREE.Node<'vec3'>;
  if (hero) {
    /* after dark: warm light off the street on the side we see, a cool edge from the sky, a gold one from below */
    const under = smoothstep(-0.6, 0.7, normalView.y).oneMinus(),
      fill = c.rgb
        .mul(vec3(1, 0.83, 0.68))
        .mul(under.mul(0.3).add(0.74))
        .add(vec3(0.058, 0.038, 0.032))
        .add(
          vec3(0.34, 0.48, 0.8)
            .mul(smoothstep(0.42, 0.92, edge))
            .mul(smoothstep(-0.5, 0.5, normalView.x.add(normalView.y)).mul(0.55).add(0.45))
            .mul(0.46),
        )
        .add(
          vec3(1, 0.6, 0.2)
            .mul(smoothstep(0.55, 0.66, edge))
            .mul(smoothstep(-0.3, 0.3, normalView.y).oneMinus())
            .mul(0.55),
        );
    lit = lit.add((fill as unknown as THREE.Node<'vec3'>).mul(night));
  }
  const back = sRGBTransferEOTF(lit.clamp(0, 1) as unknown as THREE.Node<'vec3'>) as unknown as THREE.Node<'vec3'>;
  m.outputNode = vec4(back, output.a);
  return m;
}

const done = new WeakSet<THREE.Object3D>();

/** an outline of its own for a mesh, moving with it */
function outline(mesh: THREE.Mesh, material: THREE.Material) {
  let line: THREE.Mesh;
  if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
    const skin = mesh as THREE.SkinnedMesh,
      s = new THREE.SkinnedMesh(mesh.geometry, material);
    s.bind(skin.skeleton, skin.bindMatrix);
    line = s;
    mesh.parent!.add(line);
    line.position.copy(mesh.position);
    line.quaternion.copy(mesh.quaternion);
    line.scale.copy(mesh.scale);
  } else if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
    const many = mesh as THREE.InstancedMesh,
      i = new THREE.InstancedMesh(mesh.geometry, material, many.count);
    i.instanceMatrix = many.instanceMatrix;
    line = i;
    mesh.add(line);
  } else {
    line = new THREE.Mesh(mesh.geometry, material);
    mesh.add(line);
  }
  line.frustumCulled = false;
  done.add(line);
}

/** converts what is new, and sets the outline's width and the night light for it */
function convert(scene: THREE.Object3D) {
  width.value = inkK.value;
  up.value = NIGHT_RIM.value;
  night.value = U.uDarkness.value;
  const fresh: THREE.Mesh[] = [],
    inked = new Set<THREE.BufferGeometry>();
  scene.traverse(o => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || done.has(m)) return;
    done.add(m);
    fresh.push(m);
    if ((m.material as THREE.Material).userData?.ink) inked.add(m.geometry);
  });
  for (const mesh of fresh) {
    const from = mesh.material as THREE.MeshStandardNodeMaterial,
      own = from.userData.ink as {width: number; color: number} | undefined;
    if (own) mesh.material = ink(own.width, own.color);
    else if (from.isMeshStandardNodeMaterial) {
      const say = (mesh.userData.cel ?? {}) as Cel;
      mesh.material = paint(from, say);
      if (!from.transparent && from.visible && !inked.has(mesh.geometry)) outline(mesh, ink(say.width ?? 0.85));
    }
  }
}

/** draws a picture in cel paint. Call in place of the renderer's own render */
export function shoot(renderer: THREE.WebGPURenderer, scene: THREE.Scene, camera: THREE.Camera) {
  convert(scene);
  /* several pictures are taken within one frame of the screen, and the engine moves a skeleton once a frame: each
     picture is made a frame of its own, or he keeps the pose of the first */
  (renderer as unknown as {_nodes: {nodeFrame: {update(): void}}})._nodes.nodeFrame.update();
  const lamps: THREE.Color[] = [];
  scene.traverse(o => {
    const l = o as THREE.HemisphereLight;
    if (!l.isLight) return;
    lamps.push(l.color);
    if (l.groundColor) lamps.push(l.groundColor);
  });
  lamps.forEach(c => c.convertLinearToSRGB());
  renderer.render(scene, camera);
  lamps.forEach(c => c.convertSRGBToLinear());
}
