/* the scanned surfaces of walls, streets and roofs, asked for once: main.tsx starts them beside the hero's files. They
   are made by texture-build/pack.py: strips of layers, one under another. No three.js in this file */
import aux from '@/assets/walls/aux.webp?url';
import auxSmall from '@/assets/walls/aux-small.webp?url';
import colour from '@/assets/walls/colour.webp?url';
import colourSmall from '@/assets/walls/colour-small.webp?url';
import meta from '@/assets/walls/maps.json';
import normal from '@/assets/walls/normal.webp?url';
import normalSmall from '@/assets/walls/normal-small.webp?url';
import {graphics} from '@/app/prefs';
import {smallHero} from '@/app/smallHero';
import {heroPicture} from './heroFiles';

export const LAYERS = meta.layers.length;
export const MEAN = meta.mean as [number, number, number][];

/** phones and the low level get maps half the size */
export const smallMaps = () => graphics() === 'low' || smallHero();
export const mapSize = () => (smallMaps() ? 512 : 1024);

export interface WallData {
  /** red, green, blue, height */ colour: Uint8Array;
  /** normal x, normal y, roughness, occlusion */ surface: Uint8Array;
}

async function pixels(url: string, width: number, height: number) {
  const picture = await heroPicture(url),
    canvas = Object.assign(document.createElement('canvas'), {width, height}),
    pen = canvas.getContext('2d', {willReadFrequently: true})!;
  pen.drawImage(picture, 0, 0, width, height);
  return pen.getImageData(0, 0, width, height).data;
}

async function load(): Promise<WallData> {
  const small = smallMaps(),
    size = mapSize(),
    urls = small ? [colourSmall, normalSmall, auxSmall] : [colour, normal, aux];
  const [c, n, a] = await Promise.all(urls.map(url => pixels(url, size, size * LAYERS)));
  const own = new Uint8Array(c!.buffer),
    surface = new Uint8Array(n!.buffer);
  for (let i = 0; i < own.length; i += 4) {
    own[i + 3] = a![i + 1]!;
    surface[i + 3] = a![i]!;
  }
  return {colour: own, surface};
}

let asked: Promise<WallData> | undefined;
export function wallData() {
  if (!asked) {
    asked = load();
    asked.catch(() => (asked = undefined));
  }
  return asked;
}
