/* a small facade kit: rules say what a front of a building carries, and the fronts the stop cameras see get it. Three
   shapes, scaled per copy, so the whole city's kit is three drawing calls and their outlines */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {StopPlace} from '@/engine/core/types';
import {inkMat, toon} from '@/engine/lib/materials';
import {FINE} from '@/engine/lib/merge';
import {makeRandom} from '@/engine/lib/random';
import {HASH} from '@/engine/shaders';

export type Kind = 'cornice' | 'parapet' | 'course' | 'hood' | 'fin' | 'balcony' | 'awning';

/** a piece on a front, measured from the middle of the wall's foot */
export interface Piece {
  kind: Kind;
  /** middle, along the wall */ u: number;
  /** foot, above the wall's foot */ y: number;
  w: number;
  h: number;
  /** how far it stands out from the wall */ out: number;
  /** how far it reaches back over the roof */ inset: number;
}

export interface Front {
  width: number;
  height: number;
  /** the wall's painted style, 0 brick, 1 stone piers, 2 glass, 3 long windows */ style: number;
  /** stands on the street */ ground: boolean;
}

/* the painted windows of each style, as building.frag.glsl has them: cell width and height, then the pane from and to */
const CELLS = [
  [2, 3.1, 0.26, 0.74, 0.2, 0.78],
  [1.75, 3.3, 0.27, 0.73, 0.1, 0.86],
  [1.55, 3, 0.06, 0.94, 0.05, 0.95],
  [5, 3.2, 0.03, 0.97, 0.32, 0.82],
];

/* one row for each style */
const RULES = [
  /* brick */ {cornice: 1, course: 0, balcony: 0.55, hoods: true, fins: false, awnings: true},
  /* stone */ {cornice: 0.9, course: 0, balcony: 0.3, hoods: true, fins: false, awnings: true},
  /* glass */ {cornice: 0.45, course: 0, balcony: 0, hoods: false, fins: true, awnings: false},
  /* bands: a string course every second floor */
  {cornice: 0.6, course: 2, balcony: 0, hoods: false, fins: false, awnings: true},
];

/** a front narrower than this gets upright fins; a wider one on the street gets awnings */
const NARROW = 13;

export function facadeRules({width, height, style, ground}: Front, rand: ReturnType<typeof makeRandom>): Piece[] {
  const rule = RULES[style],
    [cellW, cellH, x0, x1, y0, y1] = CELLS[style],
    bays = Math.max(1, Math.floor(width / cellW)),
    bay = width / bays,
    floors = Math.max(0, Math.floor((height - 1.4) / cellH)),
    /* base, shaft and crown */
    base = Math.ceil(4.4 / cellH),
    crown = floors - 1,
    out: Piece[] = [],
    add = (kind: Kind, u: number, y: number, w: number, h: number, deep: number, inset = 0) =>
      out.push({kind, u, y, w, h, out: deep, inset}),
    atBay = (i: number) => -width / 2 + (i + 0.5) * bay;
  const depth = Math.min(0.8, Math.max(0.25, 0.2 + height * 0.008)) * rule.cornice;
  add('cornice', 0, height - 0.55, width + depth * 2, 0.5, depth);
  add('parapet', 0, height - 0.05, width + depth, 0.4, depth / 2, 0.3);
  if (floors <= base) return out;
  add('course', 0, base * cellH - 0.14, width + 0.4, 0.28, 0.2);
  if (rule.course)
    for (let k = base + rule.course; k < floors; k += rule.course)
      add('course', 0, k * cellH - 0.1, width + 0.3, 0.2, 0.15);
  if (rule.balcony) {
    const phase = (rand() * 2) | 0;
    /* from the top down: the upper floors are what is looked at */
    for (let k = crown - 1 - phase; k >= base; k -= 2)
      for (let i = (rand() * 2) | 0; i < bays; i += 2)
        if (rand() < rule.balcony) add('balcony', atBay(i), k * cellH + y0 * cellH - 0.15, bay * 0.96, 1, 0.8);
  }
  if (rule.hoods && crown >= base)
    for (let i = 0; i < bays; i++)
      add('hood', atBay(i), crown * cellH + y1 * cellH, bay * (x1 - x0) + 0.24, 0.18, 0.26);
  if (rule.fins || width < NARROW) {
    const foot = base * cellH + 0.14,
      tall = height - 0.55 - foot,
      step = Math.max(2, Math.round(bays / 3));
    if (tall > 2) for (let i = 0; i <= bays; i += step) add('fin', fit(-width / 2 + i * bay), foot, 0.24, tall, 0.38);
  }
  if (rule.awnings && ground && width >= NARROW) {
    const shops = Math.max(1, Math.floor(width / 4.7)),
      shop = width / shops;
    for (let i = 0; i < shops; i++)
      if (rand() < 0.65) add('awning', -width / 2 + (i + 0.5) * shop, 2.85, shop * 0.86, 0.85, 1.1);
  }
  return out;

  function fit(u: number) {
    return Math.max(-width / 2 + 0.12, Math.min(width / 2 - 0.12, u));
  }
}

