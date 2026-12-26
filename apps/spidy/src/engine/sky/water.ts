/* what the water has to know about the things standing in it: plain numbers, set by whoever builds them.
 * All places are in the world. A slot left at zero draws nothing */
import * as THREE from 'three';

export const WATER = {
  /** the time the sea is drawn with: stands at 0 for visitors who want no motion */
  uSeaTime: {value: 0},
  /** a landing with shallows round it: x, z, radius, how many of its posts stand (0 or 1) */
  uShoal: {value: new THREE.Vector4()},
  /** round posts: x, z, radius, height of the top in the world */
  uPosts: {value: Array.from({length: 4}, () => new THREE.Vector4())},
  /** a ship: x, z, half its length, half its beam */
  uHull: {value: new THREE.Vector4()},
  /** the ship's heading (cos, sin), the top of its hull and of its cabins */
  uHullUp: {value: new THREE.Vector4(1, 0, 0, 0)},
  /** a striped tower on the far shore: x, z, radius, top */
  uBeacon: {value: new THREE.Vector4()},
  /** something under way: x, z and the way it is going */
  uWake: {value: new THREE.Vector4()},
};
