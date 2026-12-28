/* an elevated train crosses the avenue in the rain, one carriage for every job */
import * as THREE from 'three';
import {origin} from '@/content/experience';
import {makeDelta} from '@/engine/core/show';
import type {StopScene, ToScreen} from '@/engine/core/types';
import {canvasTex, glow} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {box, cyl} from '@/engine/lib/props';
import {V} from '@/engine/lib/math';
import {mesh, shaded} from '@/engine/lib/shapes';
import {job} from '../choice';
import {arrive, roll, type Train} from './drive';

/* in the cross street behind his roof, in street axes */
const Z = -642,
  /** low enough that he flies well over it on his way home */ DECK = 9,
  LONG = 15,
  GAP = 0.7,
  SPEED = 9,
  /** seconds from one train to the next */ EVERY = 15,
  /** carriages with a story: every job, not the side quests */ JOBS = 4;

function side(name: string, w: number, h: number, g: CanvasRenderingContext2D) {
  g.fillStyle = '#c9ccd8';
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#8c1420';
  g.fillRect(0, h * 0.62, w, h * 0.1);
  g.fillStyle = '#ffe2a0';
  g.strokeStyle = '#0d0b1a';
  g.lineWidth = 8;
  for (let i = 0; i < 7; i++) {
    const x = 26 + i * ((w - 40) / 7);
    g.fillRect(x, 26, 104, h * 0.3);
    g.strokeRect(x, 26, 104, h * 0.3);
    /* passengers */
    g.fillStyle = 'rgba(40,20,40,.75)';
    if ((i * 5 + name.length) % 3) {
      g.beginPath();
      g.arc(x + 40, 26 + h * 0.17, 17, 0, 7);
      g.fill();
      g.fillRect(x + 18, 26 + h * 0.23, 44, h * 0.07);
    }
    g.fillStyle = '#ffe2a0';
  }
  g.fillStyle = '#fff5e1';
  g.fillRect(w * 0.12, h * 0.44, w * 0.76, h * 0.44);
  g.strokeRect(w * 0.12, h * 0.44, w * 0.76, h * 0.44);
  g.fillStyle = '#c81628';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `${h * 0.4}px Bangers, Impact, sans-serif`;
  g.fillText(name.toUpperCase(), w / 2, h * 0.675, w * 0.7);
}

