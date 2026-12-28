import {DAY, type Light} from '@/engine/sky/light';

/** fresh blue, warm walls */
export const light: Light = {
  ...DAY,
  fog: [0.6, 0.73, 0.92],
  lit: [1.06, 1.02, 0.96],
  /* from behind and to the left, onto the fronts on the right */
  sun: {noon: [220, 42], dusk: [-140, 30], beams: 1, edge: 0.7, lift: [0.5, 0.3], gain: [0.3, 0.5], gold: [0.2, 0.5]},
};
