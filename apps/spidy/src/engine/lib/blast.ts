import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';
import {toon} from '@/engine/lib/materials';
import {clamp, smoothstep as ss, V} from '@/engine/lib/math';
import {im} from '@/engine/lib/shapes';

const INK = '#0d0b1a',
  SPIKES = 13,
  PUFFS = 9;

/** a comic burst: two jagged stars with an ink edge */
const star = (outer: string, inner: string, seed: number) =>
  canvasTex(256, 256, (g, w) => {
    const draw = (size: number, fill: string, edge: number) => {
      g.beginPath();
      for (let i = 0; i < SPIKES * 2; i++) {
        const a = (i / (SPIKES * 2)) * Math.PI * 2,
          long = 0.82 + 0.18 * Math.sin(i * 7.3 + seed),
          r = size * (i % 2 ? 0.58 : long);
        g.lineTo(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r);
      }
      g.closePath();
      g.fillStyle = fill;
      g.fill();
      if (!edge) return;
      g.lineWidth = edge;
      g.lineJoin = 'round';
      g.strokeStyle = INK;
      g.stroke();
    };
    draw(118, outer, 8);
    draw(82, inner, 0);
    draw(48, '#fffbe8', 0);
  });

/** an explosion drawn like in a comic: a star that snaps open, and balls of smoke that roll out of it */
export function makeBlast(
  parent: THREE.Object3D,
  {outer, inner, smoke, size}: {outer: string; inner: string; smoke: number; size: number},
) {
  const group = new THREE.Group();
  parent.add(group);
  const flash = new THREE.Sprite(
      new THREE.SpriteMaterial({map: star(outer, inner, size), transparent: true, depthWrite: false, fog: false}),
    ),
    ball = new THREE.IcosahedronGeometry(1, 2),
    paint = toon(smoke, {rim: 0.4, rimColor: 0xffe0b0}),
    puffs = Array.from({length: PUFFS}, (_, i) => {
      const a = i * 2.399,
        up = 1 - (2 * (i + 0.5)) / PUFFS,
        flat = Math.sqrt(1 - up * up);
      return {ball: im(ball, paint, 0, 0, 0, group, 0.9), way: V(Math.cos(a) * flat, up, Math.sin(a) * flat)};
    });
  flash.renderOrder = 4;
  group.add(flash);
  group.visible = false;
  return {
    /** `age`: seconds since it went off */
    set(age: number, at?: THREE.Vector3) {
      group.visible = age > 0 && age < 1.25;
      if (!group.visible) return;
      if (at) group.position.copy(at);
      const open = 1 - Math.pow(1 - clamp(age / 0.16), 3),
        shut = ss(0.26, 0.42, age);
      flash.visible = shut < 1;
      flash.scale.setScalar(size * 2 * (0.25 + 0.75 * open) * (1 - 0.8 * shut));
      flash.material.rotation = 0.3 * open + 0.6 * shut;
      puffs.forEach(({ball: b, way}, i) => {
        const far = 1 - Math.exp(-age * 4.5),
          k = size * (0.46 + 0.09 * (i % 3)) * ss(0.1, 0.3, age) * (1 - ss(0.5, 1.05 + 0.06 * (i % 4), age));
        b.position.copy(way).multiplyScalar(size * 0.62 * far);
        b.position.y += 0.7 * age * age * size;
        b.visible = k > 0.03 * size;
        b.scale.setScalar(Math.max(0.001, k));
      });
    },
  };
}

/** balls of smoke left behind along a way. `where` gives the place a number of seconds ago, or false for none */
export function makeTrail(parent: THREE.Object3D, count: number, gap: number, color: number) {
  const ball = new THREE.IcosahedronGeometry(1, 1),
    paint = toon(color),
    puffs = Array.from({length: count}, () => im(ball, paint, 0, 0, 0, parent, 0.8));
  return (size: number, where: (ago: number, out: THREE.Vector3) => boolean) =>
    puffs.forEach((p, i) => {
      const ago = (i + 0.6) * gap,
        k = (i + 1) / count;
      p.visible = size > 0 && where(ago, p.position);
      if (!p.visible) return;
      /* no two alike, and the older ones drift apart, or it reads as a tail */
      const spread = size * (0.4 + 1.5 * k);
      p.position.x += spread * Math.sin(i * 2.4);
      p.position.y += 0.35 * ago + spread * Math.sin(i * 3.9 + 1);
      p.position.z += spread * Math.sin(i * 5.3 + 2);
      p.scale.setScalar(Math.max(0.001, size * (0.45 + 0.3 * (i % 3) + 0.4 * k) * (1 - k ** 3)));
    });
}
