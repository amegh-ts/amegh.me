/* the original's shapes, but a far copy also gives up the rounding and the many sides of its parts: from where it is
   seen a rounded box is a box, and a tube of seven sides is round */
import * as THREE from 'three/webgpu';
import {lean as original} from '@/engine/core/farShape.base';

export {billboard, cut, facing, fill, ribbons, set} from '@/engine/core/farShape.base';

type Sizes = Record<string, number | boolean>;

const simpler: Record<string, (p: Sizes) => THREE.BufferGeometry | null> = {
  RoundedBoxGeometry: p => new THREE.BoxGeometry(+p.width!, +p.height!, +p.depth!),
  BoxGeometry: p =>
    +p.widthSegments! * +p.heightSegments! > 1 ? new THREE.BoxGeometry(+p.width!, +p.height!, +p.depth!) : null,
  SphereGeometry: p =>
    +p.widthSegments! > 8 && +p.phiLength! > 6 && +p.thetaLength! > 3
      ? new THREE.SphereGeometry(+p.radius!, 8, 5)
      : null,
  CylinderGeometry: p =>
    +p.radialSegments! > 7 && +p.thetaLength! > 6
      ? new THREE.CylinderGeometry(+p.radiusTop!, +p.radiusBottom!, +p.height!, 7, 1, !!p.openEnded)
      : null,
  TorusGeometry: p => (+p.tubularSegments! > 12 ? new THREE.TorusGeometry(+p.radius!, +p.tube!, 4, 12, +p.arc!) : null),
  CapsuleGeometry: p => (+p.radialSegments! > 6 ? new THREE.CapsuleGeometry(+p.radius!, +p.height!, 2, 6) : null),
};

const made = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

export function lean(geo: THREE.BufferGeometry, small: () => boolean): THREE.BufferGeometry {
  const known = made.get(geo);
  if (known) return known;
  const {parameters} = geo as THREE.BufferGeometry & {parameters?: Sizes};
  const plain = parameters && !geo.attributes.color ? simpler[geo.type]?.(parameters) : null;
  if (!plain) return original(geo, small);
  geo.computeBoundingBox();
  plain.computeBoundingBox();
  const a = geo.boundingBox!,
    b = plain.boundingBox!;
  /* one that was turned or moved after it was made is not what its sizes say */
  if (a.min.distanceTo(b.min) > 0.05 || a.max.distanceTo(b.max) > 0.05) return original(geo, small);
  made.set(geo, plain);
  return plain;
}

/** points that fall in one small cube and look alike become one, and the triangles that close up are left out: detail
    under two pixels goes, the outline stays */
export function thin(geo: THREE.BufferGeometry, cell: number) {
  const index = geo.index!,
    {position, normal, color} = geo.attributes as Record<string, THREE.BufferAttribute>;
  if (index.count < 120) return geo;
  /* a table of its own, by nine whole numbers: keys made as text cost most of the time a far copy took */
  const count = position!.count,
    size = 1 << Math.ceil(Math.log2(count * 2)),
    slots = new Int32Array(size).fill(-1),
    keys = new Int32Array(count * 9),
    key = new Int32Array(9),
    to = new Uint32Array(count),
    kept: number[] = [];
  for (let i = 0; i < count; i++) {
    key[0] = Math.round(position!.getX(i) / cell);
    key[1] = Math.round(position!.getY(i) / cell);
    key[2] = Math.round(position!.getZ(i) / cell);
    /* faces that look different ways keep their own points, or a box would be lit as a ball */
    key[3] = Math.round(normal!.getX(i));
    key[4] = Math.round(normal!.getY(i));
    key[5] = Math.round(normal!.getZ(i));
    key[6] = Math.round(color!.getX(i) * 12);
    key[7] = Math.round(color!.getY(i) * 12);
    let h = 0;
    for (let k = 0; k < 8; k++) h = Math.imul(h ^ key[k]!, 0x9e3779b1) ^ (h >>> 15);
    let at = (h >>> 0) & (size - 1);
    for (;;) {
      const n = slots[at]!;
      if (n < 0) {
        slots[at] = kept.length;
        keys.set(key, kept.length * 9);
        to[i] = kept.length;
        kept.push(i);
        break;
      }
      let k = 0;
      while (k < 8 && keys[n * 9 + k] === key[k]) k++;
      if (k === 8) {
        to[i] = n;
        break;
      }
      at = (at + 1) & (size - 1);
    }
  }
  const out: number[] = [];
  for (let t = 0; t < index.count; t += 3) {
    const a = to[index.getX(t)]!,
      b = to[index.getX(t + 1)]!,
      c = to[index.getX(t + 2)]!;
    if (a !== b && b !== c && c !== a) out.push(a, b, c);
  }
  if (out.length > index.count * 0.85) return geo;
  const small = new THREE.BufferGeometry();
  for (const [name, a] of Object.entries(geo.attributes) as [string, THREE.BufferAttribute][]) {
    const data = new Float32Array(kept.length * a.itemSize);
    kept.forEach((i, n) => {
      for (let k = 0; k < a.itemSize; k++) data[n * a.itemSize + k] = a.getComponent(i, k);
    });
    small.setAttribute(name, new THREE.BufferAttribute(data, a.itemSize));
  }
  small.setIndex(out);
  geo.dispose();
  return small;
}
