/* things that live in the city without belonging to one stop. One folder each, none knows another. The first in the list
   are put out first, and are the likeliest to be there when the city opens on a slow device */
import {PLAIN} from '@/engine/core/grade';
import type {Extras} from '@/engine/core/engine';

/** the low level does without the season's and the street's small things: each is one more to draw */
const small: Extras = [() => import('./seasons').then(m => m.seasons), () => import('./city-life').then(m => m.cityLife)];
export const extras: Extras = [
  () => import('./festivals').then(m => m.festivals()),
  ...(PLAIN ? [] : small),
  () => import('./kozhikode').then(m => m.kozhikode),
  () => import('./pokes').then(m => m.pokes),
];
