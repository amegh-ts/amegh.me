import {smoothstep as ss} from '@/engine/lib/math';
import {mirror} from '../poseBlend';
import type {Pose} from '../poses';
import {during, pose, type Act} from './act';

/* weight on a straight left leg, right knee loose: hip up on that side, shoulders the other way */
const easy = pose({
  hips: [0.075, 1.07, 0.015],
  hr: [2, 5, 4],
  sp: [0, 0, -5],
  ch: [1, -5, -3],
  hd: [0, 0, 2],
  lh: [0.42, 0.93, 0.08],
  le: [0.5, 0, -1],
  rh: [-0.33, 0.93, 0.1],
  re: [-0.5, 0, -1],
  lf: [0.12, 0.085, -0.02],
  lfp: [0, 14],
  rf: [-0.2, 0.085, 0.12],
  rk: [-0.35, 0, 1],
  rfp: [0, -26],
});
const handOnHip = {lh: [0.31, 1.1, 0.02], le: [1, 0.1, -0.6]} satisfies Partial<typeof easy>;

/* ---- phone ---- */
const pocket = pose({rh: [-0.27, 1.0, -0.06], re: [-0.7, 0.1, -1], hd: [16, -20, -4], ch: [3, -14, -3]}, easy),
  reading = pose(
    {...handOnHip, rh: [-0.17, 1.3, 0.33], re: [-0.25, -1, -0.45], hd: [30, -8, 3], ch: [4, -3, -3], webR: 0.55},
    easy,
  ),
  amused = pose({ch: [-7, 4, -2], sp: [-4, 0, -4], hd: [10, 8, 9], rh: [-0.2, 1.24, 0.32]}, reading),
  again = pose({hd: [32, -6, -4], hips: [0.045, 1.068, 0.015]}, reading);
const phone: Act = {
  stance: 'stand',
  length: 8.8,
  face: 24,
  keys: [
    [0, pose({rh: [-0.36, 1.02, 0.24], re: [-0.8, -0.4, -1]}, pocket)],
    [0.3, pose({rh: [-0.36, 1.02, 0.24], re: [-0.8, -0.4, -1]}, pocket)],
    [0.95, pocket],
    [1.65, reading],
    [2.6, again],
    [4.5, reading],
    [4.75, pose({hd: [36, -8, 3], ch: [7, -3, -3]}, reading)],
    [5.2, amused],
    [6.4, amused],
    [7, again],
    [7.6, again],
    [8.35, pocket],
    [8.8, pose({rh: [-0.36, 1.02, 0.24], re: [-0.8, -0.4, -1]}, pocket)],
  ],
  live(p, t) {
    /* the thumb flicks, he chuckles at something */
    p.rh[1] += 0.012 * Math.max(0, Math.sin(t * 4.2)) ** 6;
    p.ch[0] += 2 * Math.sin(t * 17) * during(t, 5, 6.4);
  },
  prop: {name: 'phone', hand: 'R', from: 0.95, to: 8.2},
};

/* ---- selfie with the web-shooting hand ---- */
const smile = pose(
  {
    hips: [-0.05, 1.06, 0.03],
    hr: [0, -10, -4],
    sp: [-2, 0, 5],
    ch: [-4, 8, 4],
    hd: [-8, 24, 8],
    lh: [0.54, 1.7, 0.42],
    le: [0.3, -1, 0],
    webL: 0.5,
    rh: [-0.44, 1.5, 0.34],
    re: [-0.7, -1, -0.1],
    lf: [0.22, 0.085, 0.1],
    lfp: [0, 26],
    rf: [-0.12, 0.085, -0.02],
    rfp: [0, -12],
  },
  easy,
);
const other = pose(
    {
      hd: [-12, 26, -10],
      rh: [-0.5, 1.8, 0.22],
      re: [-1, -0.6, 0],
      ch: [-8, 8, -4],
      sp: [-4, 0, -4],
      hips: [0.03, 0.95, 0],
    },
    smile,
  ),
  dip = pose({hips: [-0.02, 0.92, 0], rh: [-0.42, 1.3, 0.32], hd: [2, 22, 2]}, smile);
