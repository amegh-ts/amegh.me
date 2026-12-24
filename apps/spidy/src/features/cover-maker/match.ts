/* what goes with what: colours of the title, noises, places and words that suit the pose and the villain */
import {ACTS, PLACES, TINTS} from './looks';
import {RIVALS} from './rivals';
import {SOUNDS} from './stickers/sounds';

const tint = (name: string) => TINTS.findIndex(t => t.name === name),
  sound = (name: string) => SOUNDS.findIndex(s => s?.name === name),
  place = (name: string) => PLACES.findIndex(p => p.name === name);

/** title colours that stand off the picture, best first. A villain's light covers the sky, so he decides before the place */
export const tintsFor = (rival: number, at: number): number[] =>
  (RIVALS[rival].who?.tints ?? PLACES[at].tints).map(tint);

/** noises this pose or this villain would make; empty for the quiet ones */
export const soundsFor = (rival: number, act: number): number[] =>
  [...new Set([...(RIVALS[rival].who?.noises ?? []), ...(ACTS[act].noises ?? [])])].map(sound);

/** places the villain would pick himself; alone the hero goes anywhere */
export const placesFor = (rival: number): number[] => RIVALS[rival].who?.homes.map(place) ?? PLACES.map((_, i) => i);

export const VOICES = ['Caption', 'Hero', 'Villain'] as const;
/** nobody behind him means nobody to answer */
export const voiceOf = (voice: number, rival: number) => (voice === 2 && !RIVALS[rival].who ? 0 : voice);
/** printed when the visitor writes no line of their own */
export const lineFor = (voice: number, rival: number, act: number): string =>
  RIVALS[rival].who?.lines[voiceOf(voice, rival)] ?? ACTS[act].line;
