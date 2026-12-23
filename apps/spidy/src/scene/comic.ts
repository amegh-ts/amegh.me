/* things only a comic can show: sound words and the tingle around his head */
import * as THREE from 'three';
import {canvasTex} from './toon';

const INK = '#0d0b1a', RED = '#d81f30', WHITE = '#fffaf0';

/* lettering over a jagged burst */
const wordTex = (text: string, fill: string, burst: string) => canvasTex(512, 320, (g, w, h) => {
  g.translate(w / 2, h / 2); g.rotate(-.09); g.lineJoin = 'round';
  const n = 15;
  g.beginPath();
  for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, k = i % 2 ? .66 + (i * 7 % 5) * .02 : .9 + (i * 5 % 7) * .016; g.lineTo(Math.cos(a) * 232 * k, Math.sin(a) * 136 * k); }
  g.closePath(); g.fillStyle = burst; g.strokeStyle = INK; g.lineWidth = 12; g.stroke(); g.fill();
  let size = 150; g.textAlign = 'center'; g.textBaseline = 'middle';
  do { size -= 4; g.font = `${size}px Bangers`; } while (g.measureText(text).width > 330);
  g.strokeStyle = INK; g.lineWidth = 22; g.strokeText(text, 5, 11); g.fillStyle = INK; g.fillText(text, 5, 11);
  g.lineWidth = 14; g.strokeText(text, 0, 4); g.fillStyle = fill; g.fillText(text, 0, 4);
});

export type Word = 'thwip' | 'thoom' | 'klang';
export function makeWords(scene: THREE.Scene) {
  const looks: Record<Word, THREE.Texture> = {thwip: wordTex('THWIP!', RED, WHITE), thoom: wordTex('THOOM!', WHITE, RED), klang: wordTex('KLANG!', WHITE, RED)};
  const pool = Array.from({length: 3}, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({transparent: true, depthTest: false, depthWrite: false, fog: false}));
    s.visible = false; s.renderOrder = 6; scene.add(s); return {s, t: 9, life: 1, size: .16, turn: 0};
  });
  let next = 0;
  const right = new THREE.Vector3(), up = new THREE.Vector3();
  return {
    /** `x` and `y` move the word aside on screen, in world units; `size` is a share of the picture height */
    say(word: Word, at: THREE.Vector3, camera: THREE.PerspectiveCamera, x: number, y: number, size: number) {
      const w = pool[next++ % pool.length], m = w.s.material;
      right.set(1, 0, 0).applyQuaternion(camera.quaternion); up.set(0, 1, 0).applyQuaternion(camera.quaternion);
      m.map = looks[word]; m.needsUpdate = true; w.t = 0; w.size = size; w.life = word === 'thwip' ? .62 : .85; w.turn = (Math.random() - .5) * .22;
      w.s.position.copy(at).addScaledVector(right, x).addScaledVector(up, y);
      /* never cut off by the edge of the picture or the menu */
      const p = w.s.position.project(camera), side = .9 - size * 1.75 / camera.aspect;
      p.x = Math.max(-side, Math.min(side, p.x)); p.y = Math.max(-1 + size * 1.1, Math.min(.84 - size * 1.1, p.y)); p.unproject(camera);
    },
    clear() { pool.forEach(w => { w.t = 9; w.s.visible = false; }); },
    update(dt: number, camera: THREE.PerspectiveCamera) {
      for (const w of pool) {
        w.t += dt; w.s.visible = w.t < w.life; if (!w.s.visible) continue;
        /* pops past its size, settles, then snaps shut */
        const a = Math.min(1, w.t / .16), pop = 1 + 2.7 * (a - 1) ** 3 + 1.7 * (a - 1) ** 2, out = Math.min(1, (w.life - w.t) / .13);
        const tall = 2 * Math.tan(camera.fov * Math.PI / 360) * w.s.position.distanceTo(camera.position) * w.size, k = Math.max(.001, pop * out * (1 + w.t * .08));
        w.s.scale.set(tall * 1.6 * k, tall * k, 1); w.s.material.rotation = w.turn * (1 - .5 * a);
      }
    },
  };
}

/* wavy lines fanned over the head, drawn three times so they shiver */
const tingleTex = (seed: number) => canvasTex(512, 512, g => {
  g.translate(256, 256); g.lineCap = g.lineJoin = 'round';
  for (const [color, width] of [[INK, 19], [WHITE, 9]] as const) for (let i = 0; i < 9; i++) {
    const a = (-196 + i * 26.5) * Math.PI / 180, long = i % 2 ? 218 : 248, start = 128;
    g.strokeStyle = color === WHITE && i % 2 ? '#ff5c52' : color; g.lineWidth = width; g.beginPath();
    for (let q = 0; q <= 26; q++) { const f = q / 26, r = start + (long - start) * f, side = Math.sin(f * 13 + seed * 2.1 + i) * 11 * (1 - f * .3); g.lineTo(Math.cos(a) * r - Math.sin(a) * side, Math.sin(a) * r + Math.cos(a) * side); }
    g.stroke();
  }
});
export function makeTingle(scene: THREE.Scene) {
  const maps = [0, 1, 2].map(tingleTex), m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({map: maps[0], transparent: true, depthWrite: false, fog: false}));
  m.visible = false; m.renderOrder = 3; scene.add(m);
  const away = new THREE.Vector3();
  return (amount: number, head: THREE.Vector3, turn: number, time: number, camera: THREE.Camera) => {
    m.visible = amount > .01; if (!m.visible) return;
    m.material.map = maps[Math.floor(time * 11) % 3]; m.material.opacity = Math.min(1, amount * 1.6);
    m.quaternion.copy(camera.quaternion); m.rotateZ(turn);
    m.position.copy(head).addScaledVector(away.subVectors(head, camera.position).normalize(), .3);
    m.scale.setScalar(1.25 * (.75 + .25 * amount) * (1 + .035 * Math.sin(time * 26)));
  };
}
