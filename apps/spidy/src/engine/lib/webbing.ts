/* shot web as it sits on a thing: threads with ink round them, drawn once and laid over a curved patch */
import * as THREE from 'three/webgpu';
import {canvasTex} from '@/engine/lib/canvas';
import {makeRandom} from '@/engine/lib/random';

const INK = 'rgba(30,26,40,0.35)',
  SILK = 'rgba(236,240,246,0.82)';
type Line = {path: Path2D; width: number};

/** every thread gets its ink first, then all the silk goes on top, so crossings stay clean */
function strokes(g: CanvasRenderingContext2D, lines: Line[], edge: number) {
  g.lineCap = g.lineJoin = 'round';
  for (const [color, more] of [
    [INK, edge],
    [SILK, 0],
  ] as const) {
    g.strokeStyle = color;
    for (const {path, width} of lines) {
      /* finer than the drawn comic web */
      g.lineWidth = width * 0.55 + more * 0.35;
      g.stroke(path);
    }
  }
}

/** a web that burst open on something: thick spokes that grip the edges, rings that sag between them */
export const splatTex = (seed = 3) =>
  canvasTex(768, 480, (g, w, h) => {
    const rnd = makeRandom(seed),
      count = 13,
      rings = [0.27, 0.48, 0.7],
      spokes = Array.from({length: count}, (_, i) => ({
        a: ((i + rnd(-0.36, 0.36)) / count) * Math.PI * 2,
        long: rnd(0.7, 1),
      })),
      at = (i: number, k: number) => {
        const {a, long} = spokes[i % count];
        return [w / 2 + Math.cos(a) * long * k * (w / 2 - 26), h / 2 + Math.sin(a) * long * k * (h / 2 - 26)] as const;
      },
      lines: Line[] = [];
    for (const k of rings) {
      const path = new Path2D();
      path.moveTo(...at(0, k));
      for (let i = 0; i < count; i++) {
        const [x, y] = at(i, k),
          [u, v] = at(i + 1, k),
          sag = 0.74;
        path.quadraticCurveTo(w / 2 + ((x + u) / 2 - w / 2) * sag, h / 2 + ((y + v) / 2 - h / 2) * sag, u, v);
      }
      lines.push({path, width: 11});
    }
    spokes.forEach((_, i) => {
      /* thick where it hit, thin where it holds on */
      for (const [from, to, width] of [
        [0, 1, 11],
        [0, 0.62, 16],
        [0, 0.24, 22],
      ]) {
        const path = new Path2D();
        path.moveTo(...at(i, from));
        path.lineTo(...at(i, to));
        lines.push({path, width});
      }
    });
    strokes(g, lines, 13);
  });

/** thread wound round and round something: many fine turns, lit along their crests */
export const woundTex = (seed = 5) =>
  canvasTex(512, 256, (g, w, h) => {
    const rnd = makeRandom(seed);
    g.fillStyle = '#8b8d9b';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 150; i++) {
      const y = rnd(-0.15, 1.15) * h,
        lean = rnd(-0.45, 0.45) * h,
        wide = rnd(2, 6);
      for (const [color, width, up] of [
        ['rgba(40,40,56,0.45)', wide + 2.5, 1.5],
        ['#cfd3dc', wide, 0],
        ['rgba(255,255,255,0.8)', wide * 0.3, -wide * 0.2],
      ] as const) {
        g.strokeStyle = color;
        g.lineWidth = width;
        g.beginPath();
        g.moveTo(-20, y + up);
        g.bezierCurveTo(w * 0.3, y + lean + up, w * 0.7, y - lean + up, w + 20, y + up);
        g.stroke();
      }
    }
  });

/* plain silk for webs that are part of a model: real thin geometry, so that it can be welded and shadowed like the rest */
const silk = new THREE.MeshStandardNodeMaterial({
  color: 0xd5dae3,
  emissive: 0x23262f,
  roughness: 0.35,
  side: THREE.DoubleSide,
});

/** strands of three sides each, along the given ways, thinning toward their ends */
function strands(ways: THREE.Vector3[][], radius: number) {
  const at: number[] = [],
    normal: number[] = [],
    uv: number[] = [],
    index: number[] = [],
    a = new THREE.Vector3(),
    b = new THREE.Vector3(),
    t = new THREE.Vector3(),
    n = new THREE.Vector3();
  for (const way of ways) {
    const start = at.length / 3;
    way.forEach((p, i) => {
      t.subVectors(way[Math.min(way.length - 1, i + 1)]!, way[Math.max(0, i - 1)]!).normalize();
      a.crossVectors(t, n.set(p.x, 0, p.z).normalize()).normalize();
      b.crossVectors(t, a);
      const r = radius * (1.2 - 0.6 * (i / (way.length - 1)));
      for (let k = 0; k < 3; k++) {
        const q = (k / 3) * Math.PI * 2;
        n.copy(a).multiplyScalar(Math.cos(q)).addScaledVector(b, Math.sin(q));
        normal.push(n.x, n.y, n.z);
        at.push(p.x + n.x * r, p.y + n.y * r, p.z + n.z * r);
        uv.push(k / 3, i / way.length);
      }
      if (i)
        for (let k = 0; k < 3; k++) {
          const u = start + (i - 1) * 3 + k,
            v = start + (i - 1) * 3 + ((k + 1) % 3);
          index.push(u, v, u + 3, v, v + 3, u + 3);
        }
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** a splat bent round something upright, like a face: `round` is how far it stands off the middle */
export function splat(round: number, wide: number, tall: number, seed = 3) {
  const rnd = makeRandom(seed),
    arms = 11,
    ends = Array.from({length: arms}, (_, i) => {
      const a = ((i + rnd(-0.4, 0.4)) / arms) * Math.PI * 2,
        long = rnd(0.6, 1);
      return [Math.cos(a) * long * (wide / 2), Math.sin(a) * long * (tall / 2)] as const;
    }),
    /* flat (across, up) on to the cylinder */
    on = (x: number, y: number, out = 0) =>
      new THREE.Vector3(Math.sin(x / round) * (round + out), y, Math.cos(x / round) * (round + out)),
    line = (x0: number, y0: number, x1: number, y1: number, sag: number, out: number) =>
      Array.from({length: 9}, (_, k) => {
        const f = k / 8,
          b = 4 * f * (1 - f);
        return on(x0 + (x1 - x0) * f, y0 + (y1 - y0) * f - sag * b, out * b);
      }),
    ways = ends.map(([x, y]) => line(0, 0, x, y, tall * 0.03, 0.012));
  for (let i = 0; i < arms; i++)
    for (const at of [0.3, 0.62]) {
      if (rnd(0, 1) < 0.25) continue;
      const [x, y] = ends[i]!,
        [u, v] = ends[(i + 1) % arms]!,
        k = at + rnd(-0.08, 0.08);
      ways.push(line(x * k, y * k, u * k, v * k, tall * 0.035, 0));
    }
  for (let i = 0; i < 9; i++) {
    const a = rnd(0, 7),
      r = wide * rnd(0.05, 0.14);
    ways.push(line(Math.cos(a) * r, Math.sin(a) * r, -Math.cos(a + rnd(-1, 1)) * r, -Math.sin(a) * r, 0.01, 0.02));
  }
  return new THREE.Mesh(strands(ways, Math.min(wide, tall) * 0.017), silk);
}