const selfie: Act = {
  stance: 'stand',
  length: 6.6,
  face: -8,
  keys: [
    [0, pose({lh: [0.3, 0.96, -0.02], hd: [12, 14, 0]}, easy)],
    [0.5, pose({lh: [0.3, 0.96, -0.02], hd: [12, 14, 0]}, easy)],
    [1.4, smile],
    [3.1, smile],
    [3.4, dip],
    [3.85, other],
    [5.4, other],
    [6.6, pose({lh: [0.2, 1.3, 0.34], le: [0.25, -1, -0.4], hd: [28, 8, 0], webL: 0.5}, easy)],
  ],
  sign: t => ({R: during(t, 0.9, 5.8)}),
  prop: {name: 'phone', hand: 'L', from: 0.55, to: 6.6},
};

/* ---- a ball of web, tossed from hand to hand ---- */
const spinning = pose(
  {
    lh: [0.13, 1.22, 0.34],
    le: [0.8, -1, -0.3],
    rh: [-0.13, 1.22, 0.34],
    re: [-0.8, -1, -0.3],
    hd: [28, 0, 0],
    ch: [5, 0, -3],
    webL: 0.45,
    webR: 0.45,
  },
  easy,
);
const juggling = pose(
  {
    hips: [0, 1.045, 0],
    hr: [2, 0, 0],
    sp: [0, 0, 0],
    ch: [0, 0, 0],
    hd: [-10, 0, 0],
    lh: [0.3, 1.14, 0.36],
    le: [0.4, -1, -0.6],
    rh: [-0.3, 1.14, 0.36],
    re: [-0.4, -1, -0.6],
    lf: [0.19, 0.085, 0.02],
    lfp: [0, 18],
    rf: [-0.19, 0.085, 0.02],
    rfp: [0, -18],
  },
  easy,
);
/** seconds: he winds the ball, then throws it over every `beat` */
export const BALL = {throws: 1.9, beat: 0.92, count: 6};
const ballEnd = BALL.throws + BALL.beat * BALL.count;
const ball: Act = {
  stance: 'stand',
  length: ballEnd + 0.9,
  face: 6,
  keys: [
    [0, spinning],
    [1.5, spinning],
    [1.9, juggling],
    [ballEnd, juggling],
    [ballEnd + 0.9, easy],
  ],
  live(p, t) {
    const wind = during(t, 0, 1.7);
    p.lh[1] += 0.05 * Math.sin(t * 15) * wind;
    p.lh[2] += 0.05 * Math.cos(t * 15) * wind;
    p.rh[1] -= 0.05 * Math.sin(t * 15) * wind;
    p.rh[2] -= 0.05 * Math.cos(t * 15) * wind;
    if (t < BALL.throws || t > ballEnd) return;
    /* a hand dips before it throws and gives way when it catches */
    const q = (t - BALL.throws) / BALL.beat,
      k = Math.floor(q),
      f = q - k,
      [from, to] = k % 2 ? [p.lh, p.rh] : [p.rh, p.lh];
    from[1] += 0.2 * Math.sin(Math.PI * Math.min(1, f * 2.4)) - 0.05 * (1 - ss(0, 0.2, f));
    to[1] -= 0.07 * ss(0.8, 1, f);
    p.hd[1] += (k % 2 ? -1 : 1) * (f - 0.5) * 34;
    p.hd[0] -= 12 * Math.sin(Math.PI * f);
    /* knees give for the throw and for the catch, weight goes over with the ball */
    p.hips[0] += (k % 2 ? -1 : 1) * (ss(0.1, 0.9, f) - 0.5) * 0.09;
    p.hips[1] -= 0.045 * (1 - ss(0, 0.3, f)) + 0.045 * ss(0.75, 1, f);
    p.ch[2] += (k % 2 ? 1 : -1) * (ss(0.1, 0.9, f) - 0.5) * 7;
  },
  prop: {name: 'ball', hand: 'R', from: 0.3, to: ballEnd + 0.6},
};

/* ---- his web-shooters need a look ---- */
const inspect = pose(
  {
    lh: [0.02, 1.32, 0.34],
    le: [1, -0.5, -0.1],
    rh: [-0.13, 1.41, 0.33],
    re: [-1, -0.5, 0],
    hd: [34, 4, -6],
    ch: [6, 6, -3],
  },
  easy,
);
const testing = pose(
    {
      hips: [-0.03, 1.0, 0.03],
      hr: [2, 12, -2],
      sp: [0, 4, 2],
      lh: [0.3, 1.5, 0.58],
      le: [0.4, -1, -0.2],
      rh: [-0.31, 1.1, 0.02],
      re: [-1, 0.1, -0.6],
      hd: [-2, -6, 4],
      ch: [-3, 8, 2],
      lf: [0.2, 0.085, 0.2],
      rf: [-0.15, 0.085, -0.08],
      rfp: [0, -30],
    },
    easy,
  ),
  cocked = pose({lh: [0.34, 1.36, 0.2], le: [0.8, -1, -0.6], ch: [2, 18, 2], hips: [0.05, 0.99, -0.02]}, testing);
