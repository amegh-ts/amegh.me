/* four steel arms come up behind the beam and grab the booking schedule. He pulls it back, and webs the doctor's goggles */
import {hung, swayRate, wind, windIn} from '@/engine/sky/wind';
import * as THREE from 'three';
import type {StopScene} from '@/engine/core/types';
import {V, smoothstep as ss} from '@/engine/lib/math';
import {NARROW, strand} from '@/engine/lib/props';
import {shaded} from '@/engine/lib/shapes';
import {CUE, makeAct} from './act';
import {makeDoctor} from '@/engine/villains/doctor';
import {makeSchedule} from './schedule';
import {makeTentacle} from '@/engine/villains/tentacle';

/* along the beam, up, toward the camera */
const HOME = NARROW ? V(1.35, 2.1, -0.5) : V(1.85, 3.1, -0.2),
  /* between the hero and the cable of the beam, so nothing crosses his face */
  DOCTOR = NARROW ? V(1.95, 0.55, -1.5) : V(2.5, 0.78, -1.8),
  /** a phone has room for a smaller doctor and a smaller schedule */ SIZE = NARROW ? 0.66 : 1,
  /** he is a big man */ BULK = NARROW ? 0.84 : 1.22,
  /** a still of the scene for visitors who want no motion */ STILL = 2.4;
/* where each arm leaves his back, and which way */
const ROOTS = [
  [-0.36, -0.2, -1, 0.75],
  [0.36, -0.2, 1, 0.75],
  [-0.26, 0.3, -0.7, 1],
  [0.26, 0.3, 0.7, 1],
];

/** from where its two threads are tied to the middle of the schedule */
const HANG = 11;

