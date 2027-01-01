import {withExtra} from '@/engine/core/extra';
import type {StopDef, StopScene} from '@/engine/core/types';
import {dock, shallows} from './dock';
import {light} from './light';

const position: [number, number, number] = [-27, 2.4, -280],
  azimuth = 74;
shallows(position, azimuth);

/* on an old jetty, looking out over the bay */
export default {
  id: 'travalet',
  light,
  place: {
    position,
    stance: 'stand',
    pose: 'lookout',
    acts: ['selfie', 'pushUps', 'phone'],
    rest: 'lookoutB',
    turn: 24,
    azimuth,
    elevation: 9,
    side: -1,
    share: 0.46,
    phoneShare: 0.3,
    phoneShift: -0.2,
    middle: 1.3,
    reach: [2.7, 2.8],
  },
  build({group, place: {position: p}}) {
    dock(group, p[1]);
    let built: Promise<() => StopScene> | null = null;
    const make = () => (built ||= import('./bay').then(m => m.bay(group, p[1])));
    /* the bay is the heaviest thing in the city: made ready once the city is up, not while he is in the air */
    const ahead = () =>
      document.documentElement.classList.contains('ready')
        ? void make().catch(() => (built = null))
        : void setTimeout(ahead, 500);
    setTimeout(ahead, 2500);
    return withExtra({solids: [[p[0], p[2], 4, 4, 2, 2.4]]}, () => make().then(hang => hang()));
  },
} satisfies StopDef;
