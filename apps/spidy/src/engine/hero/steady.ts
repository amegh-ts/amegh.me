/* No joint of his may jump. Solving a limb has places with two answers: a knee over his head, an elbow in line with the
   shoulder, a way round the body that closes. Where the answer changes from one picture to the next, the limb goes over
   to the new one from where it is, at the speed it has. A limb that moves as limbs do is not touched at all */
import * as THREE from 'three';
import type {Chain} from './collide';

/** a change of way of this many metres in one picture is a jump: so much at any rate, and so much a second squared */
const JUMP = 0.045,
  THRUST = 170,
  /** seconds it takes to come over, and the most it may bring along, in metres a second */ OVER = 0.17,
  MOST = 5,
  QUICK = 5 / OVER;

const V = () => new THREE.Vector3();

/** one joint, seen from the chest or the hips */
function makePoint() {
  const shown = V(),
    speed = V(),
    raw = V(),
    rawSpeed = V(),
    left = V(),
    push = V(),
    tmp = V();
  let t = 0,
    going = false;
  return {
    forget(at: THREE.Vector3) {
      shown.copy(at);
      raw.copy(at);
      speed.set(0, 0, 0);
      rawSpeed.set(0, 0, 0);
      going = false;
    },
    jumps: (at: THREE.Vector3, dt: number) =>
      tmp.copy(raw).addScaledVector(rawSpeed, dt).distanceTo(at) > JUMP + THRUST * dt * dt,
    /** moves `at` to where the joint is drawn. True if that is somewhere else */
    step(at: THREE.Vector3, dt: number, jump: boolean) {
      rawSpeed.subVectors(at, raw).divideScalar(dt);
      raw.copy(at);
      if (jump) {
        /* the jump itself is no speed */
        rawSpeed.set(0, 0, 0);
        left.subVectors(shown, at);
        push.copy(speed).clampLength(0, MOST).addScaledVector(left, QUICK);
        t = 0;
        going = true;
      }
      if (going) {
        t += dt;
        at.addScaledVector(tmp.copy(left).addScaledVector(push, t), Math.exp(-QUICK * t));
        if (QUICK * t > 9) going = false;
      }
      speed.subVectors(at, shown).divideScalar(dt);
      shown.copy(at);
      return going;
    },
  };
}

export function makeSteady() {
  const joint = makePoint(),
    end = makePoint(),
    e = V(),
    w = V(),
    dir = V(),
    perp = V(),
    inv = new THREE.Quaternion();
  let known = false;
  /** `at` and `frame`: the chest or the hips the limb hangs from. `floor`: no foot goes lower */
  return (c: Chain, at: THREE.Vector3, frame: THREE.Quaternion, dt: number, floor: number) => {
    inv.copy(frame).invert();
    e.copy(c.E).sub(at).applyQuaternion(inv);
    w.copy(c.W).sub(at).applyQuaternion(inv);
    if (dt <= 0 || !known) {
      joint.forget(e);
      end.forget(w);
      known = true;
      return;
    }
    const jump = joint.jumps(e, dt) || (c.free > 0 && end.jumps(w, dt)),
      bent = joint.step(e, dt, jump),
      moved = end.step(w, dt, jump);
    if (!bent && !moved) return;
    const low = c.W.y;
    /* a hand that holds something stays on it */
    c.W.lerp(w.applyQuaternion(frame).add(at), c.free);
    if (c.leg) c.W.y = Math.max(c.W.y, Math.min(low, floor));
    c.E.copy(e).applyQuaternion(frame).add(at);
    /* back to bones of their own length */
    dir.subVectors(c.W, c.S);
    const d = Math.max(0.2, Math.min(dir.length(), (c.a + c.b) * 0.994));
    dir.normalize();
    c.W.copy(c.S).addScaledVector(dir, d);
    perp.subVectors(c.E, c.S);
    perp.addScaledVector(dir, -perp.dot(dir));
    if (perp.length() < 0.02) perp.copy(c.bend).addScaledVector(dir, -c.bend.dot(dir));
    perp.normalize();
    c.bend.copy(perp);
    const ca = Math.max(-1, Math.min(1, (c.a * c.a + d * d - c.b * c.b) / (2 * c.a * d)));
    c.E.copy(c.S)
      .addScaledVector(dir, c.a * ca)
      .addScaledVector(perp, c.a * Math.sqrt(1 - ca * ca));
  };
}
