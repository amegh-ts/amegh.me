import {describe, expect, it} from 'vitest';
import html from '../../../bugle.html?raw';
import {type Click, type Link, opensOver} from './click';
import {TITLE} from '.';

const plain: Click = {
  button: 0,
  metaKey: false,
  ctrlKey: false,
  shiftKey: false,
  altKey: false,
  defaultPrevented: false,
};
const link = (change: Partial<Link> = {}): Link => ({
  origin: 'https://spidy.amegh.me',
  pathname: '/bugle',
  search: '',
  hash: '',
  target: '',
  hasAttribute: () => false,
  ...change,
});
const at = {live: true, origin: 'https://spidy.amegh.me'};

describe('a click on a link to the résumé', () => {
  it('opens it over the live city', () => expect(opensOver(plain, link(), at)).toBe(true));
  it('goes to the page when modified, not the main button, or already taken', () => {
    for (const key of ['metaKey', 'ctrlKey', 'shiftKey', 'altKey', 'defaultPrevented'] as const)
      expect(opensOver({...plain, [key]: true}, link(), at)).toBe(false);
    expect(opensOver({...plain, button: 1}, link(), at)).toBe(false);
  });
  it('goes to the page without the city, for a new tab or a download', () => {
    expect(opensOver(plain, link(), {...at, live: false})).toBe(false);
    expect(opensOver(plain, link({target: '_blank'}), at)).toBe(false);
    expect(opensOver(plain, link({hasAttribute: n => n === 'download'}), at)).toBe(false);
  });
  it('leaves other links alone', () => {
    for (const other of [{pathname: '/'}, {origin: 'https://amegh.me'}, {hash: '#x'}])
      expect(opensOver(plain, link(other), at)).toBe(false);
  });
  it('gives the window the title of the page', () => expect(html).toContain(`<title>${TITLE}</title>`));
});
