/* a loose line as real rope: a few points under gravity and light air drag, held at their spacing, one end pinned.
   Verlet in fixed sub-steps, so it falls the same at any frame rate. Plain numbers in typed arrays: nothing is made
   while it runs */
import type * as THREE from 'three';

export const MAX_POINTS = 16;
export const ROPE_STEP = 1 / 120;
/** units a second squared; a metre is 1.7 units */
export const ROPE_GRAVITY = 9.8 * 1.7;
/* share of speed the air takes, per second */
const DRAG = 0.35,
  /** how far in front of a wall the line lies */ LIFT = 0.04,
  /** share of its slide along a wall it keeps each sub-step */ GRIP = 0.97,
  /** constraint passes, each link's correction shared between its two points */
  PASSES = 8,
  /** how much of a kink is taken out each sub-step: silk bends, it does not fold into a saw */
  BEND = 0.18;

export function makeRope() {
  const p = new Float64Array(MAX_POINTS * 3),
    prev = new Float64Array(MAX_POINTS * 3),
    wall = new Float64Array(3);
  let count = 2,
    link = 0,
    owed = 0,
    walled = false;

  /** move link `i` to its length: both points give half, but the pin gives nothing */
  function tighten(i: number) {
    const a = i * 3,
      b = a + 3,
      x = p[b] - p[a],
      y = p[b + 1] - p[a + 1],
      z = p[b + 2] - p[a + 2],
      d = Math.sqrt(x * x + y * y + z * z);
    if (d < 1e-9) return;
    const k = (d - link) / d,
      near = i ? 0.5 : 0,
      far = k * (1 - near);
    p[a] += x * k * near;
    p[a + 1] += y * k * near;
    p[a + 2] += z * k * near;
    p[b] -= x * far;
    p[b + 1] -= y * far;
    p[b + 2] -= z * far;
  }

  /** each point moves toward the middle of its neighbours, carrying its speed with it */
  function soften() {
    for (let a = 3; a < (count - 1) * 3; a++) {
      const d = ((p[a - 3] + p[a + 3]) / 2 - p[a]) * BEND;
      p[a] += d;
      prev[a] += d;
    }
  }

  /** a wall stops what swings into it */
  function ground(i: number) {
    const a = i * 3,
      [nx, ny, nz] = wall,
      depth = (p[a] - p[0]) * nx + (p[a + 1] - p[1]) * ny + (p[a + 2] - p[2]) * nz - LIFT;
    if (depth >= 0) return;
    p[a] -= nx * depth;
    p[a + 1] -= ny * depth;
    p[a + 2] -= nz * depth;
    const into = (p[a] - prev[a]) * nx + (p[a + 1] - prev[a + 1]) * ny + (p[a + 2] - prev[a + 2]) * nz;
    for (let k = 0; k < 3; k++) prev[a + k] = p[a + k] - (p[a + k] - prev[a + k] - wall[k] * into) * GRIP;
  }

  function sub() {
    const keep = Math.exp(-DRAG * ROPE_STEP),
      fall = ROPE_GRAVITY * ROPE_STEP * ROPE_STEP;
    for (let a = 3; a < count * 3; a++) {
      const now = p[a];
      p[a] += (now - prev[a]) * keep - (a % 3 === 1 ? fall : 0);
      prev[a] = now;
    }
    soften();
    for (let n = 0; n < PASSES; n++) for (let i = 0; i < count - 1; i++) tighten(i);
    if (walled) for (let i = 1; i < count; i++) ground(i);
  }

  return {
    get count() {
      return count;
    },
    /** lays it straight from the pin to the free end, which moves at `velocity`; the rest of it in proportion.
        `normal`: of the wall it is pinned to */
    start(
      pin: THREE.Vector3,
      end: THREE.Vector3,
      velocity: THREE.Vector3,
      points: number,
      normal?: THREE.Vector3 | null,
    ) {
      count = Math.max(2, Math.min(MAX_POINTS, points));
      owed = 0;
      const x = end.x - pin.x,
        y = end.y - pin.y,
        z = end.z - pin.z,
        length = Math.sqrt(x * x + y * y + z * z),
        /* a line cannot stretch, and one driven back at its pin would fold up: only the swing across it is kept */
        out = length > 1e-6 ? (velocity.x * x + velocity.y * y + velocity.z * z) / (length * length) : 0,
        vx = velocity.x - x * out,
        vy = velocity.y - y * out,
        vz = velocity.z - z * out;
      link = length / (count - 1);
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1),
          a = i * 3;
        p[a] = pin.x + x * f;
        p[a + 1] = pin.y + y * f;
        p[a + 2] = pin.z + z * f;
        prev[a] = p[a] - vx * f * ROPE_STEP;
        prev[a + 1] = p[a + 1] - vy * f * ROPE_STEP;
        prev[a + 2] = p[a + 2] - vz * f * ROPE_STEP;
      }
      walled = !!normal && x * normal.x + y * normal.y + z * normal.z > 0;
      if (walled) wall.set([normal!.x, normal!.y, normal!.z]);
    },
    step(dt: number) {
      owed += Math.min(dt, 0.1);
      while (owed > ROPE_STEP - 1e-9) {
        sub();
        owed -= ROPE_STEP;
      }
    },
    /** point `i` (0 is the pin), eased between the last two sub-steps so that it never moves in jumps */
    read(i: number, into: THREE.Vector3) {
      const a = i * 3,
        t = Math.max(0, owed) / ROPE_STEP;
      return into.set(
        prev[a] + (p[a] - prev[a]) * t,
        prev[a + 1] + (p[a + 1] - prev[a + 1]) * t,
        prev[a + 2] + (p[a + 2] - prev[a + 2]) * t,
      );
    },
  };
}
