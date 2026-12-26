/* things that live in the city without belonging to one stop. One folder each, none knows another */
import type {Extras} from '@/engine/core/engine';

export const extras: Extras = [
  () => import('./city-life').then(m => m.cityLife),
  () => import('./kozhikode').then(m => m.kozhikode),
  () => import('./festivals').then(m => m.festivals()),
  () => import('./pokes').then(m => m.pokes),
  () => import('./seasons').then(m => m.seasons),
];
