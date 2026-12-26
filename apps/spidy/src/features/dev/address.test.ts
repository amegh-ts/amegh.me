import {describe, expect, it} from 'vitest';
import {setParams, stateAddress, toggleFestival} from './address';

const place = {href: 'http://x.test/', stop: 'cover', issue: null, credits: false, graphics: 'auto', plain: false};

describe('setParams', () => {
  it('sets, replaces and takes out words, keeping the hash', () => {
    expect(setParams('http://x.test/?weather=rain&hour=3#trace', {hour: null, weather: 'mist'})).toBe(
      'http://x.test/?weather=mist#trace',
    );
  });
  it('leaves the comma between festivals readable', () => {
    expect(setParams('http://x.test/', {festival: 'onam,vishu'})).toBe('http://x.test/?festival=onam,vishu');
  });
});

describe('stateAddress', () => {
  it('is bare at the first stop with nothing forced', () => {
    expect(stateAddress({...place, href: 'http://x.test/?dev=1&utm=a#oppam'})).toBe('http://x.test/');
  });
  it('carries the overrides and the stop', () => {
    expect(stateAddress({...place, href: 'http://x.test/?weather=storm&hour=21', stop: 'trace'})).toBe(
      'http://x.test/?weather=storm&hour=21#trace',
    );
  });
  it('prefers the open issue, then the credits', () => {
    expect(stateAddress({...place, stop: 'trace', issue: 'oppam', credits: true})).toBe('http://x.test/#issue-oppam');
    expect(stateAddress({...place, stop: 'contact', credits: true})).toBe('http://x.test/#credits');
  });
  it('writes the graphics level and the plain version', () => {
    expect(stateAddress({...place, graphics: 'low', plain: true})).toBe('http://x.test/?quality=low&plain=1');
    expect(stateAddress({...place, href: 'http://x.test/?quality=low&plain=1'})).toBe('http://x.test/');
  });
});

describe('toggleFestival', () => {
  it('adds up to two, pushing out the older', () => {
    expect(toggleFestival(null, 'onam')).toBe('onam');
    expect(toggleFestival('none', 'onam')).toBe('onam');
    expect(toggleFestival('onam', 'vishu')).toBe('onam,vishu');
    expect(toggleFestival('onam,vishu', 'eid')).toBe('vishu,eid');
  });
  it('takes a chosen one off again', () => {
    expect(toggleFestival('onam,vishu', 'onam')).toBe('vishu');
    expect(toggleFestival('vishu', 'vishu')).toBeNull();
  });
});
