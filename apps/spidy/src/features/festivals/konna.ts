/* the kanikonna (Cassia fistula) in full bloom: a slender tree 11 to 14 m tall with few leaves, hung all over with
 * loose chains of five-petalled yellow flowers, and what has dropped from it on the ground. 1 m is 1.7 units */
import * as THREE from 'three/webgpu';
import {
  attribute,
  mix,
  positionGeometry,
  positionLocal,
  positionWorld,
  sin,
  smoothstep,
  uniform,
  vec3,
} from 'three/tsl';
import {GY} from '@/engine/city/layout';
import {canvasTex} from '@/engine/lib/canvas';
import {toon} from '@/engine/lib/materials';
import {makeRandom} from '@/engine/lib/random';
import {swayRate, wind} from '@/engine/sky/wind';
import {many, place, type Placed} from '@/features/festivals/bits';
import {merge, rod, v} from '@/features/festivals/shapes';
import type {Stage, Zone} from '@/features/festivals/stage';

export const YELLOWS = [0xcc9900, 0xd6a600, 0xbc8b00];
const BARK = 0x8c7a66,
  LEAVES = [0x4f9a35, 0x6cb23f, 0x3c812c];

/** a dropped flower seen face on, white so that each copy can take its own yellow */
let bloom: THREE.Texture | undefined;
const flowerTex = () =>
  (bloom ||= canvasTex(64, 64, g => {
    g.translate(32, 32);
    for (let k = 0; k < 5; k++) {
      g.rotate((Math.PI * 2) / 5);
      g.fillStyle = k % 2 ? '#ffffff' : '#ece2c8';
      g.beginPath();
      g.ellipse(0, -16, 8.5, 14, 0, 0, 7);
      g.fill();
    }
  }));

/* tints over a copy's own yellow: young buds and stalks are green, open petals pale a little toward the edge */
const PETAL = new THREE.Color(1, 1, 1),
  THROAT = new THREE.Color(0.82, 0.74, 1),
  BUD = new THREE.Color(0.86, 0.98, 1),
  YOUNG = new THREE.Color(0.38, 0.75, 1),
  STALK = new THREE.Color(0.14, 0.4, 1);

/**
 * One raceme, one unit long, hanging from its twig at the origin. After the flora's measures: 20 to 40 cm of thin
 * green stalk, flowers 4 to 7 cm across on wiry stalks of their own 3 to 6 cm long, all round it and well apart; five
 * blunt oval petals, cupped; three long stamens that curl up out of each. They open from the top: the lower part is
 * round buds, smaller and greener to the tip, so the whole chain tapers
 */
