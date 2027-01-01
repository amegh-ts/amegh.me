/* the searchlight that throws his spider onto the clouds, after the one-stop sample: a soft warm patch broken by the
   cloud it lies on, a shaft that shows more in rain, and a steel lamp with a lit lens */
import * as THREE from 'three/webgpu';
import {
  cameraPosition,
  color,
  normalWorld,
  positionWorld,
  smoothstep,
  texture,
  uniform,
  uv,
  vec2,
  vec3,
} from 'three/tsl';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type {Roof} from '@/engine/core/types';
import {canvasTex, glow} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {NARROW} from '@/engine/lib/props';
import {mesh} from '@/engine/lib/shapes';
import {darkness} from '@/engine/sky/day';
import {U} from '@/engine/sky/uniforms';
import {NOISE} from '@/engine/core/shared';

/** one part of a merged shape, painted in its corners */
function piece(geo: THREE.BufferGeometry, hex: number, x: number, y: number, z: number) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.translate(x, y, z);
  const n = g.attributes.position.count,
    c = new THREE.Color(hex),
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}

/** an old searchlight on its fork; the drum looks along +y */
function makeLamp(scene: THREE.Scene, x: number, y: number, z: number, way: THREE.Vector3) {
  const g = new THREE.Group(),
    drum = new THREE.Group(),
    paint = toon(0xffffff, {vertexColors: true, surface: 'paint', metalness: 0.7, roughness: 0.42}),
    steel = 0x4a4c56,
    dark = 0x25242c,
    rivet = new THREE.SphereGeometry(0.07, 6, 4);
  g.position.set(x, y, z);
  g.userData.far = true;
  scene.add(g);
  const fork = [
    piece(new THREE.CylinderGeometry(1.9, 2.3, 0.7, 40), dark, 0, 0.35, 0),
    piece(new THREE.BoxGeometry(5.4, 0.45, 1.2), steel, 0, 0.85, 0),
    /* the trunnions: through the middle of the drum, so fork and drum stay joined however it is turned */
    piece(new THREE.CylinderGeometry(0.32, 0.32, 5.4, 20).rotateZ(Math.PI / 2), dark, 0, 3.5, 0),
  ];
  for (const s of [-1, 1]) {
    fork.push(
      piece(new THREE.BoxGeometry(0.4, 3.4, 1), steel, s * 2.5, 2.1, 0),
      piece(new THREE.CylinderGeometry(0.62, 0.62, 0.3, 24).rotateZ(Math.PI / 2), dark, s * 2.82, 3.5, 0),
    );
    for (let k = 0; k < 6; k++) fork.push(piece(rivet, 0x8b8d96, s * 2.5, 1 + k * 0.45, 0.52));
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    fork.push(piece(rivet, 0x8b8d96, Math.sin(a) * 2.12, 0.35, Math.cos(a) * 2.12));
  }
  mesh(mergeGeometries(fork), paint, 0, 0, 0, g);
  drum.position.y = 3.5;
  drum.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
  g.add(drum);
  const body = [
    piece(new THREE.CylinderGeometry(2, 1.55, 2.6, 48), steel, 0, 0, 0),
    piece(
      new THREE.SphereGeometry(1.55, 32, 8, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.55, 1),
      dark,
      0,
      -1.3,
      0,
    ),
    piece(new THREE.TorusGeometry(2, 0.22, 10, 56).rotateX(Math.PI / 2), dark, 0, 1.3, 0),
  ];
  /* cooling fins round the back */
  for (let i = 0; i < 3; i++)
    body.push(
      piece(new THREE.TorusGeometry(1.66 + i * 0.1, 0.06, 6, 48).rotateX(Math.PI / 2), dark, 0, -0.9 + i * 0.3, 0),
    );
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    body.push(piece(rivet, 0x8b8d96, Math.sin(a) * 1.96, 0.9, Math.cos(a) * 1.96));
  }
  mesh(mergeGeometries(body), paint, 0, 0, 0, drum);
  const lens = canvasTex(256, 256, c => {
    const r = c.createRadialGradient(128, 128, 6, 128, 128, 128);
    r.addColorStop(0, '#ffffff');
    r.addColorStop(0.5, '#fff0dc');
    r.addColorStop(1, '#8d8478');
    c.fillStyle = r;
    c.fillRect(0, 0, 256, 256);
    c.strokeStyle = 'rgba(40,36,34,.45)';
    c.lineWidth = 3;
    for (let k = 1; k < 7; k++) {
      c.beginPath();
      c.arc(128, 128, k * 19, 0, 7);
      c.stroke();
    }
  });
  const glass = flat(0x666670, {map: lens});
  mesh(new THREE.CircleGeometry(1.85, 48).rotateX(-Math.PI / 2), glass, 0, 1.34, 0, drum);
  const shine = glow(0xffe6cc, 11, 0, drum, 0, 1.8, 0);
  return {g, drum, shine, glass};
}

