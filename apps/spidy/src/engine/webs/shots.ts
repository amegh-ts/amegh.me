import * as THREE from 'three';
import {zip} from '@/engine/audio/sound';
import type {Solid} from '@/engine/core/types';
import {V} from '@/engine/lib/math';
import {makeTargets, type ShotStance} from '@/engine/webs/targets';
import {trace, type End} from '@/engine/webs/rays';
import {HARD, makeHeld} from './held';
import {looseOf} from './loose';
import {points as linePoints, shiver} from './shape';
import {makeStrand, RADIUS} from './silk';
import {makeSplats} from './splats';

/* things to play with at a stop: web shots. A tap sends one plain web from the wrist. A long press is his fight move:
   he throws his bangle out on the thread, the web bends round its waist and splits into several from there */

interface Shot {
  /* where the bangle goes, which way its hole faces, and where the threads end */
  to: THREE.Vector3;
  axis: THREE.Vector3;
  ends: End[];
  /** a single web, no bangle */ plain: boolean;
  landed?(): void;
  arm: 'L' | 'R';
  /* body turn away from the resting stance, in radians: where it starts and where it must get to */
  from: number;
  turn: number;
  posed: number;
  /* seconds inside the current phase */
  phase: 'turn' | 'fly' | 'bend' | 'hold' | 'back';
  t: number;
  fly: number;
  bend: number;
}
export interface Aim {
  to: THREE.Vector3;
  arm: 'L' | 'R';
  turn: number;
  phase: string;
  hop: number;
  /** how far this turn goes in all, radians */ span: number;
  body: number;
  reach: number;
  tug: number;
}
/** the bangle he throws: where it is, and how far out */
export interface Spool {
  at: THREE.Vector3;
  out: number;
}
/* seconds: web held tight, arm coming down, let-go web falling, and the web slack before he pulls it tight */
const HOLD = 0.66,
  FADE = 0.2,
  LOOSE = 2.6,
  SLACK = 0.1;
