/* everything past the jetty; loads when he comes near */
import type * as THREE from 'three';
import type {StopScene} from '@/engine/core/types';
import {coast} from './coast';
import {ferry} from './ferry';

export function bay(group: THREE.Group, height: number): StopScene {
  const land = coast(group, height),
    ship = ferry(group, height);
  return {
    performer: ship.performer,
    update(frame) {
      land.update!(frame);
      ship.update!(frame);
    },
  };
}
