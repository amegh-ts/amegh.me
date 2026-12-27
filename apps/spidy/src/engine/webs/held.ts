/* a line in his hand: shot out, then a rope between fist and anchor. Under his weight it is straight and shivers as it
   catches; when the fist comes nearer faster than the line is taken in, it sags on the rope model */
import * as THREE from 'three';
import {reduced} from '@/app/store';
import {smoothstep as ss, V} from '@/engine/lib/math';
import {FULL, wind} from '@/engine/sky/wind';
import {makeThread} from '@/engine/lib/thread';
import {smooth} from './loose';
import {points, shiver, shot} from './shape';
import {makeStrand, RADIUS, weak} from './silk';

/** units of line taken in a second: faster than he ever closes on an anchor, so the line that carries him never hangs
    loose while his body shows the pull */
const REEL = 240;

/** development only: how well the drawn line and his motion agree */
export const fit = {length: 0, rest: 0, slack: 0, anchor: [0, 0, 0]};
if (import.meta.env.DEV) (window as unknown as {__silk: typeof fit}).__silk = fit;

export function makeHeld(scene: THREE.Scene) {
  if (import.meta.env.DEV) Object.assign(fit, {scene, length: 0});
  const strand = makeStrand(scene),
    rope = makeThread(),
    path = points(),
    through = points(),
    anchor = V(),
    air = V();
  let on = false,
    caught = 0,
    flown = 0;

  return {
    drop() {
      on = false;
      flown = 0;
      strand.hide();
    },
    /** `end`: how far the tip has got, `hold`: the anchor */
    draw(
      hand: THREE.Vector3,
      end: THREE.Vector3,
      hold: THREE.Vector3,
      f: number,
      slack: number,
      dt: number,
      snap: boolean,
      /** times as thick as a held strand is */
      wide = 1,
    ) {
      const radius = RADIUS * wide;
      if (f < 1 && !reduced) {
        on = false;
        flown += dt;
        strand.draw(shot(path, hand, hold, f, 0, flown), radius);
        return;
      }
      const d = hand.distanceTo(hold);
      if (!on || snap || anchor.distanceToSquared(hold) > 1) {
        on = true;
        caught = flown && !snap ? 0 : 9;
        rope.lay(hand, hold, weak() ? 12 : 20, true);
        rope.rest = d * (1 + 0.004 * slack);
        anchor.copy(hold);
      }
      caught += dt;
      /* paid out at once as he drops, taken in only so fast */
      rope.rest = d > rope.rest ? d : Math.max(d, rope.rest - REEL * dt);
      const slackBy = rope.rest - d,
        taut = 1 - ss(0.02, 0.25, slackBy);
      if (import.meta.env.DEV) {
        fit.length = d;
        fit.rest = rope.rest;
        fit.slack = slackBy;
        fit.anchor = hold.toArray();
      }
      if (reduced) {
        path.forEach((p, i) => p.lerpVectors(hand, hold, i / (path.length - 1)));
        strand.draw(path, radius);
        return;
      }
      rope.hold(hand, hold);
      const blown = wind.strength * FULL * 0.4;
      air.set(wind.x * blown, 0, wind.z * blown);
      rope.step(dt, air);
      rope.stiffen(hand, hold, taut);
      const {count} = rope;
      for (let i = 0; i < count; i++) rope.read(i, through[i]!);
      through[0]!.copy(hand);
      through[count - 1]!.copy(hold);
      smooth(through, count, path);
      /* it hardly lags the two points it is tied to */
      if (taut > 0.999) path.forEach((p, i) => p.lerpVectors(hand, hold, i / (path.length - 1)));
      shiver(path, Math.min(0.45, 0.05 + d * 0.022), caught, 2);
      /* stretched silk is a little thinner */
      strand.draw(path, radius * (1 - 0.1 * taut));
    },
  };
}
