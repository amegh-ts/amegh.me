import {readFileSync, writeFileSync} from 'node:fs';
import * as THREE from 'three';
import {describe, expect, it} from 'vitest';
import joints from '../../../hero-build/joints.json';
import {SHAPES, shown} from './flesh';
import {REST_POSE} from './poses';
import {makeRunner} from './skeleton';
import type {Kit} from './suit';

const file = readFileSync(new URL('../../assets/hero.bin', import.meta.url)),
  raw = file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength),
  length = new DataView(raw).getUint32(0, true),
  head = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, length)));
const DOWN = {x: 0, y: -1, z: 0},
  OUT = {x: 1, y: 0, z: 0},
  FRONT = {x: 0.05, y: 0, z: 1},
  UP = {x: 0.1, y: 0.99, z: 0};

describe('the skin over his joints', () => {
  it('is left alone while an arm hangs', () => {
    expect(shown(DOWN, 0, [])).toEqual([0, 0, 0, 0]);
  });
  it.each([
    ['side', OUT, 0],
    ['front', FRONT, 0],
    ['up', UP, 0],
    ['bend', DOWN, 2.2],
  ] as const)('takes the shape of an arm to the %s', (name, to, fold) => {
    const most = shown(to, fold, []);
    SHAPES.forEach((s, i) => (s === name ? expect(most[i]).toBeGreaterThan(0.9) : expect(most[i]).toBeLessThan(0.1)));
  });
  it('changes little by little as an arm goes round', () => {
    let last = shown(DOWN, 0, []);
    for (let i = 1; i <= 360; i++) {
      const a = (i / 360) * Math.PI,
        now = shown({x: Math.sin(a) * 0.8, y: -Math.cos(a), z: Math.sin(a) * 0.6}, a * 0.8, []);
      now.forEach((v, k) => expect(Math.abs(v - last[k]!)).toBeLessThan(0.03));
      last = now;
    }
  });
  it('was made for the bones he has', () => {
    /* the poses of hero-build/joints.json. When this fails, run it once with JOINTS=write, then arms.py and build.py */
    const wanted = {
      side: {a: [0.795, 1.5, 0], e: [0.1, -0.35, -1]},
      front: {a: [0.24, 1.5, 0.575], e: [0.8, -0.7, -0.2]},
      up: {a: [0.27, 2.12, 0.03], e: [1, 0, -0.25]},
      bend: {a: [0.235, 1.32, 0.3], e: [0.25, 0, -1]},
    } as Record<string, {a: [number, number, number]; e: [number, number, number]}>;
    const rig = makeRunner({data: raw, base: 4 + length, ...head} as unknown as Kit),
      none = {L: {w: 0, dir: new THREE.Vector3()}, R: {w: 0, dir: new THREE.Vector3()}} as never,
      at = new THREE.Vector3(),
      turn = new THREE.Quaternion(),
      fresh: Record<string, Record<string, number[]>> = {};
    for (const [name, {a, e}] of Object.entries(wanted)) {
      const flip = ([x, y, z]: [number, number, number]) => [-x, y, z] as [number, number, number],
        pose = {...REST_POSE, lh: a, rh: flip(a), le: e, re: flip(e)};
      for (let i = 0; i < 2; i++) rig.pose(pose, 0, {x: 0, y: 0}, none, 0, 0);
      rig.root.updateMatrixWorld(true);
      fresh[name] = {};
      for (const [bone, to] of Object.entries(joints[name as keyof typeof joints])) {
        rig.bones[bone]!.getWorldPosition(at);
        rig.bones[bone]!.getWorldQuaternion(turn);
        fresh[name][bone] = [...at.toArray(), ...turn.toArray()].map(v => +v.toFixed(5));
        if (process.env.JOINTS) continue;
        expect(at.distanceTo(new THREE.Vector3(to[0], to[1], to[2])), `${name} ${bone}`).toBeLessThan(0.006);
      }
    }
    if (process.env.JOINTS)
      writeFileSync(new URL('../../../hero-build/joints.json', import.meta.url), JSON.stringify(fresh));
  });
});
