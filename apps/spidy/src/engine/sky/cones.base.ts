/* how strongly the lamp cones show, and which lamps have one (engine/sky/cones.ts draws them) */

type Post = {x: number; y: number; z: number};

const ramp = (from: number, to: number, x: number) => {
  const q = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return q * q * (3 - 2 * q);
};

/** 0 to 1. `night`: as the lamps' own glow reads it; `soak`: live wet weather; `mist`: the season's mist in the
 * street, of which only the thick morning kind counts, so a clear dry night has none */
export function coneStrength(night: number, rain: number, soak: number, mist: number) {
  const wet = Math.max(ramp(0, 0.6, rain), 0.75 * ramp(0, 0.3, soak), ramp(0.4, 0.85, mist));
  return ramp(0.55, 0.95, night) * wet;
}

/** a phone lights every other lamp, taking both sides of the street in turn */
export const conePosts = <T extends Post>(posts: readonly T[], mobile: boolean): T[] =>
  posts.filter((_, i) => !mobile || i % 4 === 0 || i % 4 === 3);