export function racemeShape(flowers: number) {
  const rnd = makeRandom(31),
    near = flowers > 20,
    points: number[] = [],
    tints: number[] = [],
    p = new THREE.Vector3(),
    tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ca: THREE.Color, cb = ca, cc = cb) => {
      points.push(...a.toArray(), ...b.toArray(), ...c.toArray());
      tints.push(...ca.toArray(), ...cb.toArray(), ...cc.toArray());
    },
    quad = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, d: THREE.Vector3, low: THREE.Color, high = low) => {
      tri(a, b, c, low, low, high);
      tri(a, c, d, low, high, high);
    },
    /* a thin stalk: two crossed strips */
    wire = (path: THREE.Vector3[], r: number, tint: THREE.Color) => {
      for (let i = 1; i < path.length; i++)
        for (const way of [v(r, 0, r * 0.4), v(-r * 0.4, r * 0.5, r)]) {
          const [a, b] = [path[i - 1], path[i]];
          quad(a.clone().sub(way), a.clone().add(way), b.clone().add(way), b.clone().sub(way), tint);
        }
    },
    stem = (f: number) => v(0.03 * Math.sin(f * 4.2), -f, 0.022 * Math.sin(f * 5 + 1));
  wire(
    Array.from({length: 9}, (_, i) => stem(i / 8)),
    0.006,
    STALK,
  );
  for (let i = 0; i < flowers; i++) {
    const f = 0.07 + 0.92 * ((i + 0.5) / flowers),
      turn = i * 2.4 + rnd(-0.35, 0.35),
      /* stalks shorten to the tip, stand out and then droop with the flower's weight */
      long = (0.145 - 0.105 * f) * rnd(0.85, 1.15),
      from = stem(f),
      out = v(Math.cos(turn), 0, Math.sin(turn)),
      open = f < 0.66,
      end = from
        .clone()
        .addScaledVector(out, long)
        .add(v(0, -long * (open ? 0.42 : 0.25), 0));
    wire(
      near
        ? [
            from,
            from
              .clone()
              .lerp(end, 0.55)
              .add(v(0, long * 0.12, 0)),
            end,
          ]
        : [from, end],
      0.0035,
      STALK,
    );
    if (!open) {
      /* a round bud */
      const r = 0.031 * (1 - 0.72 * ((f - 0.66) / 0.34)),
        ball = new THREE.IcosahedronGeometry(r, near ? 1 : 0),
        q = ball.attributes.position,
        tint = BUD.clone().lerp(YOUNG, (f - 0.66) / 0.34);
      for (let k = 0; k < q.count; k++) {
        points.push(...p.fromBufferAttribute(q, k).add(end).toArray());
        tints.push(...tint.toArray());
      }
      continue;
    }
    /* the flower looks out and somewhat down; the uppermost are widest open */
    const face = out
        .clone()
        .add(v(rnd(-0.35, 0.35), rnd(-0.75, 0.1), rnd(-0.35, 0.35)))
        .normalize(),
      side = v(0, 1, 0).cross(face).normalize(),
      up = face.clone().cross(side),
      size = 0.084 * (1.08 - f * 0.45) * rnd(0.9, 1.1),
      cup = 0.15 + 0.5 * f + rnd(-0.1, 0.15),
      spin = rnd(6.28);
    for (let k = 0; k < 5; k++) {
      const a = spin + (k / 5) * Math.PI * 2 + rnd(-0.12, 0.12),
        ray = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(up, Math.sin(a)),
        across = side.clone().multiplyScalar(-Math.sin(a)).addScaledVector(up, Math.cos(a)),
        reach = size * rnd(0.9, 1.08),
        lift = cup + rnd(-0.12, 0.12),
        /* along the petal: how far out, how wide, how far forward */
        at = (s: number, w: number) =>
          end
            .clone()
            .addScaledVector(ray, reach * s * Math.cos(lift * (1 - 0.35 * s)))
            .addScaledVector(face, reach * (s * Math.sin(lift) + 0.9 * w * w - 0.16 * s * s))
            .addScaledVector(across, reach * w),
        rows: [number, number][] = near
          ? [
              [0.08, 0.05],
              [0.38, 0.3],
              [0.72, 0.37],
              [0.95, 0.24],
            ]
          : [
              [0.05, 0.08],
              [0.62, 0.38],
              [0.98, 0.22],
            ];
      for (let r = 1; r < rows.length; r++) {
        const [s0, w0] = rows[r - 1],
          [s1, w1] = rows[r],
          low = r === 1 ? THROAT : PETAL;
        if (near) {
          quad(at(s0, -w0), at(s0, 0), at(s1, 0), at(s1, -w1), low, PETAL);
          quad(at(s0, 0), at(s0, w0), at(s1, w1), at(s1, 0), low, PETAL);
        } else quad(at(s0, -w0), at(s0, w0), at(s1, w1), at(s1, -w1), low, PETAL);
      }
      if (near) tri(at(0.95, -0.24), at(0.95, 0.24), at(1.03, 0), PETAL);
    }
    /* the long stamens: out, down and curled up at the end */
    if (near)
      for (const k of [-1, 0, 1]) {
        const path = [0, 0.4, 0.8, 1.1].map((s, n) =>
          end
            .clone()
            .addScaledVector(face, size * s * 0.75)
            .addScaledVector(up, size * [0, -0.32, -0.3, 0.12][n])
            .addScaledVector(side, size * k * 0.24 * s),
        );
        wire(path, 0.0028, THROAT);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(tints, 3));
  g.computeVertexNormals();
  /* thin petals pass light on: shaded partly as the chain's round whole, or every other one is black */
  const n = g.attributes.normal,
    at = g.attributes.position,
    q = new THREE.Vector3();
  for (let i = 0; i < n.count; i += 3) {
    q.fromBufferAttribute(n, i);
    p.set(at.getX(i), 0.03, at.getZ(i)).normalize();
    if (q.dot(p) < 0) {
      /* every face is turned outward, or the material would shade it as a back */
      q.negate();
      for (const a of [at, g.attributes.color] as THREE.BufferAttribute[]) {
        const [x, y, z] = [a.getX(i + 1), a.getY(i + 1), a.getZ(i + 1)];
        a.setXYZ(i + 1, a.getX(i + 2), a.getY(i + 2), a.getZ(i + 2));
        a.setXYZ(i + 2, x, y, z);
      }
    }
    q.lerp(p, 0.35).normalize();
    for (let k = 0; k < 3; k++) n.setXYZ(i + k, q.x, q.y, q.z);
  }
  return g;
}

