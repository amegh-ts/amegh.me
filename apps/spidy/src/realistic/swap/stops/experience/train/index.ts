/* an elevated train crosses the avenue in the rain, one carriage for every job: painted steel with lit rooms, on a
   riveted girder line. Places, moves and what can be touched are those of the original */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {origin} from '@/content/experience';
import {makeDelta} from '@/engine/core/show';
import type {StopScene, ToScreen} from '@/engine/core/types';
import {canvasTex, glow} from '@/engine/lib/canvas';
import {flat, toon} from '../../../engine/lib/materials';
import {V} from '@/engine/lib/math';
import {makeRandom} from '@/engine/lib/random';
import {mesh, shaded} from '@/engine/lib/shapes';
import {darkness} from '@/engine/sky/day';
import {job} from '@/stops/experience/choice';
import {arrive, roll, type Train} from '@/stops/experience/train/drive';

/* in the cross street behind his roof, in street axes */
const Z = -642,
  /** low enough that he flies well over it on his way home */ DECK = 9,
  LONG = 15,
  GAP = 0.7,
  SPEED = 9,
  /** seconds from one train to the next */ EVERY = 15,
  /** carriages with a story: every job, not the side quests */ JOBS = 4;

/** one part of a merged shape, painted in its corners */
function piece(geo: THREE.BufferGeometry, color: number, x: number, y: number, z = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.translate(x, y, z);
  const n = g.attributes.position.count,
    c = new THREE.Color(color),
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);

/** seven rooms side by side, and after them the plain warm light of a doorway */
function rooms() {
  return canvasTex(1024, 128, (g, w, h) => {
    const rnd = makeRandom(64),
      cell = w / 8;
    for (let i = 0; i < 8; i++) {
      const x = i * cell,
        wall = g.createLinearGradient(0, 0, 0, h);
      wall.addColorStop(0, '#fff3cc');
      wall.addColorStop(0.45, '#f4c877');
      wall.addColorStop(1, '#8a5630');
      g.fillStyle = wall;
      g.fillRect(x, 0, cell, h);
      if (i === 7) continue;
      g.fillStyle = 'rgba(70,45,30,.5)';
      g.fillRect(x, h * 0.2, cell, 3);
      for (let k = 0; k < 2; k++) {
        if (rnd(0, 1) > 0.62) continue;
        const px = x + 30 + k * 62 + rnd(-8, 8);
        g.fillStyle = `rgba(48,26,34,${rnd(0.6, 0.85)})`;
        g.beginPath();
        g.arc(px, h * 0.52, 15, 0, 7);
        g.fill();
        g.beginPath();
        g.ellipse(px, h, 28, h * 0.36, 0, 0, 7);
        g.fill();
      }
      /* the pole, and what the pane gives back */
      g.fillStyle = 'rgba(255,250,235,.55)';
      g.fillRect(x + cell * rnd(0.3, 0.7), 0, 3, h);
      g.fillStyle = 'rgba(200,220,255,.16)';
      g.beginPath();
      g.moveTo(x + cell * 0.45, 0);
      g.lineTo(x + cell * 0.7, 0);
      g.lineTo(x + cell * 0.3, h);
      g.lineTo(x + cell * 0.05, h);
      g.fill();
    }
  });
}
/** a plane that shows one of those cells */
function pane(cell: number, w: number, h: number, x: number, y: number, z: number) {
  const g = new THREE.PlaneGeometry(w, h),
    uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, (cell + 0.02 + uv.getX(i) * 0.96) / 8);
  g.translate(x, y, z);
  return g;
}