/* which fronts get it */

export interface Placed extends Piece {
  /** foot of the piece in the city, on the wall */ at: [number, number, number];
  /** which way the front looks */ yaw: number;
  seed: number;
  style: number;
}

/** most pieces in the whole city */
export const BUDGET = {desktop: 600, phone: 300};

const FACES = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];
/** how far behind a stop, and how far above and below its roof height, a front is still looked at */
const DEEP = 95,
  BELOW = 26,
  ABOVE = 22;

/** `box` is [x, z, width, depth, bottom, top, seed, style, on the street] */
const inside = ([x, z, w, d, a, b]: number[], px: number, py: number, pz: number) =>
  Math.abs(px - x) < w / 2 && Math.abs(pz - z) < d / 2 && py > a && py < b;

function blocked([x, z, w, d, a, b]: number[], from: number[], to: number[]) {
  let near = 0,
    far = 1;
  const low = [x - w / 2, a, z - d / 2],
    high = [x + w / 2, b, z + d / 2];
  for (let k = 0; k < 3; k++) {
    const step = to[k] - from[k] || 1e-6,
      p = (low[k] - from[k]) / step,
      q = (high[k] - from[k]) / step;
    near = Math.max(near, Math.min(p, q));
    far = Math.min(far, Math.max(p, q));
  }
  return near <= far;
}

/** the kit for the fronts each stop's camera sees, nearest first, an even share of `budget` for each stop. `bare`
    says where a wall must stay as it is */
export function facades(
  boxes: number[][],
  places: Pick<StopPlace, 'position' | 'azimuth'>[],
  budget: number,
  bare: (box: number, nx: number, nz: number, piece: Kind, y: number) => boolean = () => false,
) {
  const placed: Placed[] = [],
    taken = new Set<string>(),
    share = Math.floor(budget / Math.max(1, places.length));
  for (const {position, azimuth} of places) {
    const [sx, sy, sz] = position,
      a = (azimuth * Math.PI) / 180,
      sin = Math.sin(a),
      cos = Math.cos(a),
      eye = [sx + sin * 14, sy + 2.5, sz + cos * 14];
    const fronts: {box: number; face: number; cost: number}[] = [];
    boxes.forEach(([x, z, w, d, y0, y1], box) => {
      const dx = x - sx,
        dz = z - sz,
        ahead = -(dx * sin + dz * cos),
        aside = Math.abs(dx * cos - dz * sin);
      if (ahead < -4 || ahead > DEEP || aside > 14 + ahead * 0.55 || y1 < sy - BELOW || y0 > sy + ABOVE) return;
      FACES.forEach(([nx, nz], face) => {
        const cx = x + (nx * w) / 2,
          cz = z + (nz * d) / 2,
          ex = eye[0] - cx,
          ez = eye[2] - cz,
          far = Math.hypot(ex, ez),
          facing = (ex * nx + ez * nz) / (far || 1);
        /* seen nearly edge on, a front shows nothing */
        if (facing > 0.12) fronts.push({box, face, cost: far + (1 - facing) * 30});
      });
    });
    fronts.sort((p, q) => p.cost - q.cost);
    let left = share;
    for (const {box, face} of fronts) {
      if (left <= 0) break;
      const key = `${box}/${face}`;
      if (taken.has(key)) continue;
      const [x, z, w, d, y0, y1, seed, style, ground] = boxes[box],
        [nx, nz] = FACES[face],
        width = nx ? d : w,
        cx = x + (nx * w) / 2,
        cz = z + (nz * d) / 2,
        level = Math.max(y0 + 0.5, Math.min(y1 - 0.6, sy));
      const seen = [-0.33, 0, 0.33].some(t => {
        const to = [cx + nz * width * t + nx * 0.6, level, cz - nx * width * t + nz * 0.6];
        return !boxes.some((o, i) => i !== box && blocked(o, eye, to));
      });
      if (!seen) continue;
      taken.add(key);
      const rand = makeRandom(100003 + box * 7919 + face * 131);
      for (const piece of facadeRules({width, height: y1 - y0, style, ground: !!ground}, rand)) {
        if (left <= 0) break;
        let {y: foot, h} = piece;
        foot += y0;
        /* a long upright piece is cut to what the picture holds */
        if (piece.kind === 'fin') {
          const top = Math.min(foot + h, sy + ABOVE);
          foot = Math.max(foot, sy - BELOW);
          h = top - foot;
        }
        if (h <= 0 || foot < sy - BELOW || foot > sy + ABOVE || bare(box, nx, nz, piece.kind, foot)) continue;
        const px = cx + nz * piece.u,
          pz = cz - nx * piece.u;
        /* against a neighbour, or under a step of the same building, there is no front to dress */
        if (boxes.some((o, i) => i !== box && inside(o, px + nx * 0.15, foot + h / 2, pz + nz * 0.15))) continue;
        placed.push({...piece, h, at: [px, foot, pz], yaw: Math.atan2(nx, nz), seed, style});
        left--;
      }
    }
  }
  return placed;
}

