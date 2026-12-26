import {DAY, type Light} from '@/engine/sky/light';

/** rose and coral */
export const light: Light = {
  ...DAY,
  hor: [0.95, 0.83, 0.82],
  mid: [0.5, 0.52, 0.9],
  top: [0.18, 0.24, 0.66],
  cloud: [1, 0.95, 0.93],
  inner: [0.9, 0.72, 0.76],
  fog: [0.74, 0.66, 0.82],
  haze: 0.0054,
  glow: [1, 0.72, 0.48],
  lit: [1.1, 0.97, 0.93],
  below: [0.28, 0.2, 0.38],
};
