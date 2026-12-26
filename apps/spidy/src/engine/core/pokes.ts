/* things in the city that answer a touch. A feature hands each one in; this finds what is under the pointer, picks one of
   its reactions and plays it. No mesh is ever ray-cast: a prop is a ball in the world, met as a circle on the screen */
import * as THREE from 'three';
import {reduced} from '@/app/store';
import {trace} from '@/engine/webs/rays';
import type {Solid} from './types';
import {tell} from './watch';
import type {Engine} from './engine';

export interface Move {
  /** seconds */ time: number;
  sound?(): void;
  /** every frame it plays, with `k` from 0 to 1. At 1 everything is back where it was */
  step(k: number): void;
}
export interface Poke {
  /** the kind of thing: what he says about it goes by this */ id: string;
  /** writes where its middle is now; false while it is not there to be touched */
  spot(out: THREE.Vector3): boolean;
  /** size of the ball around it, in city units, and how much taller than wide it is */ r: number;
  tall?: number;
  /** what it really does when touched; with more than one, the same never comes twice running */ moves: Move[];
  /** 0 to 1: the pointer rests on it, or it has just been touched */ light(k: number): void;
  /** his web taps it first */ web?: boolean;
}
export interface Touched {
  /** where it is, in the world */ at: THREE.Vector3;
  web: boolean;
  /** play a reaction now */ go(): void;
  /** a web is on its way: react when it says so, or shortly after if it never arrives */ wait(): void;
}

interface Entry {
  poke: Poke;
  last: number;
  move: Move | null;
  t: number;
  lit: number;
  teased: number;
  due: number;
}

/** seconds between two looks under a resting pointer */
const LOOK = 1 / 30,
  FLASH = 0.5;
/* smallest circle a prop gets, in pixels */
const FINGER = 34,
  MOUSE = 20,
  SPECK = 6;

