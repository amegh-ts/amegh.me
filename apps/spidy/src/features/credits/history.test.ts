import {expect, test} from 'vitest';
import {addressBehind} from './history';

test('leaves the address of the stop behind', () => {
  expect(addressBehind('/', '?dev=0', 7)).toBe('/?dev=0#contact');
  expect(addressBehind('/', '', 1)).toBe('/#oppam');
});
test('the first stop has no hash', () => expect(addressBehind('/', '', 0)).toBe('/'));
