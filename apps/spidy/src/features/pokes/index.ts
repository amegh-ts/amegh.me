/* small things put at one stop: for now, the lunch on the beam */
import type {CityExtra, Engine} from '@/engine/core/engine';
import {makeTiffin} from './tiffin';

export function pokes(engine: Engine): CityExtra {
  return makeTiffin(engine);
}
