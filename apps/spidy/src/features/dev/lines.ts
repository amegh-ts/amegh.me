/* every line in the quips file, by the kind it is filed under */
import * as quips from '@/content/quips';
import type {Quip} from '@/content/quips';
import type {StopId} from '@/content/types';

export function lineGroups(stop: StopId): [string, Quip[]][] {
  return [
    ['arrivals (this stop)', quips.arrivals[stop]],
    ['next stop (this stop)', quips.nexts[stop] ?? []],
    ['chips', Object.values(quips.chips).flat()],
    ['buttons', [...Object.values(quips.buttons).flat(), ...quips.otherButton]],
    ['idle', quips.idle],
    ['back', quips.back],
    ['flips', quips.flips],
    ['many webs', quips.manyWebs],
    ['tab back', quips.tabBack],
    ['again', quips.again],
    ['night', quips.night],
    ['morning', quips.morning],
    ['phone', quips.phone],
    ...Object.entries(quips.pokes).map(([id, pool]): [string, Quip[]] => [`poke: ${id}`, pool]),
  ];
}

/** one line of a group, or of any group when none is named */
export function pickLine(stop: StopId, group: string, random = Math.random): Quip | null {
  const groups = lineGroups(stop),
    pool = group ? (groups.find(([name]) => name === group)?.[1] ?? []) : groups.flatMap(([, list]) => list);
  return pool.length ? pool[Math.floor(random() * pool.length)] : null;
}
