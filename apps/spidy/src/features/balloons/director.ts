/* decides when he speaks and what he says. No page, no clock of its own: everything is handed in, times in seconds */
import * as lines from '@/content/quips';
import type {Quip} from '@/content/quips';
import {STOP_IDS} from '@/content/types';

export interface Setting {
  phone: boolean;
  /** hour of the day, by the visitor's clock */ hour: number;
  /** he was here on an earlier day */ returning: boolean;
  /** lines said on earlier visits, the last ones to be picked again */ heard: string[];
  random(): number;
}
export interface Line extends Quip {
  id: number;
}

/** seconds: before the line on arrival, between two balloons, before idle talk, before a thought about what is next */
export const ARRIVE = 2.4,
  BREATH = 2.5,
  IDLE = 45,
  NEXT = 17;
/** webs, and the seconds they have to fall in to count as many */
const MANY = 5,
  WITHIN = 20;

/** how long a line stays up: long enough to read it twice at leisure */
export const readingTime = (text: string) => Math.max(2.8, 1.4 + text.split(/\s+/).length * 0.36);

export function makeDirector(setting: Setting) {
  const {random} = setting,
    said = new Set<string>(),
    once = new Set<string>();
  let current: (Line & {until: number}) | null = null,
    count = 0,
    stop: number | null = null,
    previous: number | null = null,
    /* the second it happened */ arrived = 0,
    greeted = false,
    wondered = false,
    ended = -100,
    /** no extra line before this */ free = 0,
    input = 0,
    webs: number[] = [],
    wish: {pool: Quip[]; from: number; until: number; eager: boolean; hover: boolean} | null = null;
  const spoke: number[] = [];

  /** one the visitor has not had yet, on this visit or if possible on any */
  function pick(pool: Quip[]) {
    const fresh = pool.filter(q => !said.has(q.text)),
      unheard = fresh.filter(q => !setting.heard.includes(q.text)),
      from = unheard.length ? unheard : fresh;
    return from.length ? from[Math.floor(random() * from.length)] : null;
  }
  function speak(pool: Quip[], now: number) {
    const q = pick(pool);
    if (!q) return false;
    said.add(q.text);
    current = {...q, id: ++count, until: now + readingTime(q.text)};
    return true;
  }
  /** a line on top of the one on arrival: one every 20 to 30 seconds at most */
  function extra(pool: Quip[], now: number) {
    if (!speak(pool, now)) return false;
    free = now + 20 + random() * 10;
    return true;
  }
  const want = (pool: Quip[], now: number, delay = 0, eager = false, hover = false) =>
    (wish = {pool, from: now + delay, until: now + delay + 4, eager, hover});

  function hush(now: number) {
    if (current) ended = now;
    current = null;
  }

  return {
    said: () => [...said],
    spoke: () => spoke,
    /** every frame. `at` is the stop he rests at with its card up and nothing in the way, else null. `playing`: a scene
        is playing there by itself, and a balloon would lie over it */
    step(now: number, at: number | null, playing = false): Line | null {
      if (at === null) {
        hush(now);
        if (stop !== null) previous = stop;
        stop = null;
        wish = null;
        return null;
      }
      if (at !== stop) {
        if (stop !== null) previous = stop;
        hush(now);
        stop = at;
        arrived = input = now;
        greeted = wondered = false;
        wish = null;
      }
      /* silent until it is over; what he had to say on arriving waits for that */
      if (playing) {
        hush(now);
        return null;
      }
      if (current && now >= current.until) hush(now);
      if (current) return current;
      const id = STOP_IDS[at],
        since = now - arrived;

      if (wish && now > wish.until) wish = null;
      if (wish && now >= wish.from && now >= free && (wish.eager || now - ended >= BREATH)) {
        const {pool} = wish;
        wish = null;
        if (extra(pool, now)) return current;
      }
      if (!greeted && since >= ARRIVE) {
        greeted = true;
        const goneBack = previous !== null && at < previous;
        const pool =
          setting.returning && !once.has('again')
            ? lines.again
            : goneBack && random() < 0.6
              ? lines.back
              : lines.arrivals[id];
        once.add('again');
        /* back and forth between two stops is no reason to chatter */
        if (spoke[at] === undefined || now - spoke[at] > 20) {
          if (speak(pool, now) || speak(lines.arrivals[id], now)) spoke[at] = now;
        }
        return current;
      }
      if (!greeted || now < free || now - ended < 6) return current;

      const hour = setting.hour,
        clock = hour >= 23 || hour < 5 ? lines.night : hour < 8 ? lines.morning : null;
      if (clock && !once.has('clock') && since > 9) {
        once.add('clock');
        extra(clock, now);
      } else if (setting.phone && !once.has('phone') && since > 10) {
        once.add('phone');
        extra(lines.phone, now);
      } else if (now - input > IDLE) {
        input = now;
        extra(lines.idle, now);
      } else if (!wondered && since > NEXT) {
        wondered = true;
        const pool = lines.nexts[id];
        if (pool && random() < 0.6) extra(pool, now);
      }
      return current;
    },
    /** the visitor did something, anything */
    stir(now: number) {
      input = now;
    },
    /** a line asked for by name, from the developer panel */
    force(now: number, q: Quip) {
      if (stop !== null) current = {...q, id: ++count, until: now + readingTime(q.text)};
    },
    flip(now: number) {
      /* out of his way: what was up is over */
      hush(now);
      want(lines.flips, now, 1.3, true);
    },
    web(now: number) {
      webs = [...webs.filter(t => now - t < WITHIN), now];
      if (webs.length >= MANY) {
        webs = [];
        want(lines.manyWebs, now, 0.5);
      }
    },
    /** something in the city answered a touch. He speaks at once if he has been quiet, never one after another */
    poke(now: number, what: string) {
      input = now;
      if (stop === null || current || now - ended < 4) return;
      if (speak(lines.pokes[what] ?? [], now)) free = now + 20;
    },
    /** the pointer or the focus rests on something of the card, or has left it (`pool` null) */
    point(now: number, pool: Quip[] | null) {
      if (pool) want(pool, now, 0.35, true, true);
      else if (wish?.hover) wish = null;
    },
    /** the tab is in front again, after `away` seconds */
    returned(now: number, away: number) {
      input = now;
      if (away > 15) want(lines.tabBack, now, 1, true);
    },
  };
}
