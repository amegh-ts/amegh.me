/* moving a card on the board: he webs it, rips it off, catches it and throws it into the next column.
   The board draws the cards, this drives his body; both read the same clock */
import type {Holds, Performer} from '@/engine/core/types';
import {track} from '@/engine/hero/motion';
import {POSES, type PoseName} from '@/engine/hero/poses';
import {smoothstep as ss, V} from '@/engine/lib/math';

/** one move, in seconds */
export const WORK = {shoot: 0.5, hit: 0.6, tear: 1, grab: 1.42, toss: 2.2, land: 2.5, length: 3.9};

/* [second, pose, body turn in degrees] */
const MOVE: [number, PoseName, number][] = [
  [0, 'ready', 0],
  [0.42, 'haul', -8],
  [0.66, 'haul', -9],
  [0.96, 'strain', -2],
  [1.13, 'yank', 12],
  [1.4, 'grab', -10],
  [1.58, 'absorb', -6],
  [1.83, 'carry', 1],
  [2.06, 'wind', 5],
  [2.24, 'toss', -34],
  [2.6, 'toss', -37],
  [3.35, 'ready', 0],
  [WORK.length, 'ready', 0],
];

export type Work = ReturnType<typeof makeWork>;

export function makeWork() {
  const play = track(MOVE.map(([t, name, turn]) => [t, POSES[name], turn]));
  const work = {
    /** seconds worked so far, all moves together */ clock: 0,
    active: false,
    /** edge of the card he pulls, and the place it is thrown to, in world space */ card: V(),
    goal: V(),
    /** trouble over the board: he stops working, `look`s up, and his left hand webs what is flying about */
    rescue: {on: false, look: 0, wind: 0, pull: 0, w: 0, to: V()},
  };
  const now = () => work.clock % WORK.length;
  const performer: Performer = {
    get active() {
      return work.active;
    },
    step(dt, free) {
      work.active = free;
      if (free) {
        /* between two moves he waits until the trouble is over */
        if (!(work.rescue.on && now() > 3.5)) work.clock += dt;
        return;
      }
      /* interrupted halfway: an unfinished pull starts over, a card already in his hand counts as delivered */
      const s = now();
      if (s > 0) work.clock = Math.floor(work.clock / WORK.length) * WORK.length + (s > WORK.tear ? WORK.length : 0);
    },
    ready: () => !work.rescue.on && (now() < 0.2 || now() > 3.2),
    pose(out) {
      const turn = play(now(), out),
        {look, wind, w, pull} = work.rescue;
      /* eyes first, then the shoulders wind up, throw, and haul everything down */
      out.hd[0] -= 20 * look;
      out.hd[1] += 12 * look;
      out.hips[1] -= 0.05 * wind + 0.07 * pull;
      out.hips[2] -= 0.05 * pull;
      out.ch[1] += 14 * wind - 12 * w + 16 * pull;
      out.ch[0] -= 5 * w - 9 * pull;
      return turn;
    },
    hold({L, R}: Holds) {
      /* his right arm points at the very card he moves; pulling bends the elbow, the line stays straight */
      const s = now();
      R.w = ss(0.26, 0.46, s) * (1 - ss(1.06, 1.3, s));
      R.to = work.card;
      R.real = true;
      R.sign = ss(0.36, 0.46, s) * (1 - ss(0.62, 0.74, s));
      R.reach = 0.61 - 0.12 * ss(0.64, 0.96, s) - 0.27 * ss(0.97, 1.1, s);
      L.w = ss(2.1, 2.2, s) * (1 - ss(2.36, 2.8, s));
      L.to = work.goal;
      L.real = true;
      if (work.rescue.w > L.w) {
        L.w = work.rescue.w;
        L.to = work.rescue.to;
        L.sign = 1 - work.rescue.pull;
        L.reach = 0.61 - 0.2 * work.rescue.pull;
      }
    },
    squint: () => -0.5 * ss(0.3, 0.6, now()) * (1 - ss(2.5, 3, now())),
  };
  return Object.assign(work, {performer});
}
