/* How thick he is, for keeping his limbs out of himself: capsules measured on the mesh in hero.bin, in metres. Trunk and
   head are placed in their bone's own space, the wide trunk by capsules lying across it. Arms and legs are given along the
   line from joint to joint. shapes.test.ts holds the numbers against the mesh, so a new mesh cannot slip past them */

/** two ends and a radius: ax, ay, az, bx, by, bz, r */
export type Capsule = readonly [number, number, number, number, number, number, number];
/** a stretch of a two-bone limb: `on` the upper or lower bone, from one share of its length to another, this thick */
export type Stretch = readonly [on: 0 | 1, from: number, to: number, r: number];

/** shoulder to elbow and on to the wrist, hip to knee and on to the ankle */
export const L = {ua: 0.31, fa: 0.292, th: 0.49, sh: 0.48};

export const TRUNK = {
  chest: [
    [-0.061, 0.007, 0.021, 0.061, 0.007, 0.021, 0.109],
    [-0.073, 0.12, 0.028, 0.073, 0.12, 0.028, 0.132],
    [-0.15, 0.218, 0.003, 0.15, 0.218, 0.003, 0.094],
  ],
  belly: [
    [-0.036, 0.008, 0.04, 0.036, 0.008, 0.04, 0.09],
    [-0.055, 0.09, 0.035, 0.055, 0.09, 0.035, 0.095],
  ],
  hips: [
    [-0.062, 0.054, 0.03, 0.062, 0.054, 0.03, 0.104],
    [-0.062, -0.07, 0.011, 0.062, -0.07, 0.011, 0.112],
  ],
  neck: [
    [0, 0.03, 0.02, 0, 0.09, 0.035, 0.057],
    [0, 0.042, 0.023, 0, 0.152, 0.104, 0.058],
  ],
  head: [
    [0, 0.111, 0.043, 0, 0.155, 0.037, 0.095],
    [0, 0.068, 0.085, 0, 0.151, 0.1, 0.092],
  ],
} satisfies Record<string, Capsule[]>;

export const ARM = {
  /* shoulder to elbow, elbow to wrist. The shoulder end is part of the trunk and takes no part */
  along: [
    [0, 0.45, 1, 0.066],
    [1, 0, 0.5, 0.049],
    [1, 0.5, 1, 0.036],
  ],
  /* the hand with its fingers loosely curled, in the left hand's space; the right one is its mirror image */
  end: [
    [0.016, -0.01, -0.01, 0.045, -0.165, 0.07, 0.043],
    [-0.018, -0.08, -0.005, -0.006, -0.19, 0.055, 0.042],
  ],
} satisfies {along: Stretch[]; end: Capsule[]};

export const LEG = {
  /* hip to knee, knee to ankle: the dhoti stands off the leg and gives way when touched, so these are what
     is left when it is pressed in; the calf is high up */
  along: [
    [0, 0.14, 0.58, 0.108],
    [0, 0.58, 0.84, 0.114],
    [1, 0, 0.42, 0.07],
    [1, 0.42, 1, 0.052],
  ],
  end: [[0.004, -0.032, -0.018, 0.018, -0.05, 0.172, 0.046]],
} satisfies {along: Stretch[]; end: Capsule[]};
