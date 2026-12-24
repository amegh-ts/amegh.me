import {DAY, type Light} from '@/engine/sky/light';

/** home at sunrise */
export const light: Light = {
  ...DAY,
  hor: [0.98, 0.56, 0.38],
  mid: [0.88, 0.32, 0.36],
  top: [0.32, 0.12, 0.3],
  cloud: [1, 0.8, 0.68],
  inner: [0.86, 0.38, 0.4],
  edge: [1, 0.88, 0.72],
  fog: [0.95, 0.58, 0.44],
  sun: [0.02, 0.1, -1],
  glow: [1, 0.58, 0.36],
  shine: 0.8,
  dark: [0.72, 0.5, 0.72],
  lit: [1.24, 0.88, 0.76],
  street: [1.08, 0.78, 0.74],
  sea: [
    [0.34, 0.16, 0.34],
    [0.84, 0.38, 0.4],
    [1, 0.8, 0.58],
  ],
  above: [1, 0.84, 0.74],
  below: [0.28, 0.18, 0.34],
  key: [1, 0.8, 0.62],
  night: 0.3,
};
