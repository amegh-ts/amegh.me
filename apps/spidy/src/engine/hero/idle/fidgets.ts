/* the small things between the big ones: a few poses each, nothing held */
import {POSES} from '../poses';
import {during, pose, type Act} from './act';
import {easy} from './standing';

const short = (length: number, stance: Act['stance'], keys: Act['keys'], more?: Partial<Act>): Act => ({
  stance,
  length,
  keys,
  ...more,
});

const left = pose({hd: [2, 46, 2], ch: [0, 10, -2], sp: [0, 4, -4]}, easy),
  right = pose({hd: [-8, -48, -3], ch: [0, -11, -3], sp: [0, -4, -5]}, easy);
const lookAround = short(3.6, 'stand', [
  [0, easy],
  [0.8, left],
  [1.6, left],
  [2.4, right],
  [3.1, right],
  [3.6, easy],
]);

const scratch = pose({rh: [-0.2, 1.78, -0.04], re: [-1, 0.1, 0.3], hd: [8, -6, -9], ch: [0, -4, 2]}, easy);
const scratchHead = short(
  3,
  'stand',
  [
    [0, easy],
    [0.8, scratch],
    [2.2, scratch],
    [3, easy],
  ],
  {
    live(p, t) {
      p.rh[1] += 0.018 * Math.sin(t * 17) * during(t, 0.9, 2.1, 0.2);
    },
  },
);

const wrist = pose({lh: [0.04, 1.28, 0.3], le: [1, -0.6, -0.2], hd: [30, 12, 5], ch: [4, 5, -3]}, easy),
  tap = pose({rh: [-0.05, 1.33, 0.32], re: [-1, -0.6, -0.1]}, wrist);
const checkWrist = short(3.2, 'stand', [
  [0, easy],
  [0.7, wrist],
  [1.2, tap],
  [2, tap],
  [2.5, wrist],
  [3.2, easy],
]);

const shrug = pose({sp: [-4, 0, -3], ch: [-9, -4, -2], hd: [-8, 0, 0], lh: [0.46, 1.0, -0.14]}, easy),
  hunch = pose({sp: [6, 0, -4], ch: [8, -5, -3], hd: [10, 0, 0], lh: [0.3, 0.98, 0.24], rh: [-0.26, 0.98, 0.26]}, easy);
const rollShoulders = short(3, 'stand', [
  [0, easy],
  [0.6, hunch],
  [1.3, pose({rh: [-0.46, 1.0, -0.14]}, shrug)],
  [1.9, hunch],
  [2.4, pose({rh: [-0.46, 1.0, -0.14]}, shrug)],
  [3, easy],
]);

/* ---- getting his breath back ---- */
const loose = pose({lh: [0.46, 0.96, 0.14], rh: [-0.46, 0.96, 0.14], hd: [8, 0, 0], ch: [3, -4, -3]}, easy);
const shakeArms = short(
  2.8,
  'stand',
  [
    [0, easy],
    [0.5, loose],
    [2.2, loose],
    [2.8, easy],
  ],
  {
    live(p, t) {
      const k = during(t, 0.4, 2.3, 0.25),
        wag = Math.sin(t * 19) * k;
      p.lh[0] += 0.04 * wag;
      p.rh[0] += 0.04 * wag;
      p.lh[1] += 0.025 * Math.abs(wag);
      p.rh[1] += 0.025 * Math.abs(wag);
    },
  },
);

/* hands above the knees, back flat, head hanging, then coming up */
const resting = pose({
  hips: [0, 0.9, -0.18],
  hr: [30, 0, 0],
  sp: [12, 0, 0],
  ch: [8, 0, 0],
  hd: [-6, 0, 0],
  lh: [0.21, 0.66, 0.2],
  le: [1, 0.1, -0.3],
  rh: [-0.21, 0.66, 0.2],
  re: [-1, 0.1, -0.3],
  lf: [0.2, 0.085, 0.02],
  lfp: [0, 14],
  rf: [-0.2, 0.085, 0.02],
  rfp: [0, -14],
});
const handsOnKnees = short(
  4.6,
  'stand',
  [
    [0, easy],
    [1, resting],
    [3.4, resting],
    [4.6, easy],
  ],
  {
    fade: 0.9,
    mood: -0.6,
    live(p, t) {
      /* heavy breaths lift his back */
      const breath = Math.sin(t * 4.4) * during(t, 0.9, 3.5, 0.4);
      p.sp[0] -= 3 * breath;
      p.ch[0] -= 3 * breath;
      p.hips[1] += 0.008 * breath;
      p.hd[0] += 8 * during(t, 2.4, 3.8, 0.6);
    },
  },
);

/* ---- on the beam ---- */
const sat = pose({rf: [-0.15, -0.42, 0.38], rk: [-0.12, 0.6, 1], rfp: [14, -8]}, POSES.sit);
const seatLook = short(3.8, 'seat', [
  [0, sat],
  [0.9, pose({hd: [12, 42, 0], ch: [0, 9, 0]}, sat)],
  [1.8, pose({hd: [14, 40, 0], ch: [0, 9, 0]}, sat)],
  [2.7, pose({hd: [4, -44, 0], ch: [0, -9, 0]}, sat)],
  [3.8, sat],
]);
const reach = pose(
  {
    lh: [0.34, 1.34, 0.08],
    le: [1, -0.4, -0.3],
    rh: [-0.34, 1.34, 0.08],
    re: [-1, -0.4, -0.3],
    sp: [-6, 0, 0],
    ch: [-9, 0, 0],
    hd: [-12, 0, 0],
  },
  sat,
);
const seatReach = short(3.4, 'seat', [
  [0, sat],
  [1, reach],
  [2.3, reach],
  [3.4, sat],
]);

/* ---- on a thread, the right hand keeps hold ---- */
const hung = POSES.hangReach;
const hangLook = short(3.6, 'hang', [
  [0, hung],
  [0.9, pose({hd: [18, 38, 0], ch: [0, 8, 0]}, hung)],
  [1.7, pose({hd: [20, 36, 0], ch: [0, 8, 0]}, hung)],
  [2.7, pose({hd: [-12, -34, 0], ch: [0, -7, 0]}, hung)],
  [3.6, hung],
]);
const dangle = pose({lh: [0.46, 1.0, 0.16], le: [1, -0.4, -0.4], webL: 0, hd: [14, 24, 4]}, hung);
const shakeHand = short(
  2.8,
  'hang',
  [
    [0, hung],
    [0.6, dangle],
    [2.2, dangle],
    [2.8, hung],
  ],
  {
    live(p, t) {
      const wag = Math.sin(t * 19) * during(t, 0.5, 2.3, 0.25);
      p.lh[0] += 0.05 * wag;
      p.lh[1] += 0.03 * Math.abs(wag);
    },
  },
);

/* ---- on a web: hands and soles keep their grip ---- */
const clung = POSES.cling;
const clingLook = short(3.8, 'cling', [
  [0, clung],
  [1, pose({hd: [16, -36, -6], ch: [2, -6, 0]}, clung)],
  [1.9, pose({hd: [18, -34, -6], ch: [2, -6, 0]}, clung)],
  [2.9, pose({hd: [-18, 30, 6], ch: [-2, 6, 0]}, clung)],
  [3.8, clung],
]);

export const fidgets = {
  lookAround,
  scratchHead,
  checkWrist,
  rollShoulders,
  shakeArms,
  handsOnKnees,
  seatLook,
  seatReach,
  hangLook,
  shakeHand,
  clingLook,
};
