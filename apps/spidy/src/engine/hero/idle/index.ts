/* while somebody reads, he waits like a person: something now and then, plain idle in between. `pace.ts` says what */
import type * as THREE from 'three';
import {reduced} from '@/app/store';
import type {Engine} from '@/engine/core/engine';
import {HIP} from '@/engine/flight/leg';
import {lerpAngle, rad, smoothstep as ss, UP, V} from '@/engine/lib/math';
import {track} from '../motion';
import {mix} from '../poseBlend';
import type {Pose} from '../poses';
import type {Act} from './act';
import {ACTS, type ActName} from './acts';
import {makePace} from './pace';
import {makeProps} from './props';

export type Idle = ReturnType<typeof makeIdle>;

export function makeIdle(e: Engine) {
  const {trip: s, motion: m, places, scenes, webs} = e,
    props = makeProps(e),
    tracks = new Map<Act, ReturnType<typeof track>>(),
    paces = places.map((p, i) => makePace(p.acts ?? [], p.stance, 101 + i * 37)),
    grips = {L: V(), R: V()},
    off = V(),
    last = V(),
    settled = V(),
    shoulder = V(),
    now = {} as Pose,
    before = {} as Pose;
  let act: Act | null = null,
    called: ActName | null = null,
    t = 0,
    arrived = false,
    here: number | null = null;

  function begin(name: ActName) {
    act = ACTS[name];
    called = name;
    if (s.at !== null) paces[s.at].start(name);
    m.stow = false;
    t = 0;
    last.copy(m.center);
    settled.copy(m.center);
    if (!tracks.has(act)) tracks.set(act, track(act.keys.map(([at, p]) => [at, p])));
  }

  /** decides what comes next. Any wish of the visitor ends an act at once */
  function step() {
    if (s.at === null || s.at !== here || s.intro !== null || reduced) {
      here = s.at;
      act = null;
      s.act = 0;
      m.stow = false;
      arrived = false;
      return;
    }
    const pace = paces[s.at];
    if (!arrived) pace.arrive();
    arrived = true;
    const performer = scenes[s.at].performer,
      free = s.goal === s.at && s.trick === 0 && s.charge === 0 && !webs.busy() && !performer?.asked,
      acts = places[s.at].acts;
    if (act) {
      t += s.dt;
      s.act =
        free && t < act.length
          ? Math.min(1, s.act + s.dt / (act.fade ?? 0.75))
          : Math.max(0, s.act - s.dt / (free ? (act.fade ?? 0.8) : 0.25));
      if (s.act === 0) {
        pace.end(t < act.length);
        act = null;
      }
      return;
    }
    pace.tick(s.dt, free);
    m.stow = pace.due && !!acts?.length;
    if (!m.stow || (performer && !performer.ready())) return;
    /* first the bangle goes back on his wrist */
    if (!e.threads.stowed) return;
    begin(pace.next());
  }

  /** nobody stands quite still: weight goes from leg to leg, chest and head answer, hands follow late */
  function hold(p: Pose, w: number) {
    const a = Math.sin(t * 1.05) * w,
      b = Math.sin(t * 1.05 - 0.7) * w;
    p.hips[0] += 0.014 * a;
    p.hips[1] -= 0.006 * Math.abs(a);
    p.sp[2] += 1.1 * a;
    p.ch[1] += 1.6 * b;
    p.hd[2] -= 1.8 * b;
    for (const q of [p.lh, p.rh])
      if (q[1] > 0.2) {
        q[0] += 0.012 * b;
        q[1] += 0.006 * Math.sin(t * 1.9 - 0.5) * w;
      }
  }

  /** on a thread, once the engine has placed him: the thread is the axis he turns about, and what both hands hold */
  function thread(anchor: THREE.Vector3) {
    if (!act || s.act === 0) return;
    const {center, held} = m,
      w = ss(0, 1, s.act),
      size = e.hero.root.scale.x;
    if (act.turn) {
      const {handR} = e.points;
      off.set(handR.x - last.x, 0, handR.z - last.z);
      center.x += (anchor.x - off.x - center.x) * w;
      center.z += (anchor.z - off.z - center.z) * w;
    }
    last.copy(center);
    if (!act.both) return;
    const up = (act.climb?.(Math.min(t, act.length)) ?? 0) * w;
    for (const [k, high] of [
      ['R', 2.04],
      ['L', 1.92],
    ] as const) {
      const h = held[k];
      grips[k]
        .set(0, 0, 0.25)
        .applyAxisAngle(UP, m.yaw)
        .setY(high - HIP / size)
        .multiplyScalar(size)
        .add(center);
      e.hero.arms[k].up.getWorldPosition(shoulder).setY(shoulder.y + (center.y + up * size - settled.y));
      h.to = k === 'R' ? grips.R.lerp(anchor, 1 - w) : grips.L;
      h.w = k === 'R' ? 1 : w;
      h.real = true;
      h.reach = Math.min(0.61, grips[k].distanceTo(shoulder) / size);
    }
    center.y += up * size;
    settled.copy(center);
  }

  /** on top of the pose of the stop: his body, the way he faces, his hands */
  function apply(i: number, p: Pose) {
    if (!act || s.act === 0) return;
    const w = ss(0, 1, s.act),
      at = Math.min(t, act.length);
    tracks.get(act)!(at, now);
    act.live?.(now, at);
    mix(p, p, 0, before);
    mix(before, now, w, p);
    /* between a crouch and his feet the hands go round the knees, not through them */
    const round = Math.sin(Math.PI * w) * ss(0.12, 0.4, Math.abs(now.hips[1] - before.hips[1]));
    p.lh[0] += 0.12 * round;
    p.rh[0] -= 0.12 * round;
    p.lh[2] += 0.14 * round;
    p.rh[2] += 0.14 * round;
    if (act.face !== undefined) m.yaw = lerpAngle(m.yaw, rad(places[i].azimuth + act.face), w);
    m.yaw += rad(act.turn?.(at) ?? 0);
    m.taut *= 1 - w;
    if (!act.air && !act.still && act.stance !== 'cling') hold(p, w);
    const sign = act.sign?.(at);
    m.held.L.sign = (sign?.L ?? 0) * w;
    m.held.R.sign = (sign?.R ?? 0) * w;
  }

  return {
    step,
    apply,
    thread,
    play: begin,
    /** what he is busy with, if anything */ get name() {
      return act && called;
    },
    /** how far a foot belongs to the act instead of the floor */
    air(k: 'L' | 'R') {
      return (act?.air?.(Math.min(t, act.length))[k] ?? 0) * s.act;
    },
    /** how far what he is doing holds him to the floor */
    get still() {
      return act?.still ? s.act : 0;
    },
    get mood() {
      return (act?.mood ?? 0) * s.act;
    },
    /** once his hands are where they belong */
    draw: () => props.draw(act, t, s.act),
  };
}
