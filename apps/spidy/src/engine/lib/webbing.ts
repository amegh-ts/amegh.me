/* shot web as it sits on a thing: threads with ink round them, drawn once and laid over a curved patch */
import * as THREE from 'three';
import {canvasTex} from './canvas';
import {flat} from './materials';
import {makeRandom} from './random';

const INK = '#15101c',
  SILK = '#fffaf2';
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
      g.lineWidth = width + more;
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

/** thread wound round and round something: silk all over, with the turns drawn in ink */
export const woundTex = (seed = 5) =>
  canvasTex(512, 256, (g, w, h) => {
    const rnd = makeRandom(seed);
    g.fillStyle = '#cfc8dc';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 15; i++) {
      const path = new Path2D(),
        y = rnd(-0.1, 1.1) * h,
        lean = rnd(-0.55, 0.55) * h;
      path.moveTo(-20, y);
      path.bezierCurveTo(w * 0.3, y + lean, w * 0.7, y - lean, w + 20, y);
      strokes(g, [{path, width: rnd(18, 30)}], 7);
    }
  });

/** a splat bent round something upright, like a face: `round` is how far it stands off the middle */
export function splat(round: number, wide: number, tall: number, seed?: number) {
  const arc = wide / round;
  return new THREE.Mesh(
    new THREE.CylinderGeometry(round, round, tall, 24, 1, true, -arc / 2, arc),
    flat(0xffffff, {map: splatTex(seed), transparent: true, alphaTest: 0.35, side: THREE.DoubleSide}),
  );
}
