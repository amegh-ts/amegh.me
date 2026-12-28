/* the paper star that hangs outside homes and shops in Kerala in December: five points, hollow, lit from inside */
import * as THREE from 'three/webgpu';
import {
  abs,
  atan,
  attribute,
  diffuseColor,
  float,
  fract,
  length,
  mix,
  sin,
  smoothstep,
  step,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
  vec4,
} from 'three/tsl';
import {NOISE} from '@/engine/core/shared';
import {canvasTex} from '@/engine/lib/canvas';
import {inkMat} from '@/engine/lib/materials';
import {merge, v} from '@/features/festivals/shapes';

const R = 1,
  INNER = 0.44,
  DEPTH = 0.34;
/** a short loop: its middle hangs this many sizes below where it is tied */
export const HANG = 1.3;

const rim = Array.from({length: 10}, (_, i) => {
  const a = Math.PI / 2 + (i * Math.PI) / 5,
    r = i % 2 ? INNER : R;
  return v(Math.cos(a) * r, Math.sin(a) * r, 0);
});

/** cut-out paper: red says how much light the paper passes (bright middle, dark folds), green where it is pricked
 * through */
const paper = () =>
  canvasTex(256, 256, g => {
    const c = 128,
      to = (x: number, y: number) => [c + x * c, c - y * c] as const;
    const shade = g.createRadialGradient(c, c, 6, c, c, c);
    shade.addColorStop(0, '#ff0000');
    shade.addColorStop(0.32, '#e60000');
    shade.addColorStop(1, '#a00000');
    g.fillStyle = shade;
    g.fillRect(0, 0, 256, 256);
    const hole = '#ffff00';
    const dot = (x: number, y: number, r: number) => {
      g.beginPath();
      g.arc(...to(x, y), r, 0, 7);
      g.fillStyle = hole;
      g.fill();
    };
    for (let k = 0; k < 5; k++) {
      const a = Math.PI / 2 + (k * 2 * Math.PI) / 5,
        p = (d: number, side = 0): [number, number] => [
          Math.cos(a) * d - Math.sin(a) * side,
          Math.sin(a) * d + Math.cos(a) * side,
        ];
      for (let i = 0; i < 4; i++) {
        const d = 0.38 + i * 0.14;
        dot(...p(d), 9 - i * 1.6);
        for (const s of [-1, 1]) dot(...p(d + 0.05, s * (0.1 - i * 0.022)), 4);
      }
      /* the fold down each valley and the split cane along each point */
      const b = a + Math.PI / 5;
      g.strokeStyle = 'rgba(0,0,0,.5)';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(c, c);
      g.lineTo(...to(Math.cos(b) * INNER, Math.sin(b) * INNER));
      g.stroke();
    }
    g.strokeStyle = 'rgba(0,0,0,.34)';
    g.lineWidth = 4;
    g.beginPath();
    g.arc(c, c, 34, 0, 7);
    g.stroke();
    for (let i = 0; i < 10; i++) dot(Math.cos((i * Math.PI) / 5) * 0.19, Math.sin((i * Math.PI) / 5) * 0.19, 4);
    dot(0, 0, 14);
  });

/* thin paper round a bulb. By day it is matt and painted. Lit, the light falls off from the middle to the points in
   flat steps: a warm core where the bulb sits, the paper in its full colour, darker toward the rim, with the split
   cane showing through as ribs. The pricked holes are the brightest of all */

/** facets of two faces each, every other one a little darker, so it reads as folded paper; a thread on top */
function shape() {
  const pos: number[] = [],
    uv: number[] = [],
    col: number[] = [];
  const tri = (points: THREE.Vector3[], tone: number) => {
    for (const p of points) {
      pos.push(p.x, p.y, p.z);
      uv.push(0.5 + p.x / 2, 0.5 + p.y / 2);
      col.push(tone, tone, tone);
    }
  };
  for (const s of [1, -1]) {
    const apex = v(0, 0, s * DEPTH);
    for (let i = 0; i < 10; i++) {
      const a = rim[i],
        b = rim[(i + 1) % 10];
      tri(s > 0 ? [apex, a, b] : [apex, b, a], i % 2 ? 1 : 0.76);
    }
  }
  const star = new THREE.BufferGeometry();
  star.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  star.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  star.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  star.computeVertexNormals();
  const thread = new THREE.BoxGeometry(0.035, HANG - R + 0.04, 0.035).translate(0, (R + HANG) / 2, 0).toNonIndexed();
  thread.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(new Float32Array(thread.attributes.position.count * 3), 3),
  );
  return merge([star, thread]);
}

