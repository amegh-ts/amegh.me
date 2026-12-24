/* the things he holds while he waits. They sit in his hand or fly between his hands, and are hidden otherwise */
import * as THREE from 'three';
import type {Engine} from '@/engine/core/engine';
import {canvasTex, glow} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {smoothstep as ss, V} from '@/engine/lib/math';
import {im, mesh, shaded} from '@/engine/lib/shapes';
import type {Act, PropName} from './act';
import {BALL} from './standing';

function phone() {
  const g = new THREE.Group(),
    screen = canvasTex(64, 128, (c, w, h) => {
      c.fillStyle = '#fff5e1';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#e0202c';
      c.fillRect(0, 0, w, 20);
      ['#9fd8ff', '#ffd48a', '#d9d2c4'].forEach((color, i) => {
        c.fillStyle = color;
        c.fillRect(7, 28 + i * 33, w - 14, 26);
      });
    });
  im(new THREE.BoxGeometry(0.088, 0.17, 0.012), toon(0x15121c), 0, 0, 0, g, 0.5);
  mesh(new THREE.PlaneGeometry(0.078, 0.156), flat(0xffffff, {map: screen}), 0, 0, 0.0075, g);
  mesh(new THREE.CircleGeometry(0.011, 10), flat(0xffffff), 0.024, 0.06, -0.0075, g).rotation.y = Math.PI;
  return g;
}

function ball() {
  const skin = canvasTex(128, 64, (c, w, h) => {
    c.fillStyle = '#ffffff';
    c.fillRect(0, 0, w, h);
    c.strokeStyle = '#a9b4cc';
    c.lineWidth = 1.6;
    for (let i = 0; i < 16; i++) {
      c.beginPath();
      c.moveTo((i * 37) % w, 0);
      c.quadraticCurveTo((i * 53 + 20) % w, h / 2, (i * 29 + 60) % w, h);
      c.stroke();
    }
  });
  const g = new THREE.Group();
  im(new THREE.SphereGeometry(0.12, 18, 14), toon(0xffffff, {map: skin}), 0, 0, 0, g, 0.7);
  return g;
}

export function makeProps({scene, hero, points}: Engine) {
  const things: Record<PropName, THREE.Group> = {phone: phone(), ball: ball()},
    flash = glow(0xffffff, 1.6, 0, scene),
    from = V(),
    to = V(),
    size = hero.root.scale.x;
  for (const o of Object.values(things)) {
    o.visible = false;
    shaded(o);
  }
  scene.add(...Object.values(things));

  /** the ball goes over in an arc on every beat; the last throw sends it off the roof */
  function fly(t: number) {
    const o = things.ball,
      q = (t - BALL.throws) / BALL.beat,
      k = Math.floor(q),
      f = q - k;
    from.copy(points.palmR);
    to.copy(points.palmL);
    if (q < 0) o.position.lerpVectors(from, to, 0.5);
    else if (k >= BALL.count) {
      o.position.copy(from);
      const out = (t - BALL.throws - BALL.count * BALL.beat) / 0.6;
      o.position.y += 2.6 * out;
      o.position.z -= 6 * out;
    } else {
      if (k % 2) o.position.lerpVectors(to, from, ss(0.1, 0.95, f));
      else o.position.lerpVectors(from, to, ss(0.1, 0.95, f));
      o.position.y += 0.12 * size + 7.4 * Math.max(0, f - 0.1) * Math.max(0, 0.95 - f);
    }
    o.rotation.set(t * 5, t * 3, 0);
    return q < 0 ? ss(0.3, 1.6, t) : 1;
  }

  return {
    /** `w`: how far he is into it, so a thing never hangs in the air when he is called away */
    draw(act: Act | null, t: number, w: number) {
      const prop = act?.prop;
      flash.material.opacity = 0;
      for (const [name, o] of Object.entries(things))
        o.visible = name === prop?.name && t > prop.from && t < prop.to && w > 0.1;
      if (!prop || !things[prop.name].visible) return;
      const o = things[prop.name],
        palm = prop.hand === 'L' ? points.palmL : points.palmR,
        shown = ss(prop.from, prop.from + 0.2, t) * (1 - ss(prop.to - 0.2, prop.to, t)) * ss(0.1, 0.5, w);
      if (prop.name === 'phone') {
        /* the screen looks at his eyes, a little above the palm */
        o.position.copy(palm).lerp(points.head, 0.07);
        o.position.y += 0.05 * size;
        o.lookAt(points.head);
        o.scale.setScalar(Math.max(0.01, 1.15 * size * shown));
        /* two pictures: the flash goes off at the phone */
        const shot =
          prop.hand === 'L' && act.stance === 'stand'
            ? Math.max(1 - Math.abs(t - 2.5) * 9, 1 - Math.abs(t - 4.7) * 9, 0)
            : 0;
        if (shot > 0) flash.position.copy(o.position);
        flash.material.opacity = shot * 0.9;
      } else o.scale.setScalar(Math.max(0.01, size * shown * fly(t)));
    },
  };
}
