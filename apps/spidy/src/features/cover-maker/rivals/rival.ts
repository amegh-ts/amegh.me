import type * as THREE from 'three';

/** somebody who looms behind the hero on a cover: posed once, never animated */
export interface Rival {
  /** builds and poses him; called once, when a visitor first picks him */ make(): THREE.Object3D;
  /** the point the camera looks at */ look: [number, number, number];
  /** the middle of his head seen from there, right and up, and its radius, all in his own metres */
  face: [right: number, up: number, radius: number];
  /** height of the sheet in his own metres: smaller means bigger on paper */ high: number;
  /** how far the camera looks up at him, in degrees */ up: number;
  /** the light behind him, and the light on him */ glow: string;
  key: number;
  fill: number;
  /** what goes with him, by name: title colours best first, backdrops, sound words, stickers */ tints: string[];
  homes: string[];
  noises?: string[];
  extras?: string[];
  /** printed when the visitor writes no line: the caption, what the hero says, what he says */
  lines: [caption: string, hero: string, villain: string];
}
