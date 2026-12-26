import type {StopDef} from '@/engine/core/types';
import {light} from './light';
import {waterTower} from './waterTower';

/* on a water tower above the avenue */
export default {
  id: 'cover',
  light,
  place: {
    position: [-18, 26, 1],
    stance: 'stand',
    pose: 'perch',
    acts: ['shooters', 'ball', 'dance', 'selfie', 'phone'],
    rest: 'string',
    threadPlay: true,
    turn: 30,
    azimuth: -24,
    elevation: 5,
    side: 1,
    share: 0.6,
    phoneShare: 0.36,
    beside: 0.42,
    middle: 1.25,
    reach: [1.8, 1.8],
    roof: {sink: 5.6},
    flip: 5,
  },
  build({group, place: {position: p}}) {
    waterTower(group);
    return {solids: [[p[0], p[2], 2.7, 2.7, 22, 26]]};
  },
} satisfies StopDef;
