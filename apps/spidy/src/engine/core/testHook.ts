/* development only: open the page with #test in the address, jump to any moment, then step the clock by hand */
import type * as THREE from 'three';
import {PERIOD} from '@/engine/flight/clock';
import type {Engine} from './engine';
import {endIntro, startIntro} from './intro';

interface Controls {
  frame(now: number, forced?: number): void;
  start(): void;
  stop(): void;
  renderer: THREE.WebGLRenderer;
  quality: {readonly level: number; readonly extras: boolean; readonly mode: string};
}

export function installTestHook(engine: Engine, {frame, start, stop, renderer, quality}: Controls) {
  const {trip, motion, legs, hero, points, camera, webs, post, scene, toScreen} = engine,
    next = (seconds = 1 / 60) => frame(performance.now(), seconds);
  const hook = {
    start,
    stop,
    quality: () => ({level: quality.level, extras: quality.extras, mode: quality.mode}),
    hero,
    camera,
    pokes: engine.pokes,
    legs,
    /** into a flight: `part` 0 to 1 of the way, `dir` -1 flies back */
    leg(i: number, part = 0, dir = 1) {
      endIntro(engine);
      Object.assign(trip, {
        leg: i,
        dir,
        tau: legs[i].T * (dir > 0 ? part : 1 - part),
        rate: dir * PERIOD,
        at: null,
        goal: dir > 0 ? i + 1 : i,
        snap: true,
      });
      next();
    },
    /** at a stop, long after he arrived */
    at(i: number) {
      endIntro(engine);
      Object.assign(trip, {at: i, goal: i, since: 9, charge: 0, snap: true});
      next();
    },
    intro() {
      startIntro(engine);
      trip.wipe = 1;
      next();
    },
    /** `seconds`: of one frame, shorter for slow motion */
    step(n = 1, seconds = 1 / 60) {
      for (let i = 0; i < n; i++) next(seconds);
    },
    trick: () => (trip.trick = 0.001),
    /** starts one of his little acts */ act: engine.idle.play,
    web: () => webs.head(),
    hands: () => [toScreen(points.handL), toScreen(points.handR)],
    head: () => toScreen(points.head),
    body: () => toScreen(motion.center),
    cam: () => camera.position.toArray(),
    /** draws one picture through a camera of your own choice */
    shot(place: (camera: THREE.PerspectiveCamera) => void) {
      place(camera);
      camera.updateProjectionMatrix();
      camera.updateMatrixWorld();
      post.draw(scene, camera);
    },
    info: () => ({
      ...motion.center,
      at: trip.at,
      act: engine.idle.name,
      leg: trip.leg,
      tau: trip.tau,
      goal: trip.goal,
      intro: trip.intro,
      aim: motion.aim,
      aligned: motion.aligned,
      T: legs[trip.leg].T,
      calls: renderer.info.render.calls,
    }),
  };
  (window as unknown as {__test: typeof hook}).__test = hook;
}
