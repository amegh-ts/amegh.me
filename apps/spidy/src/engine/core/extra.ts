/* something heavy that joins a stop later: its code loads when he comes near, and the page never waits for it */
import type {StopScene} from './types';
import {live} from './shared';
import {warmed} from './warm';

/** how near, in stops */
const NEAR = 1.3;

/** `base` is there from the start; what `load` brings is added to it */
export function withExtra(base: StopScene, load: () => Promise<StopScene>): StopScene {
  let extra: StopScene | null = null,
    /* he has arrived, and what belongs here has not yet: it may not be held back until he looks away */
    here = false,
    asked: Promise<unknown> | null = null;
  const fetch = () =>
    (asked ??= warmed(load, false, () => here).then(
      made => (extra = made),
      () => console.warn('An extra scene did not load; the stop works without it.'),
    ));
  return {
    ...base,
    get performer() {
      return base.performer ?? extra?.performer;
    },
    update(frame) {
      base.update?.(frame);
      extra?.update?.(frame);
    },
    always(away, time) {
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
