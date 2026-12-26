/* everything past the jetty. Built in slices while nothing is going on, and hung in the stop when he comes near */
import * as THREE from 'three';
import type {StopScene} from '@/engine/core/types';
import {coast} from './coast';
import {ferry} from './ferry';

/** the next quiet moment, or soon anyway: he may be on his way */
const quiet = () =>
  new Promise<void>(done => {
    if ('requestIdleCallback' in window) requestIdleCallback(() => done(), {timeout: 120});
    else setTimeout(done, 16);
  });

/** builds it all to one side, and returns what puts it into the stop, whole */
export async function bay(group: THREE.Group, height: number): Promise<() => StopScene> {
  /* stands exactly where the stop does, so everything measured from it comes out the same */
  const built = new THREE.Group();
  built.position.copy(group.position);
  built.rotation.copy(group.rotation);
  built.updateMatrixWorld();

  const work = coast(built, height);
  let step = work.next();
  while (!step.done) {
    await quiet();
    step = work.next();
  }
  const land = step.value;
  await quiet();
  const ship = ferry(built, height);

  return () => {
    group.add(...built.children);
    return {
      performer: ship.performer,
      update(frame) {
        land.update!(frame);
        ship.update!(frame);
      },
    };
  };
}