export function makePokes(e: Engine, walls: Solid[]) {
  const {camera, view, toScreen, trip, settled} = e,
    list: Entry[] = [],
    at = new THREE.Vector3(),
    seen = new THREE.Vector3(),
    ray = new THREE.Ray(),
    eye = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    touch = matchMedia('(pointer:coarse)').matches;
  /* what can stand in front of a prop: the buildings, and what each stop has put up, such as the water tank */
  const blocks = [...walls, ...e.scenes.flatMap(s => s.solids ?? [])];
  let pointer: {x: number; y: number} | null = null,
    dirty = false,
    since = 0,
    hovered: Entry | null = null,
    told = false,
    next = 4,
    calmFlash: Entry | null = null;
  let hover: (on: boolean) => void = () => {};

  /** where it is on the screen, and how big the circle round it is; false if it is out of sight */
  function onScreen(x: Entry, min: number) {
    if (!x.poke.spot(at)) return null;
    seen.copy(at).applyMatrix4(camera.matrixWorldInverse);
    const depth = -seen.z;
    if (depth < 1) return null;
    const [sx, sy] = toScreen(at),
      size = (x.poke.r * camera.projectionMatrix.elements[5] * view.height) / (2 * depth);
    /* a speck far down the avenue is not a thing to touch */
    if (size < SPECK || sx < 0 || sy < 0 || sx > view.width || sy > view.height) return null;
    return {sx, sy, rx: Math.max(min, size), ry: Math.max(min, size * (x.poke.tall ?? 1))};
  }
  /** nothing solid between the camera and it */
  function clear(x: Entry) {
    x.poke.spot(at);
    ray.origin.copy(camera.position);
    const far = ray.origin.distanceTo(at);
    ray.direction.copy(at).sub(ray.origin).normalize();
    const hit = trace(ray, blocks, far);
    return !hit || hit.distance > far - x.poke.r * 2 - 1;
  }
  function under(px: number, py: number, min: number) {
    let best: Entry | null = null,
      near = 1;
    for (const x of list) {
      const s = onScreen(x, min);
      if (!s) continue;
      const d = Math.hypot((px - s.sx) / s.rx, (py - s.sy) / s.ry);
      if (d < near && clear(x)) {
        near = d;
        best = x;
      }
    }
    return best;
  }

  function react(x: Entry) {
    x.due = 0;
    if (x.move) return;
    const {moves, id} = x.poke;
    const other = x.last >= 0 && moves.length > 1;
    let i = Math.floor(Math.random() * (moves.length - (other ? 1 : 0)));
    if (other && i >= x.last) i++;
    x.last = i;
    x.teased = 0;
    x.move = moves[i];
    x.t = 0;
    if (reduced) calmFlash = x;
    x.move.sound?.();
    tell('poke', id);
  }

  /** a finger has nothing to rest on, so now and then something in view brightens for a moment */
  function tease(dt: number) {
    if (!touch || reduced || !settled() || trip.since < 2) return;
    next -= dt;
    if (next > 0) return;
    next = 5 + Math.random() * 4;
    const here = list.filter(x => {
      const s = !x.move && onScreen(x, 0);
      /* not under a card or the menu */
      return s && !document.elementFromPoint(s.sx, s.sy)?.closest('a,button,.copy,nav,#rail') && clear(x);
    });
    if (here.length) here[Math.floor(Math.random() * here.length)].teased = 1e-4;
  }

  return {
    /** for #test: everything in sight with its place on the screen, and a way to play a chosen reaction */
    inSight: () =>
      list.flatMap((x, n) => {
        const s = onScreen(x, MOUSE);
        return s && clear(x) ? [{n, id: x.poke.id, x: s.sx, y: s.sy, rx: s.rx, ry: s.ry, last: x.last}] : [];
      }),
    play(n: number, move: number) {
      list[n].move = list[n].poke.moves[move];
      list[n].t = 0;
    },
    /** for the developer panel: the kinds there are */
    names: () => [...new Set(list.map(x => x.poke.id))],
    /** for the developer panel: plays one of that kind, one in sight if there is one */
    fire(id: string) {
      if (!import.meta.env.DEV) return null;
      const all = list.filter(x => x.poke.id === id && !x.move),
        near = all.find(x => onScreen(x, MOUSE)),
        found = near ?? all.find(x => x.poke.spot(at));
      if (!found) return null;
      react(found);
      return near ? 'seen' : 'unseen';
    },
    add(poke: Poke) {
      list.push({poke, last: -1, move: null, t: 0, lit: 0, teased: 0, due: 0});
    },
    /** where the mouse is, or null when it is on something that comes first */
    move(p: {x: number; y: number} | null) {
      pointer = p;
      dirty = true;
    },
    /** called when the pointer comes onto a prop or leaves the last one */
    onHover(f: (on: boolean) => void) {
      hover = f;
    },
    find(x: number, y: number, finger: boolean): Touched | null {
      const found = under(x, y, finger ? FINGER : MOUSE);
      if (!found) return null;
      const spot = new THREE.Vector3();
      found.poke.spot(spot);
      return {
        at: spot,
        web: !!found.poke.web && !reduced && !found.move,
        go: () => react(found),
        wait: () => (found.due = 1.3),
      };
    },
    /** every frame, before the props draw themselves */
    update() {
      const {dt} = trip;
      since += dt;
      const moved = eye.distanceToSquared(camera.position) > 1e-4 || turn.angleTo(camera.quaternion) > 2e-3;
      if (!settled()) hovered = null;
      else if (since >= LOOK && (dirty || moved)) {
        since = 0;
        dirty = false;
        eye.copy(camera.position);
        turn.copy(camera.quaternion);
        hovered = pointer ? under(pointer.x, pointer.y, MOUSE) : null;
      }
      if (told !== !!hovered) hover((told = !!hovered));
      tease(dt);
      for (const x of list) {
        if (x.due && (x.due -= dt) <= 0) react(x);
        let flash = 0;
        if (x.move) {
          x.t += dt;
          /* asked for no motion: it only brightens, for a moment */
          const k = Math.min(1, x.t / (reduced ? FLASH : x.move.time));
          if (!reduced) x.move.step(k);
          flash = Math.sin(Math.PI * k) * (x === calmFlash ? 1 : 0.6);
          if (k === 1) x.move = null;
        }
        if (x.teased) {
          x.teased += dt / 1.2;
          if (x.teased >= 1) x.teased = 0;
          else flash = Math.max(flash, Math.sin(Math.PI * x.teased));
        }
        const want = Math.max(x === hovered ? 1 : 0, flash),
          lit = x.lit + (want - x.lit) * (1 - Math.exp(-dt * 21));
        if (Math.abs(lit - x.lit) > 1e-4) x.poke.light((x.lit = lit < 0.002 ? 0 : lit));
      }
    },
  };
}
export type Pokes = ReturnType<typeof makePokes>;
