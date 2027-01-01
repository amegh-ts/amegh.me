import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';

/* sound words over a jagged burst */
const INK = '#0d0b1a',
  RED = '#d81f30',
  WHITE = '#fffaf0';

/* lettering over a jagged burst */
const wordTex = (text: string, fill: string, burst: string) =>
  canvasTex(512, 320, (g, w, h) => {
    g.translate(w / 2, h / 2);
    g.rotate(-0.09);
    g.lineJoin = 'round';
    const n = 15;
    g.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2,
        k = i % 2 ? 0.66 + ((i * 7) % 5) * 0.02 : 0.9 + ((i * 5) % 7) * 0.016;
      g.lineTo(Math.cos(a) * 232 * k, Math.sin(a) * 136 * k);
    }
    g.closePath();
    g.fillStyle = burst;
    g.strokeStyle = INK;
    g.lineWidth = 12;
    g.stroke();
    g.fill();
    let size = 150;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    do {
      size -= 4;
      g.font = `${size}px Bangers`;
    } while (g.measureText(text).width > 330);
    g.strokeStyle = INK;
    g.lineWidth = 22;
    g.strokeText(text, 5, 11);
    g.fillStyle = INK;
    g.fillText(text, 5, 11);
    g.lineWidth = 14;
    g.strokeText(text, 0, 4);
    g.fillStyle = fill;
    g.fillText(text, 0, 4);
  });

export type Word = 'thwip' | 'thoom' | 'klang';
export function makeWords(scene: THREE.Scene) {
  const looks: Record<Word, THREE.Texture> = {
    thwip: wordTex('THWIP!', RED, WHITE),
    thoom: wordTex('THOOM!', WHITE, RED),
    klang: wordTex('KLANG!', WHITE, RED),
  };
  const pool = Array.from({length: 3}, () => {
    const s = new THREE.Sprite(
      /* a map from the start: the program with one is then made before the first word */
      new THREE.SpriteMaterial({map: looks.thwip, transparent: true, depthTest: false, depthWrite: false, fog: false}),
    );
    s.visible = false;
    s.renderOrder = 6;
    scene.add(s);
    return {s, t: 9, life: 1, size: 0.16, turn: 0};
  });
  let next = 0;
  const right = new THREE.Vector3(),
    up = new THREE.Vector3();
  return {
    /** to be compiled ahead: they are hidden until said */
    sprites: pool.map(w => w.s),
    /** `x` and `y` move the word aside on screen, in world units; `size` is a share of the picture height */
    say(word: Word, at: THREE.Vector3, camera: THREE.PerspectiveCamera, x: number, y: number, size: number) {
      const w = pool[next++ % pool.length],
        m = w.s.material;
      right.set(1, 0, 0).applyQuaternion(camera.quaternion);
      up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      m.map = looks[word];
      m.needsUpdate = true;
      w.t = 0;
      w.size = size;
      w.life = word === 'thwip' ? 0.62 : 0.85;
      w.turn = (Math.random() - 0.5) * 0.22;
      w.s.position.copy(at).addScaledVector(right, x).addScaledVector(up, y);
      /* never cut off by the edge of the picture or the menu */
      const p = w.s.position.project(camera),
        side = 0.9 - (size * 1.75) / camera.aspect;
      p.x = Math.max(-side, Math.min(side, p.x));
      p.y = Math.max(-1 + size * 1.1, Math.min(0.84 - size * 1.1, p.y));
      p.unproject(camera);
    },
    clear() {
      pool.forEach(w => {
        w.t = 9;
        w.s.visible = false;
      });
    },
    update(dt: number, camera: THREE.PerspectiveCamera) {
      for (const w of pool) {
        w.t += dt;
        w.s.visible = w.t < w.life;
        if (!w.s.visible) continue;
        /* comes up fast, settles without a bounce, then snaps shut */
        const a = Math.min(1, w.t / 0.14),
          pop = 1 - (1 - a) ** 3,
          out = Math.min(1, (w.life - w.t) / 0.13);
        const tall = 2 * Math.tan((camera.fov * Math.PI) / 360) * w.s.position.distanceTo(camera.position) * w.size,
          k = Math.max(0.001, pop * out * (1 + w.t * 0.08));
        w.s.scale.set(tall * 1.6 * k, tall * k, 1);
        w.s.material.rotation = w.turn * (1 - 0.5 * a);
      }
    },
  };
}
