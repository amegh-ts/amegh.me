import {expect, it} from 'vitest';
import {STOP_IDS} from '@/content/types';
import {ACTS} from '@/engine/hero/idle/acts';
import {SHARED} from '@/engine/hero/idle/pace';
import {POSES} from '@/engine/hero/poses';
import {stops} from './scenes';

it('has one scene for every stop, in the order of the page', () => {
  expect(stops.map(s => s.id)).toEqual(STOP_IDS);
});
it('stands him in poses that exist', () => {
  for (const {place} of stops) {
    expect(POSES).toHaveProperty(place.pose);
    if (place.rest) expect(POSES).toHaveProperty(place.rest);
  }
});
it('keeps every stop above the street', () => {
  for (const {place} of stops) expect(place.position[1]).toBeGreaterThan(1);
});
it('keeps him busy with acts that fit how he is held up, and only phone and selfie at more than one stop', () => {
  const used = stops.flatMap(({id, place}) => {
    expect(place.acts?.length, id).toBeGreaterThan(1);
    for (const name of place.acts!) expect(ACTS[name].stance, `${id} ${name}`).toBe(place.stance);
    return place.acts!;
  });
  const own = used.filter(a => a !== 'phone' && a !== 'selfie'),
    shared = Object.values(SHARED).flatMap(x => [...x.small, ...x.recovery]);
  expect(new Set(own).size).toBe(own.length);
  expect([...new Set([...used, ...shared])].sort()).toEqual(Object.keys(ACTS).sort());
});
