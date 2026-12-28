import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {gzipSync} from 'node:zlib';
import {describe, expect, it} from 'vitest';
import {unpack} from './heroFiles';

const asset = (name: string) => new Uint8Array(readFileSync(new URL(`../../assets/${name}`, import.meta.url)));
const sum = (bytes: ArrayBuffer | Uint8Array) => createHash('sha256').update(new Uint8Array(bytes)).digest('hex');

describe('hero.bin', () => {
  it('unpacks to the very same bytes', async () => {
    const file = asset('hero.bin'),
      packed = new Uint8Array(gzipSync(file, {level: 9}));
    expect(packed.length).toBeLessThan(file.length * 0.65);
    expect(sum(await unpack(packed.buffer))).toBe(sum(file));
  });

  it('is left alone when a server has unpacked it already', async () => {
    const file = new Uint8Array(asset('hero.bin'));
    expect(sum(await unpack(file.buffer))).toBe(sum(asset('hero.bin')));
  });
});

/* a phone picture is made from the full one. When a full one changes, make its small copy again (hero-build/README.md),
   then put the new sum here */
it.each([
  ['hero.webp', '82df0ecabf592b2f4f7dd858dbf47c08fc96bd3bc6bafcc06c99bb3afeb8abd7'],
  ['wrap.webp', '07818cdf4d1408a6a64c426acdb6567ee498a85815874135821e10f298f11d08'],
  ['mask.webp', '3d0dc73c72a08d6f483e262c2277a7094bf773b25d9e60bef1a97e52789113c0'],
  ['hair.webp', '24afec785431c983bbc668552f249a12002a81432efb7508e78cca4488204a06'],
  ['hero-relief.webp', 'b6f1fbfbafc5cc854bfb56216080f437c2872d1bdbe19d0555e1923c65c3fb7f'],
  ['wrap-relief.webp', 'a3c3f0bf0a6905def029d18c77454275011aff1311c6ca8fdc5f903e323398c1'],
])('%s still matches its phone copy', (name, made) => expect(sum(asset(name))).toBe(made));
