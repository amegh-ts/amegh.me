import {DAY, type Light} from '@/engine/sky/light';

/** monsoon rain */
export const light: Light = {
  ...DAY,
  hor: [0.52, 0.07, 0.12],
  mid: [0.14, 0.025, 0.075],
  top: [0.025, 0.012, 0.04],
  cloud: [0.27, 0.05, 0.1],
  inner: [0.11, 0.02, 0.06],
  edge: [0.55, 0.11, 0.16],
  fog: [0.29, 0.05, 0.1],
  haze: 0.0086,
  sun: [0.35, 0.42, -1],
  glow: [0.9, 0.3, 0.3],
  shine: 0,
  dark: [0.11, 0.07, 0.15],
  lit: [0.31, 0.16, 0.24],
  street: [0.3, 0.2, 0.32],
  sea: [
    [0.05, 0.02, 0.07],
    [0.24, 0.05, 0.11],
    [0.9, 0.3, 0.3],
  ],
  above: [0.9, 0.78, 0.9],
  below: [0.26, 0.08, 0.16],
  soft: 1.4,
  key: [1, 0.92, 0.9],
  hard: 2.1,
  night: 1,
  rain: 1,
};
