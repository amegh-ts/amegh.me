import {afterEach, describe, expect, it, vi} from 'vitest';
import {graphics, wantsCalm, wantsPlain} from './prefs';

function visit(search: string, kept: Record<string, string> = {}, calm = false) {
  vi.stubGlobal('location', {search});
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => kept[k] ?? null,
    setItem: (k: string, v: string) => (kept[k] = v),
  });
  vi.stubGlobal('matchMedia', () => ({matches: calm}));
  return kept;
}
afterEach(() => vi.unstubAllGlobals());

describe('prefs', () => {
  it('lets the address set the plain version, and keeps it', () => {
    const kept = visit('?plain=1');
    expect(wantsPlain()).toBe(true);
    visit('', kept);
    expect(wantsPlain()).toBe(true);
    visit('?plain=0', kept);
    expect(wantsPlain()).toBe(false);
    expect(kept['spidy-plain']).toBe('0');
  });
  it('follows the system for motion until the visitor chooses', () => {
    visit('', {}, true);
    expect(wantsCalm()).toBe(true);
    visit('', {'spidy-calm': '0'}, true);
    expect(wantsCalm()).toBe(false);
    visit('', {'spidy-calm': '1'});
    expect(wantsCalm()).toBe(true);
  });
  it('takes graphics from the address before the stored choice', () => {
    visit('', {'spidy-quality': 'low'});
    expect(graphics()).toBe('low');
    visit('?quality=high', {'spidy-quality': 'low'});
    expect(graphics()).toBe('high');
    visit('?quality=nonsense', {'spidy-quality': 'low'});
    expect(graphics()).toBe('auto');
  });
});
