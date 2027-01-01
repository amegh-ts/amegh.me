/* what the world does around him: dust, shadow, sound words and sound cues. The one change from the original: the dust
   is told how high above the ledge he is, so it lies on the ledge and not inside it */
import type * as THREE from 'three';
import {reduced} from '@/app/store';
import * as sound from '@/engine/audio/sound';
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import {HIP} from '@/engine/flight/leg';
import type {makeDust} from '@/engine/effects/dust';
import type {makeShade} from '@/engine/effects/shade';
import type {makeWords} from '@/engine/effects/words';

export interface Effects {
  dust: ReturnType<typeof makeDust>;
  shade: ReturnType<typeof makeShade>;
  words: ReturnType<typeof makeWords>;
}

/** the speed from which a swing is heard */
const RUSH = 18;

export function makeCues(e: Engine, {dust, shade, words}: Effects) {
  const {trip: s, motion: m, view, camera, places, legs, points, threads, toScreen} = e;
  let lastSince = 9,
    before = 0,
    rising = false,
    rested = 0,
    spoken = -1,
    webPhase = '';
  const wasLive = [false, false];

  function ground() {
    const {at, since} = s,
      close = at ?? (s.tau > legs[s.leg].T / 2 ? s.leg + 1 : s.leg),
      solid = at !== null && !hangs(places[at]);
    shade.update(places[close].stance === 'stand' ? m.center : null, places[close].position, HIP);
    sound.setWind(m.speed);
    if (solid && since < lastSince) sound.thump();
    /* the air is loudest just as he starts to slow down again, at the bottom of a swing */
    rested += s.dt;
    if (at === null && rising && m.speed < before && before > RUSH && rested > 0.7) {
      sound.swing();
      rested = 0;
    }
    if (m.speed !== before) rising = m.speed > before;
    before = m.speed;
    lastSince = since;
    for (const n of [0, 1]) {
      const live = threads.live(n);
      if (live && !wasLive[n] && at === null) sound.zip();
      wasLive[n] = live;
    }
    const landed = at !== null && places[at].stance === 'stand' ? at : null;
    /* a place says where its ledge is */
    dust.update(
      landed !== null && !reduced ? since : 9,
      m.center,
      landed === null ? HIP : m.center.y - places[landed].position[1],
    );
  }

  /** a word on the way to where the web goes */
  function thwipToward(to: THREE.Vector3, hand: THREE.Vector3, big: number) {
    const [hx, hy] = toScreen(hand),
      [tx, ty] = toScreen(to),
      n = Math.hypot(tx - hx, ty - hy) || 1;
    words.say('thwip', hand, camera, ((tx - hx) / n) * 1.4 - ((ty - hy) / n) * 0.95, (-(ty - hy) / n) * 0.8 + 0.8, big);
  }

  function speak() {
    const {aim} = m,
      {at} = s;
    if (!reduced && s.intro === null) {
      const big = view.narrow ? 0.072 : 0.083,
        out = at !== null ? places[at].side : 1;
      if (aim && aim.phase === 'fly' && webPhase !== 'fly')
        thwipToward(aim.to, aim.arm === 'L' ? points.handL : points.handR, big);
      if (at === null && spoken !== s.leg && (threads.live(0) || threads.live(1))) {
        spoken = s.leg;
        words.say('thwip', points.chest, camera, 1.2 * (s.dir > 0 ? 1 : -1), 1.25, big * 0.95);
      }
      if (at !== null) {
        if (!hangs(places[at]) && s.since < 0.1 && spoken !== -1)
          words.say(
            places[at].stance === 'seat' ? 'klang' : 'thoom',
            m.center,
            camera,
            out * 1.25,
            view.narrow ? 1.35 : 1.15,
            big * 1.2,
          );
        spoken = -1;
      }
    }
    webPhase = aim ? aim.phase : '';
    words.update(s.dt, camera);
  }
  return {ground, speak};
}