const shooters: Act = {
  stance: 'stand',
  length: 6.7,
  face: 14,
  keys: [
    [0, inspect],
    [2.1, inspect],
    [2.45, cocked],
    [2.75, testing],
    [3.9, testing],
    [4.4, mirror(inspect)],
    [5.8, mirror(inspect)],
    [6.7, easy],
  ],
  live(p, t) {
    /* taps on the shooter, then flicks the wrist twice to try it */
    const tap = Math.max(0, Math.sin(t * 9)) ** 3 * 0.035;
    p.rh[1] += tap * during(t, 0.4, 2.1);
    p.lh[1] += tap * during(t, 4.5, 5.8);
    p.lh[2] -= 0.09 * Math.max(0, Math.sin((t - 2.9) * 8)) * during(t, 2.9, 3.8, 0.1);
  },
  sign: t => ({L: during(t, 2.6, 3.9, 0.2)}),
};

/* ---- warming up ---- */
const tall = pose(
  {
    hips: [0, 1.072, 0.015],
    hr: [0, 0, 0],
    sp: [-3, 0, 0],
    ch: [-5, 0, 0],
    hd: [-10, 0, 0],
    lh: [0.085, 2.12, 0.05],
    le: [1, 0, 0],
    rh: [-0.085, 2.12, 0.05],
    re: [-1, 0, 0],
    lf: [0.2, 0.085, 0],
    lfp: [0, 16],
    rf: [-0.2, 0.085, 0],
    rk: [-0.18, 0, 1],
    rfp: [0, -16],
  },
  easy,
);
const bent = pose(
  {
    hips: [-0.07, 1.0, 0],
    hr: [0, 0, -7],
    sp: [-2, 0, -15],
    ch: [-4, 0, -15],
    hd: [0, 0, -8],
    lh: [0.62, 1.87, 0.05],
    rh: [0.44, 1.98, 0.05],
  },
  tall,
);
const across = pose(
  {
    lh: [-0.34, 1.52, 0.2],
    le: [0.6, -0.4, 0.6],
    rh: [0, 1.42, 0.46],
    re: [-0.6, -1, 0.6],
    ch: [0, -16, -3],
    hd: [0, 30, 0],
    sp: [0, -6, -5],
  },
  easy,
);
const open = pose({lh: [0.36, 1.34, 0.4], le: [0.7, -1, -0.2], rh: [-0.36, 1.34, 0.4], re: [-0.7, -1, -0.2]}, easy);
const stretch: Act = {
  stance: 'stand',
  length: 9.8,
  face: 0,
  keys: [
    [0, tall],
    [1.1, tall],
    [2, bent],
    [3, bent],
    [3.9, mirror(bent)],
    [4.9, mirror(bent)],
    [5.8, across],
    [6.9, across],
    [7.35, open],
    [7.85, mirror(across)],
    [8.8, mirror(across)],
    [9.25, open],
    [9.8, easy],
  ],
};

/* ---- push-ups ---- */
const plank = pose({
  hips: [0, 0.53, -0.07],
  hr: [66, 0, 0],
  hd: [-38, 0, 0],
  lh: [0.27, 0.13, 0.38],
  le: [0.8, 0.3, -0.8],
  rh: [-0.27, 0.13, 0.38],
  re: [-0.8, 0.3, -0.8],
  lf: [0.12, 0.13, -0.93],
  lk: [0.1, -1, 0.3],
  lfp: [66, 0],
  rf: [-0.12, 0.13, -0.93],
  rk: [-0.1, -1, 0.3],
  rfp: [66, 0],
});
const low = pose({hips: [0, 0.31, -0.01], hr: [80, 0, 0], hd: [-48, 0, 0]}, plank);
const squat = pose({
  hips: [0, 0.45, -0.2],
  hr: [40, 0, 0],
  sp: [16, 0, 0],
  ch: [6, 0, 0],
  hd: [-44, 0, 0],
  lh: [0.27, 0.13, 0.4],
  le: [0.9, 0.3, -0.4],
  rh: [-0.27, 0.13, 0.4],
  re: [-0.9, 0.3, -0.4],
  lf: [0.18, 0.1, -0.12],
  lk: [0.4, 0.3, 1],
  lfp: [16, 14],
  rf: [-0.18, 0.1, -0.12],
  rk: [-0.4, 0.3, 1],
  rfp: [16, -14],
});
const REPS = 5,
  REP = 1.1;
