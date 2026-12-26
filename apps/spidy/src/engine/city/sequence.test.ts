/* the city is one seeded row of random numbers: a call more or less and every building after it moves */
import * as THREE from 'three';
import {expect, it, vi} from 'vitest';
import {arrival, makeLeg} from '@/engine/flight/leg';
import {rnd} from '@/engine/lib/random';
import {stops} from '@/stops/scenes';
import {build} from './build';
import {plan} from './layout';

/* no page here to paint on */
vi.mock('@/engine/lib/canvas', () => ({canvasTex: () => new THREE.Texture(), glow: () => new THREE.Sprite()}));

it.each([
  ['a desktop', false],
  ['a phone', true],
])('takes the same numbers from the row on %s', (_, mobile) => {
  const places = stops.map(s => s.place),
    legs = places
      .slice(0, -1)
      .map((p, i) =>
        makeLeg(p.position, places[i + 1].position, i, p.wallRun, p.stance === 'cling', [
          arrival(p),
          arrival(places[i + 1]),
        ]),
      ),
    lots = plan(places, legs, mobile);
  build(new THREE.Scene(), lots, places, mobile);
  const tall = lots.reduce((sum, l) => sum + (l.h ?? 0), 0);
  expect([rnd(), tall]).toMatchSnapshot();
});
