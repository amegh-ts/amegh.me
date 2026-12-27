/* the threads that carry him, and the bangles on his wrists. A thread let go of falls as rope (loose.ts) */
import * as THREE from 'three';
import {reduced, store} from '@/app/store';
import {crane} from '@/engine/city/crane';
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import type {Side} from '@/engine/core/types';
import {makeBangle} from '@/engine/hero/bangle';
import {SCALE} from '@/engine/hero/body';
import {HANG_LENGTH} from '@/engine/hero/grounded';
import {HIP, type Leg} from '@/engine/flight/leg';
import {smoothstep as ss, V} from '@/engine/lib/math';
import {ROPE_GRAVITY} from '@/engine/lib/rope';
import {makeSpool} from '@/engine/webs/spool';
import {makeHeld} from './held';
import {looseOf} from './loose';
import {RADIUS} from './silk';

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
    lines = [makeHeld(scene), makeHeld(scene)];
  const loose = looseOf(scene);
  const wanted: (Use | null)[] = [null, null],
    ends = [V(), V()],
    /* what each thread was when a hand last held it, so that it can be dropped from there */
    held = [0, 1].map(() => ({on: false, hand: V(), end: V(), velocity: V()}));
  /* how many times as thick each line is drawn */
  const thick = [1, 1],
    thickWas = [1, 1],
    /* a line passed to the other thread, and so to his other hand: how far that hand still is from where the line was,
       and how much of the way across it has come, 0 to 1 */
    off = [V(), V()],
    across = [1, 1],
    from = [V(), V()];
  const axis = {L: V(0, 1, 0), R: V(0, 1, 0)};
  const hand = V(),
    a = V(),
    b = V(),
    moved = V(),
    turn = new THREE.Quaternion();

  /** seconds a passed line takes to reach the new hand */
  const PASS = 0.15;
  /** fastest a dropped end starts, units a second: a pose may snap the hand further in one frame than any arm moves */
  const FASTEST = 45;

  /** thread `n` holds this frame what only the other one held: a flight turned back */
  function passed(n: number) {
    const use = wanted[n],
      mine = held[n]!,
      other = held[1 - n]!;
    if (!use || use.fall !== undefined || (mine.on && use.end.distanceTo(mine.end) < 1)) return false;
    return other.on && use.end.distanceTo(other.end) < 1;
  }
  /** what goes with a passed line: its thickness, and where the hand had it. Read before anything is drawn, as the two
      may change places */
  function pass() {
    for (const n of [0, 1]) {
      thickWas[n] = thick[n]!;
      from[n]!.copy(held[n]!.hand);
    }
    for (const n of [0, 1]) {
      if (!passed(n)) continue;
      thick[n] = thickWas[1 - n]!;
      off[n]!.copy(from[1 - n]!);
      across[n] = 0;
    }
  }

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
      /* a taut line is drawn a tenth thinner than it is thick */
      wide: thickWas[n]! * 0.9,
    });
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
      target = Math.min(6, Math.max(1, (1.6 * pixel) / RADIUS));
    /* eased, 12% of the way in a sixtieth of a second */
    thick[n] = s.snap || s.reframe ? target : thick[n]! + (target - thick[n]!) * (1 - Math.exp(-7.7 * s.dt));
    return thick[n]!;
  }

  function draw(e: Engine) {
    if (!rigged) rig(e);
    const {trip: s, points} = e;
    /* he was put somewhere else at once: nothing is left hanging */
    if (s.snap) {
      loose.clear();
      held.forEach(h => (h.on = false));
      across.fill(1);
    }
    pass();

    lines.forEach((line, n) => {
      drop(e, n);
      const use = wanted[n];
      /* a dropped line is drawn by the loose ones */
      if (!use || use.fall !== undefined) {
        thick[n] = 1;
        return line.drop();
      }
      hand.copy(use.hand === 'L' ? points.handL : points.handR);
      if (across[n]! < 1) {
        /* on the first frame `off` is still the place itself */
        if (!across[n]) off[n]!.sub(hand);
        across[n] = Math.min(1, across[n]! + s.dt / PASS);
        hand.addScaledVector(off[n]!, 1 - ss(0, 1, across[n]!));
      }
      b.copy(use.end);
      b.lerpVectors(hand, b, use.f);
      /* he keeps the line the flight gave him to its end: the path is drawn round that anchor, and a line changed for
         one on a nearer wall bends away from the way he really swings */
      line.draw(hand, b, use.end, use.f, use.slack || 0, s.dt, s.snap, thicken(e, n, use));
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
