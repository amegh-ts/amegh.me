import * as THREE from 'three';
import {afterEach, beforeEach, expect, it, vi} from 'vitest';
import type {Engine} from '@/engine/core/engine';
import {makeShow, playingIn} from '@/engine/core/show';
import {V} from '@/engine/lib/math';
import {listen} from './pointer';

const heard = new Map<string, ((event: unknown) => void)[]>();
beforeEach(() => {
  heard.clear();
  vi.stubGlobal('addEventListener', (name: string, f: (event: unknown) => void) =>
    heard.set(name, [...(heard.get(name) ?? []), f]),
  );
  portal.up = false;
  vi.stubGlobal('document', {getElementById: () => (portal.up ? {} : null)});
  vi.stubGlobal('innerWidth', 1000);
  vi.stubGlobal('innerHeight', 800);
});
afterEach(() => void vi.unstubAllGlobals());

const portal = {up: false};

/* a city where one scene of 4 seconds plays; he stands in the middle of the picture */
function city() {
  const show = makeShow(4),
    state = {playing: false},
    webs = {shoot: vi.fn(), busy: () => false},
    press = vi.fn(),
    thing = {at: V(), web: true, go: vi.fn(), wait: vi.fn()},
    hit = {thing: false, own: null as number | null},
    trip = {at: 0, trick: 0, hurry: false, pointer: {x: 0, y: 0}},
    motion = {senseFor: 0};
  listen({
    trip,
    motion,
    view: {width: 1000, height: 800, narrow: false},
    camera: new THREE.PerspectiveCamera(),
    places: [{stance: 'stand'}],
    points: {chest: V(0, 1, 0)},
    hero: {root: {position: V()}},
    scenes: [{pick: () => hit.own, press}],
    webs,
    pokes: {find: () => (hit.thing ? thing : null), onHover: () => {}, move: () => {}},
    /* his chest in the middle of the picture, his feet 250 under it */
    toScreen: (p: THREE.Vector3) => [500, 650 - p.y * 250],
    stopYaw: () => 0,
    settled: () => trip.trick === 0,
    scripted: () => state.playing,
  } as unknown as Engine);
  const send = (name: string, x: number, y: number, t: number) =>
    heard
      .get(name)
      ?.forEach(f =>
        f({clientX: x, clientY: y, timeStamp: t, pointerType: 'mouse', isPrimary: true, button: 0, target: {}}),
      );
  let now = 0;
  return {
    webs,
    press,
    thing,
    hit,
    trip,
    motion,
    run(seconds: number) {
      for (let i = 0; i < seconds * 10; i++) state.playing = playingIn(() => show.step(0.1, true));
    },
    down: (x = 100, y = 100) => send('pointerdown', x, y, (now += 1000)),
    up(x = 100, y = 100, held = 50) {
      send('pointerup', x, y, (now += held));
      send('click', x, y, now);
    },
    click(x = 100, y = 100, held = 50) {
      this.down(x, y);
      this.up(x, y, held);
    },
  };
}

it('takes no web, split or flip while a scene plays, only tingles', () => {
  const c = city();
  c.run(1);
  c.click();
  c.click(100, 100, 600);
  c.click(500, 400);
  expect(c.webs.shoot).not.toHaveBeenCalled();
  expect(c.trip.trick).toBe(0);
  expect(c.motion.senseFor).toBeGreaterThan(0);
});

it('still answers the things of the stop and the pokes, without moving him', () => {
  const c = city();
  c.run(1);
  c.hit.own = 2;
  c.click();
  expect(c.press).toHaveBeenLastCalledWith(2);
  c.hit.own = null;
  c.hit.thing = true;
  c.click();
  expect(c.thing.go).toHaveBeenCalledTimes(1);
  expect(c.thing.wait).not.toHaveBeenCalled();
  expect(c.webs.shoot).not.toHaveBeenCalled();
});

it('shoots and flips again once he is handed back', () => {
  const c = city();
  c.run(6);
  c.click();
  expect(c.webs.shoot).toHaveBeenCalledTimes(1);
  c.click(500, 400);
  expect(c.trip.trick).toBeGreaterThan(0);
});

it('flips for a click on his hip or his feet too, and not for one beside his legs', () => {
  for (const [x, y] of [
    [520, 560],
    [480, 660],
  ]) {
    const c = city();
    c.run(6);
    c.click(x, y);
    expect(c.trip.trick).toBeGreaterThan(0);
    expect(c.webs.shoot).not.toHaveBeenCalled();
  }
  const c = city();
  c.run(6);
  c.click(640, 640);
  expect(c.trip.trick).toBe(0);
  expect(c.webs.shoot).toHaveBeenCalledTimes(1);
});

it('drops a press begun in the last moment of a scene instead of keeping it', () => {
  const c = city();
  c.run(3.9);
  c.down();
  c.run(1);
  c.up();
  expect(c.webs.shoot).not.toHaveBeenCalled();
  c.run(1);
  expect(c.webs.shoot).not.toHaveBeenCalled();
});

it('hurries the entrance for a touch on the city, not for one on the portal over it', () => {
  const c = city();
  portal.up = true;
  c.down();
  expect(c.trip.hurry).toBe(false);
  portal.up = false;
  c.down();
  expect(c.trip.hurry).toBe(true);
});