/** a whole raceme in one picture, for trees across the street: the same chain, drawn flat */
let chain: THREE.Texture | undefined;
const chainTex = () =>
  (chain ||= canvasTex(128, 256, (g, w, h) => {
    const rnd = makeRandom(77);
    g.lineCap = 'round';
    const y = (f: number) => 6 + f * (h - 14);
    g.strokeStyle = '#6f9a3a';
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(w / 2, 0);
    g.lineTo(w / 2, y(1));
    g.stroke();
    for (let i = 0; i < 46; i++) {
      const f = 0.05 + 0.95 * (i / 45),
        x = w / 2 + rnd(-1, 1) * 44 * (1 - f * 0.82),
        at = y(f) + rnd(0, 6);
      g.strokeStyle = '#84a848';
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(w / 2, y(f) - 6);
      g.lineTo(x, at);
      g.stroke();
      if (f > 0.68) {
        g.fillStyle = f > 0.86 ? '#b9d08a' : '#eef0d0';
        g.beginPath();
        g.arc(x, at, 5.4 - 4 * (f - 0.68) * 2, 0, 7);
        g.fill();
        continue;
      }
      const spin = rnd(6.28);
      for (let k = 0; k < 5; k++) {
        const a = spin + k * 1.2566,
          shade = 205 + rnd(50);
        g.fillStyle = `rgb(${shade},${shade},${shade})`;
        g.beginPath();
        g.ellipse(x + Math.cos(a) * 5.4, at + Math.sin(a) * 4.6, 5.8, 3.6, a, 0, 7);
        g.fill();
      }
    }
  }));

/** flowers that swing from their stalks with the wind. No `flowers`: chains seen from across a street */
export function racemes(stage: Stage, key: Zone, list: Placed[], flowers = 0) {
  const mat = toon(0xffffff, {
      ...(flowers ? {vertexColors: true, surface: 'fabric' as const} : {map: chainTex(), alphaTest: 0.4}),
      side: THREE.DoubleSide,
    }) as unknown as THREE.MeshStandardNodeMaterial,
    way = {value: new THREE.Vector3()},
    time = uniform(0),
    push = uniform(way.value),
    dusk = uniform(0);
  const high = positionWorld.y,
    swing = sin(time.mul(swayRate(1.2)).add(positionWorld.x.mul(1.7)).add(positionWorld.z.mul(0.9)))
      .mul(0.8)
      .add(1);
  mat.positionNode = positionLocal.add(push.mul(positionGeometry.y.negate()).mul(swing));
  /* by day the sun comes through the petals, and with some blue taken away the film look leaves them the yellow they
     are. After dark the street lamps below light them warm, fading up into the crown */
  mat.emissiveNode = mix(
    vec3(0.2, 0.118, -0.3),
    vec3(0.6, 0.27, 0.02).mul(
      smoothstep(GY + 9, GY + 24, high)
        .mul(-0.6)
        .add(1.05),
    ),
    dusk,
  );
  /* each part shines in its own tint: the stalks stay green */
  if (flowers) mat.emissiveNode = (mat.emissiveNode as ReturnType<typeof vec3>).mul(attribute('color', 'vec3'));
  let shape: THREE.BufferGeometry;
  if (flowers) shape = racemeShape(flowers);
  else {
    const cards = [0, 1.05, 2.1].map(a => new THREE.PlaneGeometry(0.42, 1).translate(0, -0.5, 0).rotateY(a));
    shape = merge(cards);
  }
  many(stage, key, shape, mat, list);
  stage.tick(t => {
    dusk.value = stage.sky.lit;
    if (stage.calm) return;
    time.value = t;
    way.value.set(wind.x, 0, wind.z).multiplyScalar(0.03 + 0.22 * wind.strength);
  });
}

