/* what a season puts out in the city. Its light and sky are the engine's (sky/season.ts), decided before the first
 * picture, and the things here are put out before it too. The developer panel may force one, or `off`
 * to leave the city as it is; `auto` goes by the date */
import {query} from '@/app/forced';
import {dateThere, seasonShown} from '@/content/seasons';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {dress} from './dressing';

export function seasons(engine: Engine): CityExtra {
  const {weights} = seasonShown(dateThere(), new URLSearchParams(query()).get('season'));
  if (!Object.keys(weights).length) return {update() {}};
  const things = dress(engine, weights);
  return {
    update: () => things.update(engine.trip.time),
    dispose: () => things.dispose(),
  };
}
