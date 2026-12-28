/* a line one end of which is in his hand. It leaves the wrist as a jet: dead straight, its front end racing to the target
   with the silk laid out behind it. From the moment it strikes it is a taut line of silk, and stays one: silk that
   carries a man does not stretch to the eye, nor hum, nor bounce, and whatever comes loose of it he takes in with his
   hand. So there is nothing to simulate here; a line that nobody holds is another matter, see `drift.ts` */
import * as THREE from 'three';
import {reduced} from '@/app/store';
import type {Solid} from '@/engine/core/types';
import {V} from '@/engine/lib/math';
import {looseOf} from './loose';
import {points} from './shape';
import {RADIUS} from './silk';
import {makeSkein, type Skein} from './skein';

/** seconds in which its fingers open on what it struck */
const OPEN = 0.05;
const whole = () => 1;

export interface Look {
  /** times as thick as a held strand is */ wide?: number;
  /** which way the wall it strikes faces */ normal?: THREE.Vector3 | null;
}
export interface Fall {
  /** seconds until it is gone */ life: number;
  walls?: readonly Solid[];
  wide?: number;
}

/** all there is to know of a line, so that it can change hands */
interface Line {
  on: boolean;
  out: number;
  held: number;
  anchor: THREE.Vector3;
  left: THREE.Vector3;
  hand: THREE.Vector3;
  moving: THREE.Vector3;
  normal: THREE.Vector3 | null;
}

export function makeHeld(scene: THREE.Scene) {
  const skein = makeSkein(scene),
    loose = looseOf(scene),
    path = points(),
    tip = V(),
    now = V(),
    look: Skein = {};
  let l: Line = {
    on: false,
    /** how much of the way its front has made */ out: 0,
    /** seconds since it struck */ held: 0,
    anchor: V(),
    /** where it left his wrist */ left: V(),
    /** where his hand is, and how it moves */ hand: V(),
    moving: V(),
    normal: null,
  };

  const front = () => tip.lerpVectors(l.left, l.anchor, l.out);
  function drop() {
    l.on = false;
    l.out = 0;
    skein.hide();
  }

  const held = {
    get on() {
      return l.on;
    },
    /** its far end is stuck */
    get stuck() {
      return l.on && l.out >= 1;
    },
    get anchor() {
      return l.anchor;
    },
    /** gone at once */
    drop,
    /** `end`: what it goes to. `f`: how much of the flight there is over, 0 to 1. `snap`: it has been there all along.
        True on the frame it strikes */
    draw(
      hand: THREE.Vector3,
      end: THREE.Vector3,
      f: number,
      dt: number,
      snap = false,
      {wide = 1, normal = null}: Look = {},
    ) {
      const fresh = !l.on || snap,
        before = fresh && f < 1 ? 0 : l.out;
      if (fresh) {
        l.on = true;
        l.left.copy(hand);
        l.moving.set(0, 0, 0);
        l.held = f < 1 ? 0 : 1;
      } else if (dt > 0) {
        now.subVectors(hand, l.hand).divideScalar(dt);
        l.moving.lerp(now, 1 - Math.exp(-dt / 0.03));
      }
      l.hand.copy(hand);
      l.anchor.copy(end);
      l.normal = normal;
      l.out = f;
      if (f >= 1) l.held += dt;
      front();
      path.forEach((p, i) => p.lerpVectors(hand, tip, i / (path.length - 1)));
      look.fray = f < 1 ? 1 : 0;
      look.splay = f < 1 ? 0 : reduced ? 1 : Math.min(1, l.held / OPEN);
      look.normal = normal;
      skein.draw(path, RADIUS * wide, whole, look);
      return before < 1 && f >= 1 && !fresh;
    },
    /** let go of: it sinks from where it is stuck, or as a whole if it never got there */
    release(fall: Fall) {
      if (l.on && l.out > 0) loose.add(l.hand, front(), l.moving, l.out >= 1, l.normal, fall);
      drop();
    },
    /** changes places with another: the line went over to his other hand */
    swap(other: {trade(it: Line): Line}) {
      l = other.trade(l);
    },
    trade(it: Line) {
      const mine = l;
      l = it;
      return mine;
    },
  };
  return held;
}
export type Held = ReturnType<typeof makeHeld>;
