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
import {WATER} from '@/engine/sky/water';
import {afloat} from '@/engine/sky/waves';
import {surf} from '../coast/surf';
import {CABINS, HULL, LONG, WIDE, half, hullLine} from './hull';

const CUE = {crack: 1.6, shoot: 3.2, hit: 3.45, pull: 4.1, shut: 6.6, end: 8.2},
  /* well out on the bay, clear of him, the signpost and the card */
  AT = NARROW ? V(16.4, 0, -104) : V(24, 0, -90),
  /** a ship of some 25 m: a storey of it stands taller than he does. An upright phone sees her smaller, whole, with open water between her
   * and his head */
  SIZE = NARROW ? 1.3 : 2.8,
  /** a still for visitors who want no motion */ STILL = 4;

/** thickens a thread the further it runs from his hand, so that its far end still reads at the ship */
function fatten({geometry}: THREE.Mesh, reached: number) {
  const p = geometry.attributes.position,
    n = p.count / 2,
    a = V(),
    b = V(),
    mid = V();
  for (let i = 0; i < n; i++) {
    const wide = 1 + 4 * reached * (i / (n - 1));
    a.fromBufferAttribute(p, i * 2);
    b.fromBufferAttribute(p, i * 2 + 1);
    mid.addVectors(a, b).multiplyScalar(0.5);
    a.sub(mid).multiplyScalar(wide).add(mid);
    b.sub(mid).multiplyScalar(wide).add(mid);
    p.setXYZ(i * 2, a.x, a.y, a.z);
    p.setXYZ(i * 2 + 1, b.x, b.y, b.z);
  }
  p.needsUpdate = true;
}

export function ferry(group: THREE.Group, height: number): StopScene {
  const ship = new THREE.Group();
  group.add(ship);
  ship.name = 'ferry';
  ship.rotation.order = 'YXZ';
  ship.scale.setScalar(SIZE);
  const halves = [half(ship, -1), half(ship, 1)];
  halves.forEach((h, i) => surf(h, hullLine(i ? 1 : -1), 0.5, 0.02));
  shaded(ship);
  const lines = [strand(group, 0xffffff, 18, 0.09), strand(group, 0xffffff, 18, 0.09)],
    stitches = Array.from({length: NARROW ? 6 : 10}, () => strand(ship, 0xffffff, 8, 0.07));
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
      /* she sits deep and heavy: the swell only just moves her, and slowly */
      const cos = Math.cos(group.rotation.y),
        sin = Math.sin(group.rotation.y),
        water = afloat(
          group.position.x + AT.x * cos + AT.z * sin,
          group.position.z - AT.x * sin + AT.z * cos,
          group.rotation.y + 0.12,
          2 * LONG * SIZE,
          2 * WIDE * SIZE,
          t * 0.4,
        );
      const heave = -0.55 + (water.y + 0.55) * 0.3;
      ship.position.set(AT.x, heave - height + 0.6, AT.z);
      /* for the water: where she lies, how long, and how high her hull and cabins stand */
      const yaw = group.rotation.y + 0.12;
      WATER.uHull.value.set(
        group.position.x + AT.x * cos + AT.z * sin,
        group.position.z - AT.x * sin + AT.z * cos,
        (LONG + 2.2 * wide) * SIZE,
        WIDE * SIZE,
      );
      WATER.uHullUp.value.set(Math.cos(yaw), Math.sin(yaw), heave + HULL * SIZE, heave + CABINS * SIZE);
      ship.rotation.set(water.roll * 0.2, 0.12, water.pitch * 0.15 + 0.008 * tremble * Math.sin(t * 50));
      halves.forEach((h, i) => {
        const d = i ? 1 : -1;
        h.position.set(d * (2.2 * wide + 0.05 * bump), -0.25 * wide, 0);
        h.rotation.set(0.03 * wide * d, 0, -d * (0.08 * wide + 0.008 * bump) + 0.006 * wide * Math.sin(t * 1.1 + i));
      });
      ship.updateWorldMatrix(true, true);
      group.updateWorldMatrix(true, false);
      halves.forEach((h, i) => h.localToWorld(ends[i].set((i ? 1 : -1) * 1.8, 3.4, 0.9)));

      const his = calm || part > 0.9,
        out = ss(CUE.shoot, CUE.hit, s);
      lines.forEach((line, i) => {
        line.visible = !calm && his && s > CUE.shoot && s < CUE.shut + 0.35;
        if (!line.visible) return;
        group.worldToLocal(hand.copy(i ? hero.handR : hero.handL));
        line.set(hand, a.lerpVectors(hand, group.worldToLocal(b.copy(ends[i])), out));
        fatten(line, out);
      });
      /* a net of webs across the gap; it stays a while after the ship is whole */
      stitches.forEach((line, i) => {
        const from = CUE.hit + 0.1 + i * 0.05,
          on = ss(from, from + 0.12, s);
        line.visible = his && on > 0 && s < CUE.end - 0.1 + i * 0.03;
        if (!line.visible) return;
        const y = 0.2 + ((i * 0.83) % 3.1),
          z = y > 2.3 ? 0.9 : y > 1.1 ? 1.04 : 1.25;
        ship.worldToLocal(halves[0].localToWorld(a.set(-0.35, y, z)));
        ship.worldToLocal(halves[1].localToWorld(b.set(0.35, 0.2 + ((i * 1.27 + 0.6) % 3.1), z)));
        line.set(a, b.lerpVectors(a, b, on));
      });
    },
  };
}
