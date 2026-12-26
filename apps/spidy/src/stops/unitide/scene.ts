import {withExtra} from '@/engine/core/extra';
import type {Solid, StopDef} from '@/engine/core/types';
import {board, BOARD} from './board';
import {light} from './light';
import {makeWork} from './work';

/* on a roof, moving cards across the task board by hand */
export default {
  id: 'unitide',
  light,
  place: {
    position: [21.5, 24, -383],
    stance: 'stand',
    pose: 'haul',
    acts: ['kalari', 'stretch', 'phone', 'selfie'],
    turn: -50,
    azimuth: 22,
    elevation: 7,
    side: 1,
    share: 0.39,
    phoneShare: 0.3,
    phoneShift: 0.42,
    beside: 0.63,
    middle: 1.35,
    wide: 5.6,
    span: 4.4,
    lift: -0.5,
    reach: [6, 1.9],
    roof: {sink: 0.3, dressed: true},
  },
  build({group, solid}) {
    const work = makeWork(),
      solids: Solid[] = [],
      half = BOARD.half * BOARD.size;
    for (let s = -half; s < half; s += 0.4)
      solids.push(solid(BOARD.x + s * Math.cos(BOARD.turn), BOARD.z - s * Math.sin(BOARD.turn), 0.42, 0.4, 0, 3.6));
    return withExtra({update: board(group, work), performer: work.performer, solids}, () =>
      import('./goblin').then(m => m.goblin(group, work)),
    );
  },
} satisfies StopDef;
