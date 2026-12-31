import {afterEach, describe, expect, it, vi} from 'vitest';
import {force, unforce} from './forced';
import {known, learn, pick, picked, reloadWith, wantsCalm, wantsPlain} from './prefs';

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
    expect(picked()).toBe('low');
    visit({quality: 'cine'}, {'spidy-quality': 'low'});
    expect(picked()).toBe('cine');
    visit({quality: 'nonsense'}, {'spidy-quality': 'low'});
    expect(picked()).toBeNull();
  });
  it('leaves the level to the device where Auto was once chosen, or nothing', () => {
    visit({}, {'spidy-quality': 'auto'});
    expect(picked()).toBeNull();
    visit();
    expect(picked()).toBeNull();
    pick('high');
    expect(picked()).toBe('high');
    pick(null);
    expect(picked()).toBeNull();
  });
  it('keeps what the frames said for the next visit, and does not climb for a week after a fall', () => {
    const kept = visit();
    expect(known()).toBeNull();
    learn('medium', true, 'high');
    expect(known()).toBe('high');
    learn('high', true, 'high');
    expect(known()).toBe('high');
    learn('high', false, 'high');
    expect(known()).toBe('medium');
    learn('medium', true, 'high');
    expect(known()).toBe('medium');
    kept['spidy-fell'] = String(Date.now() - 8 * 24 * 3600 * 1000);
    learn('medium', true, 'high');
    expect(known()).toBe('high');
    learn('low', false, 'high');
    expect(known()).toBe('low');
  });
});
