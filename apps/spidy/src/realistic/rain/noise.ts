/* one tiling noise picture made at load: cheaper than working the noise out per pixel, and mipmapped, so far ground does
   not sparkle. r: broad low spots, g: fine grain, b: thin crack lines, a: middle patches */
import * as THREE from 'three/webgpu';

const SIZE = 256;

function lattice(seed: number, cells: number) {
  const v = new Float32Array(cells * cells);
  let s = seed;
  for (let i = 0; i < v.length; i++) {
    s = (s * 48271) % 2147483647;
    v[i] = s / 2147483647;
  }
  return (u: number, w: number) => {
    const x = u * cells,
      y = w * cells,
      xi = Math.floor(x),
      yi = Math.floor(y),
      fx = x - xi,
      fy = y - yi,
      sx = fx * fx * (3 - 2 * fx),
      sy = fy * fy * (3 - 2 * fy),
      at = (a: number, b: number) => v[(b % cells) * cells + (a % cells)]!,
      top = at(xi, yi) + (at(xi + 1, yi) - at(xi, yi)) * sx,
      bot = at(xi, yi + 1) + (at(xi + 1, yi + 1) - at(xi, yi + 1)) * sx;
    return top + (bot - top) * sy;
  };
}

function build() {
  const low = [lattice(11, 5), lattice(23, 11), lattice(37, 23), lattice(41, 53), lattice(43, 101)],
    fine = [lattice(53, 64), lattice(59, 128)],
    crack = [lattice(67, 9), lattice(71, 27)],
    mid = [lattice(73, 8), lattice(79, 17), lattice(83, 37)],
    data = new Uint8Array(SIZE * SIZE * 4),
    byte = (v: number) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const u = x / SIZE,
        v = y / SIZE,
        i = (y * SIZE + x) * 4,
        l =
          low[0]!(u, v) * 0.45 +
          low[1]!(u, v) * 0.27 +
          low[2]!(u, v) * 0.16 +
          low[3]!(u, v) * 0.08 +
          low[4]!(u, v) * 0.04,
        c = Math.abs(crack[0]!(u, v) * 0.7 + crack[1]!(u, v) * 0.3 - 0.5);
      data[i] = byte((l - 0.5) * 1.55 + 0.5);
      data[i + 1] = byte(fine[0]!(u, v) * 0.6 + fine[1]!(u, v) * 0.4);
      data[i + 2] = byte(1 - c / 0.025);
      data[i + 3] = byte(mid[0]!(u, v) * 0.55 + mid[1]!(u, v) * 0.3 + mid[2]!(u, v) * 0.15);
    }
  const t = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

export const NOISE = build();
