/* from the two angles a phone reports to the two numbers the camera takes */

/** degrees: nothing moves inside the first, everything has moved by the second */
export const DEAD = 1,
  FULL = 15;
/** a bigger step between two readings is the sensor turning over, not the hand */
const JUMP = 40;

export const shape = (d: number) => Math.sign(d) * Math.min(1, Math.max(0, Math.abs(d) - DEAD) / (FULL - DEAD));

/** as the screen is held now: [right edge going away, top coming closer], in degrees */
export function onScreen(beta: number, gamma: number, turned: number): [number, number] {
  switch (((turned % 360) + 360) % 360) {
    case 90:
      return [beta, -gamma];
    case 180:
      return [-gamma, -beta];
    case 270:
      return [-beta, gamma];
    default:
      return [gamma, beta];
  }
}

const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

/** The first reading is the middle, and so is the first one after the screen turns */
export function makeLook() {
  let zero: [number, number] = [0, 0],
    last: [number, number] | null = null,
    held = 0;
  return (beta: number, gamma: number, turned: number): [number, number] => {
    const now = onScreen(beta, gamma, turned);
    if (!last || turned !== held) zero = now;
    else
      for (const i of [0, 1] as const) {
        const step = wrap(now[i] - last[i]);
        if (Math.abs(step) > JUMP) zero[i] += step;
      }
    last = now;
    held = turned;
    /* seen like a window: tip the right edge away and you look in from the left */
    return [-shape(wrap(now[0] - zero[0])), shape(wrap(now[1] - zero[1]))];
  };
}
