/* what the parts of the realistic sample share. Development only: nothing here ships.
   1 metre is 1.7 units, +y is up, -z is north, -x the sea, as in the rest of the city */
import type * as THREE from 'three/webgpu';
import {uniform} from 'three/tsl';

export const METRE = 1.7;

export type Sky = 'clear' | 'overcast' | 'drizzle' | 'rain' | 'heavy' | 'storm';
export type Hour = 'noon' | 'dusk' | 'night';

/** live values every shader may read. The page writes the first group, the rain writes the second */
export const LIVE = {
  /** seconds; stands still for visitors who want less motion */ time: uniform(0),
  /** how hard it falls right now, 0 to 1 */ rain: uniform(0),
  /** the wind in units a second along x and z */ windX: uniform(0),
  windZ: uniform(0),
  /** 0 by day, 1 at night */ dark: uniform(0),
  /** lightning, 0 to 1 */ flash: uniform(0),

  /** film of water on open surfaces, 0 dry to 1 soaked. Dries first */ film: uniform(0),
  /** water standing in cracks and joints. Dries second */ cracks: uniform(0),
  /** water standing in low spots. Dries last */ pools: uniform(0),
};

/** a lamp the drops and streaks may catch light from */
export interface Lamp {
  at: THREE.Vector3;
  color: THREE.Color;
}

/** an edge water drips from, in the world */
export interface DripEdge {
  from: THREE.Vector3;
  to: THREE.Vector3;
}

export interface World {
  renderer: THREE.WebGPURenderer;
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  /** a phone, or the WebGL 2 fallback: draw less */ light: boolean;
  /** built for a weak machine: plain facades */ bare: boolean;
  /** visitor wants less motion */ calm: boolean;
  /** where he stands: the middle of what is looked at */ focus: THREE.Vector3;
  lamps: Lamp[];
  edges: DripEdge[];
}

/** something that runs each frame */
export interface Living {
  update(dt: number): void;
  dispose(): void;
}
