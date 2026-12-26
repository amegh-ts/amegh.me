/* what the panel's buttons do to the site, through the same doors the site uses */
import {force, query, unforce} from '@/app/forced';
import {graphics, reloadWith} from '@/app/prefs';
import {bridge, reduced, rethinkCalm, store} from '@/app/store';
import type {StopId} from '@/content/types';
import type {Quip} from '@/content/quips';
import type {IssueId} from '@/content/issues/types';
import {isLive, loadWeather, setLive} from '@/content/weather';
import {setMood} from '@/engine/sky/mood';
import {moodOf} from '@/features/weather/mood';
import {STOP_IDS} from '@/content/types';
import {devPort, type Port} from '@/engine/core/devPort';
import type {Held} from '@/engine/core/quality';
import {tell} from '@/engine/core/watch';
import {hangs} from '@/engine/core/state';
import {PERIOD} from '@/engine/flight/clock';
import {V} from '@/engine/lib/math';
import * as THREE from 'three';
import type {Preset} from './presets';
import type {Word} from './strip';
import {panel, KEY} from './state';

export const goTo = (stop: number) => bridge.goTo(Math.max(0, Math.min(STOP_IDS.length - 1, stop)));

/* the flight he was last on, kept up by the frames */
let flown: {leg: number; dir: number} | null = null;
export function noteFlight() {
  const trip = devPort()?.engine.trip;
  if (trip && trip.at === null && trip.intro === null) flown = {leg: trip.leg, dir: trip.dir};
}

/** flies the last flight again; before any flight, the one into the stop on screen */
export function replay() {
  const port = devPort();
  if (!port || reduced) return false;
  const {trip, legs} = port.engine,
    here = store.get().current,
    {leg, dir} = flown ?? {leg: Math.max(0, here - 1), dir: here ? 1 : -1},
    end = dir > 0 ? leg + 1 : leg;
  if (here !== end) goTo(end);
  Object.assign(trip, {
    intro: null,
    leg,
    dir,
    tau: dir > 0 ? 0 : legs[leg].T,
    rate: dir * PERIOD,
    at: null,
    goal: end,
    charge: 0,
    pull: 0,
    snap: true,
  });
  return true;
}

/** as a tap on the case study button does, so that closing it goes back */
export function openIssue(id: IssueId) {
  history.pushState({issue: true}, '', `#issue-${id}`);
  store.set({issue: id});
}

export const setCalm = (on: boolean) => reloadWith('calm', on);
export const setPlain = (on: boolean) => reloadWith('plain', on);

/** clears what this site has saved. The panel's own state stays, so it comes back open */
export function forgetPreferences() {
  for (const kept of [localStorage, sessionStorage])
    Object.keys(kept)
      .filter(name => name.startsWith('spidy-') && name !== KEY)
      .forEach(name => kept.removeItem(name));
  location.reload();
}

export function sayLine(line: Quip) {
  dispatchEvent(new CustomEvent('spidy-dev:say', {detail: line}));
}

export function flip() {
  const port = devPort();
  if (!port?.engine.settled() || reduced) return false;
  const {trip, places} = port.engine;
  if (hangs(places[trip.at!])) return false;
  trip.trick = 0.001;
  tell('flip');
  return true;
}

/** a web at something in the upper part of the picture, the way a tap there sends one */
export function webShot(split: boolean, random = Math.random) {
  const port: Port | null = devPort();
  if (!port) return false;
  const {engine: e} = port,
    {trip, places, scenes, webs, camera, points, view, toScreen} = e;
  if (!e.settled() || webs.busy()) return false;
  const place = places[trip.at!],
    ray = new THREE.Raycaster();
  for (let tries = 0; tries < 12 && !webs.busy(); tries++) {
    const x = view.width * (0.08 + 0.84 * random()),
      y = view.height * (0.15 + 0.35 * random());
    ray.setFromCamera(new THREE.Vector2((x / view.width) * 2 - 1, 1 - (y / view.height) * 2), camera);
    webs.shoot(
      ray.ray,
      {
        from: points.chest,
        yaw: e.stopYaw(trip.at!),
        hanging: hangs(place),
        fixed: place.stance === 'cling' ? scenes[trip.at!].target?.(ray.ray) : undefined,
        side: V(1, 0, 0)
          .applyQuaternion(camera.quaternion)
          .multiplyScalar(x < toScreen(points.chest)[0] ? -1 : 1),
        sees: p => {
          const [px, py] = toScreen(p);
          return px > 24 && px < view.width - 24 && py > 70 && py < view.height - 24;
        },
      },
      split,
    );
  }
  if (!webs.busy()) return false;
  tell('web');
  return true;
}

