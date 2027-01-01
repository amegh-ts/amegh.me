/* how much of each thing drifts in the air around the camera (engine/sky/air.ts draws it) */
import {LEVEL} from '@/engine/core/quality';

export interface AirNow {
  /** 0 to 1 */ rain: number;
  storm: number;
  cloud: number;
  /** strength, 0 to 1 */ wind: number;
  /** 0 in daylight, 1 at night */ darkness: number;
  /** 0 to 1: the sun stands low and warm */ golden: number;
  /** 0 to 1: how much of the monsoon the day is */ monsoon: number;
  /** share of street trees in flower */ bloom: number;
}

export interface AirMix {
  motes: number;
  leaves: number;
  petals: number;
  fireflies: number;
}

const ramp = (from: number, to: number, x: number) => {
  const q = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return q * q * (3 - 2 * q);
};

/** how much of each thing is in the air, 0 to 1. In heavy rain there is nothing: the air is the rain's then */
export function airMix({rain, storm, cloud, wind, darkness, golden, monsoon, bloom}: AirNow): AirMix {
  const dry = 1 - ramp(0, 0.15, rain),
    light = 1 - ramp(0.25, 0.5, rain),
    still = 1 - ramp(0.5, 0.8, wind);
  return {
    motes: dry * still * (1 - ramp(0, 0.6, darkness)) * (1 - 0.7 * cloud) * (1 - 0.6 * monsoon) * (0.5 + 0.5 * golden),
    leaves: light * Math.max(ramp(0.35, 0.65, wind), storm, 0.5 * monsoon),
    petals: light * Math.min(1, bloom),
    /* none over the avenue: glowing specks around the camera read as dirt while he flies */
    fireflies: 0,
  };
}

/** share of the points a quality level keeps: thinned with the rain, gone at the weakest */
export const airShare = (level: number) => (level >= LEVEL.lazy ? 0 : level >= LEVEL.sparse ? 0.5 : 1);
