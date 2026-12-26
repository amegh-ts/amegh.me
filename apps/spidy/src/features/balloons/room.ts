/* the window and what must stay readable in it. Reading it lays the page out and makes garbage, so it is looked at
   again only when something says the page moved, and otherwise five times a second */
import type {Box} from './place';

export interface Room {
  width: number;
  height: number;
  keep: Box[];
}
const EVERY = 0.2;

const same = (a: Room, b: Room) =>
  a.width === b.width &&
  a.height === b.height &&
  a.keep.length === b.keep.length &&
  a.keep.every((k, i) => {
    const o = b.keep[i];
    return k.left === o.left && k.top === o.top && k.right === o.right && k.bottom === o.bottom;
  });

/** `look` reads the page; `at(now)` gives the same object back until what it read has changed. Seconds */
export function makeRoom(look: () => Room) {
  let room: Room | null = null,
    seen = -Infinity;
  return {
    at(now: number) {
      if (room && now - seen < EVERY) return room;
      seen = now;
      const next = look();
      if (!room || !same(room, next)) room = next;
      return room;
    },
    stale() {
      seen = -Infinity;
    },
  };
}
