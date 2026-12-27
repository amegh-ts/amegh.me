/* what he does where his feet have no ground: on the beam, on a thread, head down */
import {smoothstep as ss} from '@/engine/lib/math';
import {POSES} from '../poses';
import {during, pose, type Act} from './act';

/* ---- on the beam ---- */
const sitting = pose({rf: [-0.15, -0.42, 0.38], rk: [-0.12, 0.6, 1], rfp: [14, -8]}, POSES.sit);
const swingLegs = (p: typeof sitting, t: number, k = 1) => {
  p.lf[2] += 0.09 * k * Math.sin(t * 2.6);
  p.rf[2] -= 0.09 * k * Math.sin(t * 2.6);
};
const leaning = pose(
  {
    hr: [-20, 0, 0],
    sp: [2, 0, 0],
    ch: [-4, 0, 0],
    hd: [8, 8, 0],
    lh: [0.2, 0.92, -0.44],
    le: [1, 0.2, 0.2],
    rh: [-0.2, 0.92, -0.44],
    re: [-1, 0.2, 0.2],
  },
  sitting,
);
/* hands go up past the ears first, then down behind the head */
const reachBack = pose(
  {
    lh: [0.52, 0.98, -0.06],
    le: [1, -0.4, -0.2],
    rh: [-0.52, 0.98, -0.06],
    re: [-1, -0.4, -0.2],
    hr: [-12, 0, 0],
    hd: [2, 0, 0],
  },
  sitting,
);
const lounge: Act = {
  stance: 'seat',
  length: 7,
  keys: [
    [0, reachBack],
    [0.55, reachBack],
    [1.15, leaning],
    [6.4, leaning],
    [7, reachBack],
  ],
  live(p, t) {
    swingLegs(p, t, 1.2);
    p.hd[2] += 7 * Math.sin(t * 2.6);
  },
};
const texting = pose(
  {rh: [-0.17, 0.46, 0.33], re: [-0.25, -1, -0.5], webR: 0.55, hd: [32, -8, 0], sp: [12, 0, 0]},
  sitting,
);
const beamPhone: Act = {
  stance: 'seat',
  length: 7,
  keys: [
    [0, texting],
    [2.6, texting],
    /* something down in the street is more interesting for a moment */
    [3.1, pose({hd: [16, 30, -6], ch: [0, 8, 0], sp: [6, 4, 0], rh: [-0.2, 0.4, 0.34]}, texting)],
    [4.3, pose({hd: [18, 36, -6], ch: [0, 8, 0], sp: [6, 4, 0], rh: [-0.2, 0.4, 0.34]}, texting)],
    [4.9, texting],
    [7, texting],
  ],
  live(p, t) {
    swingLegs(p, t, 0.7);
    p.rh[1] += 0.012 * Math.max(0, Math.sin(t * 4.2)) ** 6;
  },
  prop: {name: 'phone', hand: 'R', from: 0.3, to: 6.9},
};

/* ---- upright on one thread: his right hand holds it ---- */
const bothHands = pose(
  {
    lh: [0, 1.92, 0.25],
    le: [0.8, -1, 0.1],
    re: [-0.8, -1, 0.1],
    webL: 1,
    webR: 1,
    hr: [2, 0, 0],
    sp: [0, 0, 0],
    ch: [-2, 0, 0],
    hd: [-14, 0, 0],
    lf: [0.08, 0.16, -0.16],
    lfp: [60, 4],
    rf: [-0.08, 0.2, -0.24],
    rfp: [62, -4],
  },
  POSES.hangReach,
);
/* [start, seconds, how high]: the last one is a fight, and he gives up half way */
const PULLS = [
  [0.9, 1.25, 1],
  [2.15, 1.25, 1],
  [3.4, 1.4, 1],
  [4.8, 2.1, 0.62],
];
const up = (t: number) =>
  PULLS.reduce((sum, [from, long, high]) => {
    const f = (t - from) / long;
    return f <= 0 || f >= 1 ? sum : sum + high * ss(0, 0.45, f) * (1 - ss(0.56, 0.98, f));
  }, 0);
