import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {expect, it} from 'vitest';
import {pack, unpack} from './heroPack';

const read = readFileSync(new URL('../../assets/hero.bin', import.meta.url)),
  file = new Uint8Array(read),
  /* handed over as the build does */
  packed = pack(read);

/** every triangle by what its corners are, whatever their order in the file, and how his skin moves at each */
function body(data: ArrayBuffer) {
  const bytes = new Uint8Array(data),
    view = new DataView(data),
    base = 4 + view.getUint32(0, true),
    head = JSON.parse(new TextDecoder().decode(bytes.subarray(4, base))),
    text = new TextDecoder('latin1');
  return Object.values(head.parts as Record<string, Record<string, number> & {flesh?: Record<string, number>}>).map(
    q => {
      const moves = new Map<number, string>(),
        f = q.flesh;
      if (f)
        for (let i = 0; i < f.n!; i++) {
          let s = '';
          for (const from of [f.move!, f.turn!])
            for (let k = 0; k < 4; k++) {
              const at = base + from + (k * f.n! + i) * 3;
              s += text.decode(bytes.subarray(at, at + 3));
            }
          moves.set(view.getUint16(base + f.at! + i * 2, true), s);
        }
      const point = (v: number) =>
        [[q.p!, 6], [q.nr!, 4], [q.uv!, 4], [q.si!, 4], [q.sw!, 4], ...(q.f === undefined ? [] : [[q.f, 12]])]
          .map(([from, n]) => text.decode(bytes.subarray(base + from! + v * n!, base + from! + (v + 1) * n!)))
          .join('') + (moves.get(v) ?? '-');
      const points = Array.from({length: q.n!}, (_, v) => point(v));
      return Array.from({length: q.m! / 3}, (_, t) =>
        [0, 1, 2].map(c => points[view.getUint16(base + q.i! + (t * 3 + c) * 2, true)]).join('|'),
      ).sort();
    },
  );
}

it('gives back the very same body', () => {
  const was = body(file.slice().buffer),
    is = body(unpack(packed.slice().buffer));
  expect(is.length).toBe(was.length);
  is.forEach((part, i) => expect(part.length === was[i]!.length && part.every((t, k) => t === was[i]![k])).toBe(true));
});

it('leaves a file alone that is not packed', () => {
  const plain = file.slice().buffer;
  expect(unpack(plain)).toBe(plain);
});

it('is much smaller to fetch', () => {
  expect(gzipSync(packed, {level: 9}).length).toBeLessThan(gzipSync(file, {level: 9}).length * 0.68);
});
