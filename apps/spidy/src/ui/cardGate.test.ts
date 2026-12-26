import {expect, test} from 'vitest';
import {locked} from './cardGate';

test('a card is locked only while it cannot be seen', () => {
  expect(locked(true, false, false)).toBe(true);
  expect(locked(true, true, false)).toBe(false);
  expect(locked(true, false, true)).toBe(false);
  /* less motion and the plain page show every card */
  expect(locked(false, false, false)).toBe(false);
});
