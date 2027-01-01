import {DAY, type Light} from '@/engine/sky/light';

/** heavy plum cloud, first drops */
export const light: Light = {
  ...DAY,
  hor: [0.68, 0.65, 0.8],
  mid: [0.4, 0.38, 0.66],
  top: [0.2, 0.18, 0.44],
  cloud: [0.82, 0.78, 0.9],
  inner: [0.52, 0.47, 0.68],
  edge: [0.88, 0.83, 0.95],
  fog: [0.54, 0.49, 0.67],
  haze: 0.0076,
  glow: [0.95, 0.7, 0.72],
  dark: [0.8, 0.75, 0.92],
  lit: [0.9, 0.84, 0.98],
  street: [0.8, 0.77, 0.92],
  rain: 0.45,
  /* from the left, onto the fronts on the right, golden on the web at dusk */
  sun: {noon: [-95, 45], dusk: [-85, 34], beams: 1, edge: 1, lift: [0.5, 0.3], gain: [0.3, 0.5], gold: [0.2, 0.5]},
};
