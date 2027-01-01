import {LIVE, type Living, type World} from '../world';
import {makeFall} from './fall';
import {makeMapper} from './map';
import {makeSound} from './sound';
import {setLight, STIR} from './wet';

export {heightAt, openAt, MAP_SPAN} from './map';
export {setLight, wetGlass, wetten, type Wetting} from './wet';

export interface Rain extends Living {
  /** synthesized rain and thunder, off until asked for */
  sound(on: boolean): void;
  /** jump to how wet things end up in this weather, for stills */
  soak(): void;
  /** how many times faster it wets and dries; 1 is as meant */
  pace: number;
  /** builds the drops, unseen, and hands them over to be compiled. `show` then fades them in */
  prepare(): import('three/webgpu').Object3D;
  show(): void;
  /** draws the map of what is covered once, so that the first rain finds it ready */
  warm(): void;
  /** about a third of the drops */
  less(on: boolean): void;
}

const step = (from: number, to: number, dt: number, rise: number, fall: number) =>
  to > from ? Math.min(to, from + dt / rise) : Math.max(to, from - dt / fall);
const ramp = (a: number, b: number, v: number) => {
  const k = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return k * k * (3 - 2 * k);
};

/** how wet it gets in the end at this strength of rain */
const settled = (rain: number) => ({
  film: rain > 0.02 ? 1 : 0,
  cracks: ramp(0.05, 0.45, rain),
  pools: ramp(0.12, 0.75, rain),
});

/** drops, splashes, run-off and drips, and the wetting and drying of LIVE.
    `hero`: the lowest wet points on him, if the page has them, for a few drips */
export function makeRain(world: World, hero?: () => import('three/webgpu').Vector3[]): Rain {
  setLight(world.light);
  STIR.value = world.calm ? 0 : 1;
  const mapper = makeMapper(world),
    fall = makeFall(world, hero),
    sound = makeSound();

  let dry = false;
  const rain: Rain = {
    pace: 1,
    prepare: () => fall.prepare(),
    show: () => fall.show(),
    warm: () => mapper.warm(),
    less: on => fall.less(on),
    update(dt) {
      const falling = LIVE.rain.value,
        want = settled(falling),
        /* harder rain wets faster: about 25 s to puddles at a fair rain */
        quick = Math.max(0.35, falling / 0.6),
        d = dt * rain.pace,
        {film, cracks, pools} = LIVE;
      /* nothing reads the map on a dry day with dry ground */
      if (falling > 0 || film.value > 0 || cracks.value > 0 || pools.value > 0) {
        if (dry) mapper.again();
        dry = false;
        mapper.update(dt);
      } else dry = true;
      film.value = step(film.value, want.film, d, 8 / quick, 60);
      /* cracks wait for a film, low spots for the cracks */
      const cracksTo = film.value > 0.45 || want.cracks < cracks.value ? want.cracks : cracks.value;
      cracks.value = step(cracks.value, cracksTo, d, 12 / quick, 90);
      const poolsTo = cracks.value > 0.45 || want.pools < pools.value ? want.pools : pools.value;
      pools.value = step(pools.value, poolsTo, d, 16 / quick, 150);
      fall.update(dt);
      sound.update(dt);
    },
    soak() {
      const want = settled(LIVE.rain.value);
      LIVE.film.value = want.film;
      LIVE.cracks.value = want.cracks;
      LIVE.pools.value = want.pools;
    },
    sound: on => sound.set(on),
    dispose() {
      fall.dispose();
      mapper.dispose();
      sound.dispose();
    },
  };
  return rain;
}
