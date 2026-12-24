/* everything a visitor can do to the city: look, tap, press and hold, point at things */
import * as THREE from 'three';
import {reduced} from '@/app/store';
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import type {StopScene} from '@/engine/core/types';
import {V} from '@/engine/lib/math';
import {onPage} from './page';

/** milliseconds that make a tap a long press */
const HELD = 350;

export function listen(e: Engine) {
  const {trip: s, view, camera, places, points, scenes, webs, toScreen, settled, signal} = e,
    quiet = {passive: true, signal};
  const on = <K extends keyof WindowEventMap>(names: K[], f: (event: WindowEventMap[K]) => void) =>
    names.forEach(n => addEventListener(n, f, quiet));

  on(['wheel', 'touchmove', 'pointerdown', 'keydown'], () => {
    s.hurry = true;
  });
  on(['pointermove'], ({clientX: x, clientY: y}) => {
    s.pointer.x = (x / innerWidth) * 2 - 1;
    s.pointer.y = -((y / innerHeight) * 2 - 1);
  });

  const overHero = (event: MouseEvent) => {
    const [x, y] = toScreen(points.chest);
    return Math.hypot(event.clientX - x, event.clientY - y) < view.height * (view.narrow ? 0.1 : 0.16) && onPage(event);
  };
  const pick = (event: MouseEvent) =>
    s.at === null ? null : (scenes[s.at].pick?.(event.clientX, event.clientY, toScreen) ?? null);

  const ray = new THREE.Raycaster(),
    pointer = new THREE.Vector2();
  function tap(event: MouseEvent, split: boolean) {
    if (!settled() || !onPage(event) || reduced || pick(event) !== null) return;
    const place = places[s.at!],
      hanging = hangs(place);
    if (overHero(event) && !hanging) {
      if (!webs.busy()) s.trick = 0.001;
      return;
    }
    ray.setFromCamera(pointer.set((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / view.height) * 2), camera);
    webs.shoot(
      ray.ray,
      {
        from: points.chest,
        yaw: e.stopYaw(s.at!),
        hanging,
        fixed: place.stance === 'cling' ? scenes[s.at!].target?.(ray.ray) : undefined,
        side: V(1, 0, 0)
          .applyQuaternion(camera.quaternion)
          .multiplyScalar(event.clientX < toScreen(points.chest)[0] ? -1 : 1),
        sees: p => {
          const [x, y] = toScreen(p),
            edge = view.narrow ? 24 : 50;
          return (
            x > edge &&
            x < view.width - edge &&
            y > 70 &&
            y < view.height - edge &&
            !document.elementFromPoint(x, y)?.closest('a,button,.copy')
          );
        },
      },
      split,
    );
  }

  /* a tap sends one web, a long press splits it. Phones send no click after a long press, so that one is caught here */
  let press: {x: number; y: number; t: number} | null = null,
    buzz = 0,
    pressed = 0;
  const release = () => {
    press = null;
    clearTimeout(buzz);
  };
  on(['pointerdown'], event => {
    release();
    if (!event.isPrimary || event.button || !onPage(event)) return;
    press = {x: event.clientX, y: event.clientY, t: event.timeStamp};
    if (event.pointerType === 'touch') buzz = window.setTimeout(() => navigator.vibrate?.(12), HELD);
  });
  on(['pointermove'], event => {
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 14) release();
  });
  on(['pointercancel'], release);
  on(['pointerup'], event => {
    const p = press;
    release();
    if (p && event.timeStamp - p.t >= HELD) {
      pressed = event.timeStamp;
      tap(event, true);
    }
  });
  addEventListener('contextmenu', event => press && onPage(event) && event.preventDefault(), {signal});
  on(['click'], event => {
    if (!pressed || event.timeStamp - pressed > 400) tap(event, false);
  });

  /* highlight what the pointer is on */
  let lit: StopScene | null = null;
  on(['pointermove'], event => {
    const free = settled() && onPage(event),
      found = free && event.pointerType !== 'touch' ? pick(event) : null;
    if (found !== null) {
      lit = scenes[s.at!];
      lit.hover?.(found);
    } else if (lit) {
      lit.hover?.(null);
      lit = null;
    }
    const button = found !== null || (free && !reduced && !hangs(places[s.at!]) && overHero(event));
    document.body.style.cursor = !free ? '' : button ? 'pointer' : reduced ? '' : 'crosshair';
  });
}
