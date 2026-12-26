import {expect, test} from 'vitest';
import {origin} from './experience';

/* the same jobs and dates as the About page on amegh.me */
test('lists every job in order, with its dates, and his own projects last', () => {
  expect(origin.map(o => [o.place, o.when])).toEqual([
    ['Futura Labs', 'Jul 2023 to Mar 2024'],
    ['Webeaz Technologies', 'Mar to Jun 2024'],
    ['Club Travalet', 'Jun 2024 to Dec 2025'],
    ['Oppam', 'Dec 2025 to now'],
    ['Trace & UniTide', 'Side quests'],
  ]);
});
