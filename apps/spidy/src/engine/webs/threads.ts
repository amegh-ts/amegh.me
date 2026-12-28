/* the threads that carry him, and the bangles on his wrists. A thread let go of falls as the same line (loose.ts) */
import * as THREE from 'three';
import {reduced} from '@/app/store';
import {crane} from '@/engine/city/crane';
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import type {Side} from '@/engine/core/types';
import {makeBangle} from '@/engine/hero/bangle';
import {SCALE} from '@/engine/hero/body';
import {HANG_LENGTH} from '@/engine/hero/grounded';
import {HIP, type Leg} from '@/engine/flight/leg';
import {smoothstep as ss, V} from '@/engine/lib/math';
import {makeSpool} from '@/engine/webs/spool';
import {makeHeld} from './held';
import {makeKnots} from './knot';
import {looseOf} from './loose';
import {RADIUS} from './silk';

export interface Use {
  /** hand that holds it, or null once it is let go */ hand: Side | null;
  end: THREE.Vector3;
  /** how much of it is out, 0 to 1 */ f: number;
  /** what it carries, units a second squared: 0 lets it hang slack */ pull?: number;
  /** seconds, roughly, since it was let go */ fall?: number;
}
export type Threads = ReturnType<typeof makeThreads>;

export function makeThreads(scene: THREE.Scene) {
  const bangles = {L: makeBangle(scene, SCALE), R: makeBangle(scene, SCALE)},
    spool = makeSpool(scene, bangles.R),
    lines = [makeHeld(scene), makeHeld(scene)];
  const loose = looseOf(scene);
  const wanted: (Use | null)[] = [null, null],
    ends = [V(), V()],
    /* where the hand had each line when it was last drawn */
    last = [V(), V()],
    knots = makeKnots(scene);
  /* how many times as thick each line is drawn */
  const thick = [1, 1],
    /* a line passed to the other thread, and so to his other hand: how far that hand still is from where the line was,
       and how much of the way across it has come, 0 to 1 */
    off = [V(), V()],
    across = [1, 1];
  const axis = {L: V(0, 1, 0), R: V(0, 1, 0)};
  const hand = V(),
    a = V(),
    b = V(),
    turn = new THREE.Quaternion();

  /** seconds a passed line takes to reach the new hand */
  const PASS = 0.15;
  /** seconds a dropped line is seen for */
  const FALLS = 1.5;

  const held = (n: number) => wanted[n] !== null && wanted[n]!.fall === undefined,
    same = (n: number, line: number) =>
      lines[line]!.on && held(n) && wanted[n]!.end.distanceToSquared(lines[line]!.anchor) < 1;
  /** a flight turned back: what one hand held the other holds now. The line itself changes places, with its thickness,
      and is eased across from where the first hand had it */
  function pass() {
    const [to0, to1] = [same(0, 1) && !same(0, 0), same(1, 0) && !same(1, 1)];
    if (!to0 && !to1) return;
    lines[0]!.swap(lines[1]!);
    thick.reverse();
    a.copy(last[0]!);
    last[0]!.copy(last[1]!);
    last[1]!.copy(a);
    for (const [n, to] of [to0, to1].entries())
      if (to) {
        off[n]!.copy(last[n]!);
        across[n] = 0;
      }
  }

  /** a hand let go of it, or caught another: what was there falls */
  function drop(n: number) {
    if (!lines[n]!.on || same(n, n)) return;
    /* a taut line is drawn a tenth thinner than it is thick */
    lines[n]!.release({life: FALLS, wide: thick[n]! * 0.9});
  }

  /* where he hangs at a stop, the line needs something to be tied to: a crane, as over the flights */
  let rigged = false;
  function rig(e: Engine) {
    rigged = true;
    for (const place of e.places) {
      if (!hangs(place)) continue;
      const [x, y, z] = place.position as [number, number, number],
        at = V(x, y + HIP + HANG_LENGTH, z),
        leg = {anchors: [at, at], sides: [1, 1], left: V(Math.sign(x) || 1, 0, 0), wall: null};
      crane(scene, leg as unknown as Leg, 0, loose.solids as number[][]);
    }
  }

  /** the line that swings him is thickened as the camera stands off, so that far away it is still a round strand */
  function thicken(e: Engine, n: number, use: Use) {
    const {trip: s, camera, view} = e;
    /* not the line he hangs from at a stop, nor a tapped web */
    if (!e.legs[s.leg]?.anchors.some(at => at.distanceToSquared(use.end) < 0.01)) return (thick[n] = 1);
    const far = a.lerpVectors(hand, b, 0.5).distanceTo(camera.position),
      pixel = (2 * far * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / (view.height || innerHeight),
      target = Math.min(5, Math.max(1, (1.35 * pixel) / RADIUS));
    /* eased, 12% of the way in a sixtieth of a second */
    thick[n] = s.snap || s.reframe ? target : thick[n]! + (target - thick[n]!) * (1 - Math.exp(-7.7 * s.dt));
    return thick[n]!;
  }

  function draw(e: Engine) {
    if (!rigged) rig(e);
    const {trip: s, points, camera} = e;
    /* he was put somewhere else at once: nothing is left hanging */
    if (s.snap) {
      loose.clear();
      knots.clear();
      lines.forEach(l => l.drop());
      across.fill(1);
    }
    pass();

    lines.forEach((line, n) => {
      drop(n);
      const use = wanted[n];
      if (!use || use.fall !== undefined) {
        thick[n] = 1;
        return;
      }
      hand.copy(use.hand === 'L' ? points.handL : points.handR);
      if (across[n]! < 1) {
        /* on the first frame `off` is still the place itself */
        if (!across[n]) off[n]!.sub(hand);
        across[n] = Math.min(1, across[n]! + s.dt / PASS);
        hand.addScaledVector(off[n]!, 1 - ss(0, 1, across[n]!));
      }
      b.copy(use.end);
      /* he keeps the line the flight gave him to its end: the path is drawn round that anchor, and a line changed for
         one on a nearer wall bends away from the way he really swings */
      if (line.draw(hand, b, use.f, use.pull ?? 0, s.dt, s.snap, {wide: thicken(e, n, use)})) knots.add(b, hand);
      last[n]!.copy(hand);
    });
    knots.update(s.dt, camera.position);
  }

  /** on his wrists as long as he flies. Thrown out on a shot, where the web bends round them,
      and the right one spinning on a thread like a yo-yo */
  function wear(e: Engine) {
    const {trip: s, points, hero, webs} = e,
      {dt, snap} = s,
      thrown = webs.head();
    for (const k of ['L', 'R'] as const) {
      const wrist = hero.bones['fore' + k].localToWorld(a.set(0, -0.212, 0)),
        palm = k === 'L' ? points.handL : points.handR;
      hero.bones['tw' + k].getWorldQuaternion(turn);
      if (k === 'R' && spool.update(e, wrist, turn)) continue;
      if (thrown?.arm === k) {
        const out = thrown.to.distanceTo(palm) * thrown.f;
        bangles[k].update(dt, wrist, turn, palm, thrown.to, out, 400, axis[k].copy(thrown.axis));
      } else bangles[k].update(dt, wrist, turn, palm, null, 0, 20, axis[k], 0, snap || reduced);
    }
  }

  return {
    bangles,
    /** both bangles are on his wrists */
    get stowed() {
      return spool.worn;
    },
    clear: () => wanted.fill(null),
    /** thread 0 or 1 is out this frame. The end is copied */
    use(n: number, use: Use) {
      wanted[n] = {...use, end: ends[n].copy(use.end)};
    },
    used: (n: number) => wanted[n],
    /** held by a hand, not falling */
    live: held,
    draw,
    wear,
  };
}