/* feet jump back and forth, they never drag through the floor */
const jump = pose(
  {
    hips: [0, 0.6, -0.12],
    hr: [58, 0, 0],
    lf: [0.16, 0.24, -0.5],
    lk: [0.3, 0, 1],
    lfp: [50, 6],
    rf: [-0.16, 0.24, -0.5],
    rk: [-0.3, 0, 1],
    rfp: [50, -6],
  },
  plank,
);
const DOWN = 1.95,
  UP_AGAIN = DOWN + REPS * REP;
const pushUps: Act = {
  stance: 'stand',
  length: UP_AGAIN + 1.4,
  face: 68,
  air: t => {
    const jumps = Math.max(during(t, 0.72, 1.5, 0.12), during(t, UP_AGAIN + 0.05, UP_AGAIN + 0.8, 0.12));
    return {L: jumps, R: jumps};
  },
  keys: [
    [0, squat],
    [0.75, squat],
    [1.12, jump],
    [1.5, plank],
    ...Array.from({length: REPS}, (_, i): [number, typeof plank][] => [
      [DOWN + i * REP, plank],
      /* down with control, up with a push */
      [DOWN + (i + 0.58) * REP, low],
    ]).flat(),
    [UP_AGAIN, plank],
    [UP_AGAIN + 0.4, jump],
    [UP_AGAIN + 0.8, squat],
    [UP_AGAIN + 1.4, squat],
  ],
};

/* ---- Kalaripayattu, the martial art of Kerala ---- */
const palms = {
  lh: [0.034, 1.3, 0.25],
  le: [0.8, -1, -0.2],
  rh: [-0.034, 1.3, 0.25],
  re: [-0.8, -1, -0.2],
  palms: 1,
} satisfies Partial<typeof easy>;
const greet = pose({...palms, hips: [0, 1.072, 0.015], hd: [2, 0, 0], lf: [0.12, 0.085, 0], rf: [-0.12, 0.085, 0]});
const lion = pose({
  hips: [0, 0.6, 0.02],
  hr: [10, 0, 0],
  sp: [6, 0, 0],
  ch: [2, 0, 0],
  hd: [-16, 0, 0],
  lh: [0.22, 1.24, 0.56],
  le: [0.8, -0.7, -0.2],
  rh: [-0.3, 1.06, 0.34],
  re: [-0.9, -0.6, -0.4],
  lf: [0.16, 0.085, 0.5],
  lk: [0.4, 0.2, 1],
  lfp: [0, 10],
  rf: [-0.24, 0.1, -0.58],
  rk: [-0.5, 0, 1],
  rfp: [20, -40],
});
const highKick = pose({
  hips: [0, 0.99, 0],
  hr: [-14, 0, 0],
  sp: [8, 0, 0],
  ch: [6, 0, 0],
  hd: [2, 0, 0],
  lh: [0.62, 1.3, -0.08],
  le: [0.4, -0.3, -1],
  rh: [-0.6, 1.36, 0.2],
  re: [-0.6, -0.6, -0.7],
  lf: [0.08, 0.085, 0.02],
  rf: [-0.06, 1.62, 0.72],
  rk: [-0.2, 1, 0.3],
  rfp: [-50, 0],
});
const knee = pose(
  {rf: [-0.1, 0.72, 0.16], rk: [-0.25, 0.7, 1], rfp: [40, 0], hr: [-4, 0, 0], hips: [0.03, 0.97, 0]},
  highKick,
);
const sweep = pose({
  hips: [-0.03, 0.42, -0.02],
  hr: [22, 0, 0],
  sp: [12, 0, 0],
  ch: [4, 0, 0],
  hd: [-32, 0, 0],
  lh: [0.4, 0.95, 0.4],
  le: [0.8, -0.3, -0.6],
  rh: [-0.62, 1.05, 0.06],
  re: [-0.4, -0.2, -1],
  lf: [0.03, 0.1, 0.04],
  lk: [0.4, 0.4, 1],
  lfp: [14, 10],
  rf: [-0.84, 0.13, 0.22],
  rk: [-0.4, 1, 0.4],
  rfp: [0, -30],
});
/** the same pose, further forward: he travels over the foot that carries him */
const ahead = (p: Pose, d: number) =>
  pose(
    Object.fromEntries((['hips', 'lh', 'rh', 'lf', 'rf'] as const).map(k => [k, [p[k][0], p[k][1], p[k][2] + d]])),
    p,
  );
