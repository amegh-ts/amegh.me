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

/* a phone picture is made from the full one. When a full one changes, make its small copy again (CONTRIBUTING.md),
   then put the new sum here */
it.each([
  ['hero.webp', '80f6feb31e96308ba940f1ab3597e9585f84a6805f0046dc7114c9de18df3da2'],
  ['wrap.webp', 'b52996d817fb783c14564a04b793a33587cba7e75de9937fd62a7f1a75c18703'],
  ['mask.webp', 'a80d40c8160a5be1d9ee2e978eb149787b5d2bc4b72a609008fe1d79ae514270'],
])('%s still matches its phone copy', (name, made) => expect(sum(asset(name))).toBe(made));
