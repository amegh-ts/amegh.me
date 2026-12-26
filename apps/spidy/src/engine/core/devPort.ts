/* for the developer panel, in development only: how fast the city's clock runs, and a way to reach a running city.
   Nothing in the site itself changes these */
import type * as THREE from 'three';
import type {Engine} from './engine';
import type {Held} from './quality';

/** 0 holds the city still */
export const warp = {speed: 1};

export interface Port {
  engine: Engine;
  renderer: THREE.WebGLRenderer;
  quality: {
    readonly level: number;
    readonly extras: boolean;
    readonly mode: string;
    readonly ratio: number;
    hold?(next: Held): void;
    held?(): Held;
  };
  /** one frame of a sixtieth of a second */
  step(): void;
  /** reads season, hour and weather afresh and, with `rebuild`, puts the city's extras out again */
  refresh(rebuild: boolean): Promise<void>;
}

let open: Port | null = null;
export const devPort = () => open;
export function openPort(port: Port) {
  open = port;
  return () => {
    open = null;
  };
}
