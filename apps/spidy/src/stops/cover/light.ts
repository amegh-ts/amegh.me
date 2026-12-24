import {DAY, type Light} from '@/engine/sky/light';

/** red dawn, the sun low at the end of the avenue */
export const light: Light = {
  ...DAY,
  hor: [1, 0.7, 0.44],
  mid: [0.93, 0.27, 0.24],
  top: [0.27, 0.05, 0.13],
  cloud: [1, 0.72, 0.55],
  inner: [0.74, 0.17, 0.22],
  edge: [1, 0.86, 0.66],
  fog: [0.97, 0.5, 0.36],
  haze: 0.0054,
  sun: [0.05, 0.115, -1],
  glow: [1, 0.62, 0.34],
  shine: 1,
  dark: [0.46, 0.24, 0.36],
  lit: [1.22, 0.7, 0.58],
  street: [0.98, 0.6, 0.62],
  sea: [
    [0.36, 0.08, 0.17],
    [0.8, 0.27, 0.25],
    [1, 0.78, 0.52],
  ],
  above: [1, 0.82, 0.74],
  below: [0.32, 0.12, 0.24],
  soft: 1.65,
  key: [1, 0.88, 0.72],
  hard: 2.2,
  night: 0.28,
};
