/* the hero's files, each asked for once: main.tsx starts them before the city's code has arrived, and the loader in
   hero/suit.ts takes them from here. No three.js in this file, it travels in the first chunk */
import tight from '@/assets/hero.bin?packed';
import packed from '@/assets/hero.bin?gz';
import plain from '@/assets/hero.bin?url';
import strands from '@/assets/hair.webp?url';
import strandsSmall from '@/assets/hair-1k.webp?url';
import skin from '@/assets/hero.webp?url';
import skinSmall from '@/assets/hero-1k.webp?url';
import face from '@/assets/mask.webp?url';
import faceSmall from '@/assets/mask-1k.webp?url';
import skinRelief from '@/assets/hero-relief.webp?url';
import skinReliefSmall from '@/assets/hero-relief-1k.webp?url';
import faceRelief from '@/assets/mask-relief.webp?url';
import clothRelief from '@/assets/wrap-relief.webp?url';
import clothReliefSmall from '@/assets/wrap-relief-1k.webp?url';
import cloth from '@/assets/wrap.webp?url';
import clothSmall from '@/assets/wrap-1k.webp?url';
import {unpack as inFull} from './heroPack';

/** skin, cloth, mask, the relief and gold thread of each, and the strands of his hair. The small ones are for phones, and are made from the full ones (see CONTRIBUTING.md) */
export const PICTURES = {
  full: [skin, cloth, face, skinRelief, clothRelief, faceRelief, strands],
  small: [skinSmall, clothSmall, faceSmall, skinReliefSmall, clothReliefSmall, faceRelief, strandsSmall],
};

const asked = new Map<string, Promise<unknown>>();
/** the same request for everybody who wants it; a failed one is forgotten, so it can be tried again */
function once<T>(key: string, make: () => Promise<T>): Promise<T> {
  let made = asked.get(key) as Promise<T> | undefined;
  if (!made) {
    asked.set(key, (made = make()));
    made.catch(() => asked.delete(key));
  }
  return made;
}

async function get(url: string) {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(url + ' ' + answer.status);
  return answer;
}

/** gzip bytes back to the file they were made from. A server that has already decoded them sends no gzip mark */
export async function unpack(bytes: ArrayBuffer): Promise<ArrayBuffer> {
  const [a, b] = new Uint8Array(bytes, 0, 2);
  if (a !== 0x1f || b !== 0x8b) return bytes;
  return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

const bytes = async (url: string) => (await get(url)).arrayBuffer();

/** hero.bin: packed where the browser can unpack it, else (or if that goes wrong) as it is. `small`: a phone's comes
    in the order that packs best, the same body in two fifths less */
export const heroData = (small = false) =>
  once('data', () =>
    typeof DecompressionStream === 'function'
      ? (small ? bytes(tight).then(unpack).then(inFull) : bytes(packed).then(unpack)).catch(() => bytes(plain))
      : bytes(plain),
  );

const element = (url: string) =>
  new Promise<HTMLImageElement>((done, fail) => {
    const image = new Image();
    image.onload = () => done(image);
    image.onerror = () => fail(new Error(url));
    image.src = url;
  });

/** decoded off the main thread, as it is: no colour conversion, no premultiplying, rows from the top */
export const heroPicture = (url: string) =>
  once<ImageBitmap | HTMLImageElement>(url, () =>
    typeof createImageBitmap === 'function'
      ? get(url)
          .then(answer => answer.blob())
          .then(blob => createImageBitmap(blob, {premultiplyAlpha: 'none', colorSpaceConversion: 'none'}))
          .catch(() => element(url))
      : element(url),
  );

/** starts everything the city will ask for */
export function preloadHero(small: boolean) {
  const ignore = () => {};
  heroData(small).catch(ignore);
  for (const url of PICTURES[small ? 'small' : 'full']) heroPicture(url).catch(ignore);
}

let full = false,
  sharpen: () => Promise<void> = () => Promise.resolve();
/** the loader says how its small pictures are swapped for the full ones */
export const onFullHero = (swap: () => Promise<void>) => (sharpen = swap);
export const wantsFullHero = () => full;
/** for whoever prints a large picture of the city: from now on he wears the full-size pictures */
export function fullHero() {
  full = true;
  return sharpen();
}
