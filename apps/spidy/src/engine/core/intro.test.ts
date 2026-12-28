import {afterEach, describe, expect, it, vi} from 'vitest';

const motion = vi.hoisted(() => ({reduced: false}));
vi.mock('@/app/store', () => ({
  get reduced() {
    return motion.reduced;
  },
}));

/** the page as it is when the city is made */
async function opened({hash = '', y = 0, reduced = false} = {}) {
  motion.reduced = reduced;
  vi.stubGlobal('document', {documentElement: {}});
  vi.stubGlobal('location', {hash});
  vi.stubGlobal('scrollY', y);
  return (await import('./intro')).wantsIntro();
}

afterEach(() => vi.unstubAllGlobals());

describe('wantsIntro', () => {
  it('plays every time the site opens on its first stop', async () => {
    expect(await opened()).toBe(true);
    expect(await opened()).toBe(true);
  });
  it('leaves a link to another place, a page further down and less motion alone', async () => {
    expect(await opened({hash: '#oppam'})).toBe(false);
    expect(await opened({y: 400})).toBe(false);
    expect(await opened({reduced: true})).toBe(false);
  });
});