/** one star to each of `beats`; `calm` holds the light steady */
export function makeStar(beats: number[], calm: boolean) {
  const count = beats.length,
    geo = shape().setAttribute('aBeat', new THREE.InstancedBufferAttribute(new Float32Array(beats), 1)),
    lit = uniform(0),
    time = uniform(0),
    stir = uniform(calm ? 0 : 1),
    material = new THREE.MeshBasicNodeMaterial({map: paper(), vertexColors: true, toneMapped: false});
  const paint_ = material as unknown as THREE.MeshBasicNodeMaterial,
    sheet = texture(material.map!),
    t = sheet,
    p = uv().sub(0.5).mul(2),
    from = length(p),
    /* the bulb hangs a little low inside, and the paper's fibres pass its light unevenly */
    lamp = length(p.add(vec2(0, 0.08))),
    fibre = texture(NOISE, uv().mul(2.7))
      .r.sub(0.5)
      .mul(0.3)
      .add(texture(NOISE, uv().mul(11)).g.sub(0.5).mul(0.22)),
    beat = attribute<'float'>('aBeat', 'float');
  paint_.colorNode = vec4(1);
  const own = paint_.setupDiffuseColor.bind(paint_);
  paint_.setupDiffuseColor = (builder: THREE.NodeBuilder) => {
    own(builder);
    const tint = diffuseColor.rgb,
      turn = fract(atan(p.y, p.x.add(0.00001)).sub(1.570796).div(0.628319).add(0.5)).sub(0.5),
      /* a glued lap of double paper down each point and each fold */
      off = abs(turn)
        .min(float(0.5).sub(abs(turn)))
        .mul(0.628319)
        .mul(from),
      seam = smoothstep(0.014, 0.022, off).oneMinus(),
      day = tint
        .mul(t.r.mul(0.5).add(0.42))
        .mul(float(1).sub(t.g.mul(0.22)))
        .mul(fibre.mul(0.5).add(1))
        .mul(seam.mul(-0.14).add(1)),
      core = smoothstep(0.1, 0.34, lamp).oneMinus(),
      body = smoothstep(0.34, 0.68, lamp).oneMinus(),
      flicker = sin(time.mul(2.3).add(beat))
        .mul(0.06)
        .add(sin(time.mul(3.7).add(beat.mul(1.9))).mul(0.04));
    let night = tint
      .mul(t.r)
      .mul(lamp.mul(-0.4).add(body.mul(0.22)).add(1.36))
      .mul(fibre.add(1));
    night = mix(night, vec3(1, 0.78, 0.22), core.mul(0.92).add(body.sub(core).mul(0.4)));
    night = night.mul(seam.mul(-0.16).add(1)).mul(
      float(1).sub(
        float(0.24)
          .mul(smoothstep(0.012, 0.022, abs(turn).mul(0.628319).mul(from)).oneMinus())
          .mul(core.oneMinus()),
      ),
    );
    night = mix(night, vec3(1, 0.78, 0.35), t.g).mul(float(1).add(flicker.mul(stir)));
    diffuseColor.assign(vec4(mix(day, night, lit).mul(step(0.001, tint.r.add(tint.g).add(tint.b))), 1));
  };
  const body = new THREE.InstancedMesh(geo, material, count),
    edge = new THREE.InstancedMesh(geo, inkMat(0.8), count);
  edge.instanceMatrix = body.instanceMatrix;
  body.frustumCulled = edge.frustumCulled = false;
  return {body, edge, lit, time};
}
