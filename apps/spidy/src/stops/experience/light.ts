import {DAY, type Light} from '@/engine/sky/light';

/** monsoon rain: slate and grey */
export const light: Light = {
  ...DAY,
  hor: [0.58, 0.63, 0.7],
  mid: [0.39, 0.45, 0.57],
  top: [0.22, 0.27, 0.41],
  cloud: [0.68, 0.71, 0.78],
  inner: [0.43, 0.48, 0.59],
  edge: [0.76, 0.79, 0.86],
  fog: [0.49, 0.55, 0.65],
  haze: 0.0086,
  glow: [0.8, 0.84, 0.9],
  dark: [0.72, 0.74, 0.88],
  lit: [0.8, 0.82, 0.9],
  street: [0.72, 0.76, 0.9],
  soft: 1.7,
  rain: 1,
};
