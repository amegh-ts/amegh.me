import * as THREE from 'three/webgpu';
import {
  attribute,
  color,
  cos,
  cross,
  dot,
  exp,
  float,
  fract,
  mix,
  positionGeometry,
  sin,
  smoothstep,
  step,
  uniform,
  vec3,
} from 'three/tsl';
import {canvasTex} from '@/engine/lib/canvas';
import {fracture} from '@/engine/lib/fracture';
import {toon} from '@/engine/lib/materials';
import {clamp, smoothstep as ss, V} from '@/engine/lib/math';
import {FINE} from '@/engine/lib/merge';
import {makeRandom} from '@/engine/lib/random';
import {im} from '@/engine/lib/shapes';

const INK = '#0d0b1a',
  SPIKES = 13,
  PUFFS = 9,
  SHARDS = 36,
  PHONE_SHARDS = 20,
  /** seconds the longest shard lasts */ LIFE = 1.2,
  /** half a slab's thickness, as a share of the blast's size; so are all lengths of the shards */ THICK = 0.035,
  /** warm dust and dark ink */ DUST: [number, number] = [0xd9a066, 0x4a3550];

/** a comic burst: two jagged stars with an ink edge */
const star = (outer: string, inner: string, seed: number) =>
  canvasTex(256, 256, (g, w) => {
    const draw = (size: number, fill: string, edge: number) => {
      g.beginPath();
      for (let i = 0; i < SPIKES * 2; i++) {
        const a = (i / (SPIKES * 2)) * Math.PI * 2,
          long = 0.82 + 0.18 * Math.sin(i * 7.3 + seed),
          r = size * (i % 2 ? 0.58 : long);
        g.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r);
      }
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      if (!edge) return;
      g.lineWidth = edge;
      g.lineJoin = 'round';
      g.strokeStyle = INK;
      g.stroke();
    };
    draw(118, outer, 8);
    draw(82, inner, 0);
    draw(48, '#fffbe8', 0);
  });

/** slabs cut from a disc, all in one shape: each point knows its own shard's start, way, spin and chance */
function shardShape(count: number, seed: number) {
  const rand = makeRandom(seed),
    lists = {position: [], normal: [], aCentre: [], aWay: [], aAxis: [], aPhase: [], aEdge: [], aTone: []} as Record<
      string,
      number[]
    >;
  for (let i = 0; i < 4; i++) rand();
  fracture({radius: 1}, count, seed).forEach((cell, n) => {
    const cx = cell.reduce((s, p) => s + p[0], 0) / cell.length,
      cy = cell.reduce((s, p) => s + p[1], 0) / cell.length,
      /* spread evenly all round, a little more of them upward */
      a = n * 2.399 + rand(-0.3, 0.3),
      up = 1 - (2 * (n + 0.5)) / count,
      flat = Math.sqrt(1 - up * up),
      way = V(Math.cos(a) * flat, up + 0.25, Math.sin(a) * flat).normalize(),
      axis = V(rand(-1, 1), rand(-1, 1), rand(-1, 1)).normalize(),
      phase = rand(),
      tone = n % 3 === 0 ? 1 : 0,
      centre = way.clone().multiplyScalar(0.2);
    /* `edge` is 0 on a rim and 1 in the middle of a face: the ink line is drawn where it is low */
    const point = (x: number, y: number, z: number, normal: number[], edge: number) => {
      lists.position.push(x, y, z);
      lists.normal.push(...normal);
      lists.aCentre.push(centre.x, centre.y, centre.z);
      lists.aWay.push(way.x, way.y, way.z);
      lists.aAxis.push(axis.x, axis.y, axis.z);
      lists.aPhase.push(phase);
      lists.aEdge.push(edge);
      lists.aTone.push(tone);
    };
    cell.forEach((from, i) => {
      const to = cell[(i + 1) % cell.length],
        x = from[0] - cx,
        y = from[1] - cy,
        u = to[0] - cx,
        v = to[1] - cy,
        long = Math.hypot(u - x, v - y) || 1,
        side = [(v - y) / long, (x - u) / long, 0];
      point(0, 0, THICK, [0, 0, 1], 1);
      point(x, y, THICK, [0, 0, 1], 0);
      point(u, v, THICK, [0, 0, 1], 0);
      point(0, 0, -THICK, [0, 0, -1], 1);
      point(u, v, -THICK, [0, 0, -1], 0);
      point(x, y, -THICK, [0, 0, -1], 0);
      point(x, y, THICK, side, 0);
      point(x, y, -THICK, side, 0);
      point(u, v, -THICK, side, 0);
      point(x, y, THICK, side, 0);
      point(u, v, -THICK, side, 0);
      point(u, v, THICK, side, 0);
    });
  });
  const shape = new THREE.BufferGeometry();
  for (const [name, list] of Object.entries(lists))
    shape.setAttribute(name, new THREE.Float32BufferAttribute(list, /^a(Phase|Edge|Tone)$/.test(name) ? 1 : 3));
  /* the points move in the shader: this is as far as they get */
  shape.boundingSphere = new THREE.Sphere(V(0, 0, 0), 3);
  return shape;
}

