import {store} from '@/app/store';
import * as sound from '@/engine/audio/sound';
import {withExtra} from '@/engine/core/extra';
import type {StopDef} from '@/engine/core/types';
import {skill} from './choice';
import {light} from './light';
import {orbs} from './orbs';
import {weight} from './web';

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
    const {items, pick, target, update, performer, calmed, dispose} = orbs(group);
    return withExtra(
      {
        update,
        dispose,
        /* he lands in the web: it gives under him, and he rides it */
        impact: (velocity, _, late) => weight.impact(velocity, group.rotation.y, late),
        support: weight.support,
        pick,
        target,
        performer,
        hover: power => store.set({power}),
        /* a tap on an orb picks it, the same one again or empty space lets go */
        press(i) {
          if (i === null) return skill.choose(null);
          skill.toggle(i);
          sound.tick();
        },
      },
      () => import('./symbiote').then(m => m.symbiote(group, items, calmed)),
    );
  },
} satisfies StopDef;
