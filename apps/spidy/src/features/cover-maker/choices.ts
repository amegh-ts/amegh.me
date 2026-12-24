/* everything a visitor has picked for a cover, except the words */
import {ACTS, PLACES, PRINTS, TINTS, TITLES} from './looks';
import {RIVALS} from './rivals';
import {EXTRAS} from './stickers';
import {SOUNDS} from './stickers/sounds';

export interface Choices {
  /** each a place in its own list */ act: number;
  place: number;
  rival: number;
  sound: number;
  print: number;
  title: number;
  tint: number;
  size: number;
  /** names of the stickers that are on */ extras: readonly string[];
}
export const FIRST: Choices = {
  act: 0,
  place: 0,
  rival: 0,
  sound: 0,
  print: 0,
  title: 0,
  tint: 0,
  size: 0,
  extras: ['Webbed title', 'Corner webs'],
};

const any = (n: number) => Math.floor(Math.random() * n),
  other = (n: number, not: number) => (not + 1 + any(n - 1)) % n,
  chance = (p: number) => Math.random() < p;

/** a new cover out of the hat; the size stays as it is. `flat`: no 3D here, so no other pose and no villain */
export const shuffled = (c: Choices, flat: boolean): Choices => ({
  ...c,
  act: flat ? c.act : other(ACTS.length, c.act),
  place: other(PLACES.length, c.place),
  rival: flat || chance(0.3) ? 0 : 1 + other(RIVALS.length - 1, c.rival - 1),
  sound: chance(0.55) ? 0 : 1 + any(SOUNDS.length - 1),
  print: chance(0.6) ? 0 : 1 + any(PRINTS.length - 1),
  title: any(TITLES.length),
  tint: any(TINTS.length),
  /* the bombs belong to the goblin; a full sheet needs no more than three things on it */
  extras: EXTRAS.map(e => e.name)
    .filter(n => n !== 'Webbed title' && n !== 'Pumpkin bombs')
    .sort(() => Math.random() - 0.5)
    .slice(0, 1 + any(3))
    .concat(chance(0.7) ? ['Webbed title'] : []),
});
