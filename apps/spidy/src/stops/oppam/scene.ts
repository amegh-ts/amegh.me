import * as THREE from 'three';
import {withExtra} from '@/engine/core/extra';
import type {StopDef} from '@/engine/core/types';
import {AVE} from '@/engine/city/layout';
import {clamp, rad} from '@/engine/lib/math';
import {U} from '@/engine/sky/uniforms';
import {beam} from './beam';
import {light} from './light';

/* sitting on a steel beam slung over the avenue */
export default {
  id: 'oppam',
  light,
  place: {
    position: [0, 31, -94],
    stance: 'seat',
    pose: 'sit',
    acts: ['lounge', 'beamPhone'],
    rest: 'sitB',
    turn: 24,
    azimuth: -14,
    elevation: 3,
    side: -1,
    share: 0.46,
    phoneShare: 0.3,
    middle: 1.05,
    span: 4.7,
    lift: 0.45,
    reach: [2.2, 3.2],
    wallRun: {x: -AVE, y: 30.5, side: 1},
  },
  build({group, place: {position: p, turn}}) {
    const slung = beam(group, rad(turn)),
      /* what sits on the beam from the other side rides it. It is turned as the stop is, so that the wind still reads
         right inside it */
      ride = new THREE.Group();
    ride.rotation.y = group.rotation.y;
    group.add(ride);
    const shapes = [...slung.shapes];
    return withExtra(
      {
        shapes,
        solids: [[p[0], p[2], 1, 1, 30.3, 31]],
        update: ({time, calm}) => slung.update(time, calm, ride),
        impact: (velocity, _, late) => slung.impact(velocity, late),
        support: slung.support,
        /* the windows of the city light up around this stop */
        always: away => {
          U.uPower.value = clamp(1 - away * 1.6);
        },
      },
      () => import('./doc-ock').then(m => m.docOck(ride, rad(turn) - group.rotation.y, shapes)),
    );
  },
} satisfies StopDef;
