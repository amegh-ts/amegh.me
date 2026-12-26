import * as THREE from 'three';
import {expect, it} from 'vitest';
import {handOver, phaseAt, sunDirection, SUN_TIMES} from '@/engine/sky/day';
import {setLight} from '@/engine/sky/light';
import {U} from '@/engine/sky/uniforms';
import {stops} from './scenes';

it('lets no stop move the sun or change the hour', () => {
  const lights = stops.map(s => s.light),
    hemi = new THREE.HemisphereLight(),
    key = new THREE.DirectionalLight(),
    fog = new THREE.FogExp2(0);
  U.uSun.value.set(...sunDirection(0.3)).normalize();
  const sun = U.uSun.value.clone();
  for (let at = 0; at < lights.length; at += 0.5) {
    setLight(lights, at, hemi, key, fog);
    expect(U.uSun.value).toEqual(sun);
    expect([U.uShine.value, U.uNight.value, U.uMoon.value]).toEqual([0, 0, 0]);
  }
});

it('never has the sun and the moon at once, and no sun at night', () => {
  for (let k = 0; k <= 100; k++) {
    const {sun, moon} = handOver(k / 100);
    expect(sun * moon).toBe(0);
  }
  const at = (hour: number) => handOver(phaseAt(hour * 60, ...SUN_TIMES.winter).darkness);
  expect(at(12)).toEqual({sun: 1, moon: 0});
  expect(at(21)).toEqual({sun: 0, moon: 1});
});

it('takes the sun from east to west by the clock', () => {
  const [east, noon, west] = [0, 0.5, 1].map(sunDirection);
  expect(east[0]).toBeGreaterThan(0);
  expect(west[0]).toBeLessThan(0);
  expect(noon[1]).toBeGreaterThan(west[1]);
});
