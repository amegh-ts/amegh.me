/* the threads that carry him, and the bangles on his wrists. A thread let go of falls as rope (loose.ts) */
import * as THREE from 'three';
import {reduced, store} from '@/app/store';
import type {Engine} from '@/engine/core/engine';
import type {Side} from '@/engine/core/types';
import {makeBangle} from '@/engine/hero/bangle';
import {SCALE} from '@/engine/hero/body';
import {makeLine} from '@/engine/lib/line';
import {V} from '@/engine/lib/math';
import {ROPE_GRAVITY} from '@/engine/lib/rope';
import {looseOf} from './loose';
import {makeSpool} from './spool';

export interface Use {
  /** hand that holds it, or null once it is let go */ hand: Side | null;
  end: THREE.Vector3;
  /** how much of it is out, 0 to 1 */ f: number;
  slack?: number;
  /** seconds, roughly, since it was let go */ fall?: number;
}
export type Threads = ReturnType<typeof makeThreads>;

export function makeThreads(scene: THREE.Scene) {
  const bangles = {L: makeBangle(scene, SCALE), R: makeBangle(scene, SCALE)},
    spool = makeSpool(scene, bangles.R),
    lines = [makeLine(scene), makeLine(scene)];
  const loose = looseOf(scene);
  const wanted: (Use | null)[] = [null, null],
    ends = [V(), V()],
    /* what each thread was when a hand last held it, so that it can be dropped from there */
    held = [0, 1].map(() => ({on: false, hand: V(), end: V(), velocity: V()}));
  const axis = {L: V(0, 1, 0), R: V(0, 1, 0)};
  const hand = V(),
    a = V(),
    b = V(),
    moved = V(),
    turn = new THREE.Quaternion();

  /** fastest a dropped end starts, units a second: a pose may snap the hand further in one frame than any arm moves */
  const FASTEST = 45;

  /** a hand let go of it, or it was caught somewhere else: what was there falls */
  function drop(e: Engine, n: number) {
    const was = held[n],
      use = wanted[n];
    if (!was.on) return;
    if (use && use.fall === undefined && use.end.distanceTo(was.end) < 1) return;
    was.on = false;
    /* the other hand took over the same line, as when a flight turns back */
    if (wanted.some(o => o && o.fall === undefined && o.end.distanceTo(was.end) < 1)) return;
    loose.spawn({
      pin: was.end,
      end: was.hand,
      velocity: was.velocity.clampLength(0, FASTEST),
      /* about the time a line that long takes to swing down */
      life: Math.max(0.8, Math.min(1.6, 1.5 * Math.sqrt(was.end.distanceTo(was.hand) / ROPE_GRAVITY))),
      points: e.mobile || store.get().graphics === 'low' ? 10 : 14,
    });
  }

  function draw(e: Engine) {
    const {trip: s, points, camera} = e,
      eye = camera.position;
    /* he was put somewhere else at once: nothing is left hanging */
    if (s.snap) {
      loose.clear();
      held.forEach(h => (h.on = false));
    }

    lines.forEach((line, n) => {
      drop(e, n);
      const use = wanted[n];
      /* a dropped line is drawn by the loose ones */
      if (!use || use.fall !== undefined) return line.hide();
      hand.copy(use.hand === 'L' ? points.handL : points.handR);
      b.copy(use.end);
      b.lerpVectors(hand, b, use.f);
      const slack = use.slack || 0,
        short = Math.min(1, hand.distanceTo(b) / 9);
      /* fired, it goes straight from hand to hold; what slack is left once it has arrived hangs, and is taken up */
      line.set(hand, b, eye, {sag: use.f < 1 ? 0 : slack * 0.5 * short});
      /* only a line that has reached its end can be dropped. The hand's speed, lightly averaged */
      const was = held[n];
      if (use.f < 1) was.on = false;
      else {
        if (!was.on) was.velocity.set(0, 0, 0);
        else if (s.dt > 0) was.velocity.lerp(moved.subVectors(hand, was.hand).divideScalar(s.dt), 0.6);
        was.on = true;
        was.hand.copy(hand);
        was.end.copy(use.end);
      }
    });
  }

  /** on his wrists as long as he flies. Thrown out on a shot, where the web bends round them,
      and the right one spinning on a thread like a yo-yo */
  function wear(e: Engine) {
    const {trip: s, points, hero, webs} = e,
      {dt, snap} = s,
      thrown = webs.head();
    for (const k of ['L', 'R'] as const) {
      const wrist = hero.bones['fore' + k].localToWorld(a.set(0, -0.228, 0)),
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
    live: (n: number) => wanted[n] !== null && wanted[n]!.fall === undefined,
    draw,
    wear,
  };
}
