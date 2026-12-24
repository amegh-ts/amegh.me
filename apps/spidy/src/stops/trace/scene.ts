import {withExtra} from '@/engine/core/extra';
import type {Solid, StopDef} from '@/engine/core/types';
import {ledger} from './ledger';
import {light} from './light';

/* hanging beside a ledger that fills itself */
export default {
  id: 'trace',
  light,
  place: {
    position: [3, 30, -188],
    stance: 'hang',
    pose: 'hangReach',
    acts: ['twirl', 'pullUps', 'threadPhone'],
    rest: 'hangReachB',
    turn: -62,
    azimuth: 20,
    elevation: 4,
    side: 1,
    share: 0.46,
    phoneShare: 0.31,
    phoneShift: 0.3,
    span: 4.4,
    reach: [4.5, 1.3],
  },
  build({group, solid}) {
    const solids: Solid[] = [];
    for (let x = -5.8; x < -2; x += 0.45) solids.push(solid(x, -4.5, 0.5, 0.4, -0.4, 3.8));
    const board = ledger(group);
    return withExtra({update: board.update, solids}, () => import('./electro').then(m => m.electro(board)));
  },
} satisfies StopDef;
