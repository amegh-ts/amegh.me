import {afterEach, describe, expect, it, vi} from 'vitest';
import {force, unforce} from './forced';
import {graphics, knownLevel, mayGoAbove, refuseAbove, reloadWith, wantsCalm, wantsPlain} from './prefs';

function visit(forced: Record<string, string> = {}, kept: Record<string, string> = {}, calm = false) {
  unforce();
  force(forced);
  vi.stubGlobal('window', {name: ''});
  vi.stubGlobal('location', {search: '?plain=1&quality=high&calm=1', reload: () => {}});
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => kept[k] ?? null,
    setItem: (k: string, v: string) => (kept[k] = v),
  });
  vi.stubGlobal('matchMedia', () => ({matches: calm}));
  return kept;
}
afterEach(() => vi.unstubAllGlobals());

describe('prefs', () => {
  it('keeps the plain version as chosen, and takes no notice of the address', () => {
    const kept = visit();
    expect(wantsPlain()).toBe(false);
    reloadWith('plain', true);
    expect(kept['spidy-plain']).toBe('1');
    expect(wantsPlain()).toBe(true);
    reloadWith('plain', false);
    expect(wantsPlain()).toBe(false);
  });
  it('still switches the plain version where storage refuses', () => {
    visit();
    vi.stubGlobal('localStorage', {
      getItem: () => null,
      setItem: () => {
        throw new Error('refused');
      },
    });
    reloadWith('plain', true);
    expect(wantsPlain()).toBe(true);
    reloadWith('plain', false);
    expect(wantsPlain()).toBe(false);
  });
  it('follows the system for motion until the visitor chooses', () => {
    visit({}, {}, true);
    expect(wantsCalm()).toBe(true);
    visit({}, {'spidy-calm': '0'}, true);
    expect(wantsCalm()).toBe(false);
    visit({}, {'spidy-calm': '1'});
    expect(wantsCalm()).toBe(true);
  });
  it('takes graphics from the developer panel before the stored choice', () => {
    visit({}, {'spidy-quality': 'low'});
    expect(graphics()).toBe('low');
    visit({quality: 'high'}, {'spidy-quality': 'low'});
    expect(graphics()).toBe('high');
    visit({quality: 'nonsense'}, {'spidy-quality': 'low'});
    expect(graphics()).toBe('auto');
  });
  it('takes medium like the others', () => {
    visit({}, {'spidy-quality': 'medium'});
    expect(graphics()).toBe('medium');
  });
  it('tells a level kept at 0 from none, and remembers for a week that more was too much', () => {
    const kept = visit();
    expect(knownLevel()).toBeNull();
    kept['spidy-level'] = '0';
    expect(knownLevel()).toBe(0);
    kept['spidy-level'] = '-1';
    expect(knownLevel()).toBe(-1);
    expect(mayGoAbove()).toBe(true);
    refuseAbove();
    expect(mayGoAbove()).toBe(false);
    kept['spidy-above'] = String(Date.now() - 8 * 24 * 3600 * 1000);
    expect(mayGoAbove()).toBe(true);
  });
  it('takes cine from the stored choice only, never from the panel words', () => {
    visit({}, {'spidy-quality': 'cine'});
    expect(graphics()).toBe('cine');
    visit({quality: 'cine'}, {'spidy-quality': 'cine'});
    expect(graphics()).toBe('auto');
  });
});
