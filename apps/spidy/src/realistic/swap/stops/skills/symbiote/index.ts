/* the black living goo of the original, as a wet glossy fluid: it mirrors the sky and the lamps, lies flat on the orb it
   takes and runs together. Same timing and places */
import * as THREE from 'three/webgpu';
import {
  abs,
  normalLocal,
  normalView,
  positionLocal,
  positionViewDirection,
  sin,
  transformNormalToView,
  uniform,
  vec3,
} from 'three/tsl';
import type {StopScene} from '@/engine/core/types';
import {toon} from '../../../engine/lib/materials';
import {smoothstep as ss, UP, V} from '@/engine/lib/math';
import {NARROW} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';

/** seconds it stays with one orb */
const STAY = 5.5,
  DROPS = NARROW ? 20 : 30,
  STRINGS = 2,
  LINKS = 24,
  VEINS = 7,
  JOINTS = NARROW ? 12 : 18,
  DRIPS = 4;

/** `held` is 0 to 1: how far it keeps off while somebody looks at one orb */
export function symbiote(group: THREE.Group, orbs: THREE.Object3D[], held: () => number): StopScene {
  const rnd = makeRandom(41),
    drop = new THREE.IcosahedronGeometry(1, 2),
    black = toon(0x08070c, {surface: 'glass', roughness: 0.09, metalness: 0.15}),
    count = (DROPS + STRINGS * LINKS + VEINS * JOINTS + DRIPS * 2) * 2,
    goo = new THREE.InstancedMesh(drop, black, count);
  const wetness = black as unknown as THREE.MeshStandardNodeMaterial,
    beat = uniform(0),
    p = positionLocal;
  wetness.envMapIntensity = 1.5;
  /* waves run over the whole skin, one and the same across the drops, so it moves as one body of liquid */
  const waveX = sin(p.x.mul(19).add(beat.mul(2.7)).add(p.y.mul(7))),
    waveY = sin(p.y.mul(23).sub(beat.mul(3.4)).add(p.z.mul(9))),
    waveZ = sin(p.z.mul(17).add(beat.mul(2.1)).add(p.x.mul(11)));
  wetness.positionNode = p.add(normalLocal.mul(waveX.mul(waveY).add(waveY.mul(waveZ)).mul(0.012)));
  wetness.normalNode = transformNormalToView(normalLocal.add(vec3(waveX, waveY, waveZ).mul(0.2))).normalize();
  /* its edge takes a cold light, as wet black things do */
  const rim = abs(normalView.dot(positionViewDirection)).oneMinus().pow(2.4);
  wetness.emissiveNode = vec3(0.09, 0.09, 0.2).mul(rim.mul(waveZ.mul(0.3).add(0.9)));
  goo.frustumCulled = false;
  goo.userData.airy = true;
  group.add(goo);
  /* where each drop sits on the orb, how big it gets, when it arrives */
  const seats = Array.from({length: DROPS}, () => {
    const p = V(rnd(-1, 1), rnd(-0.45, 1.15), rnd(-0.3, 1)).normalize();
    return {p, r: rnd(0.09, 0.19), late: 0.5 * (1 - p.y) * 0.8 + rnd(0.15), beat: rnd(6)};
  });
  /* veins that feel their way down from the top, each on its own wandering course; and drops that hang and fall */
  const veins = Array.from({length: VEINS}, (_, i) => ({
      turn: (i / VEINS) * Math.PI * 2 + rnd(-0.3, 0.3),
      wander: rnd(0.25, 0.6),
      reach: rnd(2.1, 2.9),
      beat: rnd(6),
    })),
    drips = Array.from({length: DRIPS}, () => ({x: rnd(-0.22, 0.22), z: rnd(-0.05, 0.22), beat: rnd(1)}));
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
      beat.value = t;
      /* the orb it covers, and the one it is leaving */
      for (const k of [now, now - 1]) {
        const q = (t - k * STAY) / STAY,
          orb = orbs[((k % orbs.length) + orbs.length) % orbs.length],
          to = orbs[(((k + 1) % orbs.length) + orbs.length) % orbs.length],
          s = orb.scale.x;
        const taken = ss(0.04, 0.5, q) * (1 - ss(0.98, 1.3, q));
        for (const vein of veins) {
          for (let i = 0; i < JOINTS; i++) {
            const f = i / (JOINTS - 1),
              polar = 0.25 + f * vein.reach * ss(0.05, 0.6, q),
              around = vein.turn + vein.wander * Math.sin(f * 7 + vein.beat + t * 0.7);
            next.set(Math.sin(polar) * Math.sin(around), Math.cos(polar), Math.sin(polar) * Math.cos(around));
            turn.setFromUnitVectors(UP, next);
            at.copy(next)
              .multiplyScalar(0.345 * s)
              .add(orb.position);
            const r = (0.046 - 0.03 * f) * (1 + 0.25 * Math.sin(t * 3.1 - f * 9 + vein.beat)) * s * taken;
            put(at, Math.max(1e-4, r), 0.55);
          }
        }
        turn.identity();
        for (const drip of drips) {
          const cycle = (t * 0.33 + drip.beat) % 1,
            long = ss(0, 0.62, cycle),
            fall = Math.max(0, cycle - 0.62) / 0.38,
            under = -Math.sqrt(Math.max(0, 0.34 ** 2 - drip.x ** 2 - drip.z ** 2));
          at.set(drip.x, under - 0.075 * long, drip.z)
            .multiplyScalar(s)
            .add(orb.position);
          put(at, Math.max(1e-4, 0.022 * s * taken * (1 - 0.6 * fall)), 1 + 3.6 * long * (1 - fall));
          at.y -= (0.06 * long + 0.75 * fall * fall) * s;
          put(at, Math.max(1e-4, 0.033 * s * taken * long * (1 - ss(0.7, 1, fall))), 1.15 + 0.8 * fall);
        }
        for (const seat of seats) {
          const on =
            ss(seat.late * 0.45, seat.late * 0.45 + 0.22, q) *
            (1 - ss(0.95 + 0.4 * (1 - seat.late), 1.3 + 0.2 * (1 - seat.late), q));
          turn.setFromUnitVectors(UP, seat.p);
          at.copy(seat.p)
            .multiplyScalar(0.335 * s)
            .add(orb.position);
          /* wide and flat, so that neighbours flow into one skin */
          /* it lies heaviest on the crown; lower down it breaks into veins and the yarn shows */
          const thick = 0.5 + 0.55 * ss(-0.1, 0.9, seat.p.y);
          put(at, Math.max(1e-4, seat.r * thick * s * on * (1 + 0.14 * Math.sin(t * 2.4 + seat.beat))), 0.3);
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
              r = (0.028 + 0.06 * (1 - bow) ** 2) * ss(0, 0.12, out);
            /* links reach well into each other, so it reads as one string */
            put(at, Math.max(1e-4, r), Math.max(1, (long * 1.15) / Math.max(1e-3, r)));
          }
        }
      }
      goo.instanceMatrix.needsUpdate = true;
    },
    dispose() {
      goo.dispose();
    },
  };
}
