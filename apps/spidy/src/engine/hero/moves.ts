/* moves on top of whatever he is doing: shooting a web where the visitor clicked, and a standing backflip */
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import {clamp, deg, smoothstep as ss, V} from '@/engine/lib/math';
import {track} from './motion';
import {MIRRORED, mix} from './poseBlend';
import {POSES, type Pose} from './poses';

const FLIPPING = track([
  [0, POSES.leap],
  [0.24, POSES.tuck],
  [0.62, POSES.tuck],
  [0.86, POSES.drop],
  [1, POSES.touch],
]);

/** flip seconds at which his legs start to drive him up, and the share of the flip at which he leaves the floor */
const PUSH = 0.08,
  OFF = 0.18,
  LONG = 0.95;

export function makeMoves({trip: s, motion: m, places, points}: Engine) {
  const blend = {} as Pose,
    shot = {} as Pose;

  /** he turns his whole body to the target, then the arm on that side points straight at it */
  function shoot() {
    const {aim, target, held} = m;
    if (!aim || s.at === null) return;
    const place = places[s.at],
      hanging = hangs(place),
      clinging = place.stance === 'cling',
      left = aim.arm === 'L',
      lift = deg(
        Math.atan2(aim.to.y - points.chest.y, Math.hypot(aim.to.x - points.chest.x, aim.to.z - points.chest.z)),
      );
    const from = hanging ? target : (left ? POSES : MIRRORED)[place.stance === 'seat' ? 'shootNarrow' : 'shoot'],
      bend = clinging ? 0 : clamp(lift, -50, 60);
    mix(from, from, 0, shot);
    /* chest and head tip with the height of the target; the pull winds the chest back */
    const wind = (left ? -1 : 1) * aim.tug;
    shot.sp[0] -= bend * 0.18;
    shot.ch[0] -= bend * 0.24;
    shot.hd[0] -= bend * 0.34;
    shot.ch[1] += wind * 14;
    shot.hd[1] -= wind * 10;
    /* on a web he only looks along his arm; everything else keeps its grip */
    if (clinging) shot.hd[1] += left ? 26 : -26;
    else if (hanging) shot.hd[1] += 22;
    else shot.hips[1] -= 0.07 * aim.tug;
    mix(target, target, 0, blend);
    mix(blend, shot, aim.body, target);
    if (!m.planted && !hanging) m.center.y += 0.34 * aim.hop;
    const arm = held[aim.arm];
    /* he only points along it, unless something that carries him pulls that hand harder */
    if (aim.reach > arm.w) arm.free = true;
    arm.w = Math.max(arm.w, aim.reach);
    arm.to = aim.to;
    arm.real = true;
    arm.sign = aim.reach * (1 - aim.tug);
    arm.reach = 0.61 - 0.06 * aim.tug;
  }

  function backflip() {
    if (s.trick <= 0) return;
    if (s.at === null || hangs(places[s.at]) || s.goal !== s.at || s.intro !== null) {
      s.trick = 0;
      return;
    }
    const high = places[s.at].flip ?? 7,
      air = (1 - OFF) * LONG,
      /* how far up the legs have him when he leaves: they reach the speed the arc starts with */
      lift = ((high / air) * PUSH) / 2;
    s.trick += s.dt / LONG;
    const q = clamp((s.trick - OFF) / (1 - OFF)),
      x = clamp(((s.trick - OFF) * LONG + PUSH) / PUSH);
    if (s.trick < OFF) {
      m.center.y += lift * x * x;
      mix(m.target, m.target, 0, blend);
      mix(blend, POSES.coil, ss(0, 0.16, s.trick), m.target);
    } else {
      m.center.y += lift * (1 - q) + high * q * (1 - q);
      m.pitch = -Math.PI * 2 * ss(0.06, 0.86, q);
      FLIPPING(q, m.target);
    }
    if (s.trick >= 1) {
      /* the landing is the same as any other, only small */
      (s.impact ||= V()).set(0, -(high + lift) / air, 0);
      s.short?.set(0, 0, 0);
      s.struck = true;
      s.trick = s.since = 0;
    }
  }
  return () => {
    shoot();
    backflip();
  };
}
