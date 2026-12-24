/* home, hidden in the big city: auto-rickshaws in the traffic, lamps over the street, a chai stall, a lighthouse */
import type {CityExtra, Engine} from '@/engine/core/engine';
import {makeAutos} from './autos';
import {makeChai} from './chai';
import {makeLamps} from './lamps';
import {makeLighthouse} from './lighthouse';

export function kozhikode(engine: Engine): CityExtra {
  const parts = [makeAutos, makeChai, makeLamps, makeLighthouse].map(make => make(engine));
  return {
    update: () => parts.forEach(p => p.update()),
    dispose: () => parts.forEach(p => p.dispose?.()),
  };
}
