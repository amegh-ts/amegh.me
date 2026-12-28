/* webs left on walls. They stay a while, then fade */
import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';
import {V} from '@/engine/lib/math';
import {rnd} from '@/engine/lib/random';

/* seconds on the wall, the last few of them fading */
const STAY = 24,
  DISSOLVE = 6;

const webTex = () =>
  canvasTex(256, 256, g => {
    g.translate(128, 128);
    g.lineCap = 'round';
    const arms = 11,
      reach = Array.from({length: arms}, () => 88 + rnd(34));
    const at = (i: number, f: number): [number, number] => {
      const a = (i / arms) * Math.PI * 2,
        r = reach[i % arms] * f;
      return [Math.cos(a) * r, Math.sin(a) * r];
    };
    for (const [color, extra] of [
      ['#0d0b1a', 5],
      ['#fffaf0', 0],
    ] as const) {
      g.strokeStyle = g.fillStyle = color;
      for (let i = 0; i < arms; i++) {
        g.lineWidth = 5 + extra;
        g.beginPath();
        g.moveTo(0, 0);
        g.lineTo(...at(i, 1));
        g.stroke();
        g.lineWidth = 3.5 + extra;
        for (const f of [0.3, 0.52, 0.76]) {
          const p = at(i, f),
            q = at(i + 1, f),
            m = at((i + 0.5) | 0, f * 0.7);
          g.beginPath();
          g.moveTo(...p);
          g.quadraticCurveTo((p[0] + q[0]) * 0.38, (p[1] + q[1]) * 0.38, ...q);
          g.stroke();
          void m;
        }
      }
      g.beginPath();
      g.arc(0, 0, 15 + extra, 0, 7);
      g.fill();
    }
  });

export function makeSplats(scene: THREE.Scene) {
  const tex = webTex(),
    tmp = V();
  let next = 0;
  const splats = Array.from({length: 28}, () => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.MeshBasicMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -4,
      }),
    );
    m.visible = false;
    m.renderOrder = 1;
    scene.add(m);
    return {m, age: STAY, size: 1};
  });
  return {
    add(p: THREE.Vector3, n: THREE.Vector3, far: number) {
      const s = splats[next++ % splats.length];
      s.age = 0;
      s.size = Math.min(9, 1.5 + far * 0.055);
      s.m.visible = true;
      s.m.position.copy(p).addScaledVector(n, 0.06);
      s.m.lookAt(tmp.copy(s.m.position).add(n));
      s.m.rotateZ(Math.random() * 6);
    },
    update(dt: number) {
      splats.forEach(s => {
        s.age += dt;
        s.m.visible = s.age < STAY;
        if (!s.m.visible) return;
        const p = Math.min(1, s.age / 0.16);
        /* it spreads out and stops where it is */
        s.m.scale.setScalar(s.size * (1 - (1 - p) ** 3));
        s.m.material.opacity = Math.min(1, (STAY - s.age) / DISSOLVE);
      });
    },
  };
}