/** the employer's name, painted on an enamel plate */
function plate(name: string) {
  const tex = canvasTex(1024, 110, (g, w, h) => {
    const rnd = makeRandom(name.length * 7);
    g.fillStyle = '#ece8dc';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#8c1420';
    g.fillRect(0, 0, w, 9);
    g.fillRect(0, h - 9, w, 9);
    g.fillStyle = '#a3111f';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${h * 0.82}px Bangers, Impact, sans-serif`;
    g.fillText(name.toUpperCase(), w / 2, h * 0.55, w * 0.9);
    for (let i = 0; i < 40; i++) {
      g.fillStyle = 'rgba(100,70,45,.12)';
      g.fillRect(rnd(0, w), rnd(0, h * 0.4), rnd(2, 5), rnd(10, 60));
    }
  });
  return mesh(new THREE.PlaneGeometry(10.8, 1.16), flat(0xffffff, {map: tex}), 0, 0, 0);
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

/** the line: two plate girders with stiffeners and rivets on braced steel legs, sleepers and two rails on top */
function track() {
  const parts: THREE.BufferGeometry[] = [],
    iron = 0x46524c,
    deep = 0x333b38,
    rust = 0x5a3f30,
    stud = box(0.09, 0.09, 0.05);
  for (const z of [-1.5, 1.5]) {
    parts.push(
      piece(box(60, 1.1, 0.16), iron, 0, DECK - 0.6, z),
      piece(box(60, 0.11, 0.46), iron, 0, DECK - 0.08, z),
      piece(box(60, 0.11, 0.46), deep, 0, DECK - 1.13, z),
    );
    for (let x = -30; x <= 30; x += 2) parts.push(piece(box(0.12, 0.98, 0.34), iron, x, DECK - 0.6, z));
  }
  for (let x = -29.75; x < 30; x += 0.5)
    for (const y of [DECK - 0.24, DECK - 0.96]) parts.push(piece(stud, 0x7d8a82, x, y, 1.59));
  for (let x = -29.6; x < 30; x += 1.2) parts.push(piece(box(0.34, 0.1, 3.3), 0x3a2b22, x, DECK + 0.02));
  for (const z of [-0.8, 0.8])
    parts.push(
      piece(box(60, 0.06, 0.16), rust, 0, DECK + 0.08, z),
      piece(box(60, 0.08, 0.05), 0x6a5648, 0, DECK + 0.13, z),
      piece(box(60, 0.035, 0.09), 0xb9bdc0, 0, DECK + 0.185, z),
    );
  for (const x of [-12, 12]) {
    for (const z of [-1.4, 1.4]) {
      parts.push(
        piece(new THREE.CylinderGeometry(0.3, 0.38, DECK - 1, 16), iron, x, DECK / 2 - 0.5, z),
        piece(new THREE.CylinderGeometry(0.55, 0.6, 0.3, 16), deep, x, 0.15, z),
        piece(box(0.8, 0.18, 0.8), deep, x, DECK - 1.1, z),
      );
    }
    parts.push(piece(box(0.4, 0.5, 3.6), iron, x, DECK - 3, 0));
    for (const s of [-1, 1]) parts.push(piece(box(0.12, 0.12, 3.5).rotateX(s * 0.62), deep, x, DECK - 4.3, 0));
  }
  return mergeGeometries(parts);
}

export function train(scene: THREE.Scene): StopScene {
  const root = new THREE.Group();
  root.position.set(0, 0, Z);
  root.visible = false;
  root.userData.far = true;
  scene.add(root);
  const ironwork = toon(0xffffff, {vertexColors: true, surface: 'paint', metalness: 0.55, roughness: 0.55});
  mesh(track(), ironwork, 0, 0, 0, root);
  const cars = new THREE.Group();
  cars.name = 'train';
  /* where it waits to come in */
  cars.position.x = -26;
  root.add(cars);

  /* the body of a carriage, the same for all */
  const skin = 0xaeb4bd,
    trim = 0x8c1420,
    rubber = 0x17181d,
    stud = box(0.09, 0.09, 0.04),
    body3 = [
      piece(new RoundedBoxGeometry(LONG, 4, 2.7, 3, 0.45), skin, 0, DECK + 2.6),
      piece(new RoundedBoxGeometry(LONG - 0.5, 0.42, 2.2, 2, 0.19), 0x686e7c, 0, DECK + 4.7),
      piece(box(LONG - 0.8, 0.22, 2.74), trim, 0, DECK + 2.66),
      piece(box(LONG - 0.8, 0.09, 2.74), trim, 0, DECK + 0.98),
    ];
  for (let x = -4.5; x <= 4.5; x += 3)
    body3.push(piece(new RoundedBoxGeometry(1.7, 0.2, 1.3, 1, 0.08), 0x50545e, x, DECK + 4.98));
  for (const s of [-1, 1]) body3.push(piece(box(0.3, 3.3, 1.9), rubber, s * (LONG / 2 + 0.1), DECK + 2.4));
  for (let i = 0; i < 7; i++) {
    const x = -4.8 + i * 1.6;
    body3.push(piece(new RoundedBoxGeometry(1.44, 1.24, 0.06, 1, 0.025), rubber, x, DECK + 3.45, 1.345));
  }
  for (let x = -5.4; x <= 5.45; x += 0.45)
    for (const y of [DECK + 1.16, DECK + 2.48]) body3.push(piece(stud, 0x80868f, x, y, 1.365));
  for (const end of [-1, 1]) body3.push(piece(box(1.62, 3.02, 0.05), rubber, end * 6.5, DECK + 2.2, 1.37));
  const shellShape = mergeGeometries(body3);

  /* two bogies with their wheels */
  const under: THREE.BufferGeometry[] = [],
    wheel = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 20).rotateX(Math.PI / 2),
    hub = new THREE.CylinderGeometry(0.11, 0.11, 0.2, 12).rotateX(Math.PI / 2);
  for (const x of [-5, 5]) {
    under.push(piece(box(2.6, 0.3, 1.9), 0x1d1c22, x, DECK + 0.62));
    for (const z of [-0.8, 0.8])
      for (const dx of [-0.75, 0.75])
        under.push(piece(wheel, 0x55575e, x + dx, DECK + 0.51, z), piece(hub, 0x8a8d94, x + dx, DECK + 0.51, z * 1.08));
    for (const z of [-1, 1]) under.push(piece(box(2.3, 0.14, 0.1), 0x2e2d34, x, DECK + 0.55, z));
  }
  under.push(piece(box(5, 0.28, 1.6), 0x232229, 0, DECK + 0.48));
  const bogies = mergeGeometries(under);

  const view = rooms(),
    windows = mergeGeometries([
      ...Array.from({length: 7}, (_, i) => pane(i, 1.3, 1.1, -4.8 + i * 1.6, DECK + 3.45, 1.381)),
      ...[-1, 1].map(end => pane(7, 1.36, 2.78, end * 6.5, DECK + 2.2, 1.4)),
    ]),
    door = piece(new RoundedBoxGeometry(0.66, 2.76, 0.05, 1, 0.02), 0x8c1420, 0, 0),
    doorway = pane(3, 0.44, 0.9, 0, 0, 0);

  const carriages = origin.map(({place, when}, i) => {
    const car = new THREE.Group(),
      body = new THREE.Group();
    car.position.x = -i * (LONG + GAP);
    cars.add(car);
    car.add(body);
    const coat = toon(0xffffff, {vertexColors: true, surface: 'paint', metalness: 0.6, roughness: 0.36});
    mesh(shellShape, coat, 0, 0, 0, body);
    const lit = flat(0xffffff, {map: view});
    mesh(windows, lit, 0, 0, 0, body);
    const name = plate(place);
    name.position.set(0, DECK + 1.82, 1.372);
    body.add(name);
    mesh(bogies, ironwork, 0, 0, 0, car);
    /* a pair of doors at each end, with the lit inside behind them */
    const leaves: [THREE.Mesh, number, number][] = [];
    for (const end of [-1, 1]) {
      const x = end * 6.5;
      for (const half of [-1, 1]) {
        const leaf = mesh(door, coat, x + half * 0.335, DECK + 2.2, 1.44, body);
        mesh(doorway, lit, 0, 0.55, 0.028, leaf);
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
      coat,
      lit,
      name: name.material as THREE.MeshBasicMaterial,
      /** 0 to 1: brightened under the pointer, pulled forward when chosen, turned down beside the chosen one */
      up: 0,
      out: 0,
      dim: 0,
    };
  });
  const lampLight = glow(0xfff0c0, 7, 0.9, cars, LONG / 2 + 0.5, DECK + 1.8, 1.2);
  mesh(new THREE.SphereGeometry(0.34, 20, 14), flat(0xfff4d8), LONG / 2 + 0.05, DECK + 1.8, 0.9, cars);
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
      const dark = darkness();
      lampLight.material.opacity = 0.2 + 0.7 * dark;
      carriages.forEach((c, i) => {
        c.up += ((pointed === i && chosen !== i ? 1 : 0) - c.up) * ease;
        c.out += ((chosen === i ? 1 : 0) - c.out) * ease;
        c.dim += ((chosen !== null && chosen !== i ? 1 : 0) - c.dim) * ease;
        c.body.position.set(0, c.out * 0.5, c.out * 1.8);
        const k = 1 - 0.55 * c.dim + 0.22 * c.up + 0.12 * c.out;
        c.coat.color.setScalar(k);
        c.name.color.setScalar(k * (0.9 - 0.12 * dark));
        /* grey glass by day, the lit rooms after dark */
        c.lit.color.setRGB(0.3 + 0.95 * dark, 0.36 + 0.82 * dark, 0.46 + 0.6 * dark).multiplyScalar(k);
        c.spill.material.opacity = 0.35 * c.up + 0.6 * c.out;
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
