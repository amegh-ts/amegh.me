import * as THREE from 'three';
import {BODY, spring, ticker} from '@/engine/hero/give';
import {toon} from '@/engine/lib/materials';
import {UP, V} from '@/engine/lib/math';
import {NARROW, box, label} from '@/engine/lib/props';
import {ink, mesh} from '@/engine/lib/shapes';
import {swayRate} from '@/engine/sky/wind';

/** the beam with its slings and hook, in kilograms */
const MASS = 2500,
  /** where the crane holds the cable, the hook the slings meet at, and how far behind him both are */
  TOP = 46,
  HOOK = 9.5,
  BACK = -0.35,
  LONG = 8.4,
  /** what his speed becomes once the beam carries him */
  SHARE = BODY / (BODY + MASS);
/** the whole hung thing as a pendulum from the crane down to the middle of the beam */
export const PENDULUM = TOP + 0.33;

/* a steel beam slung over the avenue, with a sign under it */
export function beam(g: THREE.Group, yaw: number) {
  const hung = new THREE.Group(),
    /* all that swings */
    b = new THREE.Group();
  hung.rotation.y = yaw;
  g.add(hung);
  b.name = 'beamLoad';
  hung.add(b);
  const steel = 0xc8202c,
    X = 3.6,
    SX = NARROW ? 0.7 : 1.9;
  box(LONG, 0.12, 1.05, steel, 0, -0.06, 0, b, 1.4);
  box(LONG, 0.42, 0.2, steel, 0, -0.33, 0, b, 1);
  box(LONG, 0.12, 1.05, steel, 0, -0.6, 0, b, 1.4);
  for (const x of [-3.9, -2.6, -1.3, 0, 1.3, 2.6, 3.9]) box(0.08, 0.42, 0.9, 0x8c1420, x, -0.33, 0, b, 0.6);
  const rope = (p: THREE.Vector3, q: THREE.Vector3, r: number, to: THREE.Object3D = b) => {
    const m = ink(mesh(new THREE.CylinderGeometry(r, r, p.distanceTo(q), 7), toon(0x4a4a58), 0, 0, 0, to), 0.8);
    m.position.copy(p).add(q).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UP, q.clone().sub(p).normalize());
    return m;
  };
  const top = V(0, HOOK, BACK);
  for (const s of [-1, 1]) {
    rope(V(s * X, 0, BACK), top, 0.045);
    box(0.3, 0.34, 1.2, 0x4a4a58, s * X, -0.33, 0, b, 0.8);
  }
  const crane = V(0, TOP, BACK),
    cable = rope(top, crane, 0.07, hung),
    slack = top.distanceTo(crane);
  ink(mesh(new THREE.TorusGeometry(0.26, 0.08, 8, 18), toon(0xfff5e1), 0, HOOK + 0.1, BACK, b), 1);
  for (const s of [-1, 1]) rope(V(SX + s * 1.1, -0.66, 0), V(SX + s * 1.1, -1.35, 0), 0.03);
  const l = label('BOOK A SESSION', 3, '#1b1820', '#fff5e1');
  l.position.set(SX, -1.8, 0.06);
  b.add(l);

  /* his momentum, shared with the beam: it swings on the whole drop of the cable, dips as the cable and the jib give, and
     turns a little because he does not sit under the hook */
  const rate = swayRate(PENDULUM),
    /* heavily damped: it has settled about six seconds after he lands */
    x = spring(rate, 0.85),
    z = spring(rate, 0.85),
    dip = spring(2 * Math.PI * 1.4, 0.2),
    twist = spring(1.2, 0.65),
    springs = [x, z, dip, twist],
    tick = ticker(),
    way = V(),
    hook = V();
  /** what the beam does to the point he sits on, in its own frame */
  const seat = (out: THREE.Vector3) => {
    const a = twist.value;
    return out.set(x.value - BACK * Math.sin(a), dip.value, z.value + BACK * (Math.cos(a) - 1));
  };
  return {
    impact(velocity: THREE.Vector3, late: number) {
      way.copy(velocity).applyAxisAngle(UP, -(g.rotation.y + yaw));
      x.kick(way.x * SHARE);
      z.kick(way.z * SHARE);
      dip.kick(way.y * SHARE);
      /* the moment about the cable, over the turning weight of a long bar */
      twist.kick((-BACK * way.x * BODY) / (((BODY + MASS) * LONG * LONG) / 12));
      for (const s of springs) s.advance(late);
    },
    support(out: THREE.Vector3) {
      seat(out).applyAxisAngle(UP, g.rotation.y + yaw);
    },
    /** draws it where `support` has just said it is, then moves it on. `ride` gets the same sway, in the stop's frame */
    update(time: number, calm: boolean, ride?: THREE.Object3D) {
      const a = twist.value;
      b.rotation.y = a;
      /* turned about the cable, not about his seat */
      b.position.set(x.value - BACK * Math.sin(a), dip.value, z.value + BACK * (1 - Math.cos(a)));
      hook.set(x.value, HOOK + dip.value, BACK + z.value);
      cable.position.copy(hook).add(crane).multiplyScalar(0.5);
      way.subVectors(crane, hook);
      cable.scale.y = way.length() / slack;
      cable.quaternion.setFromUnitVectors(UP, way.normalize());
      ride?.position.copy(b.position).applyAxisAngle(UP, yaw);
      const dt = tick(time);
      for (const s of springs) {
        if (calm || dt === null) s.reset();
        else s.advance(dt);
      }
    },
  };
}
