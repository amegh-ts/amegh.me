/* black living goo creeps over the orbs, one after another, stretches to the next, and lets go again */
import * as THREE from 'three';
import type {StopScene} from '@/engine/core/types';
import {toon} from '@/engine/lib/materials';
import {smoothstep as ss, UP, V} from '@/engine/lib/math';
import {NARROW} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';
import {inkMat} from '@/engine/lib/materials';

/** seconds it stays with one orb */
const STAY = 5.5,
  DROPS = NARROW ? 20 : 30,
  STRINGS = 2,
  LINKS = 24;

/** `held` is 0 to 1: how far it keeps off while somebody looks at one orb */
export function symbiote(group: THREE.Group, orbs: THREE.Object3D[], held: () => number): StopScene {
  const rnd = makeRandom(41),
    drop = new THREE.IcosahedronGeometry(1, 2),
    black = toon(0x15121c, {rim: 1, rimColor: 0xb9c4ff}),
    count = (DROPS + STRINGS * LINKS) * 2,
    goo = new THREE.InstancedMesh(drop, black, count),
    edge = new THREE.InstancedMesh(drop, inkMat(0.8, 0x5b4a86), count);
  edge.instanceMatrix = goo.instanceMatrix;
  goo.frustumCulled = edge.frustumCulled = false;
  group.add(edge, goo);
  /* where each drop sits on the orb, how big it gets, when it arrives */
  const seats = Array.from({length: DROPS}, () => {
    const p = V(rnd(-1, 1), rnd(-0.45, 1.15), rnd(-0.3, 1)).normalize();
    return {p, r: rnd(0.09, 0.19), late: 0.5 * (1 - p.y) * 0.8 + rnd(0.15), beat: rnd(6)};
  });
  const place = new THREE.Matrix4(),
    turn = new THREE.Quaternion(),
    size = V(),
    at = V(),
    next = V(),
    end = V(),
    way = V();
  return {
    update({time, calm}) {
      const t = calm ? STAY * 0.5 : time,
        now = Math.floor(t / STAY);
      let n = 0;
      const shy = Math.max(1e-4, 1 - held());
      const put = (p: THREE.Vector3, r: number, long = 1) => {
        goo.setMatrixAt(n++, place.compose(p, turn, size.set(r, r * long, r).multiplyScalar(shy)));
      };
      /* the orb it covers, and the one it is leaving */
      for (const k of [now, now - 1]) {
        const q = (t - k * STAY) / STAY,
          orb = orbs[((k % orbs.length) + orbs.length) % orbs.length],
          to = orbs[(((k + 1) % orbs.length) + orbs.length) % orbs.length],
          s = orb.scale.x;
        for (const seat of seats) {
          const on =
            ss(seat.late * 0.45, seat.late * 0.45 + 0.22, q) *
            (1 - ss(0.95 + 0.4 * (1 - seat.late), 1.3 + 0.2 * (1 - seat.late), q));
          turn.setFromUnitVectors(UP, seat.p);
          at.copy(seat.p)
            .multiplyScalar(0.33 * s)
            .add(orb.position);
          put(at, Math.max(1e-4, seat.r * s * on * (1 + 0.12 * Math.sin(t * 2.4 + seat.beat))), 0.7);
        }
        /* strings that feel their way over to the next orb */
        for (let j = 0; j < STRINGS; j++) {
          const out = ss(0.5 + j * 0.05, 0.92 + j * 0.03, q) * (1 - ss(1.08 + j * 0.04, 1.25, q));
          way.subVectors(to.position, orb.position);
          end.copy(way).multiplyScalar(out).add(orb.position);
          for (let i = 0; i < LINKS; i++) {
            const f = i / (LINKS - 1),
              bow = Math.sin(f * Math.PI) * out;
            at.lerpVectors(orb.position, end, f);
            at.y += bow * (0.35 * Math.sin(t * 1.3 + j * 1.9) - 0.12 * j);
            /* behind the name plates, never across them */
            at.z -= 0.08 + bow * (0.1 + 0.08 * Math.cos(t * 1.1 + j * 2.4));
            next.copy(way).normalize();
            turn.setFromUnitVectors(UP, next);
            const long = (way.length() * out) / (LINKS - 1),
              r = (0.045 + 0.055 * (1 - bow)) * ss(0, 0.12, out);
            /* links reach well into each other, so it reads as one string */
            put(at, Math.max(1e-4, r), Math.max(1, (long * 0.95) / Math.max(1e-3, r)));
          }
        }
      }
      goo.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      goo.dispose();
      edge.dispose();
    },
  };
}
