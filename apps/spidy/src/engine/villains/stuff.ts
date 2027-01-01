/* what the villains are made of: cloth, leather, skin, hair and steel. One node graph for all of them, what differs
   is read off the material, so it is one program. Colour and map stay on the material, where the cover maker reads them */
import * as THREE from 'three/webgpu';
import type {Node} from 'three/webgpu';
import {
  abs,
  atan,
  cos,
  faceDirection,
  float,
  fwidth,
  materialColor,
  materialEmissive,
  materialMetalness,
  materialRoughness,
  mix,
  normalGeometry,
  normalLocal,
  normalView,
  positionGeometry,
  positionViewDirection,
  smoothstep,
  texture,
  transformNormalToView,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {loft} from '@/engine/lib/shapes';
import {asked, DETAIL, SKY, sparkLight, three} from './kit';

export interface Stuff extends THREE.MeshStandardMaterialParameters {
  /** repeats of the fine grain per unit along x, y, z: unequal numbers draw brushing */
  grain?: [number, number, number];
  bump?: number;
  /** light and dark in the colour */ vary?: number;
  patchy?: number;
  /** creases: waves per unit along x, y, z */ folds?: [number, number, number];
  foldDepth?: number;
  /** threads per unit of a cloth weave, 0 for none */ weave?: number;
  /** hairs running down and round a head */ strands?: number;
  /** fine bright scratches */ scratch?: number;
  /** light along the turning edges */ sheen?: number;
  /** warmth that comes through skin */ flesh?: number;
  /** how much the sparks of the electric one light it */ spark?: number;
  porous?: number;
  /** the colour as it is in real light. `color` stays the site's own, which is what the cover maker draws */
  real?: number;
  /** patches the size of a hand */ mottle?: number;
  /** blood under skin: redder patches */ flush?: number;
  /** a day's shadow on the jaw, below this height of the head */ beard?: number;
  /** seams between riveted plates, so many to the unit; 0 for none */ plates?: number;
}

class Surface extends THREE.MeshStandardNodeMaterial {
  /* shadows, seasons, far copies and the cover maker ask for the old type's name */
  static get type() {
    return 'MeshToonMaterial';
  }
}

/* the nodes of all of them, made once: see `looks` in kit.ts */
function graph() {
  const g = positionGeometry,
    p = g.mul(asked.three('grain')),
    n0 = abs(normalGeometry),
    n4 = n0.mul(n0).mul(n0.mul(n0)),
    w = n4.div(n4.x.add(n4.y).add(n4.z).add(1e-4)),
    tx = texture(DETAIL, p.zy),
    ty = texture(DETAIL, p.xz),
    tz = texture(DETAIL, p.xy),
    val = tx.mul(w.x).add(ty.mul(w.y)).add(tz.mul(w.z)),
    broad = texture(DETAIL, vec2(g.x.add(g.z.mul(0.7)), g.y.add(g.z.mul(0.4))).mul(0.8)).a;
  const slope = (t: typeof tx) => t.rg.sub(0.5);
  let grad: Node<'vec3'> = vec3(0, slope(tx).y, slope(tx).x)
    .mul(w.x)
    .add(vec3(slope(ty).x, 0, slope(ty).y).mul(w.y))
    .add(vec3(slope(tz).x, slope(tz).y, 0).mul(w.z))
    .mul(asked.number('bump'));
  /* creases: waves bent by the broad patches, strongest in some places and gone in others */
  const along = asked.three('folds'),
    phase = g.dot(along).add(broad.mul(9)),
    creased = cos(phase)
      .add(cos(phase.mul(2.3).add(g.x.mul(11))).mul(0.45))
      .mul(asked.number('foldDepth'))
      .mul(smoothstep(0.3, 0.75, broad));
  grad = grad.add(along.normalize().mul(creased));
  /* the weave, gone before its threads are finer than the picture's points */
  const threads = g.mul(asked.number('weave')),
    seen = smoothstep(0.8, 2.2, fwidth(threads).length())
      .oneMinus()
      .mul(smoothstep(0, 1, asked.number('weave'))),
    warp = vec3(cos(threads.x), cos(threads.y), cos(threads.z)).mul(seen);
  grad = grad.add(warp.mul(0.22));
  /* hair: streaks that run down from the crown */
  const hairs = asked.number('strands'),
    streak = texture(DETAIL, vec2(atan(g.x, g.z).mul(0.55), g.y.mul(0.45))).b.sub(0.5),
    round = vec3(g.z, 0, g.x.negate())
      .add(vec3(1e-4, 0, 0))
      .normalize();
  grad = grad.add(round.mul(streak.mul(hairs).mul(2.2)));
  /* scratches: thin and long, every which way in patches */
  const nick = texture(DETAIL, vec2(g.x.add(g.y.mul(0.35)).mul(1.3), g.y.sub(g.x.mul(0.3)).add(g.z).mul(19))).b,
    cut = smoothstep(0.72, 0.8, nick)
      .mul(asked.number('scratch'))
      .mul(smoothstep(0.35, 0.7, broad));
  const edge = normalView.dot(positionViewDirection).abs().oneMinus().pow(3);
  const hand = texture(DETAIL, vec2(g.x.sub(g.z.mul(0.6)), g.y.add(g.x.mul(0.3))).mul(0.27)).b,
    red = smoothstep(0.45, 0.85, hand).mul(asked.number('flush'));
  /* seams: a dark groove every so often, each way, gone when it would only shimmer */
  const seam = g.xz.mul(asked.number('plates')).add(vec2(0.31, 0.17)),
    off = seam.fract().sub(0.5).abs(),
    /* how far to the nearest seam either way */
    near = float(0.5).sub(off.x.max(off.y)),
    fine = fwidth(seam.x).add(fwidth(seam.y)),
    groove = smoothstep(float(0.006), fine.mul(0.6).add(0.01), near)
      .oneMinus()
      .mul(smoothstep(0, 0.5, asked.number('plates')))
      .mul(smoothstep(0.3, 0.9, fine).oneMinus());
  const jaw = smoothstep(0, 0.09, asked.number('beard').sub(g.y))
    .mul(smoothstep(-0.02, 0.14, g.z))
    .mul(val.b.mul(0.8).add(0.55));
  const base = vec3(materialColor as unknown as Node<'vec3'>)
    .mul(asked.three('real'))
    .mul(hand.sub(0.5).mul(asked.number('mottle').mul(2)).add(1))
    .mul(mix(vec3(1), vec3(1.12, 0.74, 0.68), red))
    /* the bottom of a crease is in its own shade */
    .mul(creased.mul(1.1).add(1).clamp(0.45, 1.3))
    .mul(groove.mul(-0.3).add(1))
    .mul(mix(vec3(1), vec3(0.55, 0.52, 0.55), jaw.clamp(0, 1)));
  const col = base
    .mul(
      val.b
        .sub(0.5)
        .mul(asked.number('vary').mul(2))
        .add(broad.sub(0.5).mul(asked.number('vary')))
        .add(1),
    )
    .mul(warp.x.add(warp.y).mul(0.07).add(1))
    .mul(streak.mul(hairs).mul(3).add(1).max(0.15))
    .mul(edge.mul(asked.number('sheen')).add(1))
    .add(cut.mul(0.16))
    .mul(SKY.wet.mul(asked.number('porous')).mul(-0.38).add(1));
  const rough = materialRoughness
    .add(val.b.sub(0.5).mul(asked.number('patchy').mul(2)))
    .add(broad.sub(0.5).mul(asked.number('patchy')))
    .sub(cut.mul(0.25))
    .sub(SKY.wet.mul(asked.number('porous')).mul(0.3))
    .clamp(0.06, 1);
  const normal = transformNormalToView(normalLocal.sub(grad)).normalize().mul(faceDirection);
  const warm = col.mul(vec3(1, 0.28, 0.18)).mul(edge.add(0.3).mul(asked.number('flesh'))),
    lit = sparkLight()
      .mul(col.add(float(0.04)))
      .mul(asked.number('spark'));
  const emissive = vec3(materialEmissive as unknown as Node<'vec3'>)
    .add(warm)
    .add(lit);
  return {color: vec4(col, 1), rough, normal, emissive};
}
let shared: ReturnType<typeof graph> | undefined;

export function stuff(color: number, o: Stuff = {}) {
  const {
    grain = [6, 6, 6],
    bump = 0.3,
    vary = 0.18,
    patchy = 0.2,
    folds = [0, 1, 0],
    foldDepth = 0,
    weave = 0,
    strands = 0,
    scratch = 0,
    sheen = 0,
    flesh = 0,
    spark = 0,
    porous = 0.4,
    real = color,
    mottle = 0.2,
    flush = 0,
    beard,
    plates = 0,
    ...rest
  } = o;
  const m = new Surface(),
    of = (shared ??= graph()),
    own = new THREE.Color(color),
    wanted = new THREE.Color(real);
  m.setValues({color, roughness: 0.6, metalness: 0, ...rest});
  /* none at all would count as another kind of material, with a program of its own */
  m.metalness ||= 1e-4;
  /* welding keeps it to itself */
  m.userData.worn = true;
  m.userData.stuff = true;
  m.userData.look = {
    grain: three(...grain),
    folds: three(...folds),
    real: three(
      wanted.r / Math.max(0.004, own.r),
      wanted.g / Math.max(0.004, own.g),
      wanted.b / Math.max(0.004, own.b),
    ),
    beard: beard ?? -1e3,
    bump,
    flesh,
    flush,
    foldDepth,
    mottle,
    patchy,
    plates,
    porous,
    scratch,
    sheen,
    spark,
    strands,
    vary,
    weave,
  };
  m.colorNode = of.color;
  m.roughnessNode = of.rough;
  m.metalnessNode = materialMetalness;
  m.normalNode = of.normal;
  m.emissiveNode = of.emissive;
  return m as unknown as THREE.MeshToonMaterial & THREE.MeshStandardNodeMaterial;
}

/* ---- ready kinds ---- */
export const cloth = (color: number, o: Stuff = {}) =>
  stuff(color, {
    grain: [11, 11, 11],
    bump: 0.3,
    vary: 0.3,
    roughness: 0.9,
    weave: 150,
    folds: [2, 13, 2],
    foldDepth: 0.34,
    sheen: 1.1,
    porous: 0.8,
    ...o,
  });
export const leather = (color: number, o: Stuff = {}) =>
  stuff(color, {
    grain: [15, 15, 15],
    bump: 0.55,
    vary: 0.4,
    patchy: 0.35,
    roughness: 0.46,
    folds: [5, 24, 5],
    foldDepth: 0.22,
    mottle: 0.35,
    scratch: 0.4,
    sheen: 0.5,
    ...o,
  });
export const skin = (color: number, o: Stuff = {}) =>
  stuff(color, {
    grain: [13, 13, 13],
    bump: 0.13,
    vary: 0.14,
    patchy: 0.2,
    roughness: 0.56,
    flesh: 0.09,
    flush: 0.8,
    mottle: 0.14,
    porous: 0.3,
    ...o,
  });
export const steel = (color: number, o: Stuff = {}) =>
  stuff(color, {
    grain: [3, 34, 3],
    bump: 0.12,
    vary: 0.22,
    patchy: 0.3,
    roughness: 0.34,
    metalness: 0.9,
    scratch: 1,
    porous: 0.2,
    ...o,
  });

/** a lofted body with its profile drawn as a curve through the same rings, and more columns: nothing shows flats */
export function soft(rings: number[][], o: Parameters<typeof loft>[1] = {}) {
  const sorted = rings.slice().sort((a, b) => a[0]! - b[0]!),
    at = (i: number, k: number) => sorted[Math.max(0, Math.min(sorted.length - 1, i))]![k] ?? 0,
    out: number[][] = [];
  for (let i = 0; i < sorted.length - 1; i++)
    for (let s = 0; s < 3; s++) {
      const t = s / 3;
      out.push(
        [0, 1, 2, 3, 4].map(k => {
          const a = at(i, k),
            b = at(i + 1, k),
            /* slopes held back where the profile turns, so it never bulges past a ring */
            m = (from: number, to: number) => (from * to <= 0 ? 0 : (2 * from * to) / (from + to)),
            m0 = i ? m(a - at(i - 1, k), b - a) : b - a,
            m1 = i + 2 < sorted.length ? m(b - a, at(i + 2, k) - b) : b - a,
            t2 = t * t,
            t3 = t2 * t;
          return (2 * t3 - 3 * t2 + 1) * a + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * b + (t3 - t2) * m1;
        }),
      );
    }
  out.push([0, 1, 2, 3, 4].map(k => at(sorted.length - 1, k)));
  return loft(out, {...o, n: Math.round((o.n ?? 28) * 1.5)});
}
