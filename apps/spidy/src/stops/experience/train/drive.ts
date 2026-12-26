/* how the train gathers and loses speed. Numbers only */

export interface Train {
  x: number;
  v: number;
}

/** units/s²: about 1.8 m/s² pulling away, 3.5 braking */
export const PULL = 3,
  BRAKE = 6;

/** toward `speed`, no faster than a train can */
export function roll(train: Train, speed: number, dt: number) {
  train.v += Math.max(-BRAKE * dt, Math.min(PULL * dt, speed - train.v));
  train.x += train.v * dt;
}

/** to a chosen place: eases in, and is never going too fast to stop there */
export function arrive(train: Train, goal: number, dt: number) {
  const far = goal - train.x,
    d = Math.abs(far),
    ease = dt > 0 ? (d * (1 - Math.exp(-dt * 3))) / dt : 0,
    want = Math.sign(far) * Math.min(30, ease, Math.sqrt(2 * 16 * d));
  train.v += Math.max(-24 * dt, Math.min(24 * dt, want - train.v));
  train.x += train.v * dt;
}
