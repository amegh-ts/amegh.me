/* the city dresses up on the festival days of Kozhikode. Only what today needs is fetched and built.
 * The developer panel may force one, or `none` for an ordinary day */
import {query} from '@/app/forced';
import * as THREE from 'three';
import {reduced} from '@/app/store';
import {festivalsOn, kozhikodeToday, lineFor, ringsOn, type FestivalId} from '@/content/festivals';
import type {CityExtra, Engine} from '@/engine/core/engine';
import type {Dress} from './stage';

const DRESSINGS: Record<FestivalId, () => Promise<Dress>> = {
  christmas: () => import('./christmas').then(m => m.christmas),
  newyear: () => import('./newyear').then(m => m.newyear),
  republic: () => import('./national').then(m => m.national),
  independence: () => import('./national').then(m => m.national),
  piravi: () => import('./piravi').then(m => m.piravi),
  vishu: () => import('./vishu').then(m => m.vishu),
  onam: () => import('./onam').then(m => m.onam),
  eid: () => import('./eid').then(m => m.eid),
  bakrid: () => import('./eid').then(m => m.bakrid),
  deepavali: () => import('./lamps').then(m => m.deepavali),
  karthika: () => import('./lamps').then(m => m.karthika),
  litfest: () => import('./books').then(m => m.books),
  cityoflit: () => import('./books').then(m => m.cityOfLit),
};

const nothing = () => ({update() {}});

export async function festivals(): Promise<(engine: Engine) => CityExtra> {
  const today = kozhikodeToday(),
    asked = new URLSearchParams(query()).get('festival'),
    ids = festivalsOn(today, asked);
  if (!ids.length) return nothing;
  const [{makeStage}, {makeChip}, ...dressings] = await Promise.all([
    import('./stage'),
    import('./chip'),
    ...ids.map(id => DRESSINGS[id]()),
  ]);
  return engine => {
    const stage = makeStage(engine, reduced),
      about = {date: today.date, rings: ringsOn(today.date), festoon: [] as number[]};
    for (const dress of dressings) dress(stage, about);
    stage.finish();
    const chip = makeChip(
      engine,
      ids.map(id => {
        /* a forced hour shows the line of that hour, as it shows the light */
        const asked = new URLSearchParams(query()).get('hour');
        return lineFor(id, asked === null || !Number.isFinite(Number(asked)) ? today : {...today, hour: Number(asked)});
      }),
    );

    /* the lamps over the avenue belong to another extra, which may arrive after this one */
    let waiting = about.festoon.length > 0;
    const recolor = () => {
      const bulbs = engine.scene.getObjectByName('festoon') as THREE.InstancedMesh | undefined;
      if (!bulbs) return;
      waiting = false;
      const c = new THREE.Color();
      for (let i = 0; i < bulbs.count; i++) bulbs.setColorAt(i, c.set(about.festoon[i % about.festoon.length]));
      bulbs.instanceColor!.needsUpdate = true;
    };

    return {
      update() {
        if (waiting) recolor();
        stage.update();
      },
      dispose() {
        chip.dispose();
        stage.dispose();
      },
    };
  };
}
