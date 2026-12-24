import type * as THREE from 'three';

/** somebody who looms behind the hero on a cover: posed once, never animated */
export interface Rival {
  /** builds and poses him; called once, when a visitor first picks him */ make(): THREE.Object3D;
  /** the point of him that lands at `at`, a share of the sheet's width and height */ look: [number, number, number];
  at: [number, number];
  /** height of the sheet in his own metres: smaller means bigger on paper */ high: number;
  /** how far the camera looks up at him, in degrees */ up: number;
  /** the light behind him, and the light on him */ glow: string;
  key: number;
  fill: number;
}
