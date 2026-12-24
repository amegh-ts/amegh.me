/* the bangle he plays with like a yo-yo. A thread shoots from fist to fist, the bangle slides off his wrist and spins on it.
   When he has had enough his left hand lets go: the bangle drops, swings under his right fist, climbs the thread and
   slides back on. If the visitor wants something else meanwhile, it is wound in quickly along the same path */
import * as THREE from 'three';
import {reduced} from '@/app/store';
import type {Engine} from '@/engine/core/engine';
import type {makeBangle} from '@/engine/hero/bangle';
import {SCALE} from '@/engine/hero/body';
import {makeLine} from '@/engine/lib/line';
import {smoothstep as ss, V} from '@/engine/lib/math';

const GRAVITY = 9.8 * SCALE,
  /** seconds: the drop before the thread starts to wind, the winding, and the winding in a hurry */
  DROP = 0.4,
  CLIMB = 0.74,
  HURRY = 0.32,
  STEP = 1 / 120;

export function makeSpool(scene: THREE.Scene, bangle: ReturnType<typeof makeBangle>) {
  const near = makeLine(scene, 0xffffff),
    far = makeLine(scene, 0xffffff),
    /* bangle and loose end of the thread, both seen from his right palm */
    at = V(),
    before = V(),
    speed = V(),
    end = V(),
    goal = V(),
    lean = V(),
    p = V(),
    tip = V();
  let state: 'worn' | 'out' | 'back' = 'worn',
    t = 0,
    wound = 0,
    length = 0,
    tail = 0,
    hurry = false;

  const hide = () => {
    near.hide();
    far.hide();
  };

  /** let go: the bangle hangs on what is left of the thread */
  function swing(dt: number) {
    t += dt;
    wound = Math.min(1, wound + (hurry ? dt / HURRY : t > DROP ? dt / CLIMB : 0));
    const now = length * (1 - ss(0, 1, wound));
    for (let left = Math.min(dt, 0.1); left > 1e-6; left -= STEP) {
      const h = Math.min(left, STEP);
      speed.y -= GRAVITY * h;
      speed.multiplyScalar(Math.exp(-h * (1.6 + 9 * wound)));
      at.addScaledVector(speed, h);
      if (at.length() > now) {
        at.setLength(Math.max(now, 1e-3));
        p.copy(at).normalize();
        speed.addScaledVector(p, -Math.max(0, speed.dot(p)));
      }
    }
    /* the loose end falls and is drawn in behind the bangle */
    end.y -= GRAVITY * 0.5 * t * dt;
    p.subVectors(end, at);
    const most = tail * (1 - ss(0, hurry ? 0.2 : 0.42, t));
    if (p.length() > most) end.copy(at).add(p.setLength(Math.max(most, 1e-3)));
  }

  return {
    /** the bangle is his to throw again */
    get worn() {
      return state === 'worn';
    },
    /** false when the bangle is on his wrist and somebody else may move it */
    update({trip: s, motion: m, points, camera}: Engine, wrist: THREE.Vector3, turn: THREE.Quaternion) {
      const {dt, time} = s,
        free = !m.aim && s.charge === 0 && s.trick === 0 && s.goal === s.at,
        play = m.taut > 0.97 && free && s.act === 0 && !m.stow;
      if (s.snap || reduced) {
        state = 'worn';
        m.letGo = 0;
      }
      if (state === 'worn' && play && m.letGo === 0 && !s.snap) {
        state = 'out';
        t = 0;
        at.set(0, 0, 0);
        speed.set(0, 0, 0);
      }
      if (state === 'out' && !play) {
        state = 'back';
        t = wound = 0;
        hurry = false;
        length = Math.max(at.length(), 0.02);
        end.subVectors(points.palmL, points.palmR);
        tail = end.distanceTo(at);
      }
      if (state === 'back' && !(free && s.act === 0)) hurry = true;
      /* his left hand opens and sinks, and closes again before the next round */
      const open = state === 'back' ? !hurry : state === 'worn' && (m.stow || s.act > 0);
      m.letGo = Math.max(0, Math.min(1, m.letGo + (open ? dt / 0.4 : -dt / 0.45)));
      m.tug = state === 'back' && !hurry ? Math.sin(Math.PI * ss(DROP - 0.15, DROP + CLIMB, t)) : 0;
      if (state === 'worn') {
        hide();
        return false;
      }

      /* lower drum tipped forward, so one looks into it */
      lean.set(0.12, 1, -0.42).applyQuaternion(m.rotation);
      const look = {width: 0.03, edging: 0.22, wave: 0.006, phase: time * 9};
      if (state === 'out') {
        t += dt;
        goal.subVectors(points.palmL, points.palmR);
        const along = (0.56 + 0.06 * Math.sin(time * 1.1)) * ss(0.12, 0.95, t);
        before.copy(at);
        at.copy(goal).multiplyScalar(along);
        at.y -= (0.05 + 0.008 * Math.sin(time * 7)) * ss(0.2, 0.9, t);
        if (dt > 0) speed.subVectors(at, before).divideScalar(dt);
        tip.copy(points.palmR).addScaledVector(goal, Math.max(along, ss(0, 0.2, t)));
      } else {
        swing(dt);
        tip.copy(points.palmR).add(end);
        if (wound >= 1) state = 'worn';
      }
      p.copy(points.palmR).add(at);
      bangle.hang(dt, wrist, turn, p, at, lean, state === 'back' ? 30 : 19);
      const middle = bangle.root.position;
      near.set(points.palmR, middle, camera.position, look);
      if (tip.distanceTo(middle) > 0.03) far.set(middle, tip, camera.position, look);
      else far.hide();
      return true;
    },
  };
}
