import {DAY, type Light} from '@/engine/sky/light';

/** home: terracotta warmth */
export const light: Light = {
  ...DAY,
  hor: [0.97, 0.85, 0.73],
  mid: [0.46, 0.57, 0.9],
  top: [0.16, 0.3, 0.7],
  cloud: [1, 0.94, 0.86],
  inner: [0.92, 0.76, 0.7],
  fog: [0.78, 0.72, 0.76],
  glow: [1, 0.72, 0.44],
  lit: [1.14, 1, 0.9],
  key: [1, 0.92, 0.8],
};
