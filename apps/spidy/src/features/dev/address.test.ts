import {describe, expect, it} from 'vitest';
import {stopAddress, toggleFestival} from './address';

const place = {href: 'http://x.test/', stop: 'cover', issue: null, credits: false};

describe('stopAddress', () => {
  it('is bare at the first stop, whatever the address carried', () => {
    expect(stopAddress({...place, href: 'http://x.test/?dev=1&weather=rain#oppam'})).toBe('http://x.test/');
  });
  it('names the stop and no switches', () => {
    expect(stopAddress({...place, href: 'http://x.test/?quality=low', stop: 'trace'})).toBe('http://x.test/#trace');
  });
  it('prefers the open issue, then the credits', () => {
    expect(stopAddress({...place, stop: 'trace', issue: 'oppam', credits: true})).toBe('http://x.test/#issue-oppam');
    expect(stopAddress({...place, stop: 'contact', credits: true})).toBe('http://x.test/#credits');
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
