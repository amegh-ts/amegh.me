import {DAY, type Light} from '@/engine/sky/light';

/** night falls, first drops */
export const light: Light = {
  ...DAY,
  hor: [0.6, 0.09, 0.15],
  mid: [0.17, 0.03, 0.09],
  top: [0.03, 0.015, 0.05],
  cloud: [0.3, 0.06, 0.12],
  inner: [0.13, 0.025, 0.07],
  edge: [0.62, 0.13, 0.19],
  fog: [0.31, 0.055, 0.11],
  haze: 0.0076,
  sun: [0.35, 0.42, -1],
  glow: [0.9, 0.3, 0.3],
  shine: 0,
  dark: [0.12, 0.075, 0.16],
  lit: [0.33, 0.17, 0.25],
  street: [0.32, 0.22, 0.34],
  sea: [
    [0.05, 0.02, 0.07],
    [0.24, 0.05, 0.11],
    [0.9, 0.3, 0.3],
  ],
  above: [0.92, 0.8, 0.92],
  below: [0.26, 0.08, 0.16],
  soft: 1.45,
  key: [1, 0.93, 0.92],
  hard: 2.1,
  night: 1,
  rain: 0.45,
};
