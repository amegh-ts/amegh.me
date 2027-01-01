import * as THREE from 'three/webgpu';
import type {Node} from 'three/webgpu';
import {
  abs,
  cameraPosition,
  cameraViewMatrix,
  clamp,
  dot,
  exp,
  float,
  floor,
  fract,
  fwidth,
  length,
  materialColor,
  materialMetalness,
  materialNormal,
  materialRoughness,
  max,
  min,
  mix,
  normalize,
  normalViewGeometry,
  normalWorldGeometry,
  positionWorld,
  sin,
  smoothstep,
  texture,
  uniform,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {LIVE} from '../world';
import {openAt} from './map';
import {NOISE} from './noise';

export interface Wetting {
  /** how much water soaks in and darkens it: 0 metal and glass, 1 raw concrete and brick */ porosity: number;
  /** level enough for puddles and ripples */ pools?: boolean;
  /** upright: water runs down it in streams */ runs?: boolean;
  /** the material's own relief, 0 deepest joint to 1 face: water gathers in the low parts first */
  height?: Node<'float'>;
}

let lightBuild = false;
/** call before the materials are made wet: a cheaper build for phones and the fallback */
export function setLight(on: boolean) {
  lightBuild = on;
}
/** 1 in motion, 0 for visitors who want less: no ripples */
export const STIR = uniform(1);

export const hash12 = (p: Node<'vec2'>): Node<'float'> => {
  const a = fract(vec3(p.x, p.y, p.x).mul(0.1031));
  const q = a.add(dot(a, a.yzx.add(33.33)));
  return fract(q.x.add(q.y).mul(q.z));
};

const noiseAt = (at: Node<'vec2'>) => texture(NOISE, at);

/* one layer of rings: a drop somewhere in each cell, its ring a short decaying wave. Returns the slope along x and z */
function ripples(xz: Node<'vec2'>, layer: number): Node<'vec2'> {
  const size = 0.42 + layer * 0.09;
  const p = xz.div(size).add(vec2(layer * 0.37, layer * 0.71));
  const cell = floor(p);
  const h = hash12(cell.add(layer * 17.3));
  const beat = LIVE.time.mul(h.mul(0.5).add(1.35)).add(h.mul(7.1));
  const turn = floor(beat);
  const age = fract(beat);
  const seed = cell.add(vec2(turn.mul(0.73), turn.mul(1.91)));
  const centre = vec2(hash12(seed), hash12(seed.add(5.2)))
    .mul(0.4)
    .add(0.3);
  const from = fract(p).sub(centre);
  const d = length(from);
  const front = age.mul(0.34);
  const x = d.sub(front).mul(48);
  const wave = sin(x)
    .mul(exp(x.mul(x).mul(-0.035)))
    .mul(float(1).sub(age).pow(2))
    .mul(smoothstep(0.02, 0.1, age));
  return from.div(max(d, 0.001)).mul(wave).mul(0.3);
}

/** makes a material look wet from LIVE's film, cracks and pools. Call it once its own nodes are set */
export function wetten<M extends THREE.MeshStandardNodeMaterial>(material: M, how: Wetting): M {
  const light = lightBuild;
  const at = positionWorld,
    ng = normalWorldGeometry;
  const open = openAt(at, ng);
  const up = smoothstep(0.75, 0.96, ng.y);
  const upright = float(1).sub(smoothstep(0.3, 0.6, abs(ng.y)));
  /* world place laid flat on whichever way the face looks */
  const along = dot(at.xz, vec2(ng.z.negate(), ng.x));
  const flat = mix(vec2(along, at.y), at.xz, up);
  const patch = noiseAt(flat.div(7.3));
  const grain = noiseAt(flat.div(1.9));

  /* drying leaves patches behind; low grain holds on longest */
  const wet = clamp(LIVE.film.mul(1.75).sub(patch.a.mul(0.75)), 0, 1).mul(open);

  /* from the outside in: sodden ground, a thin glaze, then water deep enough to mirror and to take rings */
  let standing: Node<'float'> = float(0),
    glaze: Node<'float'> = float(0),
    deep: Node<'float'> = float(0),
    damp: Node<'float'> = float(0);
  if (how.pools) {
    const relief = how.height ?? float(1);
    /* cracks and joints: thin lines of noise, or the material's own joints */
    const lines = how.height
      ? float(1).sub(smoothstep(0.25, 0.7, how.height))
      : smoothstep(0.25, 0.75, patch.b).mul(smoothstep(0.4, 0.6, grain.a));
    const cracked = smoothstep(0, 0.35, LIVE.cracks.sub(grain.g.mul(0.5))).mul(lines);
    const lowness = noiseAt(at.xz.div(11.7))
      .r.mul(0.82)
      .add(noiseAt(at.xz.div(3.1).add(0.43)).r.mul(0.18))
      .add(float(1).sub(relief).mul(0.08))
      .add(grain.g.sub(0.5).mul(0.02));
    const level = mix(float(0.86), float(0.56), LIVE.pools);
    const some = smoothstep(0.02, 0.15, LIVE.pools);
    const flat_ = up.mul(smoothstep(0.35, 1, open));
    const pooled = smoothstep(level.sub(0.015), level.add(0.06), lowness).mul(some);
    glaze = smoothstep(level.sub(0.08), level.add(0.02), lowness).mul(some).mul(flat_);
    deep = smoothstep(level.add(0.035), level.add(0.085), lowness).mul(some).mul(flat_);
    damp = smoothstep(level.sub(0.15), level, lowness).mul(some);
    standing = max(pooled, cracked).mul(flat_);
  }
  const water = standing;
  const soaked = max(wet, max(water, damp.mul(up).mul(open)));

  /* streams down upright faces: a slow head, a thinning tail */
  let streak: Node<'float'> = float(0),
    lean: Node<'float'> = float(0);
  if (how.runs) {
    const layer = (width: number, speed: number, len: number, shift: number) => {
      const wander = noiseAt(vec2(along.mul(0.13).add(shift), at.y.mul(0.27))).a.sub(0.5);
      const col = along.add(wander.mul(width * 0.65)).div(width);
      const id = floor(col);
      const h = hash12(vec2(id, shift * 13 + 1));
      const h2 = hash12(vec2(id, shift * 29 + 3));
      const fall = LIVE.time.mul(h.add(0.25).mul(speed)).add(sin(LIVE.time.mul(1.7).add(h.mul(31))).mul(0.035));
      const s = fract(at.y.add(fall).div(h2.add(0.6).mul(len)).add(h.mul(9.1)));
      const here = smoothstep(0.5, 0.6, hash12(vec2(id, shift * 7 + 4))).mul(h2.mul(0.6).add(0.4));
      /* a faint head, a long tail */
      const body = smoothstep(0, 0.06, s).mul(float(1).sub(smoothstep(0.1, 0.97, s)));
      const wide = mix(float(0.13), float(0.05), smoothstep(0.03, 0.4, s)).mul(h.mul(0.7).add(0.65));
      const off = fract(col).sub(h2.mul(0.5).add(0.25)).div(wide);
      const shape = float(1).sub(smoothstep(0.3, 1, abs(off)));
      const k = shape.mul(body).mul(here);
      return vec2(k, clamp(off, -1, 1).mul(k));
    };
    let r: Node<'vec2'> = layer(0.14, 0.2, 4.2, 0.1);
    if (!light) r = r.add(layer(0.23, 0.45, 6.5, 0.53));
    const on = upright
      .mul(open)
      .mul(clamp(LIVE.film.mul(1.5), 0, 1))
      .mul(smoothstep(0.03, 0.5, LIVE.rain).add(0.15));
    streak = clamp(r.x.mul(on), 0, 0.75);
    lean = r.y.mul(on);
  }

  /* colour: Lagarde, soaked porous stone darkens, metal hardly */
  const metal = material.metalnessNode ? float(material.metalnessNode as Node<'float'>) : materialMetalness;
  const own = vec4((material.colorNode ?? materialColor) as Node<'vec4'>);
  const soaks = uniform(how.porosity);
  const porous = soaks.mul(float(1).sub(metal));
  const factor = mix(float(1), float(0.2), porous);
  const dark = mix(float(1), factor, soaked.mul(0.95)).mul(float(1).sub(water.mul(0.15)));
  material.colorNode = vec4(own.rgb.mul(dark), own.a);

  const rough = (material.roughnessNode ?? materialRoughness) as Node<'float'>;
  /* a film smooths the face; the rougher and more porous, the more of its grain still shows through */
  const sheen = how.pools
    ? mix(float(0.1), float(0.42), smoothstep(0.3, 0.75, grain.a.mul(0.6).add(patch.a.mul(0.4))))
    : soaks.mul(0.22).add(0.2).add(patch.a.sub(0.5).mul(0.2));
  const filmed = mix(rough, min(rough, sheen), soaked.mul(0.92));
  const glazed = mix(mix(filmed, min(filmed, float(0.2)), streak), min(filmed, float(0.13)), glaze);
  material.roughnessNode = mix(glazed, float(0.025), water);

  const dry = (material.normalNode ?? materialNormal) as Node<'vec3'>;
  const smooth = normalize(mix(dry, normalViewGeometry, soaked.mul(0.45)));
  let slope: Node<'vec2'> = vec2(0) as Node<'vec2'>;
  if (how.pools) {
    /* rings finer than a pixel are only noise */
    const far = float(1).sub(smoothstep(0.018, 0.05, length(fwidth(at.xz))));
    const layers = light ? 2 : 3;
    let sum: Node<'vec2'> = vec2(0) as Node<'vec2'>;
    for (let i = 0; i < layers; i++) {
      const on = smoothstep((i / layers) * 0.75, (i / layers) * 0.75 + 0.22, LIVE.rain);
      sum = sum.add(ripples(at.xz, i).mul(on));
    }
    /* and the slow sway the wind gives a puddle */
    const sway = noiseAt(at.xz.div(2.2).add(vec2(LIVE.time.mul(0.031), LIVE.time.mul(0.017))))
      .ga.sub(0.5)
      .mul(0.012)
      .mul(LIVE.rain.add(0.2));
    slope = sum.mul(far).mul(deep).add(sway).mul(STIR);
  }
  const wetNormal = normalize(vec3(slope.x.negate(), 1, slope.y.negate()));
  const pooledView = cameraViewMatrix.mul(vec4(wetNormal, 0)).xyz;
  let normal = normalize(mix(smooth, pooledView, water));
  if (how.runs) {
    const side = cameraViewMatrix.mul(vec4(ng.z.negate(), 0, ng.x, 0)).xyz;
    normal = normalize(normal.add(side.mul(lean.mul(0.11))));
  }
  material.normalNode = normal;
  material.needsUpdate = true;
  return material;
}

/** wet panes near the camera: beads at rest and drops that slide, leaving a trail; all by the normal */
export function wetGlass<M extends THREE.MeshStandardNodeMaterial>(material: M): M {
  const light = lightBuild;
  const at = positionWorld,
    ng = normalWorldGeometry;
  const open = openAt(at, ng);
  const wet = clamp(LIVE.film.mul(1.3), 0, 1).mul(open);
  const uv = vec2(dot(at.xz, vec2(ng.z.negate(), ng.x)), at.y);

  /* resting beads: a cap of water in some cells */
  const beads = (size: number, share: number, seed: number) => {
    const p = uv.div(size);
    const cell = floor(p).add(seed);
    const h = hash12(cell);
    const centre = vec2(hash12(cell.add(3.7)), hash12(cell.add(9.1)))
      .mul(0.4)
      .add(0.3);
    const r = hash12(cell.add(1.3)).mul(0.2).add(0.12);
    const from = fract(p).sub(centre).div(r);
    const d = length(from);
    const in_ = float(1)
      .sub(smoothstep(0.85, 1, d))
      .mul(smoothstep(1 - share, 1 - share + 0.01, h));
    return vec3(from.mul(in_), in_);
  };
  /* sliding drops: one to a column, stopping and starting */
  const col = uv.x.div(0.17);
  const wob = sin(uv.y.mul(23).add(floor(col).mul(5))).mul(0.06);
  const id = floor(col);
  const h = hash12(vec2(id, 3.3));
  const T = LIVE.time.mul(h.mul(0.16).add(0.07)).add(sin(LIVE.time.mul(1.3).add(h.mul(19))).mul(0.045));
  const s = fract(uv.y.add(T.mul(1.7)).div(1.4).add(h.mul(5)));
  const x = fract(col).sub(0.5).add(wob);
  const busy = smoothstep(0.35, 0.36, hash12(vec2(id, 8.8))).mul(smoothstep(0.03, 0.3, LIVE.rain));
  const head = vec2(
    x.div(0.17),
    s
      .sub(0.035)
      .mul(1.4)
      .div(0.17 * 0.19),
  );
  const hd = length(head);
  const drop = float(1)
    .sub(smoothstep(0.8, 1, hd))
    .mul(busy);
  const trail = float(1)
    .sub(smoothstep(0.05, 0.09, abs(x)))
    .mul(smoothstep(0.03, 0.06, s))
    .mul(float(1).sub(smoothstep(0.1, 0.55, s)))
    .mul(busy);

  let still: Node<'vec3'> = beads(0.038, 0.3, 0);
  if (!light) still = still.add(beads(0.085, 0.1, 41));
  const clearPath = float(1).sub(clamp(trail.mul(3).add(drop), 0, 1));
  const slope = still.xy
    .mul(clearPath)
    .add(head.mul(drop))
    .add(vec2(x.div(0.09).mul(0.35).mul(trail), 0))
    .mul(wet);
  const cover = clamp(still.z.mul(clearPath).add(drop).add(trail.mul(0.3)), 0, 1).mul(wet);

  /* too small to see far off */
  const near = float(1).sub(smoothstep(6, 16, length(cameraPosition.sub(at))));
  const side = cameraViewMatrix.mul(vec4(ng.z.negate(), 0, ng.x, 0)).xyz;
  const rise = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz;
  const dry = (material.normalNode ?? materialNormal) as Node<'vec3'>;
  material.normalNode = normalize(dry.add(side.mul(slope.x).add(rise.mul(slope.y)).mul(near.mul(0.6))));
  const rough = (material.roughnessNode ?? materialRoughness) as Node<'float'>;
  material.roughnessNode = mix(rough, float(0.02), cover);
  if (material.transparent) {
    /* the rim of a bead bends light away and reads as a mark on the pane */
    const own = float((material.opacityNode ?? uniform(material.opacity)) as Node<'float'>);
    const rim = smoothstep(0.35, 1, length(slope)).mul(near);
    material.opacityNode = clamp(own.add(rim.mul(0.18)), 0, 1);
  }
  material.needsUpdate = true;
  return material;
}