/* angle between the chest and the shooting arm */
const OPEN = 0.7;
const clamp = (x: number) => Math.max(0, Math.min(1, x)),
  ease = (x: number) => {
    const q = clamp(x);
    return q * q * (3 - 2 * q);
  };
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export type Shots = ReturnType<typeof makeShots>;
export function makeShots(scene: THREE.Scene, boxes: Solid[]) {
  const line = makeStrand(scene),
    /* the webs themselves: a plain one from his hand, or up to three from the bangle on */
    webs = [makeHeld(scene), makeHeld(scene), makeHeld(scene)],
    loose = looseOf(scene),
    splats = makeSplats(scene, boxes),
    path = linePoints(),
    {corner, others, find} = makeTargets(boxes);
  const eye = V();
  let shot: Shot | null = null,
    queued: (() => void) | null = null;
  const turnTime = (s: Shot) => 0.16 + 0.1 * Math.abs(s.turn - s.from),
    backTime = (s: Shot) => 0.3 + 0.08 * Math.abs(s.from);
  const offset = (s: Shot) =>
    s.phase === 'turn'
      ? s.from + (s.turn - s.from) * ease(s.t / turnTime(s))
      : s.phase === 'back'
        ? s.from * (1 - ease((s.t - 0.1) / (backTime(s) - 0.1)))
        : s.turn;
  const posed = (s: Shot) =>
    s.phase === 'turn'
      ? s.posed + (1 - s.posed) * ease(s.t / turnTime(s))
      : s.phase === 'back'
        ? 1 - ease((s.t - 0.1) / (backTime(s) - 0.1))
        : 1;

  /** he lets go: every web falls from where it is stuck, and one that never got there falls as a whole */
  const release = (s: Shot) =>
    webs.forEach(w => w.release({life: LOOSE, /* a thing he tapped is no wall */ walls: s.landed ? [] : undefined}));
  /** how hard he pulls, units a second squared: a sharp tug that is held, then eased */
  const tug = (s: Shot) =>
    s.phase === 'hold' ? HARD * ease((s.t - SLACK) / 0.05) * (0.45 + 0.55 * Math.exp(-(s.t - SLACK) / 0.16)) : 0;

  loose.walls(boxes);
  /** hand to bangle: straight, with a ripple while it is on the move and a shiver as it arrives */
  const held = (a: THREE.Vector3, b: THREE.Vector3, moving: boolean, since: number) => {
    path.forEach((p, i) => p.lerpVectors(a, b, i / (path.length - 1)));
    shiver(path, moving ? 0.14 : 0.09, moving ? 0.02 : since, 1.2);
    line.draw(path, RADIUS, 1, false);
  };

  return {
    shoot(ray: THREE.Ray, stance: ShotStance, long = false) {
      const {fixed, mark} = stance,
        split = long && !fixed && !mark,
        given = fixed ?? mark?.at,
        goal = given
          ? {point: given, normal: ray.direction.clone().negate(), distance: ray.origin.distanceTo(given)}
          : find(ray);
      if (!goal) return;
      /* anything in the way stops a plain web. With the bangle it may go round a corner */
      let hit: End = goal,
        bent = split ? corner(stance.from, goal.point, ray, stance) : null;
      if (!bent) {
        const block = trace(new THREE.Ray(stance.from.clone(), goal.point.clone().sub(stance.from).normalize()), boxes);
        if (!given && block && block.distance < goal.point.distanceTo(stance.from) - 0.4) hit = block;
        bent = !split
          ? {p: hit.point, axis: V(0, 1, 0)}
          : corner(stance.from, hit.point, ray, stance) || {
              p: stance.from.clone().lerp(hit.point, 0.5),
              axis: V(0, 1, 0),
            };
      }
      const point = bent.p,
        axis = bent.axis,
        ends = split ? others(point, hit, ray, stance) : [hit];
      const begin = () => {
        const now = shot ? offset(shot) : 0,
          rel = wrap(Math.atan2(point.x - stance.from.x, point.z - stance.from.z) - stance.yaw - now);
        /* he turns until the target is just off one shoulder. That arm is picked so it ends up on the side of the click,
           in view instead of behind his back. Hanging, only the left is free */
        const face = (sign: number) => stance.yaw + now + rel - sign * OPEN;
        const show = (sign: number) =>
          sign * (Math.cos(face(sign)) * stance.side.x - Math.sin(face(sign)) * stance.side.z);
        const arm = fixed
            ? (point.x - stance.from.x) * Math.cos(stance.yaw) - (point.z - stance.from.z) * Math.sin(stance.yaw) > 0
              ? 'L'
              : 'R'
            : stance.hanging || show(1) > show(-1)
              ? 'L'
              : 'R',
          sign = arm === 'L' ? 1 : -1;
        const turn = fixed || Math.abs(wrap(rel - sign * OPEN)) < 0.3 ? 0 : wrap(rel - sign * OPEN);
        shot = {
          to: point,
          axis,
          ends,
          plain: !split,
          landed: mark?.hit,
          arm,
          from: now,
          turn: now + turn,
          posed: shot ? posed(shot) : 0,
          phase: 'turn',
          t: 0,
          fly: split ? 0.15 : Math.min(0.26, 0.09 + point.distanceTo(stance.from) * 0.0018),
          bend: Math.min(0.26, 0.09 + hit.point.distanceTo(point) * 0.0018),
        };
        queued = null;
        release(shot);
      };
      if (shot) queued = begin;
      else begin();
    },
    busy: () => shot !== null,
    /** how far out the bangle is while a shot is on */
    head: () =>
      shot && !shot.plain && shot.phase !== 'turn' && shot.phase !== 'back'
        ? {
            arm: shot.arm,
            to: shot.to,
            axis: shot.axis,
            ends: shot.ends,
            f: shot.phase === 'fly' ? clamp(shot.t / shot.fly) : 1,
          }
        : null,
    /** he is leaving: let go now */
    cancel() {
      queued = null;
      if (shot && shot.phase !== 'back') {
        shot.from = offset(shot);
        release(shot);
        shot.phase = 'back';
        shot.t = 0;
      }
    },
    /** what the body has to do for the shot right now */
    aim(): Aim | null {
      const s = shot;
      if (!s) return null;
      const k =
        s.phase === 'turn'
          ? clamp(s.t / turnTime(s))
          : s.phase === 'back'
            ? clamp((s.t - 0.1) / (backTime(s) - 0.1))
            : 0;
      return {
        phase: s.phase,
        span: s.phase === 'back' ? s.from : s.turn - s.from,
        to: s.to,
        arm: s.arm,
        turn: offset(s),
        body: posed(s),
        hop: 4 * k * (1 - k) * Math.min(1, Math.abs(s.phase === 'turn' ? s.turn - s.from : s.from) / 2),
        reach:
          s.phase === 'turn' ? ease((s.t / turnTime(s) - 0.35) / 0.65) : s.phase === 'back' ? 1 - ease(s.t / FADE) : 1,
        tug: s.phase === 'hold' ? ease((s.t - SLACK) / 0.12) : s.phase === 'back' ? 1 : 0,
      };
    },
    /** `aligned`: the posed arm really points at the target. Nothing leaves the hand before that */
    update(
      dt: number,
      at: number | null,
      hand: THREE.Vector3,
      aligned: boolean,
      camera: THREE.Camera,
      spool: Spool | null,
      chest: THREE.Vector3 | null = null,
    ) {
      eye.copy(camera.position);
      if (at === null) {
        if (shot) release(shot);
        shot = null;
        queued = null;
      }
      line.hide();
      if (shot) {
        const s = shot;
        s.t += dt;
        if (s.phase === 'turn' && s.t >= turnTime(s) && aligned) {
          s.phase = 'fly';
          s.t = 0;
          zip();
        } else if (s.phase === 'fly' && s.t >= s.fly && s.plain) {
          s.phase = 'hold';
          s.t = 0;
          if (s.landed) s.landed();
          else splats.add(s.to, s.ends[0].normal, s.to.distanceTo(eye));
        } else if (s.phase === 'fly' && s.t >= s.fly) {
          s.phase = 'bend';
          s.t = 0;
          zip();
        } else if (s.phase === 'bend' && s.t >= s.bend) {
          s.phase = 'hold';
          s.t = 0;
          s.ends.forEach(e => splats.add(e.point, e.normal, e.point.distanceTo(eye)));
        } else if (s.phase === 'hold' && s.t >= HOLD) {
          release(s);
          s.phase = 'back';
          s.t = 0;
          s.from = wrap(s.turn);
        }

        if (s.plain) {
          if (s.phase === 'fly' || s.phase === 'hold')
            webs[0]!.draw(hand, s.to, s.phase === 'fly' ? Math.min(0.999, s.t / s.fly) : 1, tug(s), dt);
        } else {
          /* hand to bangle, on the way out and again while it runs back to his wrist */
          const at_ = spool ? spool.at : s.to,
            busy_ = s.phase === 'bend' || s.phase === 'hold';
          if (busy_ || (s.phase !== 'turn' && spool && spool.out > 0.25))
            held(hand, at_, s.phase === 'fly' || s.phase === 'back', s.phase === 'bend' ? s.t : s.t + s.bend);
          /* and on from its waist, one thread or several */
          if (busy_)
            s.ends.forEach((e, i) =>
              webs[i]!.draw(at_, e.point, s.phase === 'bend' ? Math.min(0.999, s.t / s.bend) : 1, tug(s), dt, false, {
                wide: 0.85,
                seed: i * 2 + 1,
              }),
            );
        }
        if (s.phase === 'back') {
          if (queued && s.t > FADE) queued();
          else if (s.t > backTime(s)) shot = null;
        }
      }
      /* what was let go of, by a shot or by a flight */
      loose.update(dt, eye, chest);

      splats.update(dt);
    },
  };
}
