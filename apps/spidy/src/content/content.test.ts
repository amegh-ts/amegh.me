import {expect, test} from 'vitest';
import {captions} from './captions';
import {STOP_IDS} from './types';

test('every flight between two stops has its caption', () => {
  expect(captions).toHaveLength(STOP_IDS.length - 1);
  expect(new Set(captions).size).toBe(captions.length);
});
