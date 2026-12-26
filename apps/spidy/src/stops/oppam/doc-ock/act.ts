/* the clock of the scene and the hero's part in it. The arms and the hero read the same seconds */
import {thump, zip} from '@/engine/audio/sound';
import {makeShow} from '@/engine/core/show';
import type {Performer} from '@/engine/core/types';
import {clamp, smoothstep as ss, V} from '@/engine/lib/math';

/** seconds: he climbs up, grabs, pulls; a web hits the schedule, it is torn back; a web hits his goggles; he sinks */
export const CUE = {
  up: 1.2,
  grab: 1.75,
  shoot: 2.75,
  hit: 2.87,
  tear: 3.75,
  again: 4.25,
  blind: 4.37,
  down: 5.0,
  gone: 6.1,
};
export type Act = ReturnType<typeof makeAct>;

export function makeAct() {
  const show = makeShow(CUE.gone, [
    [CUE.grab, thump],
    [CUE.shoot, zip],
    [CUE.again, zip],
  ]);
  const act = {
    /** seconds into the scene */ clock: show.clock,
    /** he takes part: 0 when the visitor keeps him busy with something else */ part: 0,
    /** ends of his two webs, in world space */ sheet: V(),
    face: V(),
  };
  const toward = V();
  const reach = () => ss(2.3, 2.7, act.clock) * (1 - ss(4.75, 5.3, act.clock)) * act.part;
  const performer: Performer = {
    get active() {
      return reach() > 0.01;
    },
    step(dt, free) {
      act.clock = show.step(dt, free);
      act.part = clamp(act.part + (free ? dt : -dt) * 5);
    },
    ready: () => act.clock > CUE.gone,
    pose(p) {
      /* he stays seated: only the upper body turns to the trouble beside him */
      const {clock: s} = act,
        notice = ss(1.5, 2, s) * (1 - ss(5.6, 6.4, s)) * act.part,
        w = reach(),
        pull = ss(CUE.hit, CUE.tear, s) * (1 - ss(CUE.tear, 4.1, s)) * w,
        kick = ss(CUE.tear, 3.85, s) * (1 - ss(3.9, 4.2, s)) * w;
      p.hd[1] += (34 - p.hd[1]) * notice;
      p.hd[0] += (-6 - p.hd[0]) * notice;
      p.sp[1] += 12 * w - 8 * kick;
      p.ch[1] += 16 * w - 14 * kick;
      p.sp[2] += -5 * pull + 6 * kick;
      p.ch[2] += -7 * pull + 8 * kick;
      p.hips[0] -= 0.05 * pull;
      return 0;
    },
    hold({L}) {
      const {clock: s} = act,
        second = ss(CUE.tear + 0.12, CUE.again - 0.08, s);
      L.w = reach();
      L.to = toward.copy(act.sheet).lerp(act.face, second);
      L.real = true;
      L.sign = s < CUE.hit + 0.1 || second > 0.5 ? 1 : 0;
      /* the elbow bends as he hauls */
      L.reach =
        0.61 - 0.17 * ss(CUE.hit + 0.1, CUE.tear, s) * (1 - second) - 0.12 * ss(CUE.tear, 3.85, s) * (1 - second);
    },
    squint: () => -0.6 * ss(1.6, 2.1, act.clock) * (1 - ss(4.5, 5.2, act.clock)),
  };
  return Object.assign(act, {performer});
}
