import * as THREE from 'three';
import * as sound from '@/engine/audio/sound';
import type {CityExtra, Engine} from '@/engine/core/engine';
import {glow} from '@/engine/lib/canvas';
import {makeFigure} from '@/engine/lib/figure';
import {toon} from '@/engine/lib/materials';
import {arc, part, prop} from '@/engine/lib/poke';
import {box, cyl, label} from '@/engine/lib/props';
import {shaded} from '@/engine/lib/shapes';
import {GRAVITY} from '@/engine/sky/wind';

const SPEED = 13,
  WIDE = 0.6,
  TIGHT = 0.15;
/** his weave along the avenue */
export const laneX = (z: number) => 0.6 + WIDE * Math.sin(z * TIGHT);
/** which way he points and how far he leans, going toward -z: into the turn, as far as speed and curve ask */
export function ride(z: number, speed: number) {
  const across = -speed * WIDE * TIGHT * Math.cos(z * TIGHT),
    pull = -speed * speed * WIDE * TIGHT * TIGHT * Math.sin(z * TIGHT);
  return {heading: Math.atan2(across, -speed), lean: Math.atan(pull / GRAVITY)};
}

/** a rider in a red cap, a stack of boxes, twenty-one blocks, eight minutes. He keeps a few cars behind the hero */
export function makePizza({scene, trip, motion, pokes, camera}: Engine): CityExtra {
  const g = new THREE.Group();
  g.scale.setScalar(1.7);
  scene.add(g);
  const scooter = prop(g),
    {body} = scooter;
  const red = 0xd81f30;
  box(0.32, 0.16, 1.3, red, 0, 0.42, 0, body, 1);
  box(0.36, 0.55, 0.14, red, 0, 0.72, 0.62, body, 1).rotation.x = -0.25;
  box(0.62, 0.05, 0.05, 0x1b1820, 0, 1.06, 0.56, body, 0.8);
  box(0.34, 0.2, 0.62, 0x1b1820, 0, 0.62, -0.25, body, 0.8);
  for (const z of [-0.6, 0.7]) cyl(0.26, 0.26, 0.12, 0x17141f, 0, 0.26, z, body, 14).rotation.z = Math.PI / 2;
  [0, 1, 2].forEach(i => box(0.62, 0.12, 0.62, i % 2 ? 0xe8d2a8 : 0xfff5e1, 0, 0.84 + i * 0.13, -0.78, body, 0.8));
  const sign = label('PIZZA TIME', 0.95, '#fff5e1', '#c4142a');
  sign.position.set(0, 1.42, -0.78);
  /* read from behind, the way visitors follow him */
  sign.rotation.y = Math.PI;
  body.add(sign);
  const man = makeFigure(body, {
    skin: toon(0xc98d63),
    body: toon(0x3f7fd0),
    arms: toon(0x3f7fd0),
    legs: toon(0x2b2440),
  });
  man.root.position.set(0, 0.86, -0.18);
  man.chest.rotation.x = 0.22;
  for (const leg of [man.legL, man.legR]) {
    leg.upper.rotation.x = -1.35;
    leg.lower.rotation.x = 1.25;
  }
  for (const arm of [man.armL, man.armR]) {
    arm.upper.rotation.x = -1.05;
    arm.lower.rotation.x = -0.35;
  }
  const helmet = cyl(0.15, 0.16, 0.13, red, 0, 0.12, 0, man.head, 14);
  helmet.scale.z = 1.1;
  glow(0xfff0c0, 1.6, 0.7, body, 0, 0.8, 0.95);
  /* indicators at the tail, and the headlight's flash */
  const blink = [-0.42, 0.42].map(x => glow(0xff9a1a, 0.9, 0, body, x, 0.7, -1.15)),
    beam = glow(0xfff6d0, 1.4, 0, body, 0, 0.8, 1.05);
  shaded(g);
  pokes.add({
    id: 'pizza',
    spot(out) {
      out.copy(g.position);
      out.y += 1.5;
      return camera.position.distanceTo(out) < 130;
    },
    r: 1.9,
    light: scooter.light,
    moves: [
      {
        /* rings, with the indicators going */
        time: 1.5,
        sound: sound.bell,
        step(k) {
          const on = k < 1 && Math.floor(k * 6) % 2 === 0 ? 1 : 0;
          blink.forEach(b => (b.material.opacity = on));
        },
      },
      {
        /* two flashes of the headlight */
        time: 0.9,
        sound: sound.bell,
        step(k) {
          beam.material.opacity = arc(part(k, 0.05, 0.35)) + arc(part(k, 0.5, 0.8));
        },
      },
    ],
  });
  g.name = 'pizza';
  g.rotation.order = 'YXZ';
  const spot = new THREE.Vector3();
  /** whether any of him at `z` would be in the picture */
  const inView = (z: number) => {
    spot.set(laneX(z), 1.6, z);
    if (camera.position.distanceTo(spot) > 330) return false;
    spot.applyMatrix4(camera.matrixWorldInverse);
    if (spot.z > 2) return false;
    spot.applyMatrix4(camera.projectionMatrix);
    return Math.abs(spot.x) < 1.15 && Math.abs(spot.y) < 1.15;
  };
  /* where he may turn up again, counted from the camera: behind it first, far down the avenue last */
  const BACK = [8, 18, 32, 50, 75, 100, -230];
  let z = 60,
    placed = false;
  return {
    update() {
      /* he heads down the avenue and turns up again in front of the visitor, but never before their eyes */
      z -= trip.dt * SPEED;
      const lost = !placed || z < motion.center.z - 210 || z > motion.center.z + 130;
      if (lost && (!placed || !inView(z))) {
        const back = BACK.find(b => !inView(camera.position.z + b));
        if (back !== undefined) {
          z = camera.position.z + back;
          placed = true;
        }
      }
      const {heading, lean} = ride(z, SPEED);
      g.position.set(laneX(z), 0.5 + 0.03 * Math.sin(trip.time * 23), z);
      g.rotation.set(0, heading, lean);
    },
  };
}