const kalari: Act = {
  stance: 'stand',
  length: 10.1,
  face: 40,
  keys: [
    [0, greet],
    [1.1, greet],
    [1.95, lion],
    [2.6, lion],
    [2.85, pose({hips: [0, 0.55, -0.06], ch: [8, -8, 0]}, lion)],
    [3.2, ahead(knee, 0.46)],
    [3.45, ahead(highKick, 0.46)],
    [3.63, ahead(highKick, 0.46)],
    [3.95, ahead(knee, 0.46)],
    [4.5, lion],
    [5.3, sweep],
    [6.4, sweep],
    [7.3, mirror(lion)],
    [8.2, mirror(lion)],
    [9.1, greet],
    [10.1, greet],
  ],
  air: t => ({R: Math.max(during(t, 2.85, 4.5, 0.2), during(t, 5, 6.6, 0.25))}),
  turn: t => 360 * ss(5.2, 6.5, t),
  mood: -0.5,
};

/* ---- namaste ---- */
const upright = pose({hips: greet.hips, lf: greet.lf, rf: greet.rf}, easy);
const bow = pose(
  {
    hr: [8, 0, 0],
    hips: [0, 1.045, -0.04],
    sp: [14, 0, 0],
    ch: [10, 0, 0],
    hd: [18, 0, 0],
    lh: [0.034, 1.24, 0.4],
    rh: [-0.034, 1.24, 0.4],
  },
  greet,
);
const namaste: Act = {
  stance: 'stand',
  length: 6.6,
  fade: 1.15,
  face: 0,
  /* he stands up first, then the hands meet; they part again before he sits down */
  keys: [
    [0, upright],
    [0.9, upright],
    [1.8, greet],
    [2.4, greet],
    [3.3, bow],
    [4, bow],
    [4.8, greet],
    [5.2, greet],
    [6, upright],
    [6.6, upright],
  ],
};

/* ---- shoulders first, then everything else ---- */
const BEAT = 0.5;
/* on one leg, the other heel up; fists roll in front of the chest, hips and shoulders go opposite ways */
const groove = pose({
  hips: [0.11, 0.99, 0.01],
  hr: [4, 12, 7],
  sp: [0, -6, -9],
  ch: [0, -10, -7],
  hd: [2, 10, 6],
  lh: [0.33, 1.16, 0.3],
  le: [0.8, -1, -0.5],
  rh: [-0.27, 1.38, 0.32],
  re: [-1, -0.8, -0.2],
  webL: 0.8,
  webR: 0.8,
  lf: [0.19, 0.085, 0],
  lk: [0.25, 0, 1],
  lfp: [0, 20],
  rf: [-0.19, 0.13, 0.06],
  rk: [-0.1, 0.1, 1],
  rfp: [24, -14],
});
/* both arms up and wide, bouncing from the shoulders */
const cheer = pose(
  {
    hips: [0.05, 0.95, 0],
    hr: [4, 6, 3],
    sp: [-2, 0, -4],
    ch: [-6, 0, -5],
    hd: [-6, 0, 6],
    lh: [0.52, 1.88, 0.16],
    le: [1, -0.8, 0],
    rh: [-0.5, 1.74, 0.18],
    re: [-1, -0.8, 0],
    webL: 0,
    webR: 0,
  },
  groove,
);
const windUp = pose(
    {
      hips: [0.06, 0.93, -0.03],
      hr: [6, 16, 0],
      ch: [4, 14, 0],
      rh: [-0.3, 1.24, 0.16],
      re: [-0.8, -1, -0.6],
      hd: [4, -20, 0],
    },
    groove,
  ),
  point = pose(
    {
      hips: [-0.06, 0.98, 0.06],
      hr: [2, -8, -4],
      sp: [0, 0, 4],
      ch: [-4, -6, 4],
      hd: [-4, 10, 8],
      rh: [-0.24, 1.5, 0.6],
      re: [-0.6, -1, 0],
      lh: [0.32, 1.1, 0.02],
      le: [1, 0.1, -0.6],
    },
    mirror(groove),
  );