export function docOck(group: THREE.Group, yaw: number): StopScene {
  const stage = new THREE.Group();
  stage.rotation.y = yaw;
  group.add(stage);
  const act = makeAct(),
    schedule = makeSchedule(stage, HOME, SIZE),
    lair = new THREE.Group();
  stage.add(lair);
  const doctor = makeDoctor(lair),
    arms = ROOTS.map(() => makeTentacle(lair, NARROW ? 24 : 34)),
    web = strand(stage, 0xffffff, 18, 0.038),
    second = strand(stage, 0xffffff, 18, 0.038);
  shaded(stage);

  doctor.root.scale.setScalar(BULK);
  arms.forEach(a => a.thick(NARROW ? 0.72 : 1));

  const shift = V(),
    base = V(),
    out = V(),
    tip = V(),
    into = V(),
    idle = V(),
    hold = V(),
    hand = V(),
    end = V(),
    goggles = V();

  return {
    performer: act.performer,
    update({time, hero, calm}) {
      const s = calm ? STILL : act.clock,
        t = calm ? 0 : time,
        up = ss(0, CUE.up, s) * (1 - ss(CUE.down, CUE.gone, s)),
        grip = ss(CUE.grab - 0.08, CUE.grab, s) * (1 - ss(CUE.tear, CUE.tear + 0.05, s)),
        pull = ss(CUE.grab, CUE.shoot, s) * (1 - ss(CUE.hit, CUE.tear, s) * 0.45) * grip,
        after = Math.max(0, s - CUE.tear),
        /* torn free it is a pendulum 11 units long: it goes out from where it was dragged and dies away */
        swing = s > CUE.tear ? Math.exp(-after * 0.45) * Math.cos(after * swayRate(HANG)) : 0,
        /* how far the sheet itself is off its rest, toward the doctor's side */
        drag = s > CUE.tear ? 0.55 * swing : pull,
        fight = ss(CUE.hit, CUE.hit + 0.15, s) * grip,
        shock = ss(CUE.tear, CUE.tear + 0.1, s);

      /* the schedule: dragged off to the right, shaking while both pull, swinging once it is free */
      shift.set(
        0.75 * drag + 0.045 * fight * Math.sin(t * 47),
        /* the web drags it down as well; let go, it springs back up */
        -0.42 * (s > CUE.tear ? 0.55 * Math.exp(-after * 9) : pull) + 0.03 * fight * Math.sin(t * 39 + 1),
        -0.2 * drag,
      );
      schedule.update(
        shift,
        -0.24 * drag + 0.03 * fight * Math.sin(t * 43) + hung(HANG, t, 0, windIn(group.rotation.y).x, 0.03, 0.03),
        0.25 * drag + 0.04 * wind.strength * Math.sin(t * 0.7),
      );

      lair.visible = up > 0.001;
      if (lair.visible) {
        const flinch = shock * Math.exp(-after * 3);
        doctor.root.position.copy(DOCTOR);
        doctor.root.position.y += -5.4 * (1 - up) + 0.05 * Math.sin(t * 2.1) - 0.15 * pull;
        doctor.root.position.x += 0.12 * pull + 0.35 * flinch;
        doctor.root.rotation.set(-0.3 * flinch, -0.28 - 0.25 * (1 - shock), 0.1 * pull - 0.3 * flinch);
        const blind = ss(CUE.blind, CUE.blind + 0.08, s);
        doctor.head.rotation.set(
          -0.3 * blind * (1 - ss(4.6, 5, s)),
          -0.45 * (1 - shock) + 0.4 * blind * Math.sin(t * 11),
          0,
        );
        doctor.face(shock, blind);
        doctor.gesture(t, pull * (1 - shock), blind * (1 - ss(5.2, 5.8, s)));

        for (let i = 0; i < arms.length; i++) {
          const arm = arms[i],
            root = ROOTS[i],
            x = root[0],
            y = root[1],
            side = Math.sign(x);
          base
            .set(x, y - 0.6, -0.4)
            .multiplyScalar(BULK)
            .applyEuler(doctor.root.rotation)
            .add(doctor.root.position);
          out.set(root[2], root[3], -0.35).normalize();
          /* the lower pair carries him on the beam */
          if (i < 2) {
            const on = ss(0.7, CUE.up, s) * (1 - ss(CUE.down - 0.1, CUE.down + 0.25, s));
            hold.set(DOCTOR.x + side * (NARROW ? 0.6 : 1.12), 0.02, 0);
            idle.set(hold.x + side * 0.5, 1.3 - 4.4 * (1 - up), -0.5);
            tip.lerpVectors(idle, hold, on);
            into.set(-side * 0.25, -1, 0.35).normalize();
            arm.set(base, out, tip, into, 1 - 0.55 * on);
            continue;
          }
          /* the upper pair sways, strikes at the schedule, and is thrown off it */
          const phase = t * 1.7 + i * 2,
            corner = i === 2 ? schedule.point(0.35, 1.08, hold) : schedule.point(1.08, -0.25, hold),
            strike = ss(CUE.grab - 0.42, CUE.grab, s) * (1 - ss(CUE.tear, CUE.tear + 0.16, s));
          idle.set(
            DOCTOR.x + side * 1.15 * SIZE + 0.22 * Math.sin(phase) + 0.5 * shock * side,
            DOCTOR.y + 2.15 * SIZE + 0.2 * Math.cos(phase * 1.3) + 0.6 * flinch - 5 * (1 - up),
            -0.7,
          );
          tip.lerpVectors(idle, corner, strike);
          /* rears back before it strikes */
          tip.y += 0.45 * Math.sin(Math.PI * ss(CUE.up - 0.1, CUE.grab, s)) * (1 - strike);
          out.x *= 0.7;
          into.set(-0.75, 0.25 + 0.25 * Math.sin(phase), 0.5);
          if (i === 2) into.lerp(end.set(-0.25, -1, 0.15), strike);
          else into.lerp(end.set(-1, 0.1, 0.1), strike);
          into.normalize();
          arm.set(base, out, tip, into, strike > 0.9 ? 1 - grip : 0.55 + 0.45 * ss(CUE.up, CUE.up + 0.3, s));
        }
      }

      /* his two webs */
      stage.updateWorldMatrix(true, false);
      stage.worldToLocal(hand.copy(hero.handL));
      schedule.point(-0.96, 0.1, end);
      doctor.head.localToWorld(goggles.set(0, 0.03, 0.38));
      act.sheet.copy(end);
      stage.localToWorld(act.sheet);
      act.face.copy(goggles);
      stage.worldToLocal(goggles);
      const his = !calm && act.part > 0.9;
      web.visible = his && s > CUE.shoot && s < CUE.tear + 0.3;
      if (web.visible) web.set(hand, end.lerpVectors(hand, end, ss(CUE.shoot, CUE.hit, s)));
      second.visible = his && s > CUE.again && s < CUE.again + 0.42;
      if (second.visible) second.set(hand, end.lerpVectors(hand, goggles, ss(CUE.again, CUE.blind, s)));
    },
    dispose: () => arms.forEach(a => a.dispose()),
  };
}
