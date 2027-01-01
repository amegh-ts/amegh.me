/* the paper star that hangs outside homes and shops in Kerala in December: folded card points, hollow, patterns cut
 * through and backed with thin paper of another colour, a bulb inside on its own flex */
import * as THREE from 'three/webgpu';
import {
  attribute,
  float,
  length,
  mix,
  normalView,
  positionViewDirection,
  sin,
  smoothstep,
  texture,
  uniform,
  uv,
  varying,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {NOISE} from '@/engine/core/shared';
import {canvasTex} from '@/engine/lib/canvas';
import {v} from '@/features/festivals/shapes';

const R = 1,
  INNER = 0.42,
  DEPTH = 0.36;
/** a short loop: its middle hangs this many sizes below where it is tied */
export const HANG = 1.3;

/** the ways a star is cut, side by side in one picture. Red: how much light the card passes. Green: where it is cut
 * through to the coloured paper behind. Blue: foil and printed lines */
const CUTS = 4;
const card = (px: number) =>
  canvasTex(px * 2, px * 2, g => {
    for (let kind = 0; kind < CUTS; kind++) {
      const c = px / 2,
        k = px / 2;
      g.save();
      g.translate((kind % 2) * px + c, (kind >> 1) * px + c);
      g.beginPath();
      g.rect(-c, -c, px, px);
      g.clip();
      const shade = g.createRadialGradient(0, 0, 4, 0, 0, c);
      shade.addColorStop(0, '#ff0000');
      shade.addColorStop(0.35, '#dc0000');
      shade.addColorStop(1, '#900000');
      g.fillStyle = shade;
      g.fillRect(-c, -c, px, px);
      const shape = (draw: () => void, style = '#ffff00') => {
        g.beginPath();
        draw();
        g.fillStyle = style;
        g.fill();
      };
      const leaf = (x: number, y: number, long: number, wide: number, turn: number) => {
        g.save();
        g.translate(x * k, y * k);
        g.rotate(turn);
        shape(() => {
          g.moveTo(0, -long * k);
          g.quadraticCurveTo(wide * k, 0, 0, long * k);
          g.quadraticCurveTo(-wide * k, 0, 0, -long * k);
        });
        g.restore();
      };
      const dot = (x: number, y: number, r: number) => shape(() => g.arc(x * k, y * k, r * k, 0, 7));
      for (let i = 0; i < 5; i++) {
        g.save();
        /* each point in turn stands upright; y goes down the picture */
        g.rotate((i * Math.PI * 2) / 5);
        for (const s of [-1, 1]) {
          /* a foil edge along both sides of the point */
          g.strokeStyle = 'rgb(150,0,255)';
          g.lineWidth = k * 0.026;
          g.beginPath();
          g.moveTo(0, -k * 0.955);
          g.lineTo(s * Math.sin(Math.PI / 5) * INNER * k * 0.95, -Math.cos(Math.PI / 5) * INNER * k * 0.95);
          g.stroke();
          if (kind === 0) {
            leaf(s * 0.055, -0.62, 0.115, 0.055, s * 0.12);
            leaf(s * 0.095, -0.4, 0.1, 0.07, s * 0.35);
            dot(s * 0.05, -0.79, 0.014);
            leaf(s * 0.05, -0.2, 0.07, 0.045, s * 0.3);
          } else if (kind === 1) {
            for (let n = 0; n < 6; n++) dot(s * (0.022 + (5 - n) * 0.021), -0.82 + n * 0.09, 0.013 + n * 0.0026);
            for (let n = 0; n < 4; n++) dot(s * (0.02 + n * 0.012), -0.62 + n * 0.1, 0.012);
            leaf(s * 0.07, -0.2, 0.06, 0.05, s * 0.6);
          } else if (kind === 2) {
            /* bands across the point, like stairs */
            for (let n = 0; n < 5; n++) {
              const y = -0.76 + n * 0.12,
                w = (0.95 + y) * 0.27;
              shape(() => {
                g.moveTo(s * 0.014 * k, y * k);
                g.lineTo(s * w * k, (y + 0.045) * k);
                g.lineTo(s * w * k, (y + 0.082) * k);
                g.lineTo(s * 0.014 * k, (y + 0.04) * k);
              });
            }
          } else {
            /* little flowers up the point */
            for (const [y, r] of [
              [-0.7, 0.028],
              [-0.52, 0.036],
              [-0.32, 0.042],
            ])
              for (let p = 0; p < 5; p++) {
                const a = (p / 5) * Math.PI * 2;
                dot(s * r * 1.75 + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8, r * 0.44);
              }
            dot(s * 0.028, -0.83, 0.012);
          }
        }
        g.restore();
      }
      g.restore();
    }
  });

/** ten folded faces to a side, each bowed in a little as card is between its stiff edges; the flex and the bulb holder
 * on top. The faces of a fold have a light of their own, so the creases stay sharp */
function shape() {
  const pos: number[] = [],
    uvs: number[] = [],
    kind: number[] = [],
    nor: number[] = [];
  const rim = Array.from({length: 10}, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / 5,
      r = i % 2 ? INNER : R;
    return v(Math.cos(a) * r, Math.sin(a) * r, 0);
  });
  const N = 4,
    flat = v(0, 0, 0),
    e1 = v(0, 0, 0);
  for (const s of [1, -1]) {
    const apex = v(0, 0, s * DEPTH);
    for (let i = 0; i < 10; i++) {
      const a = rim[i],
        b = rim[(i + 1) % 10];
      flat.copy(a).sub(apex).cross(e1.copy(b).sub(apex)).normalize();
      if (flat.z * s < 0) flat.negate();
      const at = (x: number, y: number) => {
        /* x toward a, y toward b, the rest toward the middle */
        const w = 1 - x - y,
          p = v(0, 0, 0).addScaledVector(apex, w).addScaledVector(a, x).addScaledVector(b, y),
          bow = 27 * x * y * w * 0.024;
        return p.addScaledVector(flat, -bow);
      };
      const lean = (x: number, y: number) => {
        const d = 0.02,
          p = at(x, y),
          n = at(x + d, y)
            .sub(p)
            .cross(at(x, y + d).sub(p))
            .normalize();
        return n.z * s < 0 ? n.negate() : n;
      };
      const put = (x: number, y: number) => {
        const p = at(x, y),
          n = lean(x, y);
        pos.push(p.x, p.y, p.z);
        nor.push(n.x, n.y, n.z);
        uvs.push(0.5 + p.x / 2.04, 0.5 + p.y / 2.04);
        kind.push(0);
      };
      for (let x = 0; x < N; x++)
        for (let y = 0; x + y < N; y++) {
          const [f, g] = [x / N, y / N],
            d = 1 / N,
            tri = [
              [f, g],
              [f + d, g],
              [f, g + d],
            ],
            turn = (t: number[][]) => (s > 0 ? t : [t[0], t[2], t[1]]).forEach(([p, q]) => put(p, q));
          turn(tri);
          if (x + y < N - 1)
            turn([
              [f + d, g],
              [f + d, g + d],
              [f, g + d],
            ]);
        }
    }
  }
  const hard = (g: THREE.BufferGeometry) => {
    const f = g.toNonIndexed(),
      p = f.attributes.position,
      n = f.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      nor.push(n.getX(i), n.getY(i), n.getZ(i));
      uvs.push(0.5, 0.5);
      kind.push(1);
    }
  };
  hard(new THREE.CylinderGeometry(0.011, 0.011, HANG - R + 0.06, 6).translate(0, (R + HANG) / 2, 0));
  hard(new THREE.CylinderGeometry(0.05, 0.06, 0.13, 10).translate(0, R - 0.02, 0));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(kind, 1));
  return g;
}

