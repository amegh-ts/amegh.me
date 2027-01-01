/* silk, as every web in the city is drawn: ribbons turned to the eye in the vertex shader, shaded as a round strand of
   fine fibres twisted together. Never thinner than 1.8 CSS pixels, its dark underside never than 5.2, whatever the pixel
   ratio; every pattern fades out by its size on the screen, so nothing flickers. One material for all, so one program */
import * as THREE from 'three/webgpu';
import {
  abs,
  asin,
  attribute,
  cameraProjectionMatrix,
  cameraViewMatrix,
  clamp,
  cross,
  dot,
  float,
  fwidth,
  max,
  min,
  mix,
  modelScale,
  modelViewMatrix,
  normalize,
  positionGeometry,
  positionViewDirection,
  sin,
  smoothstep,
  sqrt,
  step,
  uniform,
  uv,
  varying,
  vec3,
  vec4,
} from 'three/tsl';
import {U} from '@/engine/sky/uniforms';
import {live, look} from '@/engine/core/shared';

const sunDir = uniform(new THREE.Vector3(0, 1, 0)),
  sunLight = uniform(new THREE.Color()),
  skyLight = uniform(new THREE.Color()),
  dark = uniform(0),
  rain = uniform(0),
  clock = uniform(0),
  /* the window's height in CSS pixels, not the drawing buffer's, which changes with the pixel ratio */
  high = uniform(800);
/* asked for only when it changes: asked for in every frame, it had the browser lay the page out anew each time */
if (typeof window !== 'undefined') {
  const measure = () => void (high.value = window.innerHeight || 800);
  measure();
  window.addEventListener('resize', measure);
}
live.before.add(() => {
  sunDir.value.copy(look.sunDir);
  sunLight.value.copy(look.sun).multiplyScalar(look.sunPower);
  skyLight.value.copy(look.fillUp);
  dark.value = U.uDarkness.value;
  rain.value = Math.min(1, Math.max(U.uRain.value * 1.6, U.uWet.value * 0.6));
  clock.value = (performance.now() / 1000) % 600;
});

/* the ribbon: `position` is the middle of the strand, `aTan` the way it runs, `aLook` how far along, radius, alpha and
   how much it sways */
function ribbon(widen: number, least: number) {
  const tan = attribute<'vec3'>('aTan', 'vec3'),
    lk = attribute<'vec4'>('aLook', 'vec4'),
    across = uv().x.mul(2).sub(1),
    sway = vec3(sin(clock.mul(1.7).add(lk.x.mul(3))), 0, sin(clock.mul(1.3).add(lk.x.mul(2)))).mul(lk.w),
    mv = modelViewMatrix.mul(vec4(positionGeometry.add(sway), 1)),
    way = modelViewMatrix.mul(vec4(tan, 0)).xyz,
    side = normalize(cross(way, mv.xyz).add(vec3(1e-6, 0, 0))),
    pixel = mv.z
      .negate()
      .mul(2)
      .div(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(high)),
    radius = lk.y.mul(modelScale.x).mul(widen),
    wide = max(radius, pixel.mul(least)),
    at = mv.xyz.add(side.mul(wide.mul(across).mul(step(1e-7, lk.y))));
  return {
    vertex: cameraProjectionMatrix.mul(vec4(at, 1)),
    side: varying(side),
    ratio: varying(clamp(radius.div(wide), 0, 1)),
    across,
    lk,
  };
}

