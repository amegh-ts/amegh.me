import {expect, test} from 'vitest';
import {outside} from './outside';

test('only links that leave the site open a new tab', () => {
  for (const href of ['https://github.com/amegh-ts', 'https://oppam.com', 'https://amegh.me.example.com/'])
    expect(outside(href)).toEqual({target: '_blank', rel: 'noopener noreferrer'});
  for (const href of ['https://amegh.me/', 'https://amegh.me/work/oppam', '/bugle', '#oppam', 'mailto:hey@amegh.me'])
    expect(outside(href)).toEqual({});
});