/* the drawing */

/** a box from the wall (z 0) outwards (z 1), standing on y 0 */
const block = (w = 1, h = 1, d = 1, x = 0, y = 0, z = 0) =>
  new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z + d / 2);

function shapes() {
  const rails = [block(1, 0.14, 1), block(1, 0.1, 0.09, 0, 0.9, 0.91)];
  for (const x of [-0.475, 0.475]) rails.push(block(0.05, 0.1, 0.91, x, 0.9), block(0.05, 0.76, 0.09, x, 0.14, 0.91));
  for (const x of [-0.24, 0, 0.24]) rails.push(block(0.035, 0.76, 0.06, x, 0.14, 0.93));
  /* the front edge of an awning hangs low */
  const slope = block(),
    p = slope.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0.5 && p.getY(i) > 0.5) p.setY(i, 0.3);
  slope.computeVertexNormals();
  return {box: block(), balcony: mergeGeometries(rails), awning: slope};
}

/* the same wall colours as building.frag.glsl, worked out from the same seed: a darker or a lighter step of them */
const PAINT = `attribute vec3 aWall;varying vec3 vKit;
${HASH}
void kit(float y){float k=h(vec2(floor(aWall.x*61.),3.)),type=aWall.y;vec3 base,trim;
  if(type<.5){base=k<.35?vec3(.62,.27,.21):k<.6?vec3(.50,.25,.23):k<.8?vec3(.70,.40,.27):vec3(.45,.31,.31);trim=vec3(.88,.78,.64);}
  else if(type<1.5){base=k<.5?vec3(.80,.71,.57):vec3(.70,.65,.60);trim=vec3(.93,.87,.74);}
  else if(type<2.5){base=k<.5?vec3(.20,.36,.50):vec3(.17,.40,.45);trim=vec3(.62,.78,.86);}
  else{base=k<.5?vec3(.36,.37,.46):vec3(.55,.50,.52);trim=vec3(.75,.74,.78);}
  vKit=(aWall.z>.5?mix(base,trim,.62):base*.68)*mix(vec3(.56,.55,.74),vec3(1.),smoothstep(-6.,34.,y));}
`;

function paint() {
  const m = toon(0xffffff),
    before = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (s, renderer) => {
    before(s, renderer);
    s.vertexShader =
      PAINT +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        kit((instanceMatrix*vec4(transformed,1.)).y);`,
      );
    s.fragmentShader =
      'varying vec3 vKit;\n' +
      s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=vKit;');
  };
  m.customProgramCacheKey = () => 'facade';
  return m;
}

const SHAPE: Record<Kind, 'box' | 'balcony' | 'awning'> = {
  cornice: 'box',
  parapet: 'box',
  course: 'box',
  hood: 'box',
  fin: 'box',
  balcony: 'balcony',
  awning: 'awning',
};

/** one group, so the copies are not taken for things standing on roofs */
export function facadeMeshes(list: Placed[], mobile: boolean) {
  const group = new THREE.Group(),
    geos = shapes(),
    mat = paint(),
    M = new THREE.Matrix4(),
    P = new THREE.Vector3(),
    Q = new THREE.Quaternion(),
    S = new THREE.Vector3(),
    up = new THREE.Vector3(0, 1, 0);
  group.name = 'facades';
  for (const name of ['box', 'balcony', 'awning'] as const) {
    const own = list.filter(p => SHAPE[p.kind] === name);
    if (!own.length) continue;
    const geo = geos[name],
      wall = new Float32Array(own.length * 3),
      m = new THREE.InstancedMesh(geo, mat, own.length);
    own.forEach((p, i) => {
      wall.set([p.seed, p.style, p.kind === 'balcony' || p.kind === 'awning' ? 0 : 1], i * 3);
      const [x, y, z] = p.at;
      P.set(x - Math.sin(p.yaw) * p.inset, y, z - Math.cos(p.yaw) * p.inset);
      m.setMatrixAt(i, M.compose(P, Q.setFromAxisAngle(up, p.yaw), S.set(p.w, p.h, p.out + p.inset)));
    });
    geo.setAttribute('aWall', new THREE.InstancedBufferAttribute(wall, 3));
    m.frustumCulled = false;
    group.add(m);
    if (mobile) continue;
    const edge = new THREE.InstancedMesh(geo, inkMat(0.9), own.length);
    edge.instanceMatrix = m.instanceMatrix;
    edge.frustumCulled = false;
    edge.layers.set(FINE);
    group.add(edge);
  }
  return group;
}
