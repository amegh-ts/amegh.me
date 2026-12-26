import {expect, test} from 'vitest';
import {powers} from './skills';
import {oppam} from './oppam';
import {trace} from './trace';
import {travalet} from './travalet';
import {unitide} from './unitide';
import {projects, usedIn, usedLine} from './usage';

const pages = import.meta.glob<string>('../../../profile/src/pages/work/*.tsx', {
  query: '?raw',
  import: 'default',
  eager: true,
});
const page = (name: string) => pages[`../../../profile/src/pages/work/${name}.tsx`];
const sources = {
  oppam: page('Oppam') + JSON.stringify(oppam),
  trace: page('Trace') + JSON.stringify(trace),
  travalet: page('ClubTravalet') + JSON.stringify(travalet),
  unitide: page('UniTide') + JSON.stringify(unitide),
};

test('every tool is named by the project itself', () => {
  for (const {id, uses} of projects)
    for (const tool of Object.values(uses).flat())
      expect(sources[id].toLowerCase(), `${id}: ${tool}`).toContain(tool.toLowerCase());
});

test('every power was used somewhere, and only powers on the list are named', () => {
  const names = powers.map(([name]) => name);
  expect(usedIn).toHaveLength(names.length);
  usedIn.forEach((list, i) => expect(list.length, names[i]).toBeGreaterThan(0));
  for (const {uses} of projects) for (const power of Object.keys(uses)) expect(names).toContain(power);
});

test('reads as one line', () => {
  expect(usedLine(2)).toBe('Mobile: used in Trace');
});
