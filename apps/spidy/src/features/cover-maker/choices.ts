/* everything a visitor has picked for a cover, except the words */
import {MEETS} from './arrange';
import {ACTS, PRINTS, TITLES} from './looks';
import {placesFor, soundsFor} from './match';
import {RIVALS} from './rivals';
import {EXTRAS} from './stickers';

export interface Choices {
  /** each a place in its own list */ act: number;
  place: number;
  rival: number;
  /** how the two stand together, in MEETS */ meet: number;
  /** who says the line, in VOICES */ voice: number;
  sound: number;
  print: number;
  title: number;
  /** null: the one that suits the picture */ tint: number | null;
  size: number;
  /** names of the stickers that are on */ extras: readonly string[];
  /** title printed until the visitor writes one */ called: string;
}
export const FIRST: Choices = {
  act: 0,
  place: 0,
  rival: 0,
  meet: 0,
  voice: 0,
  sound: 0,
  print: 0,
  title: 0,
  tint: null,
  size: 0,
  extras: ['Webbed title', 'Corner webs'],
  called: 'You',
};

/** what a shuffle leaves alone */
export const KEEPS = ['act', 'rival', 'place'] as const;
export type Keep = (typeof KEEPS)[number];

const any = (n: number) => Math.floor(Math.random() * n),
  other = (n: number, not: number) => (not + 1 + any(n - 1)) % n,
  chance = (p: number) => Math.random() < p,
  one = <T>(list: readonly T[]) => list[any(list.length)];
const BOMBS = 'Pumpkin bombs',
  isGoblin = (rival: number) => RIVALS[rival].who?.extras?.includes(BOMBS);

/** another cover that holds together: the villain brings his places, noises and colours. `flat`: no 3D here, so no
    other pose and no villain */
export const shuffled = (c: Choices, flat: boolean, keep: readonly Keep[] = []): Choices => {
  const act = flat || keep.includes('act') ? c.act : other(ACTS.length, c.act),
    rival = flat ? 0 : keep.includes('rival') ? c.rival : chance(0.2) ? 0 : 1 + other(RIVALS.length - 1, c.rival - 1),
    homes = placesFor(rival).filter(p => p !== c.place),
    sounds = soundsFor(rival, act),
    meet = other(MEETS.length, c.meet),
    panels = rival > 0 && MEETS[meet].id === 'panels',
    noisy = !panels && sounds.length > 0 && chance(0.5),
    /* a noise and a balloon together leave no picture */
    voice = noisy || flat || chance(0.4) ? 0 : 1 + any(rival ? 2 : 1);
  return {
    ...c,
    act,
    rival,
    place: keep.includes('place') || !homes.length ? c.place : one(homes),
    meet,
    voice,
    sound: noisy ? one(sounds) : 0,
    print: chance(0.65) ? 0 : 1 + any(PRINTS.length - 1),
    title: any(TITLES.length),
    tint: null,
    extras: EXTRAS.map(e => e.name)
      .filter(
        n =>
          n !== 'Webbed title' &&
          (n !== BOMBS || isGoblin(rival)) &&
          (n !== 'Spider light' || !rival) &&
          (n !== 'Price burst' || !panels),
      )
      .sort(() => Math.random() - 0.5)
      .slice(0, 1 + any(2))
      .concat(chance(0.7) ? ['Webbed title'] : []),
    called: 'You',
  };
};
