/* something heavy that joins a stop later: its code loads when he comes near, and the page never waits for it */
import type {SceneFrame, StopScene} from './types';
import {live} from './shared';
import {warmed} from './warm';

/** how near, in stops */
const NEAR = 1.3;

/** `base` is there from the start; what `load` brings is added to it */
export function withExtra(base: StopScene, load: () => Promise<StopScene>): StopScene {
  let extra: StopScene | null = null,
    /* he has arrived, and what belongs here has not yet: it may not be held back until he looks away */
    here = false,
    asked: Promise<unknown> | null = null,
    /* the last frame of the stop, and where the visitor was in it */
    frame: SceneFrame | null = null,
    place: [number, number] | null = null;
  /** it joins in the middle of a frame that is drawn at once: everything in it has to be in its place by then, or it
      would flash up where it was built */
  const enter = (made: StopScene) => {
    extra = made;
    if (place) made.always?.(...place);
    if (frame) made.update?.(frame);
  };
  const fetch = () =>
    (asked ??= warmed(load, false, () => here, enter).catch(() =>
      console.warn('An extra scene did not load; the stop works without it.'),
    ));
  return {
    ...base,
    get performer() {
      return base.performer ?? extra?.performer;
    },
    update(now) {
      frame = now;
      base.update?.(now);
      extra?.update?.(now);
    },
    always(away, time) {
      place = [away, time];
      base.always?.(away, time);
      extra?.always?.(away, time);
      here = away < 0.05;
      /* putting it together takes a while: the next stop's waits until he has landed */
      if (here || (away <= NEAR && live.resting)) void fetch();
    },
    prepare: fetch,
    dispose() {
      base.dispose?.();
      extra?.dispose?.();
    },
  };
}
