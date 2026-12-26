import {expect, test} from 'vitest';
import {fileName} from './filename';

test.each([
  ['Amegh T S', 'amegh-t-s'],
  ['അമേഘ്', 'അമേഘ്'],
  ['अमेघ सिंह', 'अमेघ-सिंह'],
  ['../../etc: <a|b>?', 'etc-a-b'],
  ['  ', 'my'],
  ['🎉 !!', 'my'],
  ['\u0301\u200d', 'my'],
])('%s', (title, slug) => expect(fileName(title)).toBe(`${slug}-comic-cover.png`));
