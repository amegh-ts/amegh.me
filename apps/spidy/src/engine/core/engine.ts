/* everything the systems share. A system is a function that takes the engine and returns what it does each frame */
import type * as THREE from 'three';
import type {View} from '@/engine/camera/framing';
import type {Idle} from '@/engine/hero/idle';
import type {makeRunner} from '@/engine/hero/skeleton';
import type {Kit} from '@/engine/hero/suit';
import type {Threads} from '@/engine/webs/threads';
import type {Shots} from '@/engine/webs/shots';
import type {Pokes} from './pokes';
import type {Post} from './post';
import type {HeroPoints, Legs, Motion, StopDef, StopPlace, StopScene, ToScreen, Trip} from './types';

/** something that lives in the city but belongs to no stop. It draws itself, the engine only calls it */
export interface CityExtra {
  /** every frame, once hero and camera stand where they belong */ update(): void;
  dispose?(): void;
}
/** fetched once the city runs, so the first picture never waits for them */
export type Extras = (() => Promise<(engine: Engine) => CityExtra>)[];

export interface Engine {
  stops: StopDef[];
  places: StopPlace[];
  legs: Legs;
  /** index of the last stop */ last: number;
  scenes: StopScene[];
  mobile: boolean;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  hero: ReturnType<typeof makeRunner>;
  points: HeroPoints;
  kit: Kit;
  post: Post;
  view: View;
  webs: Shots;
  threads: Threads;
  idle: Idle;
  trip: Trip;
  motion: Motion;
  toScreen: ToScreen;
  /** the things in the city that answer a touch */ pokes: Pokes;
  /** the way he faces at a stop, in radians */ stopYaw(i: number): number;
  /** at rest at a stop, free to react to the visitor */ settled(): boolean;
  /** a scene is playing by itself where he is: the visitor's moves do not take his body */ scripted(): boolean;
  signal: AbortSignal;
}
