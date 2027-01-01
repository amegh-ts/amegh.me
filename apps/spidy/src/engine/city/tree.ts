/* leaf cards, wood and blossom for the street's trees, and the one paint they all take. A card is a square with a spray
   of leaves cut out of it, turned to face out of its crown; light comes through from behind. Not a swap itself */
import * as THREE from 'three/webgpu';
import {
  attribute,
  cameraPosition,
  cameraViewMatrix,
  dot,
  float,
  floor,
  fract,
  max,
  mix,
  normalLocal,
  normalize,
  positionGeometry,
  positionLocal,
  positionWorld,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {reduced} from '@/app/store';
import {canvasTex} from '@/engine/lib/canvas';
import {LEAF} from '@/engine/lib/materials';
import {makeRandom} from '@/engine/lib/random';
import {air as wind} from '@/engine/sky/wind';
import {live, look} from '@/engine/core/shared';
import {air} from './walls';

/* what a point of a tree is */
const WOOD = 0,
  LEAVES = 1,
  FLOWER = 2;

export interface Clump {
  at: THREE.Vector3;
  r: number;
}
export interface Limb {
  from: THREE.Vector3;
  to: THREE.Vector3;
  r0: number;
  r1: number;
}
export interface Crown {
  limbs: Limb[];
  clumps: Clump[];
  greens: number[];
  /** flower colours and how much of the crown's upper side they take */
  bloom?: {colors: number[]; share: number};
  bark: number;
}

const corners = [
  [0, 0],
  [1, 0],
  [1, 1],
  [0, 0],
  [1, 1],
  [0, 1],
] as const;

/** the shape of one tree. `cards`: leaf cards to a clump, `size`: half a card's side, `sides` of a branch */
export function treeShape(spec: Crown, seed: number, cards: number, size: number, sides: number) {
  const rand = makeRandom(seed);
  rand();
  const position: number[] = [],
    normal: number[] = [],
    at: number[] = [],
    color: number[] = [],
    kind: number[] = [];
  const point = (p: THREE.Vector3, n: THREE.Vector3, u: number, v: number, c: THREE.Color, k: number) => {
    position.push(p.x, p.y, p.z);
    normal.push(n.x, n.y, n.z);
    at.push(u, v);
    color.push(c.r, c.g, c.b);
    kind.push(k);
  };
  const up = new THREE.Vector3(0, 1, 0),
    bark = new THREE.Color(spec.bark),
    turn = new THREE.Quaternion(),
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    p = new THREE.Vector3(),
    n = new THREE.Vector3();
  for (const {from, to, r0, r1} of spec.limbs) {
    turn.setFromUnitVectors(up, to.clone().sub(from).normalize());
    const ring = (i: number, end: THREE.Vector3, r: number) => {
      const w = (i / sides) * Math.PI * 2,
        out = new THREE.Vector3(Math.cos(w), 0, Math.sin(w)).applyQuaternion(turn);
      return {p: out.clone().multiplyScalar(r).add(end), n: out};
    };
    for (let i = 0; i < sides; i++) {
      const q = [ring(i, from, r0), ring(i + 1, from, r0), ring(i + 1, to, r1), ring(i, to, r1)];
      for (const k of [0, 2, 1, 0, 3, 2]) point(q[k]!.p, q[k]!.n, 0.5, 0.5, bark, WOOD);
    }
  }
  const heart = new THREE.Vector3(),
    low = Math.min(...spec.clumps.map(c => c.at.y - c.r)),
    high = Math.max(...spec.clumps.map(c => c.at.y + c.r));
  spec.clumps.forEach(c => heart.addScaledVector(c.at, 1 / spec.clumps.length));
  const wide = Math.max(...spec.clumps.map(c => Math.hypot(c.at.x - heart.x, c.at.z - heart.z) + c.r));
  const greens = spec.greens.map(c => new THREE.Color(c)),
    flowers = spec.bloom?.colors.map(c => new THREE.Color(c)) ?? [],
    tint = new THREE.Color();
  spec.clumps.forEach((c, i) => {
    for (let k = 0; k < cards; k++) {
      /* over the clump evenly, more of them above than below */
      const y = 1 - (1.65 * (k + 0.5)) / cards,
        ring = Math.sqrt(Math.max(0, 1 - y * y)),
        w = k * 2.39996 + i;
      n.set(Math.cos(w) * ring, y, Math.sin(w) * ring);
      p.copy(n)
        .multiplyScalar(c.r * rand(0.62, 1.04))
        .add(c.at);
      /* lit as one crown: out from its heart, a little from its own clump */
      const lit = p.clone().sub(heart).normalize().add(n).normalize();
      const face = n
        .clone()
        .add(new THREE.Vector3(rand(-0.5, 0.5), rand(0, 0.7), rand(-0.5, 0.5)))
        .normalize();
      a.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)).cross(face).normalize();
      b.crossVectors(face, a);
      const half = size * rand(0.8, 1.2);
      a.multiplyScalar(half);
      b.multiplyScalar(half);
      const flower = !!spec.bloom && y > 0.1 && rand() < spec.bloom.share;
      const inside = Math.min(1, Math.hypot(p.x - heart.x, p.z - heart.z) / wide),
        rise = (p.y - low) / Math.max(0.1, high - low);
      tint.copy(flower ? flowers[(k + i) % flowers.length]! : greens[(i * 2 + (k % 5 === 0 ? 1 : 0)) % greens.length]!);
      tint.multiplyScalar(flower ? 1 : (0.5 + 0.5 * rise + 0.22 * inside) * rand(0.85, 1.18));
      for (const [u, v] of corners) {
        const q = p
          .clone()
          .addScaledVector(a, u * 2 - 1)
          .addScaledVector(b, v * 2 - 1);
        point(q, lit, u, v, tint, flower ? FLOWER : LEAVES);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(at, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('aKind', new THREE.Float32BufferAttribute(kind, 1));
  return g;
}

/** a spray of leaves: green where a leaf is, its shade in the red */
function spray(size: number) {
  const rand = makeRandom(311);
  rand();
  const t = canvasTex(size, size, (g, w) => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, w, w);
    const leaf = (x: number, y: number, angle: number, long: number, shade: number) => {
      g.save();
      g.translate(x * w, y * w);
      g.rotate(angle);
      const l = long * w;
      g.fillStyle = `rgb(${shade},255,0)`;
      g.beginPath();
      g.moveTo(-l, 0);
      g.quadraticCurveTo(0, -l * 0.72, l, 0);
      g.quadraticCurveTo(0, l * 0.72, -l, 0);
      g.fill();
      g.strokeStyle = `rgb(${Math.round(shade * 0.7)},255,0)`;
      g.lineWidth = w / 100;
      g.beginPath();
      g.moveTo(-l, 0);
      g.lineTo(l * 0.8, 0);
      g.stroke();
      g.restore();
    };
    for (let i = 0; i < 40; i++) {
      const a = rand(0, 6.3),
        r = 0.36 * Math.sqrt(rand());
      leaf(0.5 + Math.cos(a) * r, 0.5 + Math.sin(a) * r, a + rand(-1, 1), rand(0.09, 0.15), Math.round(rand(150, 255)));
    }
  });
  /* the two channels are read as numbers */
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

let paint: THREE.MeshStandardNodeMaterial | null = null;
/** one paint for every tree. Each copy says which it is in the attribute aTree, so it keeps its own sway and flower */
export function leafPaint() {
  if (paint) return paint;
  const s = air();
  const m = new THREE.MeshStandardNodeMaterial({roughness: 0.72, metalness: 0, side: THREE.DoubleSide});
  const gust = uniform(new THREE.Vector4()),
    give = uniform(reduced ? 0 : 1),
    sunDir = uniform(look.sunDir),
    sunColor = uniform(look.sun) as unknown as THREE.Node<'vec3'>;
  live.before.add(() => void gust.value.set(wind.x, wind.y, wind.z, wind.w));
  const own = attribute<'float'>('aTree', 'float'),
    kind = varying(attribute<'float'>('aKind', 'float')),
    tree = varying(own),
    shade = attribute<'vec3'>('color', 'vec3'),
    tex = texture(spray(128), uv()),
    leafy = step(0.5, kind);
  /* feet planted, the top moves most */
  const strength = gust.z,
    time = gust.w,
    phase = own.mul(2.39),
    lean = strength.mul(strength.mul(0.3).add(0.1)).add(strength.mul(0.11).mul(sin(time.mul(1.3).add(phase)))),
    swing = strength.mul(0.05).mul(sin(time.mul(1.9).add(phase.mul(1.7)))),
    shiver = sin(
      vec2(time.mul(6.3), time.mul(5.4))
        .add(phase)
        .add(dot(positionGeometry, vec3(3.1, 2.3, 4.7))),
    )
      .mul(strength)
      .mul(strength)
      .mul(0.045),
    sway = gust.xy.mul(lean).add(vec2(gust.y.negate(), gust.x).mul(swing)).add(shiver),
    rise = smoothstep(1, 4.4, positionGeometry.y).mul(give);
  m.positionNode = positionLocal.add(vec3(sway.x, 0, sway.y).mul(rise));

  const leaf = LEAF.uLeaf as unknown as THREE.Node<'vec3'>,
    turns = LEAF.uLeafMix as unknown as THREE.Node<'float'>,
    blooming = LEAF.uBloom as unknown as THREE.Node<'float'>,
    lum = vec3(0.3, 0.56, 0.14),
    base = varying(shade),
    green = step(base.r.mul(1.08), base.g),
    k = dot(base, lum)
      .div(max(dot(leaf, lum), 0.01))
      .clamp(0.55, 1.6),
    turned = mix(base, leaf.mul(k), turns),
    /* in its season some trees flower: a few of their sprays */
    which = fract(sin(tree.mul(78.23).add(12.99)).mul(43758.5)),
    spot = step(0.55, fract(sin(dot(floor(positionGeometry.mul(2.2)), vec3(12.9, 78.2, 37.7))).mul(43758.5))),
    flower = mix(vec3(0.64, 0.01, 0.003), vec3(1, 0.5, 0.003), step(0.4, which)),
    bloom = step(which, 0.7).mul(blooming).mul(spot).mul(leafy).mul(green),
    colour = mix(mix(base, turned, green.mul(leafy)), flower, bloom),
    lit = colour.mul(mix(float(1), tex.r.mul(1.15).add(0.12), leafy));
  m.maskNode = kind.lessThan(0.5).or(tex.g.greaterThan(0.45));
  m.colorNode = vec4(lit.mul(float(1).sub(s.wet.mul(0.25))), 1);
  m.roughnessNode = mix(float(0.9), float(0.62), leafy).sub(s.wet.mul(0.3));
  /* the normal is the crown's, the same from both sides of a card */
  m.normalNode = normalize(cameraViewMatrix.mul(vec4(normalize(varying(normalLocal)), 0)).xyz);
  /* light through the leaves with the sun behind them, and the street lamps from below */
  const through = max(dot(normalize(positionWorld.sub(cameraPosition)), sunDir), 0)
    .pow(3)
    .mul(0.5)
    .add(0.07)
    .mul(s.night.oneMinus());
  m.emissiveNode = lit
    .mul(sunColor)
    .mul(through)
    .mul(leafy)
    .add(lit.mul(s.pool(vec3(0, -1, 0))).mul(0.7));
  m.userData.leaf = 1;
  return (paint = m);
}
