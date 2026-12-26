/* a weight on a line of constant length, in the flight's own frame: f forward, y up, l to his left.
   Told by its middle: under its anchor, leaning to one side, moving straight ahead. Before the middle it is the mirror of
   what comes after it, so one row of numbers holds both halves */
export const G = 34;

/** [f, y, l, vf, vy, vl], the position seen from the anchor */
export type State = number[];

const STEP = 1 / 120;

/* the four slopes of one step and the state they are taken at. Reused, so that a swing allocates nothing but itself */
const K = [0, 1, 2, 3].map(() => new Float64Array(6)),
  ON = new Float64Array(6);
/** where the four are taken: how far along the step, on the slope before */
const PART = [0, 0.5, 0.5, 1];

export function swing(length: number, speed: number, tilt: number, seconds: number) {
  let count = 1;
  for (let t = 0; t < seconds; t += STEP) count++;
  const rows = new Float64Array(count * 6);
  rows[1] = -length * Math.cos(tilt);
  rows[2] = -length * Math.sin(tilt);
  rows[3] = speed;
  const square = length * length;
  for (let r = 1; r < count; r++) {
    const at = r * 6,
      from = at - 6;
    for (let j = 0; j < 4; j++) {
      const k = K[j];
      for (let i = 0; i < 6; i++) ON[i] = j ? rows[from + i] + K[j - 1][i] * STEP * PART[j] : rows[from + i];
      const pull = -(ON[3] * ON[3] + ON[4] * ON[4] + ON[5] * ON[5] - G * ON[1]) / square;
      k[0] = ON[3];
      k[1] = ON[4];
      k[2] = ON[5];
      k[3] = pull * ON[0];
      k[4] = pull * ON[1] - G;
      k[5] = pull * ON[2];
    }
    for (let i = 0; i < 6; i++)
      rows[at + i] = rows[from + i] + ((K[0][i] + 2 * K[1][i] + 2 * K[2][i] + K[3][i]) * STEP) / 6;
    /* the line neither stretches nor goes slack: back onto the sphere, and no speed along the line */
    const x = rows[at],
      y = rows[at + 1],
      z = rows[at + 2],
      on = length / Math.sqrt(x * x + y * y + z * z),
      px = x * on,
      py = y * on,
      pz = z * on,
      out = (px * rows[at + 3] + py * rows[at + 4] + pz * rows[at + 5]) / square;
    rows[at] = px;
    rows[at + 1] = py;
    rows[at + 2] = pz;
    rows[at + 3] -= out * px;
    rows[at + 4] -= out * py;
    rows[at + 5] -= out * pz;
  }
  /** `t` seconds from the middle, before it when negative */
  return (t: number): State => {
    const x = Math.min(Math.abs(t) / STEP, count - 1.000001),
      i = x | 0,
      q = x - i,
      a = i * 6,
      q2 = q * q,
      q3 = q2 * q,
      out: State = [0, 0, 0, 0, 0, 0];
    for (let k = 0; k < 3; k++) {
      const p0 = rows[a + k],
        p1 = rows[a + 6 + k],
        m0 = rows[a + k + 3] * STEP,
        m1 = rows[a + 9 + k] * STEP;
      out[k] = p0 * (2 * q3 - 3 * q2 + 1) + m0 * (q3 - 2 * q2 + q) + p1 * (3 * q2 - 2 * q3) + m1 * (q3 - q2);
      out[k + 3] = rows[a + k + 3] + (rows[a + 9 + k] - rows[a + k + 3]) * q;
    }
    if (t < 0) {
      out[0] = -out[0];
      out[4] = -out[4];
      out[5] = -out[5];
    }
    return out;
  };
}
