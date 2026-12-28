/* a line one end of which is in his hand. It leaves the wrist, flies, sticks, hangs slack until his weight comes on it,
   is drawn straight and hums, and when he lets go the very same line falls away: see `cord.ts` */
import * as THREE from 'three';
import {reduced} from '@/app/store';
import type {Solid} from '@/engine/core/types';
import {clamp, smoothstep as ss, V} from '@/engine/lib/math';
import {FULL, wind} from '@/engine/sky/wind';
import {GIVE, makeCord, type Cord} from './cord';
import {looseOf, smooth} from './loose';
import {arc, points} from './shape';
import {makeStrand, RADIUS, weak} from './silk';

/** the pull that stretches silk as far as it goes, units a second squared */
export const HARD = 200;
/** the pull from which on a line is drawn straight */
const TAUT = 28,
  /** a line that carries nothing is this much longer than the way it spans */
  SLACK = 0.012,
  /** units a second of slack his hand takes in, and seconds in which a load takes up what is left */
  REEL = 70,
  TAKE = 0.022,
  /** units a second of side to side a web comes off the wrist with */
  STIR = 13,
  /** share of its flight by which it is longer than its way: it curls */
  CURL = 0.03;

/** development only: how the last held line is doing */
export const fit = {length: 0, rest: 0, pull: 0};
if (import.meta.env.DEV) (window as unknown as {__silk: typeof fit}).__silk = fit;

export interface Look {
  /** times as thick as a held strand is */ wide?: number;
  hairs?: boolean;
  seed?: number;
}
export interface Fall {
  /** seconds until it is gone */ life: number;
  walls?: readonly Solid[];
  wide?: number;
}

/** all there is to know of a line, so that it can change hands */
interface Line {
  cord: Cord;
  on: boolean;
  out: number;
  anchor: THREE.Vector3;
  left: THREE.Vector3;
}

export function makeHeld(scene: THREE.Scene) {
  const strand = makeStrand(scene),
    loose = looseOf(scene),
    path = points(),
    through = points(),
    tip = V(),
    anchor = V(),
    left = V(),
    air = V();
  let cord = makeCord(),
    on = false,
    /** how much of the way the tip has made */ out = 0,
    seeds = 0;

  function show(count: number, radius: number, hairs: boolean) {
    for (let i = 0; i < count; i++) cord.read(i, through[i]!);
    strand.draw(smooth(through, count, path), radius, 1, hairs);
  }

  function drop() {
    on = false;
    out = 0;
    strand.hide();
  }

  const held = {
    get on() {
      return on;
    },
    /** its far end is stuck */
    get stuck() {
      return on && out >= 1;
    },
    anchor,
    /** gone at once */
    drop,
    /** `end`: what it goes to. `f`: how much of the flight there is over, 0 to 1. `pull`: what it carries, units a
        second squared. `snap`: it has been there all along. True on the frame it strikes */
    draw(
      hand: THREE.Vector3,
      end: THREE.Vector3,
      f: number,
      pull: number,
      dt: number,
      snap = false,
      {wide = 1, hairs = true, seed}: Look = {},
    ) {
      const radius = RADIUS * wide,
        d = hand.distanceTo(end);
      if (reduced) {
        on = true;
        out = f;
        anchor.copy(end);
        path.forEach((p, i) => p.lerpVectors(hand, end, (f * i) / (path.length - 1)));
        strand.draw(path, radius, 1, hairs);
        return false;
      }
      const before = out;
      if (!on || snap) {
        on = true;
        left.copy(hand);
        const flying = f < 1 && !snap;
        cord.lay(hand, flying ? hand : end, weak(), flying ? STIR : 0, seed ?? (seeds += 1.7));
        out = flying ? 0 : 1;
      }
      anchor.copy(end);
      if (f < 1) {
        arc(tip, left, end, f);
        cord.hold(hand, tip);
        cord.rest = hand.distanceTo(tip) * (1 + CURL * (1 - 0.6 * f));
        out = f;
      } else {
        out = 1;
        cord.hold(hand, end);
        /* loaded it is as short as the load leaves it, unloaded it sags: his hand takes in only so much a second */
        const k = ss(0, TAUT, pull),
          hangs = Math.max(d * (1 + SLACK), cord.rest - REEL * dt),
          pulled = d / (1 + GIVE * clamp(pull / HARD, 0, 1.3));
        cord.rest +=
          (hangs + (pulled - hangs) * k - cord.rest) *
          (1 - Math.exp(-dt / (k < 1 && cord.rest > hangs ? TAKE * 0.5 : TAKE)));
        /* it does not run out through his fist */
        if (cord.rest < d * 0.97) cord.rest = d * 0.97;
      }
      const blown = wind.strength * FULL * 0.4;
      cord.step(dt, air.set(wind.x * blown, 0, wind.z * blown));
      /* stretched silk is a little thinner */
      show(cord.count, radius * (1 - 0.12 * ss(0, HARD, pull)), hairs);
      if (import.meta.env.DEV) Object.assign(fit, {length: d, rest: cord.rest, pull});
      return before < 1 && out >= 1 && !snap;
    },
    /** let go of: it falls from where it is stuck, or as a whole if it never got there */
    release(fall: Fall) {
      if (on && !reduced) cord = loose.take(cord, out >= 1, fall);
      drop();
    },
    give: (): Line => ({cord, on, out, anchor: anchor.clone(), left: left.clone()}),
    take(it: Line) {
      ({cord, on, out} = it);
      anchor.copy(it.anchor);
      left.copy(it.left);
    },
    /** changes places with another: the line went over to his other hand */
    swap(other: {give(): Line; take(it: Line): void}) {
      const mine = held.give();
      held.take(other.give());
      other.take(mine);
    },
  };
  return held;
}
export type Held = ReturnType<typeof makeHeld>;
