import * as THREE from 'three';
import {zip} from '@/engine/audio/sound';
import type {Solid} from '@/engine/core/types';
import {makeLine} from '@/engine/lib/line';
import {V} from '@/engine/lib/math';
import {makeSplats} from './splats';
import {makeTargets, type ShotStance} from './targets';
import {trace, type End} from './rays';

/* things to play with at a stop: web shots. A tap sends one plain web from the wrist. A long press is his fight move:
   he throws his bangle out on the thread, the web bends round its waist and splits into several from there */

interface Shot {
  /* where the bangle goes, which way its hole faces, and where the threads end */
  to: THREE.Vector3;
  axis: THREE.Vector3;
  ends: End[];
  /** a single web, no bangle */ plain: boolean;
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
/* seconds: web held tight, arm coming down, let-go web drifting away */
const HOLD = 0.6,
  FADE = 0.2,
  LOOSE = 2.2;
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
  const line = makeLine(scene),
    beyond = [makeLine(scene), makeLine(scene), makeLine(scene)],
    loose = Array.from({length: 8}, () => ({l: makeLine(scene), from: V(), to: V(), t: LOOSE})),
    splats = makeSplats(scene),
    {corner, others, find} = makeTargets(boxes);
  const tmp = V(),
    end = V(),
    eye = V();
  let nextLoose = 0,
    shot: Shot | null = null,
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

  const hold = V();
  const release = (s: Shot) => {
    if (s.phase !== 'fly' || s.plain)
      for (const e of s.ends) {
        const f = loose[nextLoose++ % loose.length];
        f.from.copy(hold);
        f.to.copy(e.point);
        f.t = 0;
      }
  };

  return {
    shoot(ray: THREE.Ray, stance: ShotStance, long = false) {
      const {fixed} = stance,
        split = long && !fixed,
        goal = fixed
          ? {point: fixed, normal: ray.direction.clone().negate(), distance: ray.origin.distanceTo(fixed)}
          : find(ray);
      if (!goal) return;
      /* anything in the way stops a plain web. With the bangle it may go round a corner */
      let hit: End = goal,
        bent = split ? corner(stance.from, goal.point, ray, stance) : null;
      if (!bent) {
        const block = trace(new THREE.Ray(stance.from.clone(), goal.point.clone().sub(stance.from).normalize()), boxes);
        if (!fixed && block && block.distance < goal.point.distanceTo(stance.from) - 0.4) hit = block;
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
        if (shot.phase !== 'turn') release(shot);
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
        tug: s.phase === 'hold' ? ease((s.t - 0.06) / 0.14) : s.phase === 'back' ? 1 : 0,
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
    ) {
      eye.copy(camera.position);
      if (at === null) {
        shot = null;
        queued = null;
      }
      line.hide();
      beyond.forEach(l => l.hide());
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
          splats.add(s.to, s.ends[0].normal, s.to.distanceTo(eye));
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
          const f = s.phase === 'fly' ? clamp(s.t / s.fly) : 1;
          if (s.phase === 'fly' || s.phase === 'hold') {
            line.set(hand, end.lerpVectors(hand, s.to, f), eye, {wave: (1 - f) * 0.35, phase: s.t * 40, sag: 0});
            hold.copy(hand);
          }
        } else {
          /* hand to bangle, on the way out and again while it runs back to his wrist */
          const at_ = spool ? spool.at : s.to,
            busy_ = s.phase === 'bend' || s.phase === 'hold';
          if (busy_ || (s.phase !== 'turn' && spool && spool.out > 0.25))
            line.set(hand, at_, eye, {
              wave: s.phase === 'fly' ? 0.12 : s.phase === 'back' ? 0.16 : 0,
              phase: s.t * 40,
              sag: 0,
            });
          /* and on from its waist, one thread or several */
          if (busy_) {
            const f = s.phase === 'bend' ? clamp(s.t / s.bend) : 1;
            hold.copy(at_);
            s.ends.forEach((e, i) =>
              beyond[i].set(at_, end.lerpVectors(at_, e.point, f), eye, {
                wave: (1 - f) * 0.35,
                phase: s.t * 40 + i * 2,
                sag: 0,
              }),
            );
          }
        }
        if (s.phase === 'back') {
          if (queued && s.t > FADE) queued();
          else if (s.t > backTime(s)) shot = null;
        }
      }
      /* let go: the free end sinks and drifts to the wall while the thread thins out */
      loose.forEach(f => {
        f.t += dt;
        if (f.t >= LOOSE) {
          f.l.hide();
          return;
        }
        const q = f.t / LOOSE,
          len = f.to.distanceTo(f.from),
          thin = 1 - clamp((q - 0.35) / 0.65);
        tmp.copy(f.from).lerp(f.to, q * 0.5);
        tmp.y -= Math.min(len, 16) * 0.8 * q * q;
        f.l.set(tmp, f.to, eye, {
          wave: 0.3 * q,
          phase: f.t * 5,
          sag: Math.min(len, 20) * 0.1 * q,
          width: 0.05 * thin,
          fade: thin,
        });
      });

      splats.update(dt);
    },
  };
}
