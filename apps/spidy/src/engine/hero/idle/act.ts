import type {Stance, Side} from '@/engine/core/types';
import {REST_POSE, type Pose} from '../poses';

/** what he can hold */
export type PropName = 'phone' | 'ball';

/** a small thing he does by himself while somebody reads: a few poses on a clock */
export interface Act {
  /** the way he has to be held up for it */ stance: Stance;
  /** seconds, without fading in and out */ length: number;
  /** seconds it takes to get into it and out of it; a crouched man needs longer to stand up */ fade?: number;
  /** [second, pose] */ keys: [number, Pose][];
  /** he turns to the camera, plus this many degrees. Left out: he stays as he is */ face?: number;
  /** extra turn of the body at a moment, in degrees */ turn?(t: number): number;
  /** how far he pulls himself up his thread, in metres */ climb?(t: number): number;
  /** both hands hold the thread in front of his face, and he pulls himself up along it */ both?: boolean;
  /** which foot is off the ground on purpose, 0 to 1. Everything else stays where it was put */
  air?(t: number): Partial<Record<Side, number>>;
  /** the web-shooting hand, 0 to 1 */ sign?(t: number): Partial<Record<Side, number>>;
  /** small motion on top of the keys */ live?(p: Pose, t: number): void;
  /** hands and feet carry him: no sway and no looking about on top */ still?: boolean;
  /** eyes, -1 narrow to 1 wide */ mood?: number;
  /** what he holds, in which hand, and from when to when */
  prop?: {
    name: PropName;
    hand: Side;
    from: number;
    to: number;
  };
}

export const pose = (o: Partial<Pose>, from: Pose = REST_POSE): Pose => ({...from, ...o});
/** 1 between two moments, soft at both ends */
export const during = (t: number, a: number, b: number, soft = 0.35) => {
  const s = (x: number) => {
    const q = Math.max(0, Math.min(1, x));
    return q * q * (3 - 2 * q);
  };
  return s((t - a) / soft) * (1 - s((t - b + soft) / soft));
};