function strandMaterial() {
  const {vertex, side, ratio, across, lk} = ribbon(1, 0.9);
  const m = new THREE.MeshStandardNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    roughness: 0.34,
    metalness: 0,
  });
  m.vertexNode = vertex;
  const along = lk.x,
    a = clamp(across, -0.99, 0.99),
    /* fine fibres wound round: seen across the round strand, turning with the length */
    wind = asin(a).mul(1.5).add(along.mul(40)).mul(4),
    fine = smoothstep(0.9, 2.6, fwidth(wind)).oneMinus(),
    rib = sin(wind).mul(fine),
    round = sqrt(float(1).sub(a.mul(a))),
    n = normalize(side.mul(a.add(rib.mul(0.35))).add(positionViewDirection.mul(round.add(0.05)))),
    lit = cameraViewMatrix.mul(vec4(sunDir, 0)).xyz,
    /* light coming through from behind */
    behind = max(dot(positionViewDirection, lit).negate(), 0).pow(3),
    edge = abs(a),
    bead = along.mul(46).add(sin(along.mul(13)).mul(2)),
    drop = smoothstep(0.86, 0.99, sin(bead))
      .mul(smoothstep(0.7, 1.8, fwidth(bead)).oneMinus())
      .mul(rain),
    flow = along.mul(2.3).sub(clock.mul(2.2)),
    glint = max(sin(flow), 0)
      .pow(24)
      .mul(smoothstep(0.5, 1.4, fwidth(flow)).oneMinus())
      .mul(max(float(1).sub(abs(a.sub(0.25)).mul(3)), 0));
  m.normalNode = n;
  /* a darker rim keeps it readable against a bright sky */
  m.colorNode = vec3(0.74, 0.76, 0.8)
    .mul(float(1).add(rib.mul(0.22)))
    .mul(mix(float(1), float(0.45), smoothstep(0.45, 1, edge).mul(smoothstep(0.3, 1, ratio))));
  m.emissiveNode = sunLight
    .mul(behind.mul(0.16))
    .add(sunLight.mul(glint.mul(0.22).add(drop.mul(0.12))))
    .add(skyLight.mul(mix(float(0.05), float(0.14), dark)).mul(edge.mul(edge).add(0.35)))
    /* by night the lamps and the lit sky draw a soft rim */
    .add(vec3(0.1, 0.12, 0.17).mul(dark).mul(edge.mul(0.8).add(0.25)))
    .add(vec3(0.5, 0.56, 0.66).mul(drop.mul(1.1).add(glint.mul(0.25).mul(dark))));
  const soft = smoothstep(
      0,
      1,
      float(1)
        .sub(edge)
        .div(max(fwidth(across), 1e-4))
        .add(0.35),
    ),
    ragged = smoothstep(0.55, 1, edge)
      .mul(
        sin(along.mul(21))
          .add(sin(along.mul(57)))
          .mul(0.18),
      )
      .mul(smoothstep(0.5, 1.6, fwidth(along.mul(57))).oneMinus());
  m.opacityNode = lk.z
    .mul(soft)
    .mul(min(float(1), ratio.mul(0.4).add(0.72)))
    .mul(float(0.94).sub(max(ragged, 0)).add(drop.mul(0.06)));
  return m;
}

function shadeMaterial() {
  const {vertex, across, lk} = ribbon(2.6, 2.1);
  const m = new THREE.MeshBasicNodeMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide});
  m.vertexNode = vertex;
  m.colorNode = vec3(0.015, 0.018, 0.028);
  /* a soft dark edge under the silk, so that it reads before a bright wall; by night there is no need */
  m.opacityNode = lk.z
    .mul(0.5)
    .mul(float(1).sub(abs(across)))
    .mul(float(1).sub(dark.mul(0.7)));
  return m;
}

export const silk = strandMaterial();
export const shade = shadeMaterial();

type Num = number | ((s: number) => number);
const val = (n: Num, s: number) => (typeof n === 'number' ? n : n(s));

/** `slots` strands of up to `most` points each, in one geometry */
export function makeRibbon(parent: THREE.Object3D, slots: number, most: number, material: THREE.Material = silk) {
  const count = slots * most * 2,
    pos = new Float32Array(count * 3),
    tan = new Float32Array(count * 3),
    lk = new Float32Array(count * 4),
    uvs = new Float32Array(count * 2),
    index: number[] = [];
  for (let k = 0; k < slots; k++)
    for (let i = 0; i < most; i++) {
      const v = (k * most + i) * 2;
      uvs.set([0, 0, 1, 0], v * 2);
      if (i < most - 1) index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  const g = new THREE.BufferGeometry(),
    attrs = [new THREE.BufferAttribute(pos, 3), new THREE.BufferAttribute(tan, 3), new THREE.BufferAttribute(lk, 4)];
  g.setAttribute('position', attrs[0]!);
  g.setAttribute('aTan', attrs[1]!);
  g.setAttribute('aLook', attrs[2]!);
  g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, material);
  mesh.frustumCulled = false;
  parent.add(mesh);

  return {
    mesh,
    /** draws strand `k` through the first `n` of `pts`. `radius` and `alpha` may change along it (0 to 1) */
    strand(k: number, pts: readonly THREE.Vector3[], n: number, radius: Num, alpha: Num = 1, sway: Num = 0) {
      let along = 0;
      for (let i = 0; i < most; i++) {
        const j = Math.min(i, n - 1),
          p = pts[j]!,
          a = pts[Math.max(0, j - 1)]!,
          b = pts[Math.min(n - 1, j + 1)]!,
          s = j / Math.max(1, n - 1),
          r = val(radius, s),
          al = val(alpha, s),
          sw = val(sway, s);
        if (i && i < n) along += p.distanceTo(pts[i - 1]!);
        for (let side = 0; side < 2; side++) {
          const v = (k * most + i) * 2 + side;
          pos[v * 3] = p.x;
          pos[v * 3 + 1] = p.y;
          pos[v * 3 + 2] = p.z;
          tan[v * 3] = b.x - a.x;
          tan[v * 3 + 1] = b.y - a.y;
          tan[v * 3 + 2] = b.z - a.z;
          lk[v * 4] = along;
          lk[v * 4 + 1] = r;
          lk[v * 4 + 2] = al;
          lk[v * 4 + 3] = sw;
        }
      }
    },
    /** nothing is drawn of strand `k` */
    none(k: number) {
      for (let v = k * most * 2; v < (k + 1) * most * 2; v++) lk[v * 4 + 1] = 0;
    },
    commit() {
      for (const a of attrs) a.needsUpdate = true;
    },
  };
}

