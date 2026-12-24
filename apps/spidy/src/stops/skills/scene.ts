import {store} from '@/app/store';
import {withExtra} from '@/engine/core/extra';
import type {StopDef} from '@/engine/core/types';
import {light} from './light';
import {orbs} from './orbs';

/* on a great web like the spider it belongs to, his skills caught all round him */
export default {
  id: 'skills',
  light,
  place: {
    position: [0, 33, -478],
    stance: 'cling',
    pose: 'cling',
    acts: ['swingOut', 'crawl', 'wave'],
    rest: 'clingB',
    turn: 0,
    azimuth: 12,
    elevation: 3,
    side: -1,
    share: 0.44,
    phoneShare: 0.28,
    span: 5.6,
    wide: 5.2,
    reach: [3.5, 3.5],
  },
  build({group}) {
    const {items, pick, target, update, dispose} = orbs(group);
    return withExtra(
      {
        update,
        dispose,
        pick,
        target,
        hover: power => store.set({power}),
      },
      () => import('./symbiote').then(m => m.symbiote(group, items)),
    );
  },
} satisfies StopDef;
