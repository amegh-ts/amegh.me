/* what he does next and when, as a person waiting would: one thing, then nothing for a while, then something else.
   Small things and big ones take turns. Pure and seeded: no clock and no scene in here */
import type {Stance} from '@/engine/core/types';
import {makeRandom} from '@/engine/lib/random';
import type {ActName} from './acts';

export type Kind = 'small' | 'big' | 'exercise' | 'recovery';

export const KIND: Record<ActName, Kind> = {
  phone: 'big',
  selfie: 'big',
  ball: 'big',
  shooters: 'big',
  meditate: 'big',
  beamPhone: 'big',
  threadPhone: 'big',
  lounge: 'big',
  crawl: 'big',
  pushUps: 'exercise',
  pullUps: 'exercise',
  kalari: 'exercise',
  dance: 'exercise',
  stretch: 'exercise',
  namaste: 'small',
  salute: 'small',
  wave: 'small',
  swingOut: 'small',
  twirl: 'small',
  lookAround: 'small',
  scratchHead: 'small',
  checkWrist: 'small',
  rollShoulders: 'small',
  seatLook: 'small',
  seatReach: 'small',
  hangLook: 'small',
  clingLook: 'small',
  shakeArms: 'recovery',
  handsOnKnees: 'recovery',
  shakeHand: 'recovery',
};

/** what every stop of a stance may draw from, besides its own list */
export const SHARED: Record<Stance, {small: ActName[]; recovery: ActName[]}> = {
  stand: {
    small: ['lookAround', 'scratchHead', 'checkWrist', 'rollShoulders'],
    recovery: ['shakeArms', 'handsOnKnees'],
  },
  seat: {small: ['seatLook', 'seatReach'], recovery: []},
  hang: {small: ['hangLook'], recovery: ['shakeHand']},
  cling: {small: ['clingLook'], recovery: []},
};

/** plain idle, in seconds: [shortest, longest] */
export const GAPS = {
  /** after he arrives */ settle: [5, 8],
  small: [3, 7],
  big: [5, 10],
  /** between exercise and getting his breath back */ breather: [0.8, 1.6],
  /** the rest after that */ rest: [7, 12],
} as const;
/** the longer he waits, the slower he gets: gaps grow by up to this share, over this many seconds */
export const SLOWER = {most: 0.6, over: 180};

const isBig = (name: ActName) => KIND[name] === 'big' || KIND[name] === 'exercise';

export type Pace = ReturnType<typeof makePace>;

export function makePace(acts: readonly ActName[], stance: Stance, seed: number) {
  const random = makeRandom(seed);
  /* the first few numbers of a small seed are all small */
  for (let i = 0; i < 4; i++) random();
  const bigs = acts.filter(isBig),
    smalls = [...new Set([...acts.filter(a => KIND[a] === 'small'), ...SHARED[stance].small])];
  const between = ([a, b]: readonly [number, number]) => random(a, b);
  const one = <T>(list: T[]) => list[Math.min(list.length - 1, Math.floor(random(list.length)))];
  /* every one is seen before any comes again, big and small each from a bag of their own */
  const bag = (all: ActName[]) => {
    let left: ActName[] = [],
      taken: ActName | null = null;
    return {
      next() {
        if (!left.length) {
          left = [...all];
          for (let i = left.length - 1; i > 0; i--) {
            const j = Math.floor(random(i + 1));
            [left[i], left[j]] = [left[j], left[i]];
          }
          if (left.length > 1 && left[0] === taken) left.push(left.shift()!);
        }
        return left[0];
      },
      take(name: ActName) {
        if (!all.includes(name)) return;
        taken = name;
        if (left.includes(name)) left.splice(left.indexOf(name), 1);
      },
    };
  };
  const big = bag(bigs),
    small = bag(smalls);
  let wait = between(GAPS.settle),
    waited = 0,
    last: ActName | null = null,
    chosen: ActName | null = null,
    /** small things still to do before the next big one */ owed = 1,
    breathe = false;

  function choose(): ActName {
    const recovery = SHARED[stance].recovery;
    if (breathe && recovery.length) return one(recovery);
    return bigs.length && (owed <= 0 || !smalls.length) ? big.next() : small.next();
  }

  return {
    /** he has just come to the stop: he settles first */
    arrive() {
      wait = between(GAPS.settle);
      waited = 0;
      owed = Math.max(owed, 1);
      breathe = false;
      chosen = null;
    },
    /** `free`: nothing else wants him. After anything else there is always a moment before the next one */
    tick(dt: number, free: boolean) {
      if (free) {
        wait -= dt;
        waited += dt;
      } else wait = Math.max(wait, 3);
    },
    get due() {
      return wait <= 0;
    },
    /** seconds of plain idle left */
    get wait() {
      return wait;
    },
    /** what comes next; the same answer until it starts */
    next() {
      return (chosen ||= choose());
    },
    start(name: ActName) {
      chosen = null;
      last = name;
      big.take(name);
      small.take(name);
      if (isBig(name)) {
        /* sometimes two small things before the next big one */
        owed = random() < 0.3 ? 2 : 1;
      } else if (KIND[name] === 'small') owed--;
    },
    /** it is over. `cut`: he was called away from it in the middle */
    end(cut = false) {
      const kind = last ? KIND[last] : 'small';
      breathe = kind === 'exercise' && !cut && SHARED[stance].recovery.length > 0;
      const slow = 1 + SLOWER.most * Math.min(1, waited / SLOWER.over);
      wait = breathe
        ? between(GAPS.breather)
        : between(kind === 'recovery' || kind === 'exercise' ? GAPS.rest : kind === 'big' ? GAPS.big : GAPS.small) *
          slow;
    },
  };
}
