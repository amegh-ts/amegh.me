/* serial lights hung down the shopfronts, for the nights the streets are lit */
import * as THREE from 'three';
import {AVE} from '@/engine/city/layout';
import {v} from './shapes';
import {makeWalls} from './spots';
import {softDot, type Stage} from './stage';

/** serial lights let down the fronts in strands, one colour to a strand, with a run along their heads */
export function curtain(
  stage: Stage,
  glows: {at: THREE.Vector3[]; tint: number[]},
  from: number,
  to: number,
  step: number,
  top: number,
  foot: number,
  colors: number[],
) {
  const wall = makeWalls(stage),
    c = new THREE.Color();
  let n = 0;
  for (let z = from; z > to; z -= step, n++) {
    if (!wall(1, top - 3, z)) continue;
    const low = foot + (n % 2) * 2.4;
    stage.lights(
      [v(AVE - 0.25, top, z), v(AVE - 0.25, low, z)],
      [colors[n % colors.length]],
      0,
      stage.mobile ? 2 : 0.9,
      2.1,
    );
    stage.lights([v(AVE - 0.3, top, z), v(AVE - 0.3, top, z - step)], colors, 0.35, 0.6, 1.8);
    for (let y = top; y > low; y -= 2.6) {
      glows.at.push(v(AVE - 0.4, y - (n % 3) * 0.5, z));
      c.set(colors[n % colors.length]).toArray(glows.tint, glows.tint.length);
    }
  }
}

/** the glow of a whole curtain, which single bulbs are too small to give from across the street */
export function curtainGlow(stage: Stage, {at, tint}: {at: THREE.Vector3[]; tint: number[]}) {
  const g = new THREE.BufferGeometry().setFromPoints(at);
  g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3));
  const mat = new THREE.PointsMaterial({
      map: softDot(),
      size: 2.2,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
    glow = new THREE.Points(g, mat);
  stage.mesh('city', glow);
  stage.tick(() => {
    mat.opacity = 0.75 * stage.sky.lit;
    glow.visible = stage.sky.lit > 0.02;
  });
}
