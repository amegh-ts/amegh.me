import {DAY, type Light} from '@/engine/sky/light';

/** coral over violet */
export const light: Light = {
  ...DAY,
  hor: [0.97, 0.8, 0.72],
  mid: [0.52, 0.46, 0.84],
  top: [0.2, 0.2, 0.58],
  cloud: [1, 0.9, 0.86],
  inner: [0.84, 0.62, 0.74],
  fog: [0.73, 0.6, 0.76],
  haze: 0.0062,
  glow: [1, 0.64, 0.38],
  dark: [0.9, 0.86, 1.02],
  lit: [1.1, 0.94, 0.88],
  below: [0.26, 0.18, 0.36],
  /* high and from behind, a little to the right: the fronts beyond are lit, and he is clear of the boards */
  sun: {noon: [145, 55], dusk: [150, 45], beams: 1, edge: 1, lift: [0.35, 0.3], gain: [-0.4, 0.5], gold: [0, 0.5]},
};
