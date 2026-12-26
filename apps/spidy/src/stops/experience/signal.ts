import * as THREE from 'three';
import type {Roof} from '@/engine/core/types';
import {canvasTex, glow} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {NARROW} from '@/engine/lib/props';
import {im, mesh} from '@/engine/lib/shapes';
import {darkness} from '@/engine/sky/day';

/* the round light with his spider in it, and the searchlight on a far roof that throws it up there */

/** an old searchlight on its fork; the drum looks along +y */
function makeLamp(scene: THREE.Scene, x: number, y: number, z: number, way: THREE.Vector3) {
  const g = new THREE.Group(),
    drum = new THREE.Group(),
    steel = toon(0x4a4660, {rim: 0.6, rimColor: 0xffb0a0}),
    dark = toon(0x2a2438);
  g.position.set(x, y, z);
  g.userData.far = true;
  scene.add(g);
  im(new THREE.CylinderGeometry(1.9, 2.3, 0.7, 20), dark, 0, 0.35, 0, g, 1);
  for (const s of [-1, 1]) im(new THREE.BoxGeometry(0.4, 3.4, 1), steel, s * 2.5, 2.1, 0, g, 1);
  im(new THREE.BoxGeometry(5.4, 0.45, 1.2), steel, 0, 0.85, 0, g, 1);
  /* the trunnions: through the middle of the drum, so fork and drum stay joined however it is turned */
  im(new THREE.CylinderGeometry(0.32, 0.32, 5.4, 12).rotateZ(Math.PI / 2), dark, 0, 3.5, 0, g, 1);
  for (const s of [-1, 1])
    im(new THREE.CylinderGeometry(0.62, 0.62, 0.3, 16).rotateZ(Math.PI / 2), dark, s * 2.82, 3.5, 0, g, 1);
  drum.position.y = 3.5;
  drum.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way);
  g.add(drum);
  im(new THREE.CylinderGeometry(2, 1.55, 2.6, 26), steel, 0, 0, 0, drum, 1.2);
  im(new THREE.TorusGeometry(2, 0.22, 8, 30).rotateX(Math.PI / 2), dark, 0, 1.3, 0, drum, 1);
  mesh(new THREE.CircleGeometry(1.85, 28).rotateX(-Math.PI / 2), flat(0xfff0e0), 0, 1.34, 0, drum);
  const shine = glow(0xff8a78, 13, 0, drum, 0, 1.8, 0);
  return {g, drum, shine};
}

export function makeSignal(scene: THREE.Scene, stop: number[], roofs: Roof[]) {
  const tex = canvasTex(512, 512, g => {
    g.translate(256, 256);
    const r = g.createRadialGradient(0, 0, 60, 0, 0, 250);
    r.addColorStop(0, 'rgba(255,240,222,1)');
    r.addColorStop(0.72, 'rgba(255,196,170,.96)');
    r.addColorStop(0.8, 'rgba(255,120,104,.5)');
    r.addColorStop(1, 'rgba(255,60,60,0)');
    g.fillStyle = r;
    g.fillRect(-256, -256, 512, 512);
    g.fillStyle = g.strokeStyle = '#000';
    g.lineCap = g.lineJoin = 'round';
    g.beginPath();
    g.ellipse(0, 34, 34, 56, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.ellipse(0, -36, 25, 27, 0, 0, 7);
    g.fill();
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
  const disc = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 34),
    new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      fog: false,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    }),
  );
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
  scene.add(disc);
  const way = to.clone().sub(from),
    cone = new THREE.CylinderGeometry(NARROW ? 7 : 14, 1.8, way.length(), 40, 1, true);
  cone.translate(0, way.length() / 2, 0);
  const light = new THREE.Mesh(
    cone,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: {uA: {value: 0}},
      vertexShader:
        'varying vec2 vUv;varying float vF;void main(){vUv=uv;vec4 p=modelViewMatrix*vec4(position,1.);vF=abs(dot(normalize(normalMatrix*normal),normalize(-p.xyz)));gl_Position=projectionMatrix*p;}',
      fragmentShader:
        'uniform float uA;varying vec2 vUv;varying float vF;void main(){float a=(1.-vUv.y*.8)*smoothstep(0.,.55,vF);gl_FragColor=vec4(vec3(1.,.42,.36)*a*uA,1.);}',
    }),
  );
  light.position.copy(from);
  light.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize());
  light.renderOrder = -1;
  scene.add(light);
  return (away: number, time: number) => {
    const near = Math.max(0, 1 - away * 1.5),
      shown = near * near * (3 - 2 * near),
      /* the lamp stands there all day, but a lit disc in a day sky reads as a second sun */
      on = shown * darkness();
    lamp.g.visible = shown > 0.01;
    disc.visible = light.visible = on > 0.01;
    lamp.shine.material.opacity = 0;
    if (!disc.visible) return;
    /* an old lamp: steady, with a small shiver */
    const shiver = 1 - 0.05 * Math.max(0, Math.sin(time * 9) * Math.sin(time * 2.7));
    disc.lookAt(stop[0], stop[1], stop[2] + 12);
    disc.rotateZ(Math.sin(time * 0.35) * 0.05);
    disc.material.opacity = on * 0.9 * shiver;
    light.material.uniforms.uA.value = on * 0.3 * shiver;
    lamp.shine.material.opacity = on * 0.9 * shiver;
  };
}
