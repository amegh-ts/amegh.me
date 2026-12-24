import {withExtra} from '@/engine/core/extra';
import type {StopDef} from '@/engine/core/types';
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
    acts: ['phone', 'meditate'],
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
  build: ({scene, place, roofs}) =>
    withExtra({always: makeSignal(scene, place.position, roofs)}, () => import('./train').then(m => m.train(scene))),
} satisfies StopDef;
