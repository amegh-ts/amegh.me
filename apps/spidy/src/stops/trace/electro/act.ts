/* the clock of the scene, and what the hero does in it with his free left hand */
import {boom, crackle, zip} from '@/engine/audio/sound';
import {makeShow} from '@/engine/core/show';
import type {Performer} from '@/engine/core/types';
import {clamp, smoothstep as ss, V} from '@/engine/lib/math';

/** seconds: lightning runs down the cable, he stands there, steals messages, charges up; a web leaves the hero's hand
    and ties his; the charge has nowhere to go; he falls */
export const CUE = {land: 0.55, steal: 0.95, charge: 3.0, shoot: 3.75, tied: 3.9, short: 5.1, fall: 6.0, gone: 7.5};

export function makeAct() {
  const show = makeShow(CUE.gone, [
    [0.1, crackle],
    [CUE.land, boom],
    [1.3, crackle],
    [CUE.charge, crackle],
    [CUE.shoot, zip],
    [CUE.tied + 0.4, crackle],
    [CUE.short, boom],
  ]);
  const act = {
    /** seconds into the scene */ clock: show.clock,
    /** he takes part: 0 when the visitor keeps him busy with something else */ part: 0,
    /** the hands he ties, in world space */ knot: V(),
  };
  const reach = () =>
    ss(CUE.shoot - 0.4, CUE.shoot - 0.05, act.clock) * (1 - ss(CUE.short, CUE.short + 0.5, act.clock)) * act.part;
  const tug = () =>
    ss(CUE.tied, CUE.tied + 0.35, act.clock) * (1 - ss(CUE.short, CUE.short + 0.2, act.clock)) * act.part;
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
      const s = act.clock,
        look = ss(0.3, 0.8, s) * (1 - ss(CUE.fall + 0.6, CUE.gone, s)) * act.part,
        jump = ss(CUE.land, CUE.land + 0.08, s) * Math.exp(-Math.max(0, s - CUE.land) * 4) * act.part,
        aim = reach(),
        pull = tug() * (1 + 0.25 * Math.sin(s * 9)),
        hit = ss(CUE.short, CUE.short + 0.06, s) * Math.exp(-Math.max(0, s - CUE.short) * 3) * act.part;
      p.hd[0] -= 13 * look + 8 * jump;
      p.ch[0] += -5 * aim - 8 * hit - 6 * jump;
      p.ch[1] += -10 * aim + 8 * pull;
      p.ch[2] -= 4 * pull;
      p.hips[2] -= 0.05 * pull + 0.05 * hit;
      p.lf[2] += 0.12 * pull;
      p.rf[1] += 0.06 * pull + 0.05 * jump;
      return 0;
    },
    hold({L}) {
      const s = act.clock;
      L.w = reach();
      L.to = act.knot;
      L.real = true;
      L.sign = s < CUE.tied + 0.08 ? 1 : 0;
      L.reach = 0.61 - 0.17 * tug();
    },
    squint: () => -0.55 * reach(),
  };
  return Object.assign(act, {performer});
}
