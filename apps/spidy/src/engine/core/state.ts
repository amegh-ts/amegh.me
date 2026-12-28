import * as THREE from 'three';
import {POSES, type Pose} from '@/engine/hero/poses';
import {V} from '@/engine/lib/math';
import type {Motion, StopPlace, Trip} from './types';

/** he comes and goes on a thread, with no ground under him */
export const hangs = (p: StopPlace) => p.stance === 'hang' || p.stance === 'cling';

export const makeTrip = (station: number): Trip => ({
  time: 0,
  dt: 0,
  snap: true,
  reframe: false,
  at: Math.round(station),
  goal: Math.round(station),
  leg: 0,
  tau: 0,
  rate: 0,
  dir: 1,
  since: 9,
  charge: 0,
  station,
  intro: null,
  hurry: false,
  wipe: 0,
  pull: 0,
  trick: 0,
  act: 0,
  pointer: {x: 0, y: 0, sx: 0, sy: 0},
});

export const makeMotion = (): Motion => ({
  shown: 0,
  center: V(),
  heading: V(),
  yaw: 0,
  yawBefore: 0,
  pitch: 0,
  roll: 0,
  planted: false,
  air: 0,
  speed: 0,
  cling: 0,
  taut: 0,
  stow: false,
  letGo: 0,
  tug: 0,
  sprint: 0,
  hug: 0,
  hit: 0,
  aim: null,
  aligned: false,
  landed: false,
  settle: 0,
  introWeight: 0,
  sense: 0,
  senseFor: 0,
  target: structuredClone(POSES.perch) as Pose,
  held: {L: {w: 0, dir: V()}, R: {w: 0, dir: V()}},
  rotation: new THREE.Quaternion(),
  velocity: V(),
});

/** clears what belongs to one frame only */
export function resetMotion(m: Motion) {
  m.planted = false;
  m.yawBefore = m.yaw;
  m.air = m.speed = m.yaw = m.pitch = m.roll = m.cling = m.taut = m.sprint = m.hug = 0;
  for (const h of [m.held.L, m.held.R]) {
    h.w = 0;
    h.reach = undefined;
    h.real = false;
    h.free = false;
    h.sign = 0;
  }
}
