import * as THREE from 'three';
import {NIGHT_RIM} from '@/engine/lib/materials';
import {LAMP_SLOTS} from '@/engine/sky/lamps';

/* light and time, shared by every hand-written shader */
export const U = {
  uRimUp: NIGHT_RIM,
  /* the street lamps that light things, filled in by `sky/night.ts`; their gold, and how far it carries */
  uLamp: {value: Array.from({length: LAMP_SLOTS}, () => new THREE.Vector4())},
  uLampColor: {value: new THREE.Color().setRGB(1, 0.69, 0.34)},
  uLampR: {value: 17},
  uTime: {value: 0},
  uFog: {value: new THREE.Color(0x6fa3e8)},
  uFogD: {value: 0.0046},
  uPower: {value: 0},
  uNight: {value: 0},
  uRain: {value: 0},
  uShine: {value: 0},
  /* the moon, 0 to 1; never while the sun shines */
  uMoon: {value: 0},
  /* live weather: cloud over the sky, water on the street */
  uCover: {value: 0},
  uWet: {value: 0},
  /* the season: a clearer sky, towering cloud, dust, moss on the walls, mist low in the street, the sea */
  uSkyClear: {value: 0},
  uTower: {value: 0},
  uDust: {value: 0},
  uMoss: {value: 0},
  uMist: {value: 0},
  uSwell: {value: 1},
  /* more of the season: cloud on the tower tops, the skyline's shadow and how low the sun throws it, the awnings */
  uDeck: {value: 0},
  uShade: {value: 1},
  uLow: {value: 0},
  uAwn: {value: new THREE.Color()},
  uAwnMix: {value: 0},
  /* the low sun on the walls: +1 from the east, -1 from the west, 0 high up */
  uRake: {value: 0},
  /* the clock and the weather: night, rain-soaked walls, a veil over what is far, storm, lightning */
  uDarkness: {value: 0},
  uSoak: {value: 0},
  uVeil: {value: 0},
  uStorm: {value: 0},
  uFlash: {value: 0},
  /* the finished picture, read by the print pass: saturation, contrast, lifted blacks */
  uGradeLow: {value: new THREE.Color(1, 1, 1)},
  uGradeHigh: {value: new THREE.Color(1, 1, 1)},
  uGrade: {value: new THREE.Vector3(1, 1, 0)},
  uChop: {value: 0},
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
