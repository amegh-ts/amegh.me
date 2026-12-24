/* the threads that carry him, and the bangles on his wrists */
import * as THREE from 'three';
import {reduced} from '@/app/store';
import type {Engine} from '@/engine/core/engine';
import type {Side} from '@/engine/core/types';
import {makeBangle} from '@/engine/hero/bangle';
import {SCALE} from '@/engine/hero/body';
import {makeLine} from '@/engine/lib/line';
import {smoothstep as ss, V} from '@/engine/lib/math';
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
  const wanted: (Use | null)[] = [null, null],
    ends = [V(), V()],
    letGo = [V(), V()],
    axis = {L: V(0, 1, 0), R: V(0, 1, 0)};
  const hand = V(),
    a = V(),
    b = V(),
    turn = new THREE.Quaternion();

  /** a thread let go: its lower end sinks and swings */
  function falling(n: number, use: Use, eye: THREE.Vector3) {
    hand.copy(letGo[n]);
    const f = use.fall!,
      length = use.end.distanceTo(hand);
    hand.lerp(b.set(use.end.x, use.end.y - length * 0.92, use.end.z), ss(0, 1.15, f));
    lines[n].set(hand, use.end, eye, {
      sag: -length * 0.1 * Math.sin(f * Math.PI),
      wave: 0.35 * f,
      phase: f * 14,
      width: 0.05 * (1 - f * 0.8),
    });
  }

  function draw({trip: s, points, camera}: Engine) {
    const eye = camera.position;

    lines.forEach((line, n) => {
      const use = wanted[n];
      if (!use) return line.hide();
      if (use.fall !== undefined) return falling(n, use, eye);
      hand.copy(use.hand === 'L' ? points.handL : points.handR);
      letGo[n].copy(hand);
      b.copy(use.end);
      b.lerpVectors(hand, b, use.f);
      const slack = use.slack || 0,
        short = Math.min(1, hand.distanceTo(b) / 9);
      line.set(hand, b, eye, {
        sag: slack * 1.1 * short,
        wave: slack * 0.3 * short,
        phase: s.time * 30,
      });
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
