import * as sound from '@/engine/audio/sound';
import {withExtra} from '@/engine/core/extra';
import type {StopDef, StopScene} from '@/engine/core/types';
import {job} from './choice';
import {light} from './light';
import {makeSignal} from './signal';

/* on a ledge in the rain, his sign on the clouds */
export default {
  id: 'experience',
  light,
  place: {
    position: [14.6, 26.5, -573],
    stance: 'stand',
    pose: 'ledge',
    acts: ['phone', 'meditate', 'selfie'],
    rest: 'ledgeB',
    turn: -26,
    azimuth: -13,
    elevation: 5,
    side: 1,
    share: 0.52,
    phoneShare: 0.3,
    phoneShift: 0.42,
    beside: 0.6,
    roof: {sink: 0.8, dressed: true, ledge: true},
  },
  build({scene, place, roofs}) {
    let train: StopScene | null = null;
    const built = withExtra({always: makeSignal(scene, place.position, roofs)}, () =>
      import('./train').then(m => (train = m.train(scene))),
    );
    return {
      ...built,
      pick: (x, y, toScreen) => train?.pick?.(x, y, toScreen) ?? null,
      hover: i => job.point(i),
      /* a tap on a carriage picks its job, the same one again or empty space lets go */
      press(i) {
        if (i === null) return job.choose(null);
        job.toggle(i);
        sound.tick();
      },
    };
  },
} satisfies StopDef;
