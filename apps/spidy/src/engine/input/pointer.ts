/* everything a visitor can do to the city: look, tap, press and hold, point at things */
import * as THREE from 'three';
import {reduced} from '@/app/store';
import type {Engine} from '@/engine/core/engine';
import {hangs} from '@/engine/core/state';
import type {StopScene} from '@/engine/core/types';
import {tell} from '@/engine/core/watch';
import {V} from '@/engine/lib/math';
import {onPage} from './page';

/** milliseconds that make a tap a long press */
const HELD = 350;

export function listen(e: Engine) {
  const {
      trip: s,
      motion,
      view,
      camera,
      hero,
      places,
      points,
      scenes,
      webs,
      pokes,
      toScreen,
      settled,
      scripted,
      signal,
    } = e,
    quiet = {passive: true, signal};
  const on = <K extends keyof WindowEventMap>(names: K[], f: (event: WindowEventMap[K]) => void) =>
    names.forEach(n => addEventListener(n, f, quiet));

  on(['wheel', 'touchmove', 'pointerdown', 'keydown'], () => {
    /* a touch on the portal is not a wish to skip the entrance, which nobody has seen yet */
    if (!document.getElementById('arrival')) s.hurry = true;
  });
  on(['pointermove'], ({clientX: x, clientY: y}) => {
    s.pointer.x = (x / innerWidth) * 2 - 1;
    s.pointer.y = -((y / innerHeight) * 2 - 1);
  });

  const overHero = (event: MouseEvent, part = 1) => {
    const [x, y] = toScreen(points.chest),
      reach = view.height * (view.narrow ? 0.1 : 0.16) * part;
    return Math.hypot(event.clientX - x, event.clientY - y) < reach && onPage(event);
  };
  /** on any of him: the ring round his chest, or his hips and legs below it, which a finger finds as often */
  const onHim = (event: MouseEvent) => {
    if (overHero(event)) return true;
    const [x, y] = toScreen(points.chest),
      [fx, fy] = toScreen(hero.root.position),
      down = {x: fx - x, y: fy - y},
      along = ((event.clientX - x) * down.x + (event.clientY - y) * down.y) / Math.max(1, down.x ** 2 + down.y ** 2),
      k = Math.max(0, Math.min(1, along));
    return (
      Math.hypot(event.clientX - x - down.x * k, event.clientY - y - down.y * k) <
        view.height * (view.narrow ? 0.055 : 0.09) && onPage(event)
    );
  };
  const pick = (event: MouseEvent) =>
    s.at === null ? null : (scenes[s.at].pick?.(event.clientX, event.clientY, toScreen) ?? null);

  const ray = new THREE.Raycaster(),
    pointer = new THREE.Vector2();
  /* where the last press began: a finger that travelled or lingered was not tapping a thing */
  let down = {x: 0, y: 0, t: 0, finger: false, swiped: false, scripted: false};
  const tapped = (event: MouseEvent) =>
    !down.finger ||
    (!down.swiped &&
      Math.hypot(event.clientX - down.x, event.clientY - down.y) <= 10 &&
      event.timeStamp - down.t <= 500);

  function tap(event: MouseEvent, split: boolean) {
    if (!settled() || !onPage(event)) return;
    /* while a scene plays his body is its own. A press begun in it is dropped, never kept for later */
    const busy = scripted() || down.scripted;
    const found = pick(event);
    /* the stop's own things are picked, and let go by a tap beside them; a swipe is neither */
    if (tapped(event)) scenes[s.at!].press?.(found);
    if (found !== null) return;
    const place = places[s.at!],
      hanging = hangs(place);
    /* a thing in the city comes before him, except right on his body */
    const thing = overHero(event, 0.6) || !tapped(event) ? null : pokes.find(event.clientX, event.clientY, down.finger);
    if (thing) {
      /* clinging he keeps his grip, and with his hands full the thing answers by itself */
      if (thing.web && place.stance !== 'cling' && !webs.busy() && !busy) {
        thing.wait();
        shoot(event, false, {at: thing.at, hit: thing.go});
      } else thing.go();
      return;
    }
    if (reduced) return;
    /* the click is felt, and no more: his spider-sense tingles */
    if (busy) {
      motion.senseFor = 1.1;
      return;
    }
    if (!hanging && onHim(event)) {
      if (!webs.busy()) {
        s.trick = 0.001;
        tell('flip');
      }
      return;
    }
    tell('web');
    shoot(event, split);
  }

  function shoot(event: MouseEvent, split: boolean, mark?: {at: THREE.Vector3; hit(): void}) {
    const place = places[s.at!];
    if (mark) {
      ray.ray.origin.copy(camera.position);
      ray.ray.direction.copy(mark.at).sub(camera.position).normalize();
    } else
      ray.setFromCamera(
        pointer.set((event.clientX / innerWidth) * 2 - 1, 1 - (event.clientY / view.height) * 2),
        camera,
      );
    webs.shoot(
      ray.ray,
      {
        from: points.chest,
        yaw: e.stopYaw(s.at!),
        hanging: hangs(place),
        mark,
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
    if (event.isPrimary)
      down = {
        x: event.clientX,
        y: event.clientY,
        t: event.timeStamp,
        finger: event.pointerType === 'touch',
        swiped: false,
        scripted: scripted(),
      };
    if (!event.isPrimary || event.button || !onPage(event)) return;
    press = {x: event.clientX, y: event.clientY, t: event.timeStamp};
    if (event.pointerType === 'touch') buzz = window.setTimeout(() => navigator.vibrate?.(12), HELD);
  });
  on(['pointermove'], event => {
    if (press && Math.hypot(event.clientX - press.x, event.clientY - press.y) > 14) release();
  });
  on(['pointercancel'], () => {
    down.swiped = true;
    release();
  });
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

  /* highlight what the pointer is on. Things in the city are looked for by the frame loop, not on every move */
  let lit: StopScene | null = null,
    button = false,
    thing = false,
    free = false;
  const cursor = () => {
    document.body.style.cursor = !free ? '' : button || thing ? 'pointer' : reduced ? '' : 'crosshair';
  };
  pokes.onHover(on => {
    thing = on;
    cursor();
  });
  on(['pointermove'], event => {
    free = settled() && onPage(event);
    const mouse = event.pointerType !== 'touch',
      found = free && mouse ? pick(event) : null;
    if (found !== null) {
      lit = scenes[s.at!];
      lit.hover?.(found);
    } else if (lit) {
      lit.hover?.(null);
      lit = null;
    }
    button = found !== null || (free && !reduced && !hangs(places[s.at!]) && onHim(event));
    const other = !free || !mouse || found !== null || overHero(event, 0.6);
    pokes.move(other ? null : {x: event.clientX, y: event.clientY});
    cursor();
  });
}
