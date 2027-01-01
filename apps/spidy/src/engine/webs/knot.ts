/* what a web leaves where it takes hold of something in the open, a hook or a beam: a few turns of silk round it and
   strands splayed out along it, flung on in a moment. They are gone once he is well past */
import * as THREE from 'three';
import {reduced} from '@/app/store';
import {smoothstep as ss, V} from '@/engine/lib/math';
import {makeRandom} from '@/engine/lib/random';
import {makeRibbon} from './silk';

const MANY = 3,
  TURNS = 5,
  ARMS = 7,
  P = 9,
  /** seconds it takes to wrap, and to be gone */
  WRAP = 0.09,
  STAY = 4,
  GO = 1;

export function makeKnots(scene: THREE.Scene) {
  const all = Array.from({length: MANY}, () => {
      const ribbon = makeRibbon(scene, TURNS + ARMS, P);
      ribbon.mesh.visible = false;
      return {ribbon, age: STAY, at: V(), toward: V(), seed: 1};
    }),
    pts = Array.from({length: P}, () => V()),
    u = V(),
    v = V(),
    UP = V(0, 1, 0);
  let next = 0,
    seed = 11;

  function draw(k: (typeof all)[number], far: number) {
    const on = reduced ? 1 : ss(0, WRAP, k.age),
      gone = 1 - ss(STAY - GO, STAY, k.age),
      /* far off it would be too small to see at all */
      size = Math.min(1.5, 0.75 + far * 0.012),
      thick = 0.022 * size,
      rnd = makeRandom(k.seed);
    u.crossVectors(k.toward, UP);
    if (u.lengthSq() < 0.01) u.set(1, 0, 0);
    u.normalize();
    v.crossVectors(u, k.toward).normalize();
    for (let i = 0; i < TURNS + ARMS; i++) {
      const turnOf = i < TURNS,
        a = rnd() * 7,
        r = (turnOf ? 0.16 + rnd() * 0.16 : 0.45 + rnd() * 0.5) * size,
        tilt = (rnd() - 0.5) * 1.4;
      for (let j = 0; j < P; j++) {
        const f = (j / (P - 1)) * on,
          p = pts[j]!.copy(k.at);
        if (turnOf) {
          const q = a + f * Math.PI * 2.3;
          p.addScaledVector(u, Math.cos(q) * r)
            .addScaledVector(v, Math.sin(q) * r)
            .addScaledVector(k.toward, Math.sin(q + a) * r * tilt);
        } else {
          /* arms run out sideways and hang a little */
          p
            .addScaledVector(u, Math.cos(a) * r * f)
            .addScaledVector(v, Math.sin(a) * r * f)
            .addScaledVector(k.toward, -0.3 * r * f * tilt).y -= 0.25 * r * f * f;
        }
      }
      k.ribbon.strand(
        i,
        pts,
        P,
        turnOf ? thick : s => thick * (1.1 - s),
        turnOf ? gone * 0.9 : s => gone * (1 - 0.8 * s),
      );
    }
    k.ribbon.commit();
  }

  return {
    /** a web from `hand` has taken hold at `at` */
    add(at: THREE.Vector3, hand: THREE.Vector3) {
      const k = all[next++ % MANY]!;
      k.at.copy(at);
      k.toward.subVectors(hand, at).normalize();
      k.age = 0;
      k.seed = seed += 7;
      k.ribbon.mesh.visible = true;
    },
    clear() {
      for (const k of all) {
        k.age = STAY;
        k.ribbon.mesh.visible = false;
      }
    },
    update(dt: number, eye: THREE.Vector3) {
      for (const k of all) {
        if (!k.ribbon.mesh.visible) continue;
        const before = k.age;
        k.age += dt;
        if (k.age >= STAY) k.ribbon.mesh.visible = false;
        /* only while it changes */
        else if (before <= WRAP || k.age > STAY - GO) draw(k, k.at.distanceTo(eye));
      }
    },
  };
}
