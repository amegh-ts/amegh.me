import {afterEach, describe, expect, it, vi} from 'vitest';

/** a fresh module over a tab that holds `kept`, at an address that asks for things */
async function tab(kept: Record<string, string> = {}) {
  vi.resetModules();
  vi.stubGlobal('location', {search: '?weather=storm&quality=high&season=summer'});
  vi.stubGlobal('sessionStorage', {
    getItem: (k: string) => kept[k] ?? null,
    setItem: (k: string, v: string) => (kept[k] = v),
    removeItem: (k: string) => delete kept[k],
  });
  return import('./forced');
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('forced', () => {
  it('never reads the address', async () => {
    const {query, word} = await tab();
    expect(query()).toBe('');
    expect(word('weather')).toBeNull();
  });
  it('keeps what the panel sets for the tab, and takes it off again', async () => {
    const kept: Record<string, string> = {},
      {force, unforce, query} = await tab(kept);
    force({festival: 'onam,vishu', hour: '21'});
    expect(query()).toBe('?festival=onam,vishu&hour=21');
    force({hour: null});
    expect((await tab(kept)).word('festival')).toBe('onam,vishu');
    unforce();
    expect((await tab(kept)).query()).toBe('');
  });
  it('forces nothing in the site as built, whatever the tab holds', async () => {
    vi.stubEnv('DEV', false);
    const {query, word} = await tab({'spidy-forced': '{"weather":"rain"}'});
    expect(query()).toBe('');
    expect(word('weather')).toBeNull();
  });
});