/** the dates, on a yellow caption over the chosen carriage */
function sign(text: string) {
  const tex = canvasTex(1024, 190, (g, w, h) => {
    g.fillStyle = '#ffd23e';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#0d0b1a';
    g.lineWidth = 22;
    g.strokeRect(0, 0, w, h);
    g.fillStyle = '#0d0b1a';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${h * 0.66}px Bangers, Impact, sans-serif`;
    g.fillText(text.toUpperCase(), w / 2, h * 0.55, w * 0.92);
  });
  return mesh(new THREE.PlaneGeometry(7.6, 1.41), flat(0xffffff, {map: tex}), 0, 0, 0);
}

export function train(scene: THREE.Scene): StopScene {
  const root = new THREE.Group();
  root.position.set(0, 0, Z);
  root.visible = false;
  root.userData.far = true;
  scene.add(root);
  /* the line: two girders on steel legs */
  const steel = 0x3f4a63;
  for (const z of [-1.5, 1.5]) box(60, 1.1, 0.35, steel, 0, DECK - 0.6, z, root, 1);
  box(60, 0.25, 3.6, 0x2b2f42, 0, DECK, 0, root, 1);
  for (const x of [-12, 12]) {
    for (const z of [-1.4, 1.4]) cyl(0.3, 0.38, DECK, steel, x, DECK / 2, z, root, 10);
    box(0.4, 0.5, 3.6, steel, x, DECK - 3, 0, root, 1);
  }
  const cars = new THREE.Group();
  cars.name = 'train';
  /* where it waits to come in */
  cars.position.x = -26;
  root.add(cars);
  const carriages = origin.map(({place, when}, i) => {
    const car = new THREE.Group(),
      body = new THREE.Group();
    car.position.x = -i * (LONG + GAP);
    cars.add(car);
    car.add(body);
    const shell = box(LONG, 4, 2.7, 0xb6bac8, 0, DECK + 2.6, 0, body, 1.4),
      top = box(LONG - 0.5, 0.4, 2.2, 0x6a7088, 0, DECK + 4.7, 0, body, 1);
    const tex = canvasTex(1024, 280, (g, w, h) => side(place, w, h, g));
    const face = mesh(new THREE.PlaneGeometry(LONG - 0.3, 3.9), flat(0xffffff, {map: tex}), 0, DECK + 2.6, 1.37, body);
    for (const x of [-5, 5]) box(2.6, 0.7, 2.3, 0x1b1820, x, DECK + 0.45, 0, car, 1);
    /* a pair of doors at each end, with the lit inside behind them */
    const leaves: [THREE.Mesh, number, number][] = [];
    for (const end of [-1, 1]) {
      const x = end * 6.5;
      mesh(new THREE.PlaneGeometry(1.5, 2.9), flat(0x0d0b1a), x, DECK + 2.2, 1.4, body);
      mesh(new THREE.PlaneGeometry(1.34, 2.76), flat(0xffd878), x, DECK + 2.2, 1.41, body);
      for (const half of [-1, 1]) {
        const leaf = mesh(
          new THREE.PlaneGeometry(0.67, 2.76),
          flat(0x8c1420),
          x + half * 0.335,
          DECK + 2.2,
          1.43,
          body,
        );
        mesh(new THREE.PlaneGeometry(0.44, 0.9), flat(0xffe2a0), 0, 0.55, 0.01, leaf);
        leaves.push([leaf, leaf.position.x, half]);
      }
    }
    /* light spilling round it while it is pointed at or chosen */
    const spill = glow(0xffd23e, 1, 0, body, 0, DECK + 2.4, -1.6);
    spill.scale.set(LONG * 1.5, 11, 1);
    const caption = sign(when);
    caption.position.set(0, DECK + 6.4, 1.2);
    caption.rotation.z = -0.025;
    caption.visible = false;
    body.add(caption);
    return {
      car,
      body,
      leaves,
      spill,
      caption,
      paint: [shell, top, face].map(m => {
        const material = m.material as THREE.MeshBasicMaterial;
        return {material, base: material.color.clone()};
      }),
      /** 0 to 1: brightened under the pointer, pulled forward when chosen, turned down beside the chosen one */
      lit: 0,
      out: 0,
      dim: 0,
    };
  });
  glow(0xfff0c0, 9, 0.9, cars, LONG / 2 + 0.5, DECK + 1.8, 1.2);
  mesh(new THREE.SphereGeometry(0.4, 12, 8), toon(0xffffff, {emissive: 0xffffff}), LONG / 2, DECK + 1.8, 0.9, cars);
  shaded(root);

  /* the camera that draws the line, to know where on the screen a carriage should stop */
  let camera: THREE.Camera | null = null;
  const watcher = mesh(new THREE.PlaneGeometry(0.01, 0.01), flat(0x2b2f42), 0, DECK, 0, root);
  watcher.frustumCulled = false;
  watcher.onBeforeRender = (_r, _s, seen) => (camera = seen);

  const spot = V();
  /** the place along the line that shows in the clear part of the screen: between card and hero, or left of him */
  function stopAt() {
    if (!camera) return 0;
    const card = document.querySelector('#experience .copy')?.getBoundingClientRect(),
      wide = innerWidth > 820 && !!card,
      /* the buildings on the right leave a narrow view, so its name stands just clear of the card */
      want = wide ? card.right + innerWidth * 0.07 : innerWidth * 0.2,
      at = (x: number) => ((spot.set(x, DECK + 2.6, Z + 2.6).project(camera!).x + 1) / 2) * innerWidth,
      a = at(-10),
      b = at(10);
    return Math.max(-45, Math.min(45, -10 + (20 * (want - a)) / (b - a || 1)));
  }

  const whole = origin.length * (LONG + GAP),
    delta = makeDelta();
  const train: Train = {x: -26, v: SPEED},
    /* from one entrance to the next */ round = EVERY * SPEED + whole + 60;
  let held = false,
    seen = 0;
  return {
    always(away, time) {
      root.visible = away < 0.97;
      if (!root.visible) {
        cars.position.x = train.x = -26;
        train.v = SPEED;
        cars.visible = true;
        return;
      }
      const dt = Math.min(0.1, delta(time)),
        calm = time === 0,
        {chosen, pointed} = job.get(),
        /* calm frames all say time 0, so they count their own */
        ease = calm ? 0.2 : 1 - Math.exp(-dt * 8);
      if (chosen !== null) {
        const goal = stopAt() + chosen * (LONG + GAP);
        /* a train that has gone by comes in again from the left */
        if (!held && !cars.visible) {
          train.x = -26;
          train.v = SPEED;
        }
        if (calm) {
          train.x = goal;
          train.v = 0;
        } else arrive(train, goal, dt);
        held = true;
      } else if (calm) {
        /* standing still for visitors who want no motion */
        train.x = LONG * 1.4;
        train.v = 0;
      } else {
        held = false;
        /* it brakes for a pointer on it, so a moving carriage can be clicked, and pulls away when let go */
        roll(train, away < 0.25 && pointed === null ? SPEED : 0, dt);
        if (train.x > -26 + round) train.x -= round;
      }
      const x = train.x;
      cars.position.set(
        x,
        chosen === null ? 0.03 * Math.sin(time * 17) * Math.min(1, Math.abs(train.v) / SPEED) : 0,
        0,
      );
      cars.visible = held || x < whole + 34;
      seen = away;
      carriages.forEach((c, i) => {
        c.lit += ((pointed === i && chosen !== i ? 1 : 0) - c.lit) * ease;
        c.out += ((chosen === i ? 1 : 0) - c.out) * ease;
        c.dim += ((chosen !== null && chosen !== i ? 1 : 0) - c.dim) * ease;
        c.body.position.set(0, c.out * 0.5, c.out * 1.8);
        for (const {material, base} of c.paint)
          material.color.copy(base).multiplyScalar(1 - 0.55 * c.dim + 0.22 * c.lit + 0.12 * c.out);
        c.spill.material.opacity = 0.35 * c.lit + 0.6 * c.out;
        /* the doors wait until it has stopped */
        for (const [leaf, home, way] of c.leaves)
          leaf.position.x =
            home + way * 0.62 * Math.max(0, Math.min(1, (c.out - 0.55) / 0.45)) * Math.max(0, 1 - Math.abs(train.v));
        c.caption.visible = c.out > 0.05;
        c.caption.scale.setScalar(0.4 + 0.6 * c.out);
      });
    },
    pick(px: number, py: number, toScreen: ToScreen) {
      if (!root.visible || !cars.visible || seen > 0.3) return null;
      for (let i = 0; i < JOBS; i++) {
        const corner = (cx: number, cy: number) => toScreen(carriages[i].body.localToWorld(spot.set(cx, cy, 1.4))),
          [l, t] = corner(-LONG / 2, DECK + 4.9),
          [r, b] = corner(LONG / 2, DECK + 0.3);
        /* a finger is not a fine pointer: a little room above and below */
        if (px > l && px < r && py > Math.min(t, b) - 10 && py < Math.max(t, b) + 10) return i;
      }
      return null;
    },
  };
}
