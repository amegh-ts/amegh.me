import {DAY, type Light} from '@/engine/sky/light';

/** golden hour: the sun stands low over the water, a little left of the ferry */
export const light: Light = {
  ...DAY,
  hor: [1, 0.8, 0.54],
  mid: [0.66, 0.7, 0.84],
  top: [0.22, 0.4, 0.7],
  cloud: [1, 0.94, 0.84],
  inner: [0.95, 0.76, 0.66],
  edge: [1, 0.86, 0.62],
  fog: [0.93, 0.76, 0.6],
  haze: 0.0044,
  sun: [-0.99, 0.15, -0.16],
  glow: [1, 0.76, 0.42],
  shine: 0.7,
  dark: [0.84, 0.74, 0.86],
  lit: [1.16, 0.96, 0.78],
  street: [1, 0.9, 0.84],
  sea: [
    [0.05, 0.22, 0.34],
    [0.12, 0.38, 0.46],
    [1, 0.84, 0.58],
  ],
  above: [1, 0.9, 0.8],
  below: [0.3, 0.27, 0.42],
  key: [1, 0.85, 0.64],
  hard: 2.35,
};