const dance: Act = {
  stance: 'stand',
  length: BEAT * 17,
  face: 0,
  keys: [
    ...Array.from({length: 8}, (_, i): [number, typeof groove] => [i * BEAT, i % 2 ? mirror(groove) : groove]),
    ...Array.from({length: 5}, (_, i): [number, typeof groove] => [(8 + i) * BEAT, i % 2 ? mirror(cheer) : cheer]),
    [13.2 * BEAT, windUp],
    [14 * BEAT, point],
    [17 * BEAT, point],
  ],
  live(p, t) {
    /* down on the beat, up between: the whole body bounces, the head a little later */
    const on = 1 - ss(13 * BEAT, 14 * BEAT, t),
      hit = Math.cos((2 * Math.PI * t) / BEAT),
      late = Math.cos((2 * Math.PI * (t - 0.07)) / BEAT);
    p.hips[1] -= 0.022 * (1 + hit) * on;
    p.hd[0] += 4 * late * on;
    p.lh[1] -= 0.03 * late * on;
    p.rh[1] -= 0.03 * late * on;
  },
  sign: t => ({R: during(t, 13.4 * BEAT, 17.6 * BEAT, 0.2)}),
};

/* ---- two fingers to the brow, then a flick toward the reader: goodbye ---- */
const brow = pose({...handOnHip, rh: [-0.27, 1.74, 0.17], re: [-1, -0.1, 0.1], hd: [6, 6, 5], ch: [-3, -4, -2]}, easy),
  flick = pose({rh: [-0.46, 1.72, 0.36], re: [-1, -0.6, -0.2], hd: [-5, 8, -4], ch: [-6, 6, 2]}, brow);
const salute: Act = {
  stance: 'stand',
  length: 4.4,
  face: 4,
  keys: [
    [0, pose(handOnHip, easy)],
    [0.7, pose({...handOnHip, rh: [-0.42, 1.3, 0.3], re: [-1, -0.6, -0.3]}, easy)],
    [1.2, brow],
    [1.9, brow],
    [2.15, flick],
    [3.0, flick],
    [4.4, pose(handOnHip, easy)],
  ],
  sign: t => ({R: during(t, 0.7, 3.4)}),
  mood: 0.3,
};

/* ---- legs crossed, city noise off ---- */
const lotus = pose({
  hips: [0, 0.17, -0.1],
  hr: [4, 0, 0],
  sp: [0, 0, 0],
  ch: [0, 0, 0],
  hd: [8, 0, 0],
  lh: [0.36, 0.36, 0.22],
  le: [0.5, -0.3, -1],
  rh: [-0.36, 0.36, 0.22],
  re: [-0.5, -0.3, -1],
  webL: 0.4,
  webR: 0.4,
  lf: [-0.12, 0.1, 0.18],
  lk: [1, 0.2, 0.55],
  lfp: [30, -40],
  rf: [0.14, 0.12, 0.35],
  rk: [-1, 0.2, 0.55],
  rfp: [30, 40],
});
/* one hand after the other goes to the ground behind him and lets him down */
const lower = pose(
  {
    hips: [0, 0.34, -0.16],
    hr: [-8, 0, 0],
    sp: [10, 0, 0],
    hd: [8, 0, 0],
    lh: [0.42, 0.13, -0.36],
    le: [0.6, 0.3, -1],
    rh: [-0.42, 0.13, -0.36],
    re: [-0.6, 0.3, -1],
    webL: 0,
    webR: 0,
    lf: [-0.02, 0.1, 0.16],
    rf: [0.05, 0.1, 0.36],
  },
  lotus,
);
/* and pushes himself up again from his sides */
const rise = pose(
  {
    hips: [0, 0.4, -0.16],
    hr: [16, 0, 0],
    hd: [-8, 0, 0],
    lh: [0.5, 0.42, 0.08],
    le: [1, 0.2, -0.6],
    rh: [-0.5, 0.42, 0.08],
    re: [-1, 0.2, -0.6],
  },
  lower,
);
const meditate: Act = {
  stance: 'stand',
  length: 9,
  face: 10,
  air: t => ({L: during(t, 0.45, 8.7, 0.3), R: during(t, 0.5, 8.75, 0.3)}),
  keys: [
    [0, lower],
    [0.6, lower],
    [1.45, lotus],
    [8.3, lotus],
    [9, rise],
  ],
  live(p, t) {
    const breath = Math.sin(t * 1.3);
    p.ch[0] -= 3 * breath;
    p.sp[0] -= 1.5 * breath;
    p.hd[0] += 3 * Math.sin(t * 1.3 - 0.6);
    p.hd[2] += 2.5 * Math.sin(t * 0.55);
  },
  mood: -1,
};

export const standing = {phone, selfie, ball, shooters, stretch, pushUps, kalari, namaste, dance, salute, meditate};