/** the twigs a few bunches hang from, each with a young leaf: four pairs of oval leaflets on one stalk */
export function sprays(stage: Stage, key: Zone, at: THREE.Vector3[]) {
  const list: Placed[] = [],
    rnd = makeRandom(52),
    shape = new THREE.CircleGeometry(1, 8).scale(0.055, 0.027, 1).translate(0.055, 0, 0),
    q = shape.attributes.position;
  for (let i = 0; i < q.count; i++) q.setZ(i, Math.abs(q.getY(i)) * 0.5 - q.getX(i) * q.getX(i) * 1.6);
  shape.computeVertexNormals();
  at.forEach((p, i) => {
    if (i % 2) return;
    const turn = rnd(6.28),
      droop = rnd(-0.75, -0.3);
    for (let k = 0; k < 4; k++)
      for (const s of [-1, 1])
        list.push({
          at: new THREE.Matrix4()
            .compose(
              p.clone().add(v(0, 0.02, 0)),
              new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.2, 0, 0)),
              v(1, 1, 1),
            )
            .premultiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z))
            .multiply(new THREE.Matrix4().makeTranslation(0.05 + k * 0.06, s * 0.006, 0))
            .multiply(new THREE.Matrix4().makeRotationZ(s * 1.0))
            .premultiply(new THREE.Matrix4().makeRotationZ(droop))
            .premultiply(new THREE.Matrix4().makeRotationY(turn))
            .premultiply(new THREE.Matrix4().makeTranslation(p.x, p.y, p.z)),
          color: [0x2c5a1c, 0x3a6c22, 0x244c18][(i + k) % 3],
        });
  });
  many(stage, key, shape, toon(0xffffff, {side: THREE.DoubleSide}), list);
}

export interface Tree {
  x: number;
  z: number;
  /** units, ground to crown */ high: number;
}

/** plants the trees: all their flowers, leaves and fallen petals are one drawing call each */
export function konnas(stage: Stage, trees: Tree[]) {
  const rnd = makeRandom(814),
    flowers: Placed[] = [],
    leaves: Placed[] = [],
    fallen: Placed[] = [];
  const bunches = stage.mobile ? 110 : 200;
  for (const {x, z, high} of trees) {
    const fork = v(x - Math.sign(x) * 0.5, GY + high * 0.4, z + rnd(-0.6, 0.6)),
      mid = GY + high * 0.72,
      rx = 3.2,
      ry = high * 0.25,
      rz = 4.6;
    stage.add('city', rod(v(x, GY, z), fork, 0.34, BARK, 7));
    /* limbs out to the crown, each forking once */
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + rnd(0.5),
        up = i / 7,
        end = v(x + Math.cos(a) * rx * 0.7, mid + ry * (up - 0.25), z + Math.sin(a) * rz * 0.75),
        half = fork.clone().lerp(end, 0.5);
      half.y += 1.2;
      stage.add('city', rod(fork, half, 0.18, BARK, 5));
      stage.add('city', rod(half, end, 0.1, BARK, 4));
      stage.add('city', rod(half, end.clone().add(v(rnd(-1.5, 1.5), rnd(1, 2), rnd(-2, 2))), 0.07, BARK, 4));
    }
    /* a raceme hangs from the outside of the crown more often than from its heart */
    for (let i = 0; i < bunches; i++) {
      const a = rnd(6.28),
        h = rnd(-0.75, 1),
        out = Math.sqrt(rnd(0.3, 1)) * Math.sqrt(1 - h * h * 0.8),
        top = v(x + Math.cos(a) * rx * out, mid + h * ry, z + Math.sin(a) * rz * out),
        long = rnd(1, 2);
      /* bigger than life by a little, so a chain still reads across the street */
      flowers.push({at: place(top, 0, rnd(6.28), 0, long), color: YELLOWS[(rnd(3) | 0) % 3]});
      if (i % 2 === 0)
        leaves.push({
          at: place(
            top.clone().add(v(rnd(-0.4, 0.4), rnd(0, 0.5), rnd(-0.4, 0.4))),
            rnd(-1, 1),
            rnd(6.28),
            rnd(-0.6, 0.6),
          ),
          color: LEAVES[(rnd(3) | 0) % 3],
        });
    }
    for (let i = 0; i < (stage.mobile ? 50 : 100); i++) {
      const a = rnd(6.28),
        r = Math.sqrt(rnd()) * 5.5,
        px = x + Math.cos(a) * r * 0.7;
      if (Math.abs(px) > 13.6) continue;
      fallen.push({
        at: place(v(px, GY + 0.04 + rnd(0.02), z + Math.sin(a) * r), -Math.PI / 2, 0, rnd(6.28), rnd(0.8, 1.3)),
        color: YELLOWS[(rnd(3) | 0) % 3],
      });
    }
  }
  racemes(stage, 'city', flowers);
  /* a compound leaf, seen as one long leaflet */
  const leaf = new THREE.CircleGeometry(0.42, 5).scale(1, 0.4, 1);
  many(stage, 'city', leaf, toon(0xffffff, {side: THREE.DoubleSide}), leaves);
  many(
    stage,
    'city',
    new THREE.PlaneGeometry(0.28, 0.28),
    toon(0xffffff, {map: flowerTex(), alphaTest: 0.45, side: THREE.DoubleSide}),
    fallen,
  );
}
