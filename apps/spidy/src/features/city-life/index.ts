/* small things for people who look around: a newspaper's screen, a pizza rider, pumpkins on a ledge */
import type {CityExtra, Engine} from '@/engine/core/engine';
import {makeNews} from './news';
import {makePizza} from './pizza';
import {makePumpkins} from './pumpkins';

export function cityLife(engine: Engine): CityExtra {
  const parts = [makeNews, makePizza, makePumpkins].map(make => make(engine));
  return {
    update: () => parts.forEach(p => p.update()),
    dispose: () => parts.forEach(p => p.dispose?.()),
  };
}
