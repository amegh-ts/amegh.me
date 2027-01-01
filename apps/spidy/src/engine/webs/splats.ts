/* webs that burst on a surface: irregular strands that shoot out from the hit and stick to real points of it, a few
   cross threads sagging between them and a dense knot in the middle. They loosen, sway, thin out and go */
import type * as THREE from 'three';
import {reduced} from '@/app/store';
import type {Solid} from '@/engine/core/types';
import {smoothstep as ss, V} from '@/engine/lib/math';
import {ARMS, burst, KNOT, P, pts, type Strand} from './burst';
import {live} from '@/engine/core/shared';
import {makeRibbon, shade, weak} from './silk';

/* seconds on the wall, the last few of them going */
const STAY = 24,
  DISSOLVE = 6,
  MANY = 14,
  SLOTS = ARMS * 2 + KNOT;

/* how far off the city builds its fronts: see engine/city/cells */
const fronts = () => {
  const phone = matchMedia('(pointer:coarse)').matches;
  return live.tier === 'full' ? (phone ? 34 : 150) : live.tier === 'medium' ? (phone ? 26 : 90) : 0;
};

export function makeSplats(scene: THREE.Scene, boxes: Solid[] = []) {
  const all = Array.from({length: MANY}, () => {
      const over = makeRibbon(scene, SLOTS, P),
        under = makeRibbon(scene, SLOTS, P, shade);
      over.mesh.visible = under.mesh.visible = false;
      over.mesh.renderOrder = 2;
      under.mesh.renderOrder = 1;
      return {over, under, age: STAY, list: [] as Strand[], n: V(), drawnAt: -9};
    }),
    now = pts(),
    low = pts();
  let next = 0;

  function draw(s: (typeof all)[number]) {
    const gone = ss(STAY - DISSOLVE, STAY, s.age),
      slack = ss(1, STAY, s.age);
    for (let k = 0; k < SLOTS; k++) {
      const line = s.list[k],
        f = line ? Math.min(1, Math.max(0, (s.age - line.from) / line.takes)) : 0;
      if (!line || f <= 0) {
        s.over.none(k);
        s.under.none(k);
        continue;
      }
      const reached = 1 - (1 - f) ** 2;
      for (let i = 0; i < P; i++) {
        const x = (i / (P - 1)) * reached * (P - 1),
          j = Math.min(P - 2, Math.floor(x)),
          q = now[i]!.lerpVectors(line.way[j]!, line.way[j + 1]!, x - j),
          belly = Math.sin((Math.PI * i) / (P - 1));
        if (Math.abs(s.n.y) < 0.5) q.y -= line.sag * slack * 2.5 * belly;
        /* still taut with the throw: it stands off before it settles */
        q.addScaledVector(s.n, belly * (1 - f) * 0.25);
        low[i]!.copy(q).addScaledVector(s.n, -0.06).y -= 0.05;
      }
      const thin = 1 - gone * 0.7;
      /* thick where it hit, drawn out to nothing where it holds on; the knot's loops thin at both ends */
      s.over.strand(
        k,
        now,
        P,
        t => line.radius * thin * (k < ARMS * 2 ? 1.15 * (1 - t) ** 0.8 + 0.04 : 0.05 + Math.sin(Math.PI * t)),
        /* half clear */
        t =>
          (1 - gone) * 0.72 * (k < ARMS * 2 ? 1 - ss(0.65, 1, t) * 0.9 : ss(0, 0.25, t) * (1 - ss(0.75, 1, t) * 0.8)),
        t => (k < ARMS * 2 && !reduced ? 0.012 * slack * Math.sin(Math.PI * t) : 0),
      );
      s.under.strand(k, low, P, line.radius * thin, (1 - gone) * f);
    }
    s.over.commit();
    s.under.commit();
  }

  return {
    add(p: THREE.Vector3, n: THREE.Vector3, far: number) {
      const s = all[next++ % (weak() ? 8 : MANY)]!,
        size = Math.min(9, 1.5 + far * 0.055);
      s.list = burst(p, n, size * 0.72, boxes, far, fronts());
      if (import.meta.env.DEV) Object.assign(window, {__hit: [p.toArray(), n.toArray()]});
      s.n.copy(n);
      s.age = reduced ? 0.2 : 0;
      s.over.mesh.visible = s.under.mesh.visible = true;
      s.drawnAt = -9;
      draw(s);
    },
    update(dt: number) {
      for (const s of all) {
        if (!s.over.mesh.visible) continue;
        s.age += dt;
        if (s.age >= STAY) {
          s.over.mesh.visible = s.under.mesh.visible = false;
          continue;
        }
        /* only when something has changed: the sway is the shader's */
        if (s.age < 0.2 || s.age - s.drawnAt > (s.age > STAY - DISSOLVE ? 0.05 : 0.5)) {
          s.drawnAt = s.age;
          draw(s);
        }
      }
    },
  };
}
