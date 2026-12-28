/* the way a web flies, and the shiver of a short line held between two points. No allocation */
import * as THREE from 'three';
import {V} from '@/engine/lib/math';

export const POINTS = 25;
export const points = () => Array.from({length: POINTS}, () => V());

/** seconds in which a shiver dies */
const DIE = 0.11;

const across = V(),
  over = V(),
  along = V(),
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

/** where the tip of a web is, `u` of its flight from `from` to `to` gone: it is thrown a little high */
export function arc(out: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, u: number) {
  const f = travel(u);
  out.lerpVectors(from, to, f).y += 4 * Math.min(1.8, from.distanceTo(to) * 0.028) * f * (1 - f);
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
