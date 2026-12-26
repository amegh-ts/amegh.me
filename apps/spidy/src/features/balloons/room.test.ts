import {describe, expect, it, vi} from 'vitest';
import {makeRoom} from './room';

const box = {left: 0, top: 0, right: 10, bottom: 10};

describe('room', () => {
  it('looks at the page again after a fifth of a second, or when told', () => {
    const look = vi.fn(() => ({width: 100, height: 100, keep: [{...box}]})),
      room = makeRoom(look);
    const first = room.at(1);
    room.at(1.1);
    expect(look).toHaveBeenCalledTimes(1);
    expect(room.at(1.25)).toBe(first);
    expect(look).toHaveBeenCalledTimes(2);
    room.stale();
    room.at(1.26);
    expect(look).toHaveBeenCalledTimes(3);
  });
  it('is a new room only when something moved', () => {
    let top = 0;
    const room = makeRoom(() => ({width: 100, height: 100, keep: [{...box, top}]})),
      first = room.at(1);
    top = 5;
    expect(room.at(1.1)).toBe(first);
    expect(room.at(1.3)).not.toBe(first);
  });
});
