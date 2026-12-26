import {describe, expect, it} from 'vitest';
import {closed, parseState, START} from './state';
import {keyMeans} from './shield';
import {lineGroups, pickLine} from './lines';

describe('parseState', () => {
  it('starts closed on nothing or rubbish', () => {
    expect(parseState(null)).toEqual(START);
    expect(parseState('{')).toEqual(START);
    expect(parseState('7')).toEqual(START);
  });
  it('keeps what is of the right kind', () => {
    const s = parseState('{"open":true,"speed":0.25,"side":"left","paused":"yes","more":1}');
    expect(s).toEqual({...START, open: true, speed: 0.25, side: 'left'});
  });
  it('refuses a speed it has no button for', () => {
    expect(parseState('{"speed":7}').speed).toBe(1);
  });
  it('closing puts time and overlays back, and remembers the side', () => {
    expect(closed({...START, open: true, speed: 2, box: true, side: 'left'})).toEqual({...START, side: 'left'});
  });
});

describe('keyMeans', () => {
  const key = {key: '`', code: 'Backquote', mods: false, typing: false};
  it('toggles on the backquote, not while typing or with a modifier', () => {
    expect(keyMeans(key, false)).toBe('toggle');
    expect(keyMeans({...key, typing: true}, false)).toBeNull();
    expect(keyMeans({...key, mods: true}, false)).toBeNull();
  });
  it('takes Escape only while open, and no other key', () => {
    const escape = {key: 'Escape', code: 'Escape', mods: false, typing: false};
    expect(keyMeans(escape, true)).toBe('close');
    expect(keyMeans(escape, false)).toBeNull();
    expect(keyMeans({key: 'ArrowDown', code: 'ArrowDown', mods: false, typing: false}, true)).toBeNull();
  });
});

describe('lines', () => {
  it('has a group for every kind, and picks from the one named', () => {
    const names = lineGroups('cover').map(([name]) => name);
    expect(names).toContain('poke: chai');
    const idle = lineGroups('cover').find(([name]) => name === 'idle')![1];
    expect(pickLine('cover', 'idle', () => 0)).toBe(idle[0]);
    expect(pickLine('cover', 'no such group')).toBeNull();
    expect(pickLine('cover', '', () => 0)).not.toBeNull();
  });
});

describe('the tab', () => {
  it('is kept, and an unknown one falls back to the first', () => {
    expect(parseState('{"tab":"world","collapsed":true}')).toMatchObject({tab: 'world', collapsed: true});
    expect(parseState('{"tab":"nine"}').tab).toBe('go');
  });
  it('survives closing, along with compact', () => {
    expect(closed({...START, open: true, tab: 'inspect', collapsed: true})).toEqual({
      ...START,
      tab: 'inspect',
      collapsed: true,
    });
  });
});
