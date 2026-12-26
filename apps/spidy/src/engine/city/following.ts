/* one lane of traffic: everybody keeps a gap to whoever is ahead. No Three here, only places along the road */

export interface Mover {
  /** distance driven, in the lane's own direction */ s: number;
  v: number;
  /** what it would do on an empty road */ cruise: number;
  long: number;
}

/** bumper to bumper when standing, and seconds of room on top when rolling */
export const MIN_GAP = 1.5,
  HEADWAY = 1.1;

/** clear road between car `i` and the one ahead. The lane is in driving order on a road that loops */
export function gapAhead(lane: Mover[], i: number, loop: number) {
  const car = lane[i],
    ahead = lane[(i + 1) % lane.length];
  return ahead.s + (i === lane.length - 1 ? loop : 0) - car.s - (car.long + ahead.long) / 2;
}

/** puts the lane in driving order and moves apart any that stand in one another */
export function spaceOut(lane: Mover[], loop: number) {
  lane.sort((a, b) => a.s - b.s);
  for (let i = 1; i < lane.length; i++) {
    const behind = lane[i - 1];
    lane[i].s = Math.max(lane[i].s, behind.s + (behind.long + lane[i].long) / 2 + MIN_GAP);
  }
  /* and the last one, round the loop, from the first */
  for (let i = lane.length - 1; i >= 0; i--) {
    const short = MIN_GAP - gapAhead(lane, i, loop);
    if (short > 0) lane[i].s -= short;
  }
}

export function drive(lane: Mover[], loop: number, dt: number, accel = 3, brake = 9) {
  if (dt <= 0) return;
  for (let i = 0; i < lane.length; i++) {
    const car = lane[i],
      gap = gapAhead(lane, i, loop),
      want = Math.max(0, Math.min(car.cruise, (gap - MIN_GAP) / HEADWAY));
    car.v += Math.max(-brake * dt, Math.min(accel * dt, want - car.v));
    /* however hard it would have to brake, it never touches */
    const step = Math.min(car.v * dt, Math.max(0, gap - 0.2));
    car.v = step / dt;
    car.s += step;
  }
}
