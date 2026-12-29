/* things that live in the city without belonging to one stop. One folder each, none knows another. The first in the list
   are put out first, and are the likeliest to be there when the city opens on a slow device */
import type {Extras} from '@/engine/core/engine';

export const extras: Extras = [
  () => import('./festivals').then(m => m.festivals()),
  () => import('./seasons').then(m => m.seasons),
  () => import('./city-life').then(m => m.cityLife),
  () => import('./kozhikode').then(m => m.kozhikode),
  () => import('./pokes').then(m => m.pokes),
];