const pullUps: Act = {
  stance: 'hang',
  length: 7.1,
  keys: [
    [0, bothHands],
    [7.1, bothHands],
  ],
  climb: t => 0.31 * up(t),
  both: true,
  live(p, t) {
    /* knees come up as he pulls and swing out behind as he lets himself down */
    const k = up(t),
      late = up(t - 0.16),
      shake = during(t, 5.3, 6.1, 0.2) * Math.sin(t * 46);
    p.lf[1] += 0.17 * k;
    p.rf[1] += 0.2 * k;
    p.lf[2] += 0.16 * (k - late) + 0.1 * k;
    p.rf[2] += 0.16 * (k - late) + 0.12 * k;
    p.hr[0] -= 8 * k;
    p.ch[0] -= 5 * k;
    p.hd[0] += 6 * k;
    p.hd[2] += shake * 1.4;
    p.lf[0] += shake * 0.008;
    p.rf[0] += shake * 0.008;
  },
  mood: -0.5,
};
const wide = pose(
  {
    lh: [0.82, 1.5, 0.12],
    le: [0.2, -1, -0.4],
    hr: [2, 0, -6],
    ch: [-8, 0, -4],
    hd: [-10, 10, 6],
    lf: [0.34, 0.22, 0.02],
    lk: [0.5, 0.1, 1],
    lfp: [50, 20],
    rf: [-0.1, 0.5, 0.14],
    rk: [-0.3, 0.5, 1],
  },
  POSES.hangReach,
);
const narrow = pose(
  {
    lh: [0.1, 1.36, 0.24],
    le: [1, -0.8, 0],
    hr: [2, 0, 0],
    ch: [-2, 0, 0],
    hd: [-6, 0, 0],
    lf: [0.06, 0.14, -0.04],
    lfp: [66, 2],
    rf: [-0.04, 0.3, 0.06],
    rk: [-0.2, 0.4, 1],
    rfp: [60, -4],
  },
  POSES.hangReach,
);
const twirl: Act = {
  stance: 'hang',
  length: 5.2,
  keys: [
    [0, wide],
    [1.1, wide],
    [2, narrow],
    [2.9, narrow],
    [3.9, wide],
    [5.2, POSES.hangReach],
  ],
  /* winds up the other way, spins faster with his limbs pulled in, opens up to brake, swings a little past */
  turn: t => -26 * ss(0.2, 0.9, t) + 758 * ss(0.8, 4.3, t) - 12 * ss(4.2, 5.2, t),
};
const lookDown = pose(
  {lh: [0.18, 1.34, 0.34], le: [0.25, -1, -0.4], webL: 0.55, hd: [30, 10, 0], ch: [0, -4, 0]},
  POSES.hangReach,
);
const threadPhone: Act = {
  stance: 'hang',
  length: 6.6,
  keys: [
    [0, lookDown],
    [2.4, lookDown],
    /* he looks up, thinks, and types the answer */
    [2.9, pose({hd: [-10, -14, 8], ch: [-6, -4, 0], lh: [0.24, 1.26, 0.34]}, lookDown)],
    [3.9, pose({hd: [-12, -20, 8], ch: [-6, -4, 0], lh: [0.24, 1.26, 0.34]}, lookDown)],
    [4.5, lookDown],
    [6.6, lookDown],
  ],
  live(p, t) {
    p.lh[1] += 0.012 * (Math.max(0, Math.sin(t * 4.2)) ** 6 + during(t, 4.6, 6.2) * Math.max(0, Math.sin(t * 13)) ** 2);
    /* the free leg swings along */
    p.lf[2] += 0.05 * Math.sin(t * 1.7);
    p.lfp[0] += 8 * Math.sin(t * 1.7 - 0.8);
  },
  prop: {name: 'phone', hand: 'L', from: 0.3, to: 6.5},
};

/* ---- on a web: fists and soles hold its threads, he moves between them ---- */
const LIMBS = ['rh', 'lf', 'lh', 'rf'] as const;
type Limb = (typeof LIMBS)[number];
/** the same grip somewhere else on the web: how far the body has gone, and each hand and foot */
const ACROSS = [-0.25, 0.2] as const;
function crawled(body: number, limbs: Record<Limb, number>, lifted: Limb[] = [], sway = 0) {
  const p = pose({hips: [0, 0, 0]}, POSES.cling);
  p.hips = [POSES.cling.hips[0] + ACROSS[0] * body, POSES.cling.hips[1] + ACROSS[1] * body, POSES.cling.hips[2]];
  p.hr = [-6, -4 + sway * 0.6, sway];
  p.ch = [-2, -3, 2 - sway * 0.8];
  p.hd = [4, -26 * Math.min(1, body * 2), 2];
  for (const k of LIMBS) {
    const [x, y, z] = POSES.cling[k];
    p[k] = [x + ACROSS[0] * limbs[k], y + ACROSS[1] * limbs[k], z + (lifted.includes(k) ? 0.15 : 0)];
  }
  return p;
}
/* hand and opposite foot go together, as a spider and a climber do it */
const STRIDE = 0.62,
  PAUSED = 1.7;
