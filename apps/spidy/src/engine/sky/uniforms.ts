import * as THREE from 'three';
import {NIGHT_RIM} from '@/engine/lib/materials';

/* light and time, shared by every hand-written shader */
export const U = {
  uRimUp: NIGHT_RIM,
  uTime: {value: 0},
  uFog: {value: new THREE.Color(0x6fa3e8)},
  uFogD: {value: 0.0046},
  uPower: {value: 0},
  uNight: {value: 0},
  uRain: {value: 0},
  uShine: {value: 0},
  uHor: {value: new THREE.Color()},
  uMid: {value: new THREE.Color()},
  uTop: {value: new THREE.Color()},
  uCloud: {value: new THREE.Color()},
  uInner: {value: new THREE.Color()},
  uEdge: {value: new THREE.Color()},
  uGlow: {value: new THREE.Color()},
  uDark: {value: new THREE.Color()},
  uLit: {value: new THREE.Color()},
  uStreet: {value: new THREE.Color()},
  uSea: {value: [new THREE.Color(), new THREE.Color(), new THREE.Color()]},
  uSun: {value: new THREE.Vector3(0, 0.17, -1)},
  uHero: {value: new THREE.Vector3(0, 0, -1)},
};
