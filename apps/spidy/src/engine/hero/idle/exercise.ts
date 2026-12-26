/* push-ups. He is one straight line that turns about his toes, his hands stay on one spot each, and the arms fold to let
   him down. The numbers come from the lengths of his limbs, so nothing has to give */
import {during, pose, type Act} from './act';
import {easy} from './standing';

const D = 180 / Math.PI;
/** where his ankles and wrists stay while he is down */
const ANKLE = {x: 0.12, y: 0.13, z: -0.93},
  WRIST = {x: 0.27, y: 0.12, z: 0.42},
  /* along the line of his body from the ankles: a leg all but straight, then on to the shoulders */
  TO_HIPS = 0.99,
  TO_SHOULDERS = 1.465,
  /* shoulder height with the arms long, and with the chest near the floor */
  HIGH = 0.742,
  LOW = 0.41;

/** `depth` 0 arms long, 1 chest down */
export function plankAt(depth: number) {
  const rise = Math.asin((HIGH + (LOW - HIGH) * depth - ANKLE.y) / TO_SHOULDERS),
    lean = 90 - rise * D;
  return pose({
    hips: [0, ANKLE.y + TO_HIPS * Math.sin(rise), ANKLE.z + TO_HIPS * Math.cos(rise)],
    hr: [lean, 0, 0],
    /* eyes on the floor a little ahead of his hands */
    hd: [-32 - 8 * depth, 0, 0],
    lh: [WRIST.x, WRIST.y, WRIST.z],
    le: [0.55, 0.25, -1],
    rh: [-WRIST.x, WRIST.y, WRIST.z],
    re: [-0.55, 0.25, -1],
    lf: [ANKLE.x, ANKLE.y, ANKLE.z],
    lk: [0.05, -1, 0.1],
    lfp: [66, 0],
    rf: [-ANKLE.x, ANKLE.y, ANKLE.z],
    rk: [-0.05, -1, 0.1],
    rfp: [66, 0],
  });
}

const plank = plankAt(0),
  low = plankAt(1);
const upright = pose({lf: [0.16, 0.085, 0], rf: [-0.16, 0.085, 0], rk: [-0.18, 0, 1], rfp: [0, -12]}, easy);
const squat = pose({
  hips: [0, 0.4, -0.2],
  hr: [55, 0, 0],
  sp: [16, 0, 0],
  ch: [6, 0, 0],
  hd: [-44, 0, 0],
  lh: [0.27, WRIST.y, 0.4],
  le: [0.9, 0.3, -0.4],
  rh: [-0.27, WRIST.y, 0.4],
  re: [-0.9, 0.3, -0.4],
  lf: [0.18, 0.1, -0.12],
  lk: [0.4, 0.3, 1],
  lfp: [16, 14],
  rf: [-0.18, 0.1, -0.12],
  rk: [-0.4, 0.3, 1],
  rfp: [16, -14],
});
/* feet jump back and forth, they never drag through the floor; the hands already carry him */
const jump = pose(
  {
    hips: [0, 0.56, -0.2],
    hr: [72, 0, 0],
    lf: [0.16, 0.24, -0.5],
    lk: [0.3, 0, 1],
    lfp: [50, 6],
    rf: [-0.16, 0.24, -0.5],
    rk: [-0.3, 0, 1],
    rfp: [50, -6],
  },
  plank,
);

/** seconds for each one; the last is hard work */
const REPS = [1.7, 1.7, 1.8, 2.2];
const DOWN = 2.9;
const starts = REPS.map((_, i) => DOWN + REPS.slice(0, i).reduce((a, b) => a + b, 0));
/** down over half of it, a moment at the bottom, a quicker push, and a breath with the arms long */
export const reps = starts.map((from, i) => ({
  from,
  bottom: [from + REPS[i] * 0.5, from + REPS[i] * 0.6] as const,
  top: from + REPS[i] * 0.86,
  to: from + REPS[i],
}));
export const UP_AGAIN = reps[reps.length - 1].to;

export const pushUps: Act = {
  stance: 'stand',
  length: UP_AGAIN + 2.4,
  face: 68,
  still: true,
  air: t => {
    const jumps = Math.max(during(t, 1.78, 2.52, 0.12), during(t, UP_AGAIN + 0.05, UP_AGAIN + 0.8, 0.12));
    return {L: jumps, R: jumps};
  },
  keys: [
    /* he turns side on while still standing, so the hands never slide round on the floor */
    [0, upright],
    [0.7, upright],
    [1.4, squat],
    [1.75, squat],
    [2.1, jump],
    [2.5, plank],
    ...reps.flatMap(({from, bottom, top}): [number, typeof plank][] => [
      [from, plank],
      [bottom[0], low],
      [bottom[1], low],
      [top, plank],
    ]),
    [UP_AGAIN, plank],
    [UP_AGAIN + 0.4, jump],
    [UP_AGAIN + 0.8, squat],
    [UP_AGAIN + 1.1, squat],
    [UP_AGAIN + 2, upright],
    [UP_AGAIN + 2.4, upright],
  ],
};
