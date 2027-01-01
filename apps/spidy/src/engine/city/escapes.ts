/* a fire escape never hangs where he flies past: the landings in the way are left out, and with them the shorter end of
   their ladder, so that no stair ends in the air */
import {flights} from '@/engine/city/lamps';
import type {StopPlace} from '@/engine/core/types';
import {V} from '@/engine/lib/math';

/** how far from the middle of him a landing has to be: his arms and legs are flung wide in the air */
export const ESCAPE_ROOM = 2;
/** a landing with its stair, from its own spot: how far it stands out, half its length, below and above */
const OUT = 1.12,
  HALF = 2.13,
  BELOW = 0.4,
  ABOVE = 3.1;

/** [which way it stands out along x, x of the wall, y, z] */
export type Escape = number[];

export function distanceToEscape(p: {x: number; y: number; z: number}, [side, x, y, z]: Escape) {
  const out = (p.x - x!) * side!;
  return Math.hypot(
    Math.max(0, -out, out - OUT),
    Math.max(0, y! - BELOW - p.y, p.y - y! - ABOVE),
    Math.max(0, Math.abs(p.z - z!) - HALF),
  );
}

/** takes them out of `escapes` itself */
export function clearEscapes(escapes: Escape[], places: StopPlace[]) {
  const ladders = new Map<string, Escape[]>(),
    met = new Set<Escape>(),
    p = V();
  for (const e of escapes) {
    const key = `${e[1]} ${e[3]}`;
    ladders.set(key, [...(ladders.get(key) ?? []), e]);
  }
  for (const l of flights(places))
    for (const back of [false, true])
      for (let t = 0; t <= l.T; t += 0.02) {
        l.flown(t, back, p);
        for (const e of escapes) if (distanceToEscape(p, e) < ESCAPE_ROOM) met.add(e);
      }
  for (const ladder of ladders.values()) {
    const hit = ladder.map((e, i) => (met.has(e) ? i : -1)).filter(i => i >= 0);
    if (!hit.length) continue;
    const low = hit[0]!,
      high = hit[hit.length - 1]!,
      gone = high + 1 <= ladder.length - low ? ladder.slice(0, high + 1) : ladder.slice(low);
    gone.forEach(e => met.add(e));
  }
  for (let i = escapes.length - 1; i >= 0; i--) if (met.has(escapes[i]!)) escapes.splice(i, 1);
  return met.size;
}
