/* the ferry breaks in two; he holds both halves with his webs and pulls them together again */
import * as THREE from 'three';
import {thump, zip} from '@/engine/audio/sound';
import {makeShow} from '@/engine/core/show';
import type {Performer, StopScene} from '@/engine/core/types';
import {mix} from '@/engine/hero/poseBlend';
import {POSES, type Pose} from '@/engine/hero/poses';
import {clamp, smoothstep as ss, V} from '@/engine/lib/math';
import {NARROW, strand} from '@/engine/lib/props';
import {shaded} from '@/engine/lib/shapes';
import {afloat} from '@/engine/sky/waves';
import {surf} from '../coast/surf';
import {half, hullLine} from './hull';

const CUE = {crack: 1.6, shoot: 3.2, hit: 3.45, pull: 4.1, shut: 6.6, end: 8.2},
  AT = NARROW ? V(0.4, 0, -21) : V(0.6, 0, -23),
  /** a still for visitors who want no motion */ STILL = 4;

export function ferry(group: THREE.Group, height: number): StopScene {
  const ship = new THREE.Group();
  group.add(ship);
  ship.name = 'ferry';
  ship.rotation.order = 'YXZ';
  ship.scale.setScalar(NARROW ? 1.15 : 1.75);
  const halves = [half(ship, -1), half(ship, 1)];
  halves.forEach((h, i) => surf(h, hullLine(i ? 1 : -1), 1.1, -0.1));
  shaded(ship);
  const lines = [strand(group, 0xffffff, 18, 0.035), strand(group, 0xffffff, 18, 0.035)],
    stitches = Array.from({length: NARROW ? 6 : 10}, () => strand(ship, 0xffffff, 8, 0.04));
  const show = makeShow(CUE.end, [
      [CUE.crack, thump],
      [CUE.shoot, zip],
      [CUE.pull, zip],
      [CUE.shut, thump],
    ]),
    ends = [V(), V()],
    hand = V(),
    a = V(),
    b = V(),
    blend = {} as Pose;
  let part = 0,
    wide = 0;
  const reach = () =>
    ss(CUE.shoot - 0.45, CUE.shoot - 0.05, show.clock) * (1 - ss(CUE.shut + 0.2, CUE.shut + 0.8, show.clock)) * part;

  const performer: Performer = {
    get active() {
      return reach() > 0.01;
    },
    step(dt, free) {
      show.step(dt, free);
      part = clamp(part + (free ? dt : -dt) * 4);
    },
    ready: () => show.clock > CUE.end,
    pose(p) {
      /* he turns to the water, braces, and leans back against both threads */
      const s = show.clock,
        up = ss(CUE.crack + 0.4, CUE.shoot - 0.3, s) * (1 - ss(CUE.shut + 0.5, CUE.end - 0.2, s)) * part,
        strain = ss(CUE.hit, CUE.pull, s) * (1 - ss(CUE.shut - 0.1, CUE.shut + 0.2, s)) * part;
      mix(p, p, 0, blend);
      mix(blend, POSES.string, up, p);
      p.hips[1] -= 0.16 * strain;
      p.hips[2] -= 0.16 * strain;
      p.hr[0] -= 9 * strain;
      p.ch[0] -= 8 * strain;
      p.ch[1] += 3 * strain * Math.sin(s * 21);
      return 132 * up;
    },
    hold(hands) {
      const tug = ss(CUE.pull, CUE.shut, show.clock);
      (['L', 'R'] as const).forEach((k, i) => {
        const h = hands[k];
        h.w = reach();
        /* facing the water, his left hand is on the left */
        h.to = ends[i];
        h.real = true;
        h.sign = show.clock < CUE.pull ? 1 : 0;
        h.reach = 0.61 - 0.14 * tug;
      });
    },
    squint: () => -0.7,
  };

  return {
    performer,
    update({time, hero, calm}) {
      const s = calm ? STILL : show.clock,
        t = calm ? 0 : time,
        tremble = ss(CUE.crack - 0.8, CUE.crack, s) * (1 - ss(CUE.crack, CUE.crack + 0.3, s));
      wide = ss(CUE.crack, CUE.shoot + 0.5, s) * (1 - ss(CUE.pull, CUE.shut, s));
      const bump = s > CUE.shut ? Math.exp(-(s - CUE.shut) * 5) * Math.sin((s - CUE.shut) * 22) : 0;
      /* it lies to, and the swell lifts and tips it */
      const cos = Math.cos(group.rotation.y),
        sin = Math.sin(group.rotation.y),
        water = afloat(
          group.position.x + AT.x * cos + AT.z * sin,
          group.position.z - AT.x * sin + AT.z * cos,
          group.rotation.y + 0.12,
          10 * ship.scale.x,
          2.6 * ship.scale.x,
          t,
        );
      ship.position.set(AT.x, water.y - height + 0.25, AT.z);
      ship.rotation.set(water.roll, 0.12, water.pitch + 0.02 * tremble * Math.sin(t * 50));
      halves.forEach((h, i) => {
        const d = i ? 1 : -1;
        h.position.set(d * (1.5 * wide + 0.05 * bump), -0.25 * wide, 0);
        h.rotation.set(0.05 * wide * d, 0, -d * (0.17 * wide + 0.02 * bump) + 0.02 * wide * Math.sin(t * 2.3 + i));
      });
      ship.updateWorldMatrix(true, true);
      group.updateWorldMatrix(true, false);
      halves.forEach((h, i) => h.localToWorld(ends[i].set((i ? 1 : -1) * 1.5, 2.62, 0.9)));

      const his = calm || part > 0.9,
        out = ss(CUE.shoot, CUE.hit, s);
      lines.forEach((line, i) => {
        line.visible = !calm && his && s > CUE.shoot && s < CUE.shut + 0.35;
        if (!line.visible) return;
        group.worldToLocal(hand.copy(i ? hero.handR : hero.handL));
        line.set(hand, a.lerpVectors(hand, group.worldToLocal(b.copy(ends[i])), out));
      });
      /* a net of webs across the gap; it stays a while after the ship is whole */
      stitches.forEach((line, i) => {
        const from = CUE.hit + 0.1 + i * 0.05,
          on = ss(from, from + 0.12, s);
        line.visible = his && on > 0 && s < CUE.end - 0.1 + i * 0.03;
        if (!line.visible) return;
        const y = 0.2 + ((i * 0.83) % 2.3),
          z = 1.12 - (y > 0.9 ? 0.15 : 0);
        ship.worldToLocal(halves[0].localToWorld(a.set(-0.35, y, z)));
        ship.worldToLocal(halves[1].localToWorld(b.set(0.35, 0.2 + ((i * 1.27 + 0.6) % 2.3), z)));
        line.set(a, b.lerpVectors(a, b, on));
      });
    },
  };
}
