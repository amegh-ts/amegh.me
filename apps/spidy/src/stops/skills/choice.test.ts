import {expect, test} from 'vitest';
import {afterPress} from './choice';

test('the first key press keeps the focused row open, the next closes it', () => {
  expect(afterPress(2, 2, true)).toBe(2);
  expect(afterPress(2, 2, false)).toBeNull();
  expect(afterPress(null, 2, true)).toBe(2);
  expect(afterPress(1, 2, false)).toBe(2);
});
