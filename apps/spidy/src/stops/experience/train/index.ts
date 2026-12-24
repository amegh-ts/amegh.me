/* an elevated train crosses the avenue in the rain, one carriage for every job */
import * as THREE from 'three';
import {origin} from '@/content/experience';
import {makeDelta} from '@/engine/core/show';
import type {StopScene} from '@/engine/core/types';
import {canvasTex, glow} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {box, cyl} from '@/engine/lib/props';
import {mesh, shaded} from '@/engine/lib/shapes';

/* in the cross street behind his roof, in street axes */
const Z = -642,
  /** low enough that he flies well over it on his way home */ DECK = 9,
  LONG = 15,
  GAP = 0.7,
  SPEED = 9,
  /** seconds from one train to the next */ EVERY = 15;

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

export function train(scene: THREE.Scene): StopScene {
  const root = new THREE.Group();
  root.position.set(0, 0, Z);
  root.visible = false;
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
  root.add(cars);
  origin.forEach(({place}, i) => {
    const car = new THREE.Group();
    car.position.x = -i * (LONG + GAP);
    cars.add(car);
    box(LONG, 4, 2.7, 0xb6bac8, 0, DECK + 2.6, 0, car, 1.4);
    box(LONG - 0.5, 0.4, 2.2, 0x6a7088, 0, DECK + 4.7, 0, car, 1);
    const tex = canvasTex(1024, 280, (g, w, h) => side(place, w, h, g));
    mesh(new THREE.PlaneGeometry(LONG - 0.3, 3.9), flat(0xffffff, {map: tex}), 0, DECK + 2.6, 1.37, car);
    for (const x of [-5, 5]) box(2.6, 0.7, 2.3, 0x1b1820, x, DECK + 0.45, 0, car, 1);
  });
  glow(0xfff0c0, 9, 0.9, cars, LONG / 2 + 0.5, DECK + 1.8, 1.2);
  mesh(new THREE.SphereGeometry(0.4, 12, 8), toon(0xffffff, {emissive: 0xffffff}), LONG / 2, DECK + 1.8, 0.9, cars);
  shaded(root);

  const whole = origin.length * (LONG + GAP),
    delta = makeDelta();
  let clock = 0;
  return {
    always(away, time) {
      root.visible = away < 0.97;
      if (!root.visible) {
        clock = 0;
        return;
      }
      const dt = delta(time);
      if (away < 0.25) clock = (clock + dt) % (EVERY + (whole + 60) / SPEED);
      /* standing still for visitors who want no motion */
      const x = time === 0 ? LONG * 1.4 : -26 + clock * SPEED;
      cars.position.set(x, 0.03 * Math.sin(time * 17), 0);
      cars.visible = x < whole + 34;
    },
  };
}