export interface Star {
  beat: number;
  color: number;
}

/* the thin paper behind the cuts, against the card */
const BEHIND: Record<number, number> = {};
const behind = (color: number, i: number) => BEHIND[color] ?? [0xffd23a, 0xfff2cc, 0xff5a3c, 0xffe27a][i % 4];

/** `calm` holds the light steady. `small`: a phone's, with a smaller picture */
export function makeStar(stars: Star[], calm: boolean, small: boolean) {
  const count = stars.length,
    c = new THREE.Color(),
    each = (size: number, get: (s: Star, i: number) => number[]) =>
      new THREE.InstancedBufferAttribute(new Float32Array(stars.flatMap(get)), size),
    geo = shape()
      .setAttribute(
        'aMore',
        each(3, (s, i) => [s.beat, (i % CUTS) % 2, 1 - (((i % CUTS) >> 1) as number)]),
      )
      .setAttribute(
        'aTint',
        each(3, s => c.set(s.color).toArray()),
      )
      .setAttribute(
        'aBack',
        each(3, (s, i) => c.set(behind(s.color, i)).toArray()),
      ),
    lit = uniform(0),
    time = uniform(0),
    wet = uniform(0),
    stir = uniform(calm ? 0 : 1),
    map = card(small ? 256 : 512),
    m = new THREE.MeshPhysicalNodeMaterial({side: THREE.FrontSide, roughness: 0.5, metalness: 0});
  const more = varying(attribute<'vec3'>('aMore', 'vec3')),
    tint = varying(attribute<'vec3'>('aTint', 'vec3')),
    back = varying(attribute<'vec3'>('aBack', 'vec3')),
    hard = varying(attribute<'float'>('aPart', 'float')),
    t = texture(map, uv().mul(0.996).add(0.002).add(more.yz).mul(0.5)),
    p = uv().sub(0.5).mul(2.04),
    /* the bulb hangs a little low inside, and the paper's fibres pass its light unevenly */
    lamp = length(p.add(vec2(0, 0.07))),
    fibre = texture(NOISE, uv().mul(2.7))
      .r.sub(0.5)
      .mul(0.26)
      .add(texture(NOISE, uv().mul(9)).g.sub(0.5).mul(0.2)),
    cut = smoothstep(0.35, 0.65, t.g),
    foil = t.b.mul(cut.oneMinus()),
    /* the cut edges of the card throw a little shade on the paper behind */
    sheet = tint.mul(fibre.mul(0.35).add(0.92)),
    day = mix(mix(sheet, back.mul(0.62), cut), vec3(0.95, 0.72, 0.3), foil),
    facing = normalView.dot(positionViewDirection).abs();
  m.colorNode = vec4(mix(day, vec3(0.03, 0.03, 0.035), hard), 1);
  m.roughnessNode = mix(float(0.55), float(0.24), foil).add(fibre.mul(0.3));
  m.metalnessNode = foil.mul(0.85);
  const near = smoothstep(0.62, 0.02, lamp),
    flicker = sin(time.mul(2.3).add(more.x))
      .mul(0.04)
      .add(sin(time.mul(3.7).add(more.x.mul(1.9))).mul(0.025))
      .mul(stir)
      .add(1),
    /* card glows in its own deep colour, more where the lamp is near; the cuts are nearly the lamp itself */
    through = tint
      .mul(tint.mul(0.75).add(0.25))
      .mul(near.mul(near).mul(1.15).add(0.3))
      .mul(t.r.mul(0.5).add(0.5))
      .mul(fibre.add(1))
      .add(vec3(1, 0.62, 0.22).mul(near.pow(5)).mul(0.3)),
    holes = back.mul(vec3(1, 0.9, 0.72)).mul(near.mul(2.6).add(0.85)),
    night = mix(through, holes, cut).mul(foil.mul(-0.75).add(1)).mul(facing.mul(0.35).add(0.7)).mul(flicker);
  /* by day a little of the sky comes through from behind */
  m.emissiveNode = mix(day.mul(0.1), night, lit).mul(wet.mul(-0.2).add(1)).mul(hard.oneMinus());
  const body = new THREE.InstancedMesh(geo, m, count);
  body.frustumCulled = false;
  body.castShadow = true;
  return {body, lit, time, wet};
}