/** the round light with his spider in it, as the original draws it, with a softer rim */
const emblem = () =>
  canvasTex(512, 512, g => {
    g.translate(256, 256);
    const r = g.createRadialGradient(0, 0, 40, 0, 0, 250);
    r.addColorStop(0, 'rgb(255,244,230)');
    r.addColorStop(0.45, 'rgb(226,210,196)');
    r.addColorStop(0.72, 'rgb(132,100,92)');
    r.addColorStop(0.9, 'rgb(26,16,16)');
    r.addColorStop(1, 'rgb(0,0,0)');
    g.fillStyle = r;
    g.fillRect(-256, -256, 512, 512);
    g.filter = 'blur(5px)';
    g.fillStyle = g.strokeStyle = '#000';
    g.lineCap = g.lineJoin = 'round';
    for (const [y, rx, ry] of [
      [34, 34, 56],
      [-36, 25, 27],
    ]) {
      g.beginPath();
      g.ellipse(0, y, rx, ry, 0, 0, 7);
      g.fill();
    }
    g.lineWidth = 13;
    for (const s of [-1, 1])
      for (const [ax, ay, bx, by, cx, cy] of [
        [14, -40, 62, -92, 74, -150],
        [20, -22, 96, -58, 142, -92],
        [22, 4, 98, 22, 146, 74],
        [18, 22, 66, 76, 80, 146],
      ]) {
        g.beginPath();
        g.moveTo(s * ax, ay);
        g.lineTo(s * bx, by);
        g.lineTo(s * cx, cy);
        g.stroke();
      }
  });

export function makeSignal(scene: THREE.Scene, stop: number[], roofs: Roof[]) {
  const on = uniform(0),
    time = uniform(0),
    rain = uniform(0),
    cloud = uniform(1);
  const additive = () =>
    new THREE.MeshBasicNodeMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
    });
  /* the cloud base, drifting */
  const sheet = (at: number, speed: number) =>
      texture(NOISE, positionWorld.xy.mul(at).add(vec2(time.mul(speed), 0)))
        .r.sub(0.5)
        .mul(2.2),
    mist = sheet(0.018, 0.016),
    broken = sheet(0.034, 0.022),
    patch = additive();
  patch.colorNode = texture(emblem(), uv().add(vec2(broken, mist).mul(0.022)))
    .rgb.mul(color(0xffd9c4))
    .mul(broken.mul(1.1).add(mist.mul(0.5)).add(0.8).clamp(0.15, 1.6))
    .mul(on)
    .mul(cloud)
    .mul(0.85);
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(36, 34), patch);
  /* the highest roof in the far left row that still leaves the sky free */
  const under = roofs
      .filter(r => r.x < 0 && r.x > -30 && r.z < stop[2] - 160 && r.z > stop[2] - 235 && r.h < 38)
      .sort((a, b) => b.h - a.h)[0],
    foot = new THREE.Vector3(under.x + under.w / 2 - 4, under.h, under.z + under.d / 2 - 4),
    to = new THREE.Vector3(stop[0] - (NARROW ? 5 : 15), stop[1] + (NARROW ? 32 : 40), under.z - 16),
    lamp = makeLamp(scene, foot.x, foot.y, foot.z, to.clone().sub(foot).normalize()),
    from = new THREE.Vector3(0, 1.3, 0);
  lamp.drum.updateWorldMatrix(true, false);
  lamp.drum.localToWorld(from);
  if (NARROW) disc.scale.setScalar(0.5);
  disc.position.copy(to);
  disc.renderOrder = -1;
  disc.userData.noRainMap = true;
  scene.add(disc);
  const way = to.clone().sub(from),
    cone = new THREE.CylinderGeometry(NARROW ? 7 : 14, 1.8, way.length(), 56, 1, true);
  cone.translate(0, way.length() / 2, 0);
  /* brightest along its middle, fading up into the patch */
  const shaft = additive(),
    facing = normalWorld.dot(cameraPosition.sub(positionWorld).normalize()).abs().pow(2.2),
    fade = uv()
      .y.mul(0.82)
      .oneMinus()
      .mul(smoothstep(0.86, 1, uv().y).oneMinus());
  shaft.colorNode = vec3(0.66, 0.68, 0.82)
    .mul(facing)
    .mul(fade)
    .mul(mist.mul(0.4).add(0.8))
    .mul(on)
    .mul(rain.mul(1.2).add(0.34));
  const beam = new THREE.Mesh(cone, shaft);
  beam.position.copy(from);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
  beam.renderOrder = -1;
  beam.userData.noRainMap = true;
  scene.add(beam);
  return (away: number, t: number) => {
    const near = Math.max(0, 1 - away * 1.5),
      shown = near * near * (3 - 2 * near),
      /* the lamp stands there all day, but a lit disc in a day sky reads as a second sun */
      lit = shown * darkness();
    lamp.g.visible = shown > 0.01;
    disc.visible = beam.visible = lit > 0.01;
    lamp.shine.material.opacity = 0;
    lamp.glass.color.setRGB(0.3 + 1.6 * lit, 0.3 + 1.5 * lit, 0.34 + 1.3 * lit);
    if (!disc.visible) return;
    /* an old lamp: steady, with a small shiver */
    const shiver = 1 - 0.05 * Math.max(0, Math.sin(t * 9) * Math.sin(t * 2.7));
    disc.lookAt(stop[0], stop[1], stop[2] + 12);
    disc.rotateZ(Math.sin(t * 0.35) * 0.05);
    time.value = t;
    rain.value = U.uRain.value;
    /* with no cloud there is little to land on */
    const cover = Math.max(0, Math.min(1, (U.uCover.value - 0.3) / 0.55));
    cloud.value = 0.6 + 0.4 * cover;
    on.value = lit * shiver;
    lamp.shine.material.opacity = lit * 0.85 * shiver;
  };
}
