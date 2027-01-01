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
import {settle, type Shape} from '@/engine/solids/shapes';

/* along the beam, up, toward the camera */
const HOME = NARROW ? V(1.35, 2.1, 0.05) : V(1.85, 3.1, 0.05),
  /* between the hero and the cable of the beam, so nothing crosses his face */
  DOCTOR = NARROW ? V(2.0, 0.55, -1.78) : V(2.5, 0.78, -1.8),
  /** a phone has room for a smaller doctor and a smaller schedule */ SIZE = NARROW ? 0.66 : 1,
  /** he is a big man */ BULK = NARROW ? 0.84 : 1.22,
  /** how thick the arms are */ GIRTH = NARROW ? 0.72 : 1,
  /* where the lower claws stand on the beam: both short of the sling, which is tied on at 3.6 and leans inward */
  STAND = NARROW ? [1.45, 2.6] : [1.65, 2.7],
  /** an open claw stands on its talons: they reach this far past the point the arm is sent to */ FOOT = 0.34 * GIRTH,
  /** where the lower claws wait, off to either side of the doctor */
  ASIDE = NARROW ? 1.15 : 1.7,
  ASIDE_Y = NARROW ? 0.35 : 0.6,
  /* arms that are below the beam, or on their way past it, keep this far behind it */
  CLEAR = -1.5,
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
/** while he is not on the beam the schedule hangs this far aside: he comes down with his arms flung wide. Then it swings
    home, this fast and this well damped */
const ASIDE_BY = 0.4 * SIZE,
  SWAY = 3.2,
  CALM = 0.55;

/** `shapes`: what is solid on the beam, to which the claws and the schedule are added */
export function docOck(group: THREE.Group, yaw: number, shapes: Shape[] = []): StopScene & {doctor: Shape[]} {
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
  /* the arms keep clear of the beam, its slings and the schedule, and of him; his cloth of the claws as well */
  const fixed = [...shapes, schedule.shape],
    clear: Shape[][] = [fixed, []],
    toLair = new THREE.Matrix4();
  shapes.push(schedule.shape, ...arms.map(a => a.shape));
  /* placed before anything is drawn: what enters late stands right from its first picture */
  schedule.update(new THREE.Vector3(ASIDE_BY, 0, 0), 0, 0);
  lair.visible = web.visible = second.visible = false;

  doctor.root.scale.setScalar(BULK);
  arms.forEach(a => a.thick(GIRTH));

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
  let last: number | null = null,
    aside = ASIDE_BY,
    drift = 0;

  return {
    /* for the act's test */
    doctor: doctor.shapes,
    performer: act.performer,
    update({time, hero, calm, near, him}) {
      const dt = calm || last === null ? 0 : Math.min(0.1, Math.max(0, time - last));
      last = time;
      const rest = calm || near ? 0 : ASIDE_BY;
      if (calm) aside = rest;
      else {
        drift += (SWAY * SWAY * (rest - aside) - 2 * CALM * SWAY * drift) * dt;
        aside += drift * dt;
      }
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
        aside + 0.75 * SIZE * drag + 0.045 * fight * Math.sin(t * 47),
        /* the web drags it down as well; let go, it springs back up */
        -0.42 * (s > CUE.tear ? 0.55 * Math.exp(-after * 9) : pull) + 0.03 * fight * Math.sin(t * 39 + 1),
        /* forward, off the sling behind it */
        0.08 * drag,
      );
      schedule.update(
        shift,
        -0.24 * drag + 0.03 * fight * Math.sin(t * 43) + hung(HANG, t, 0, windIn(group.rotation.y).x, 0.03, 0.03),
        0.25 * drag + 0.04 * wind.strength * Math.sin(t * 0.7),
      );

      lair.visible = up > 0.001;
      if (lair.visible) {
        lair.updateWorldMatrix(true, false);
        toLair.copy(lair.matrixWorld).invert();
        for (let i = 0; i < fixed.length; i++) settle(fixed[i], toLair);
        if (him) {
          clear[1] = him as Shape[];
          for (let i = 0; i < him.length; i++) settle(him[i], toLair);
        }
        /* 1 once the arms are well above the beam: only then may they come forward over it */
        const over = ss(0.72, 0.98, up);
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
        clear[2] = doctor.shapes;
        for (let i = 0; i < doctor.shapes.length; i++) settle(doctor.shapes[i], toLair);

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
            const on = ss(0.95, CUE.up + 0.2, s) * (1 - ss(CUE.down - 0.25, CUE.down + 0.1, s));
            hold.set(STAND[i], FOOT, 0);
            /* out to its own side of him and low: nothing of it is before his face or hands. Coming up, it stays
               below his head as he does */
            idle.set(DOCTOR.x + side * ASIDE, ASIDE_Y - 5.4 * (1 - up), CLEAR);
            tip.lerpVectors(idle, hold, on);
            /* lifted over the edge, and set down from above */
            tip.y += 0.35 * Math.sin(Math.PI * on);
            into.set(0, -1, 0.35 * (1 - on)).normalize();
            arm.set(base, out, tip, into, 1, clear, dt);
            continue;
          }
          /* the upper pair sways, strikes at the schedule, and is thrown off it */
          const phase = t * 1.7 + i * 2,
            corner = i === 2 ? schedule.point(0.8, 1.08, hold) : schedule.point(1.18, -0.25, hold),
            strike = ss(CUE.grab - 0.42, CUE.grab, s) * (1 - ss(CUE.tear, CUE.tear + 0.16, s));
          idle.set(
            DOCTOR.x + side * 1.15 * SIZE + 0.22 * Math.sin(phase) + 0.5 * shock * side,
            DOCTOR.y + 2.15 * SIZE + 0.2 * Math.cos(phase * 1.3) + 0.6 * flinch - 5 * (1 - up),
            CLEAR + (i === 2 || NARROW ? 0.4 : 0.8) * over,
          );
          tip.lerpVectors(idle, corner, strike);
          /* the left one has to pass the sling: it does so behind it, then comes forward */
          if (i === 2) tip.z = idle.z + (corner.z - idle.z) * strike ** 5;
          /* rears back before it strikes */
          tip.y += 0.45 * Math.sin(Math.PI * ss(CUE.up - 0.1, CUE.grab, s)) * (1 - strike);
          out.x *= 0.7;
          into.set(-0.75, 0.25 + 0.25 * Math.sin(phase), 0.5);
          /* turned to its grip on the way, so that no talon sweeps through the sling */
          const turned = ss(0, 0.55, strike);
          if (i === 2) into.lerp(end.set(0.1, -1, 0.15), turned);
          /* on a phone the sheet hangs left of the sling: from behind, the arm stays on that side of it */
          else into.lerp(NARROW ? end.set(-0.5, 0.1, 0.9) : end.set(-1, 0.1, 0.1), turned);
          into.normalize();
          const open = strike > 0.9 ? 1 - grip : 0.55 + 0.45 * ss(CUE.up, CUE.up + 0.3, s);
          arm.set(base, out, tip, into, open, clear, dt);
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
