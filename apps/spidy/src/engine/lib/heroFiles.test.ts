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
  ['hero.webp', 'de67808bf3b044f1fea76ce1b99a3868064bdb34d79945d2ef5837ba316adc9d'],
  ['wrap.webp', '92f39c5d2bd37bf6d76079663101d4c7b431012cb2dab20c5bc38f752f80833d'],
  ['mask.webp', '708c4a0ca79dce90c78c99ac408277aa65e00c25f6e613c066dd9e9314c9fda5'],
  ['hero-relief.webp', '8e50367541b91899a6f3e312f89ea3ae6cf3f1b7ae39e869952d383f1b02cbbc'],
  ['wrap-relief.webp', 'acd665be9d39088c7bc41e4a58af5e32e3723dbafd418f4c900588073ba5ced9'],
])('%s still matches its phone copy', (name, made) => expect(sum(asset(name))).toBe(made));
