import {DAY, type Light} from '@/engine/sky/light';

/** the sun goes down */
export const light: Light = {
  ...DAY,
  hor: [1, 0.54, 0.28],
  mid: [0.8, 0.15, 0.2],
  top: [0.17, 0.04, 0.12],
  cloud: [0.98, 0.46, 0.34],
  inner: [0.48, 0.08, 0.18],
  edge: [1, 0.72, 0.46],
  fog: [0.74, 0.25, 0.25],
  haze: 0.0062,
  sun: [-0.42, 0.09, -1],
  glow: [1, 0.52, 0.26],
  shine: 0.9,
  dark: [0.32, 0.17, 0.3],
  lit: [0.92, 0.46, 0.44],
  street: [0.72, 0.42, 0.5],
  sea: [
    [0.24, 0.05, 0.14],
    [0.62, 0.17, 0.2],
    [1, 0.62, 0.38],
  ],
  above: [1, 0.74, 0.7],
  below: [0.24, 0.1, 0.22],
  soft: 1.6,
  key: [1, 0.82, 0.66],
  hard: 2.15,
  night: 0.7,
};
