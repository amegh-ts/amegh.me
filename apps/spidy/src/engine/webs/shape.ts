/* the shape of a line being shot and of the wave that runs along it once it has struck: worked out, not simulated, since
   both are over in less than half a second. No allocation */
import * as THREE from 'three';
import {smoothstep as ss, V} from '@/engine/lib/math';

export const POINTS = 25;
export const points = () => Array.from({length: POINTS}, () => V());

/** seconds a struck line takes to take up its slack, and its wave to die */
const TAKE = 0.03,
  DIE = 0.11;

const across = V(),
  over = V(),
  along = V(),
  tip = V(),
  Y = new THREE.Vector3(0, 1, 0);

function frame(a: THREE.Vector3, b: THREE.Vector3) {
  along.subVectors(b, a);
  const d = along.length();
  along.divideScalar(d || 1);
  across.crossVectors(along, Y);
  if (across.lengthSq() < 1e-4) across.set(1, 0, 0);
  across.normalize();
  over.crossVectors(across, along);
  return d;
}

/** how far along its way the tip is, `u` of the flight time gone: fast off the wrist, slowed by the air */
export const travel = (u: number) => (1 - Math.exp(-1.1 * Math.min(1, u))) / (1 - Math.exp(-1.1));

/** `u`: share of the flight gone. `since`: seconds after the hit (0 while it flies). `t`: its own clock */
export function shot(
  out: THREE.Vector3[],
  hand: THREE.Vector3,
  to: THREE.Vector3,
  u: number,
  since: number,
  t: number,
  seed = 0,
) {
  const d = frame(hand, to),
    f = travel(u),
    taken = u < 1 ? 1 : Math.exp(-since / TAKE),
    arch = Math.min(1.8, d * 0.028),
    curl = Math.min(0.3, 0.05 + d * 0.012) * taken,
    wave = u < 1 ? 0 : Math.min(0.5, 0.07 + d * 0.016) * Math.exp(-since / DIE) * ss(0, 0.03, since);
  tip.lerpVectors(hand, to, f);
  for (let i = 0; i < out.length; i++) {
    const s = i / (out.length - 1),
      p = out[i]!.lerpVectors(hand, tip, s),
      /* it lies along the arc the tip has flown, which droops to the straight line as it goes tight */
      g = f * s;
    p.y += 4 * arch * (u < 1 ? g * (1 - g) : s * (1 - s) * taken);
    /* loose curls behind the tip only */
    const near = ss(0.62, 0.86, s) * (1 - ss(0.96, 1, s) * 0.6),
      turn = (1 - s) * 46 - t * 34 + seed;
    if (near > 0 && curl > 0.002)
      p.addScaledVector(across, Math.sin(turn) * curl * near).addScaledVector(over, Math.cos(turn * 0.8) * curl * near);
    /* the slack of a moving line: a shallow belly */
    p.y -= Math.sin(Math.PI * s) * d * 0.012 * taken * f;
    if (wave > 0.002)
      p.addScaledVector(over, wave * Math.sin(Math.PI * s) * Math.sin(Math.PI * 2 * (1.6 * s + 6.5 * since)));
  }
  return out;
}

/** a shiver on a line already drawn: `since` seconds after whatever shook it */
export function shiver(line: THREE.Vector3[], size: number, since: number, waves = 1.5) {
  const a = size * Math.exp(-since / DIE);
  if (a < 0.004) return;
  frame(line[0]!, line[line.length - 1]!);
  for (let i = 1; i < line.length - 1; i++) {
    const s = i / (line.length - 1),
      w = a * Math.sin(Math.PI * s) * Math.sin(Math.PI * 2 * (waves * s + 6.5 * since));
    line[i]!.addScaledVector(over, w).addScaledVector(across, w * 0.4);
  }
}
