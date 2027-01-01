import {DAY, type Light} from '@/engine/sky/light';

/** the bay: teal water, warm sand */
export const light: Light = {
  ...DAY,
  hor: [0.88, 0.91, 0.86],
  mid: [0.4, 0.66, 0.92],
  top: [0.14, 0.38, 0.74],
  cloud: [1, 0.97, 0.91],
  fog: [0.7, 0.8, 0.86],
  haze: 0.0044,
  glow: [1, 0.8, 0.46],
  lit: [1.1, 1, 0.9],
  sea: [
    [0.05, 0.28, 0.44],
    [0.12, 0.48, 0.56],
    [0.85, 0.97, 0.9],
  ],
  key: [1, 0.93, 0.8],
  hard: 2.25,
  /* open coast: a low golden sun over the water, and no city beams */
  sun: {noon: [120, 48], dusk: [-14, 9], beams: 0.15, edge: 0.6},
};