/** phones and low levels: fewer points, no side threads */
let coarse: MediaQueryList | undefined;
export const weak = () =>
  live.tier === 'low' || live.tier === 'still' || (coarse ||= matchMedia('(pointer:coarse)')).matches;

/** radius of a held strand, units: a little over a centimetre thick */
export const RADIUS = 0.0145;

/* one web line: the strand, and near its ends a few fine threads that have come away from it */
const HAIRS = 4,
  MOST = 25;
export function makeStrand(parent: THREE.Object3D) {
  const ribbon = makeRibbon(parent, 1 + HAIRS, MOST),
    /* the same ribbon again, wider and dark, drawn first */
    under = new THREE.Mesh(ribbon.mesh.geometry, shade),
    hair = Array.from({length: 7}, () => new THREE.Vector3()),
    dir = new THREE.Vector3(),
    out = new THREE.Vector3(),
    other = new THREE.Vector3(),
    at = new THREE.Vector3();
  under.frustumCulled = false;
  under.renderOrder = -1;
  ribbon.mesh.add(under);
  ribbon.mesh.visible = false;

  return {
    mesh: ribbon.mesh,
    hide() {
      ribbon.mesh.visible = false;
    },
    draw(pts: readonly THREE.Vector3[], radius: number, alpha: Num = 1, hairs = true) {
      const n = Math.min(MOST, pts.length);
      ribbon.mesh.visible = true;
      ribbon.strand(
        0,
        pts,
        n,
        s => radius * (1 + 0.14 * Math.sin(s * 37) + 0.3 * Math.max(0, s * s * s * s - 0.6)),
        alpha,
      );
      const length = pts[0]!.distanceTo(pts[n - 1]!),
        some = hairs && length > 1.5 && !weak();
      for (let h = 0; h < HAIRS; h++) {
        if (!some) {
          ribbon.none(1 + h);
          continue;
        }
        /* from a point near one end, out a little and back on to the strand */
        const end = h < 2,
          reach = Math.min(0.2, 1.4 / length) * (h % 2 ? 1 : 0.6);
        dir.subVectors(pts[end ? n - 1 : 1]!, pts[end ? n - 2 : 0]!).normalize();
        out.set(dir.z + 0.1, h % 2 ? 0.6 : -0.7, -dir.x).normalize();
        other.crossVectors(dir, out).normalize();
        for (let i = 0; i < hair.length; i++) {
          const q = i / (hair.length - 1),
            s = end ? 1 - reach * (1 - q) : reach * q,
            x = s * (n - 1),
            j = Math.min(n - 2, Math.floor(x));
          at.lerpVectors(pts[j]!, pts[j + 1]!, x - j);
          const bow = Math.sin(Math.PI * q) * Math.min(0.16, length * 0.012);
          hair[i]!.copy(at)
            .addScaledVector(out, bow * (h % 3 ? 1 : -1))
            .addScaledVector(other, bow * 0.5 * Math.sin(q * 9 + h));
        }
        ribbon.strand(1 + h, hair, hair.length, radius * 0.3, s => val(alpha, end ? 1 : 0) * (0.75 - 0.3 * s));
      }
      ribbon.commit();
    },
  };
}
