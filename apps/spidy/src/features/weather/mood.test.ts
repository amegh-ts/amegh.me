import {expect, test} from 'vitest';
import {pretend} from '@/content/weather';
import {duskAt, minutesThere, moodOf} from './mood';

const of = (name: string, hour = 12) => moodOf(pretend(`?weather=${name}&hour=${hour}`)!, new Date());

test('the time there is five and a half hours ahead of UTC', () => {
  expect(minutesThere(new Date('2026-12-25T00:00:00Z'))).toBe(330);
  expect(minutesThere(new Date('2026-12-25T20:00:00Z'))).toBe(90);
});

test('night comes over twenty five minutes around sunset, and leaves around sunrise', () => {
  const at = (minute: number) => duskAt(minute, 400, 1100);
  expect([at(0), at(400), at(720), at(1100), at(1300)]).toEqual([1, 0.5, 0, 0.5, 1]);
  expect(at(1087)).toBeLessThan(0.05);
  expect(at(1113)).toBeGreaterThan(0.95);
});

test('each sky has its mood', () => {
  expect(of('clear')).toMatchObject({rain: 0, cloud: 0.05, fogNear: 1, wet: 0, storm: false, dusk: 0});
  expect(of('heavy')).toMatchObject({rain: 0.9, fogNear: 0.5, wet: 1});
  expect(of('storm', 21)).toMatchObject({storm: true, dusk: 1});
});

test('wind stays between a breath and a gale', () => {
  expect(of('mist').wind).toBe(0.1);
  expect(moodOf({...pretend('?weather=storm')!, wind: 90}, new Date()).wind).toBe(1);
});
