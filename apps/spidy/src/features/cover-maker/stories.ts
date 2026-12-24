/* whole covers, ready to put a name on. New one: a line here, written with the names of the choices */
import {MEETS, type Meet} from './arrange';
import {FIRST, type Choices} from './choices';
import {ACTS, PLACES, PRINTS, TITLES} from './looks';
import {VOICES} from './match';
import {RIVALS} from './rivals';
import {SOUNDS} from './stickers/sounds';

interface Plot {
  name: string;
  act: string;
  place: string;
  rival?: string;
  meet?: Meet;
  voice?: (typeof VOICES)[number];
  sound?: string;
  print?: (typeof PRINTS)[number];
  title?: (typeof TITLES)[number];
  extras?: string[];
}
const PLOTS: Plot[] = [
  {name: 'Night shift', act: 'Swing', place: 'Night'},
  {name: 'Eight arms', act: 'Crouch', place: 'Dusk', rival: 'The doctor', meet: 'loom', voice: 'Hero'},
  {
    name: 'Trick or treat',
    act: 'Leap',
    place: 'Night',
    rival: 'The goblin',
    meet: 'face',
    sound: 'Krakoom!',
    title: 'Rise',
    extras: ['Pumpkin bombs'],
  },
  {
    name: 'Wrong suit',
    act: 'Landing',
    place: 'Night',
    rival: 'The black suit',
    meet: 'sky',
    voice: 'Villain',
    extras: ['Webbed title', 'Crawlers'],
  },
  {
    name: 'Blackout',
    act: 'Thwip',
    place: 'Dusk',
    rival: 'The storm',
    meet: 'split',
    sound: 'Zzzap!',
    title: 'Rise',
    extras: ['Webbed title'],
  },
  {
    name: 'Smoke and mirrors',
    act: 'Lookout',
    place: 'Portal',
    rival: 'The illusionist',
    meet: 'panels',
    title: 'Swell',
    extras: ['Spider sense'],
  },
  {
    name: 'The big man',
    act: 'Salute',
    place: 'Dusk',
    rival: 'The boss',
    meet: 'face',
    voice: 'Villain',
    extras: ['Seal'],
  },
  {
    name: 'Upside down',
    act: 'Hang',
    place: 'Great web',
    print: 'Foil',
    extras: ['Webbed title', 'Crawlers'],
  },
  {name: 'Off duty', act: 'Ledge', place: 'Dawn', voice: 'Hero', title: 'Swell', extras: ['Seal', 'Webbed title']},
];

const at = (list: readonly (string | undefined)[], name: string) => {
  const i = list.indexOf(name);
  if (i < 0) throw new Error(`No "${name}" to put on a cover`);
  return i;
};
export const STORIES: Choices[] = PLOTS.map(p => ({
  ...FIRST,
  act: at(
    ACTS.map(a => a.name),
    p.act,
  ),
  place: at(
    PLACES.map(a => a.name),
    p.place,
  ),
  rival: at(
    RIVALS.map(r => r.name),
    p.rival ?? 'Nobody',
  ),
  meet: at(
    MEETS.map(m => m.id),
    p.meet ?? 'loom',
  ),
  voice: at(VOICES, p.voice ?? 'Caption'),
  sound: p.sound
    ? at(
        SOUNDS.map(s => s?.name),
        p.sound,
      )
    : 0,
  print: at(PRINTS, p.print ?? 'Full colour'),
  title: at(TITLES, p.title ?? 'Arch'),
  extras: p.extras ?? ['Webbed title', 'Corner webs'],
  called: p.name,
}));
