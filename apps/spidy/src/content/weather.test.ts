import {expect, test} from 'vitest';
import {captionFor, headlineFor, kindOf, parse, pretend, skyOf, skyWords, type Reading} from './weather';

const at = (change: Partial<Reading>) =>
  skyOf({temperature_2m: 27, precipitation: 0, weather_code: 0, is_day: 1, ...change});

test('weather codes become skies', () => {
  expect(at({})).toBe('clearDay');
  expect(at({is_day: 0, weather_code: 1})).toBe('clearNight');
  expect(at({weather_code: 3})).toBe('cloud');
  expect(at({weather_code: 45})).toBe('mist');
  expect([51, 61, 63, 80, 81].map(weather_code => at({weather_code}))).toEqual(Array(5).fill('rain'));
  expect([65, 67, 82].map(weather_code => at({weather_code}))).toEqual(Array(3).fill('heavyRain'));
  expect([95, 96, 99].map(weather_code => at({weather_code}))).toEqual(Array(3).fill('storm'));
});

test('the codes are told apart as finely as the city shows them', () => {
  expect([0, 1, 2, 3, 48, 53, 63, 82, 95].map(c => kindOf(c, 0))).toEqual([
    'clear',
    'clear',
    'cloud',
    'overcast',
    'mist',
    'drizzle',
    'rain',
    'heavy',
    'storm',
  ]);
  expect([71, 77, 85, 86].map(c => kindOf(c, 2))).toEqual(Array(4).fill('overcast'));
});

test('measured rain beats a dry code, and heat beats a dry sky', () => {
  expect(at({weather_code: 3, precipitation: 0.4})).toBe('rain');
  expect(at({temperature_2m: 34})).toBe('hot');
  expect(at({temperature_2m: 34, weather_code: 61})).toBe('rain');
});

const answer = {
  current: {
    temperature_2m: 26.6,
    precipitation: 0,
    weather_code: 61,
    is_day: 1,
    apparent_temperature: 30.2,
    relative_humidity_2m: 81,
    wind_speed_10m: 12,
    wind_direction_10m: 270,
    wind_gusts_10m: 25,
  },
  daily: {sunrise: ['2026-12-25T06:52'], sunset: ['2026-12-25T18:11']},
};

test('a whole answer is read', () => {
  expect(parse(answer)).toMatchObject({degrees: 27, sky: 'rain', kind: 'rain', sunrise: 412, sunset: 1091});
});

test('a strange answer is no answer', () => {
  expect(parse(null)).toBeNull();
  expect(parse({current: {temperature_2m: 'warm'}})).toBeNull();
  expect(parse({current: answer.current})).toBeNull();
  expect(parse({...answer, current: {...answer.current, wind_speed_10m: null}})).toBeNull();
  expect(parse({...answer, daily: {sunrise: ['soon'], sunset: []}})).toBeNull();
});

test('the address can force any weather', () => {
  expect(pretend('')).toBeNull();
  expect(pretend('?weather=snow')).toBeNull();
  expect(pretend('?weather=storm&hour=21')).toMatchObject({kind: 'storm', at: 1260});
});

test('every sky has a headline with the degrees, and a word', () => {
  const w = parse(answer)!;
  for (const sky of Object.keys(skyWords) as (keyof typeof skyWords)[])
    expect(headlineFor({...w, sky})).toContain('27');
  expect(captionFor({...w, kind: 'clear'}, true)).toBe('27°, clear night');
});