/** the picture as it is, laid over the city while the city changes under it, then faded away */
function freeze() {
  const port = devPort();
  if (!port) return null;
  port.step();
  const from = port.renderer.domElement,
    still = document.createElement('canvas');
  still.width = from.width;
  still.height = from.height;
  still.getContext('2d')!.drawImage(from, 0, 0);
  still.className = 'dv-still';
  from.after(still);
  return still;
}

let queue = Promise.resolve();

/* so that pressed buttons and the status strip read the forced words again once a change is made */
let turn = 0;
const watching = new Set<() => void>();
const told = () => {
  turn++;
  watching.forEach(f => f());
};
export const changes = {
  get: () => turn,
  subscribe(f: () => void) {
    watching.add(f);
    return () => void watching.delete(f);
  },
};

/**
 * Changes what is forced without loading anything again. The old picture dissolves into the new one over `seconds`;
 * `rebuild` puts the city's extras out again, for what they are made from at the start
 */
function change(write: () => void, {seconds = 1.5, rebuild = false} = {}) {
  queue = queue
    .then(async () => {
      const still = freeze();
      try {
        write();
        told();
        rethinkCalm();
        store.set({graphics: graphics()});
        const port = devPort();
        await port?.refresh(rebuild);
        const weather = await loadWeather();
        setMood(weather && moodOf(weather, new Date()), true);
        dispatchEvent(new Event('spidy-dev:world'));
        port?.step();
        port?.step();
      } finally {
        told();
        if (still) {
          const fade = still.animate([{opacity: 1}, {opacity: 0}], {duration: seconds * 1000, easing: 'ease-in-out'});
          void fade.finished.then(() => still.remove());
        }
      }
    })
    .catch(err => console.warn('The change did not take:', err));
  return queue;
}

export const apply = (words: Record<string, string | null>, how?: {seconds?: number; rebuild?: boolean}) =>
  change(() => force(words), how);
export const reset = () =>
  change(
    () => {
      devPort()?.quality.hold?.(null);
      unforce();
    },
    {rebuild: true},
  );

/** a choice of graphics, as Options makes it: whatever was held is let go */
export const chooseGraphics = (level: 'auto' | 'low' | 'high') =>
  change(
    () => {
      devPort()?.quality.hold?.(null);
      force({quality: level === 'auto' ? null : level});
    },
    {seconds: 0.5},
  );

/** holds one level or the top tier, whatever the frames say */
export const holdGraphics = (held: Held) =>
  change(
    () => {
      force({quality: null});
      /* a change of choice lets go of what is held, so the choice goes first */
      store.set({graphics: graphics()});
      devPort()?.quality.hold?.(held);
    },
    {seconds: 0.5},
  );

/** forces something about the sky. A made-up one only shows while the visitor's weather switch is on */
export function sky(changes: Record<string, string | null>, how: {seconds?: number; rebuild?: boolean} = {}) {
  if (!isLive()) setLive(true);
  return apply(changes, how);
}

/** a preset: the same words the controls force, in one change */
export const scene = (words: Preset['words']) => sky({...words}, {rebuild: !!words.festival});

/** festival, season and headlines are made into the city at the start, so its extras are put out again */
export const dress = (changes: Record<string, string | null>) => apply(changes, {seconds: 0.5, rebuild: true});

/** an hour needs a made-up sky: the one already forced, or else the one outside */
export async function setHour(hour: number) {
  const forced = new URLSearchParams(query()).get('weather'),
    weather = forced ?? (await loadWeather())?.kind ?? 'clear';
  return sky({weather, hour: String(hour)}, {seconds: 0.5});
}

/** takes one forced value off, as its mark in the status strip does */
export function release(word: Word) {
  if (word === 'graphics') return chooseGraphics('auto');
  if (word === 'clock') return panel.set({paused: false, speed: 1});
  if (word === 'overlays') return panel.set({areas: false, markers: false, box: false});
  if (word === 'weather') return apply({weather: null, hour: null});
  if (word === 'hour') return apply({hour: null}, {seconds: 0.5});
  return dress({[word]: null});
}

/** everything back to live and automatic */
export function resetAll() {
  panel.set({paused: false, speed: 1, areas: false, markers: false, box: false});
  return reset();
}

/* a villain's scene plays once each time the page loads, so seeing it again takes a fresh load */
const SCENE = 'spidy-dev-scene';

export function playScene(stop: StopId) {
  sessionStorage.setItem(SCENE, stop);
  location.reload();
}

/** after that load: goes to the stop asked for, once the city can take him there */
export function playPending() {
  const stop = sessionStorage.getItem(SCENE);
  if (!stop) return;
  const timer = window.setInterval(() => {
    const port = devPort();
    if (!port?.engine.settled()) return;
    clearInterval(timer);
    sessionStorage.removeItem(SCENE);
    goTo((STOP_IDS as readonly string[]).indexOf(stop));
  }, 200);
  return () => clearInterval(timer);
}
