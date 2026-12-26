import type {StopDef} from '@/engine/core/types';
import {house, houseBox} from './house';
import {light} from './light';

/* home at sunrise */
export default {
  id: 'contact',
  light,
  place: {
    position: [-14.6, 30.5, -669],
    stance: 'stand',
    pose: 'perch',
    acts: ['namaste', 'salute', 'selfie', 'phone'],
    rest: 'perchB',
    waves: true,
    turn: 38,
    azimuth: 15,
    elevation: 5,
    side: -1,
    share: 0.4,
    phoneShare: 0.26,
    middle: 1.25,
    drop: -0.1,
    roof: {sink: 0.8, dressed: true, ledge: true},
    cutBehind: 2,
  },
  build: ({group, place}) => ({update: house(group), solids: [houseBox(place.position)]}),
} satisfies StopDef;