const crawlKeys = () => {
  const keys: [number, typeof sitting][] = [[0, POSES.cling]],
    at: Record<Limb, number> = {rh: 0, lf: 0, lh: 0, rf: 0};
  let t = 0.2;
  const stride = (pair: Limb[], to: number, body: number, sway: number) => {
    const half = {...at};
    for (const k of pair) half[k] = (at[k] + to) / 2;
    for (const k of pair) at[k] = to;
    keys.push([t + STRIDE * 0.45, crawled(body - 0.12 * Math.sign(to - half[pair[0]]), half, pair, sway)]);
    keys.push([t + STRIDE, crawled(body, {...at}, [], sway * 0.4)]);
    t += STRIDE;
  };
  stride(['rh', 'lf'], 0.5, 0.25, 7);
  stride(['lh', 'rf'], 0.5, 0.5, -7);
  stride(['rh', 'lf'], 1, 0.75, 7);
  stride(['lh', 'rf'], 1, 1, -7);
  /* a good look at what is stuck there */
  const look = crawled(1, at);
  look.hd = [6, -44, -8];
  look.hips[2] += 0.06;
  keys.push([t + 0.5, look], [t + PAUSED - 0.3, look]);
  t += PAUSED;
  stride(['lh', 'rf'], 0.5, 0.75, 7);
  stride(['rh', 'lf'], 0.5, 0.5, -7);
  stride(['lh', 'rf'], 0, 0.25, 7);
  stride(['rh', 'lf'], 0, 0, -7);
  keys.push([t + 0.5, POSES.cling]);
  return keys;
};
const steps = crawlKeys();
const crawl: Act = {stance: 'cling', length: steps[steps.length - 1][0], keys: steps};

const hello = pose(
  {lh: [0.52, 1.72, 0.26], le: [1, -0.6, 0], webL: 0, hips: [-0.04, 0.97, 0.19], hd: [4, 6, -6], ch: [-2, 4, -4]},
  POSES.cling,
);
const wave: Act = {
  stance: 'cling',
  length: 3.4,
  keys: [
    [0, hello],
    [3.4, hello],
  ],
  live(p, t) {
    const wag = Math.sin(t * 8.5);
    p.lh[0] += wag * 0.1;
    p.ch[2] += wag * 1.5;
  },
};
/* one side stays on the web, the other swings out toward the reader like a door */
const leanOut = pose(
  {
    hips: [-0.16, 0.95, 0.3],
    hr: [6, -38, -8],
    sp: [2, -6, 0],
    ch: [-4, -8, 2],
    hd: [-4, 34, 8],
    lh: [0.42, 1.5, 0.86],
    le: [1, -0.6, -0.2],
    webL: 0,
    lf: [0.12, 0.56, 0.56],
    lk: [0.6, 0.5, 1],
    lfp: [40, 10],
    soleL: 0,
  },
  POSES.cling,
);
const swingOut: Act = {
  stance: 'cling',
  length: 5,
  keys: [
    [0, POSES.cling],
    [0.35, pose({hips: [0.04, 0.93, 0.13], hr: [-4, 4, 0]}, POSES.cling)],
    [1.1, leanOut],
    [3.8, leanOut],
    [4.6, POSES.cling],
    [5, POSES.cling],
  ],
  live(p, t) {
    const k = during(t, 0.9, 4, 0.6);
    p.hips[2] += 0.03 * k * Math.sin(t * 2.2);
    p.lf[1] += 0.05 * k * Math.sin(t * 2.2 - 0.8);
    p.lh[1] += 0.03 * k * Math.sin(t * 2.2 - 0.5);
  },
  sign: t => ({L: during(t, 0.9, 3.9)}),
  mood: 0.3,
};

export const aloft = {lounge, beamPhone, pullUps, twirl, threadPhone, crawl, wave, swingOut};
