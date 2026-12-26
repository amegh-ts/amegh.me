/* a line in his hand: shot out, then a rope between fist and anchor. Under his weight it is straight and shivers as it
   catches; when the fist comes nearer faster than the line is taken in, it sags on the rope model */
import * as THREE from 'three';
import {reduced} from '@/app/store';
import {smoothstep as ss, V} from '@/engine/lib/math';
import {trace} from '@/engine/webs/rays';
import {FULL, wind} from '@/engine/sky/wind';
import {makeThread} from '../lib/thread';
import {looseOf, smooth} from './loose';
import {points, shiver, shot} from './shape';
import {makeStrand, RADIUS, weak} from './silk';

/** units of line taken in a second */
const REEL = 30,
  /** a line that would have to run out by more than this is let go */
  PAY = 1.1,
  /** seconds the next one takes to get there, and how many may follow one another */
  FIRE = 0.1,
  RELAYS = 3;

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
    air = V(),
    /* where the line now drawn is stuck, once it is no longer the one he was given */
    next = V(),
    was = V(),
    speed = V(),
    way = V(),
    ahead = V(),
    probe = new THREE.Ray(),
    loose = looseOf(scene);
  /** 0: the given anchor, then one more for each line since */
  let relay = 0,
    held = 1e9,
    since = 0;

  /* another wall or roof edge for the next line: much the way he is already reaching, and one he is not flying from */
  function find(hand: THREE.Vector3, old: THREE.Vector3) {
    way.subVectors(old, hand).normalize();
    const side = V().crossVectors(way, THREE.Object3D.DEFAULT_UP).normalize(),
      up = V().crossVectors(side, way);
    ahead.copy(hand).addScaledVector(speed, 0.3);
    let best = 1e9;
    probe.origin.copy(hand);
    /* houses only: a stop's own solids are not things to hang a line from */
    const houses = (loose.solids as number[][]).filter(b => b.length > 6);
    for (const off of [0.15, 0.35, 0.55, 0.8, 1.05, 1.4])
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        probe.direction
          .copy(way)
          .addScaledVector(side, Math.cos(a) * off)
          .addScaledVector(up, Math.sin(a) * off)
          .normalize();
        const hit = trace(probe, houses, 48);
        if (!hit || hit.distance < 7 || hit.point.y < hand.y + 5) continue;
        const cost = Math.max(0, ahead.distanceTo(hit.point) / hit.distance - 1) * 8 + off + hit.distance * 0.04;
        if (cost >= best) continue;
        best = cost;
        next.copy(hit.point);
      }
    return best < 1e9;
  }
  let on = false,
    caught = 0,
    flown = 0;

  return {
    /** what the line he is really holding is stuck to */
    pin(given: THREE.Vector3) {
      return relay ? next : given;
    },
    drop() {
      on = false;
      relay = 0;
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
      may = false,
    ) {
      if (f < 1 && !reduced) {
        on = false;
        flown += dt;
        strand.draw(shot(path, hand, hold, f, 0, flown), RADIUS);
        return;
      }
      if (dt > 0 && on) speed.subVectors(hand, was).divideScalar(dt).clampLength(0, 45);
      was.copy(hand);
      if (!on || snap || anchor.distanceToSquared(hold) > 1) {
        relay = 0;
        held = 1e9;
        speed.set(0, 0, 0);
      }
      const d0 = hand.distanceTo(relay > 0 ? next : hold);
      held = Math.min(held, d0);
      /* it has run out as far as silk will: he lets it go and fires the next */
      if (may && on && !snap && !reduced && d0 > held * PAY) {
        const stuck = (relay ? next : hold).clone();
        if (import.meta.env.DEV) Object.assign(fit, {houses: loose.solids});
        if (relay < RELAYS && find(hand, stuck)) {
          loose.spawn({pin: stuck, end: hand, velocity: speed, life: 0.9, points: 14});
          relay++;
          held = 1e9;
          since = 0;
          rope.lay(hand, next, weak() ? 12 : 20, true);
        } else held = d0; /* nothing better in reach: he keeps the one he has */
      }
      const to = relay ? next : hold;
      since += dt;
      if (relay && since < FIRE) {
        held = 1e9;
        strand.draw(shot(path, hand, to, since / FIRE, 0, since), RADIUS);
        return;
      }
      const d = hand.distanceTo(to);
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
        fit.anchor = to.toArray();
      }
      if (reduced) {
        path.forEach((p, i) => p.lerpVectors(hand, to, i / (path.length - 1)));
        strand.draw(path, RADIUS);
        return;
      }
      rope.hold(hand, to);
      const blown = wind.strength * FULL * 0.4;
      air.set(wind.x * blown, 0, wind.z * blown);
      rope.step(dt, air);
      rope.stiffen(hand, to, taut);
      const {count} = rope;
      for (let i = 0; i < count; i++) rope.read(i, through[i]!);
      through[0]!.copy(hand);
      through[count - 1]!.copy(to);
      smooth(through, count, path);
      /* it hardly lags the two points it is tied to */
      if (taut > 0.999) path.forEach((p, i) => p.lerpVectors(hand, to, i / (path.length - 1)));
      shiver(path, Math.min(0.45, 0.05 + d * 0.022), caught, 2);
      /* stretched silk is a little thinner */
      strand.draw(path, RADIUS * (1 - 0.1 * taut));
    },
  };
}
