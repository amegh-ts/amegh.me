import * as THREE from 'three/webgpu';
import {
  attribute,
  fract,
  length,
  max,
  mix,
  modelWorldMatrix,
  positionLocal,
  positionWorld,
  sin,
  smoothstep,
  texture,
  uniform,
  vec3,
  vec4,
} from 'three/tsl';
import {swell} from '@/engine/sky/waves';
import {WATER} from '@/engine/sky/water';
import {live, mirror, NOISE} from '@/engine/core/shared';
import {U} from '@/engine/sky/uniforms';

/* way.x runs from the land (0) out to sea (1): clear shallows, then two rows of breakers that roll in */
function paint() {
  const time = uniform(0),
    night = uniform(0),
    sea = uniform(0),
    high = uniform(1),
    hor = mirror(U.uHor);
  live.before.add(() => {
    time.value = U.uTime.value;
    night.value = U.uNight.value;
    sea.value = WATER.uSeaTime.value;
    high.value = swell.high;
  });
  const o = attribute<'vec2'>('way', 'vec2').x,
    at = positionWorld.xz,
    n = texture(NOISE, at.mul(0.11))
      .a.mul(0.6)
      .add(texture(NOISE, at.mul(0.31)).a.mul(0.4)),
    roll = fract(o.mul(2.2).add(time.mul(0.09)).add(n.mul(0.25))),
    crest = smoothstep(0, 0.06, roll)
      .mul(smoothstep(0.08, 0.34, roll).oneMinus())
      .mul(smoothstep(0.25, 0.95, o).oneMinus()),
    lace = smoothstep(0.42, 0.6, n.add(crest.mul(0.35))).mul(crest),
    edge = smoothstep(
      0,
      sin(time.mul(0.8).add(n.mul(6)))
        .mul(0.06)
        .add(0.12),
      o,
    ).oneMinus(),
    white = max(lace, edge.mul(smoothstep(0.25, 0.5, n.add(0.2)))),
    water = mix(vec3(0.1, 0.45, 0.4), vec3(0.01, 0.14, 0.22), o).mul(mix(vec3(1), hor, 0.35));
  const m = new THREE.MeshStandardNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    roughness: 0.4,
  });
  /* it lies on the swell, wherever it is hung */
  const world = modelWorldMatrix.mul(vec4(positionLocal, 1)),
    wave = sin(world.x.mul(0.14).add(sea.mul(1.2)))
      .mul(0.3)
      .add(sin(world.z.mul(0.11).add(world.x.mul(0.05)).add(sea.mul(0.9))).mul(0.4))
      .mul(high)
      .sub(0.55),
    tall = length(modelWorldMatrix.mul(vec4(0, 1, 0, 0)).xyz);
  m.positionNode = positionLocal.add(vec3(0, wave.add(0.035).sub(world.y).div(tall), 0));
  m.colorNode = mix(water, vec3(1, 0.92, 0.82).mul(night.mul(0.5).oneMinus()), white);
  m.opacityNode = max(o.oneMinus().mul(o.oneMinus()).mul(0.12), white.mul(0.9)).mul(o.oneMinus().pow(0.35));
  return m;
}
let look: THREE.Material | null = null;

/** shallows and breakers round a coast or a hull. `line`: angle and distance of the waterline, `wide`: how far out they reach */
export function surf(parent: THREE.Object3D, line: number[][], wide: number, y: number) {
  const pos: number[] = [],
    way: number[] = [],
    idx: number[] = [],
    rows = 5;
  line.concat([line[0]]).forEach(([a, r], i) => {
    for (let k = 0; k < rows; k++) {
      const o = k / (rows - 1),
        d = r - 0.35 + o * wide;
      pos.push(Math.sin(a) * d, 0, Math.cos(a) * d);
      way.push(o, i);
      if (i < line.length && k < rows - 1) {
        const p = i * rows + k;
        idx.push(p, p + 1, p + rows, p + 1, p + rows + 1, p + rows);
      }
    }
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('way', new THREE.Float32BufferAttribute(way, 2));
  geo.setIndex(idx);
  const m = new THREE.Mesh(geo, (look ??= paint()));
  m.position.y = y;
  m.renderOrder = 1;
  /* round a hull the water draws its own */
  m.visible = wide >= 1;
  parent.add(m);
  return m;
}