/* every shard flies on its own from one clock: out with drag, down with its weight, tumbling, and gone */
function shardPaint(uT: THREE.UniformNode<'float', number>, a: number, b: number) {
  const at = (name: string) => attribute<'vec3'>(name, 'vec3'),
    phase = attribute<'float'>('aPhase', 'float'),
    edge = attribute<'float'>('aEdge', 'float'),
    tone = attribute<'float'>('aTone', 'float'),
    axis = at('aAxis');
  const life = fract(phase.mul(7.31)).mul(0.25).add(0.75).mul(LIFE),
    grow = smoothstep(0, 0.08, uT).mul(smoothstep(life.mul(0.55), life, uT).oneMinus()),
    spin = phase.mul(6.2832).add(uT.mul(fract(phase.mul(3.17)).mul(9).add(5))),
    out = float(1)
      .sub(exp(uT.mul(-3.8)))
      .mul(fract(phase.mul(5.53)).mul(0.85).add(0.85));
  const turn = (v: THREE.Node<'vec3'>) =>
    v
      .mul(cos(spin))
      .add(cross(axis, v).mul(sin(spin)))
      .add(axis.mul(dot(axis, v)).mul(float(1).sub(cos(spin))));
  const m = new THREE.MeshStandardNodeMaterial({roughness: 0.7});
  m.positionNode = turn(positionGeometry)
    .mul(grow)
    .add(at('aCentre'))
    .add(at('aWay').mul(out))
    .sub(vec3(0, uT.mul(uT).mul(1.3), 0));
  const paint = mix(color(a), color(b), tone);
  m.colorNode = mix(color(INK), paint, step(0.24, edge));
  m.emissiveNode = vec3(1, 0.8, 0.4)
    .mul(step(0.65, phase).mul(step(0.2, uT).oneMinus()))
    .mul(1.5);
  return m;
}

/** pieces thrown out of a blast, one draw call. On the layer of fine things, so a struggling machine drops them */
function makeShards(parent: THREE.Object3D, size: number, [a, b]: [number, number], seed: number) {
  const phone = !!globalThis.matchMedia?.('(max-width:820px),(pointer:coarse)').matches,
    time = uniform(0),
    shards = new THREE.Mesh(shardShape(phone ? PHONE_SHARDS : SHARDS, seed), shardPaint(time, a, b));
  shards.scale.setScalar(size);
  shards.layers.set(FINE);
  /* rain must not splash on them */
  shards.raycast = () => {};
  parent.add(shards);
  return time;
}

/** an explosion drawn like in a comic: a star that snaps open, balls of smoke that roll out of it, and pieces in the
    colours of what burst */
export function makeBlast(
  parent: THREE.Object3D,
  {
    outer,
    inner,
    smoke,
    size,
    shards = DUST,
  }: {outer: string; inner: string; smoke: number; size: number; shards?: [number, number]},
) {
  const group = new THREE.Group();
  parent.add(group);
  const flash = new THREE.Sprite(
      new THREE.SpriteMaterial({map: star(outer, inner, size), transparent: true, depthWrite: false, fog: false}),
    ),
    ball = new THREE.IcosahedronGeometry(1, 2),
    paint = toon(smoke, {rim: 0.4, rimColor: 0xffe0b0}),
    puffs = Array.from({length: PUFFS}, (_, i) => {
      const a = i * 2.399,
        up = 1 - (2 * (i + 0.5)) / PUFFS,
        flat = Math.sqrt(1 - up * up);
      return {ball: im(ball, paint, 0, 0, 0, group, 0.9), way: V(Math.cos(a) * flat, up, Math.sin(a) * flat)};
    });
  const flying = makeShards(group, size, shards, 1 + (smoke % 9973));
  flash.renderOrder = 4;
  group.add(flash);
  group.visible = false;
  return {
    /** `age`: seconds since it went off */
    set(age: number, at?: THREE.Vector3) {
      group.visible = age > 0 && age < 1.25;
      if (!group.visible) return;
      if (at) group.position.copy(at);
      flying.value = age;
      const open = 1 - Math.pow(1 - clamp(age / 0.16), 3),
        shut = ss(0.26, 0.42, age);
      flash.visible = shut < 1;
      flash.scale.setScalar(size * 2 * (0.25 + 0.75 * open) * (1 - 0.8 * shut));
      flash.material.rotation = 0.3 * open + 0.6 * shut;
      puffs.forEach(({ball: b, way}, i) => {
        const far = 1 - Math.exp(-age * 4.5),
          k = size * (0.46 + 0.09 * (i % 3)) * ss(0.1, 0.3, age) * (1 - ss(0.5, 1.05 + 0.06 * (i % 4), age));
        b.position.copy(way).multiplyScalar(size * 0.62 * far);
        b.position.y += 0.7 * age * age * size;
        b.visible = k > 0.03 * size;
        b.scale.setScalar(Math.max(0.001, k));
      });
    },
  };
}

/** balls of smoke left behind along a way. `where` gives the place a number of seconds ago, or false for none */
export function makeTrail(parent: THREE.Object3D, count: number, gap: number, color: number) {
  const ball = new THREE.IcosahedronGeometry(1, 1),
    paint = toon(color),
    puffs = Array.from({length: count}, () => im(ball, paint, 0, 0, 0, parent, 0.8));
  return (size: number, where: (ago: number, out: THREE.Vector3) => boolean) =>
    puffs.forEach((p, i) => {
      const ago = (i + 0.6) * gap,
        k = (i + 1) / count;
      p.visible = size > 0 && where(ago, p.position);
      if (!p.visible) return;
      /* no two alike, and the older ones drift apart, or it reads as a tail */
      const spread = size * (0.4 + 1.5 * k);
      p.position.x += spread * Math.sin(i * 2.4);
      p.position.y += 0.35 * ago + spread * Math.sin(i * 3.9 + 1);
      p.position.z += spread * Math.sin(i * 5.3 + 2);
      p.scale.setScalar(Math.max(0.001, size * (0.45 + 0.3 * (i % 3) + 0.4 * k) * (1 - k ** 3)));
    });
}
