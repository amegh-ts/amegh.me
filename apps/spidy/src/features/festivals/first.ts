/* the places a visitor sees first, from the water tank: the fronts on the right of the avenue. An upright phone sees
 * them close by, to the right of him, and further down to the left of him; a wide screen sees the further ones between
 * the card and him. Every dressing that needs to be told at a glance hangs its banner and its shopfront there */
import * as THREE from 'three';
import {AVE} from '@/engine/city/layout';
import {NARROW} from '@/engine/lib/props';
import {hung as hung_, windIn} from '@/engine/sky/wind';
import {cloth} from './bits';
import {inFrame} from './props';
import {box, rod, v} from './shapes';
import type {Stage} from './stage';

/** how many dressings have taken a place on each stage: at most two share a day, and they must not share a spot */
const taken = new WeakMap<Stage, number>();
/** call once in a dressing; 0 for the first of the day, 1 for the second */
export function claim(stage: Stage) {
  const n = taken.get(stage) ?? 0;
  taken.set(stage, n + 1);
  return n;
}

interface Look {
  bg: string;
  fg: string;
  /** the border */ trim: string;
}

const lettering = (lines: string[], look: Look) => (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = look.bg;
  g.fillRect(0, 0, W, H);
  const edge = Math.max(8, H * 0.055);
  g.strokeStyle = look.trim;
  g.lineWidth = edge;
  g.strokeRect(edge / 2, edge / 2, W - edge, H - edge);
  g.fillStyle = look.fg;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  const row = (H - edge * 2) / lines.length;
  lines.forEach((text, i) => {
    g.font = `${row * 0.86}px Bangers, Impact, sans-serif`;
    g.fillText(text, W / 2, edge + row * (i + 0.54), W - edge * 3);
  });
};

/** the day's words, on cloth that stands out from a wall: a big one well down the avenue, and on an upright phone a
 * smaller near one beside him as well */
export function headline(stage: Stage, slot: number, lines: string[], look: Look, near = true) {
  /* an upright phone's picture ends sooner on the left */
  /* both belong to the first stop alone. The far one hangs behind the camera of the next stop: further down the avenue
     it loomed at the foot of the beam, half behind the board there */
  const at: [y: number, z: number, w: number, h: number][] = [[26.5 + slot * 7, -76, NARROW ? 7.4 : 9.4, 4.8]];
  if (near && NARROW) at.push([23 - slot * 5.6, -45, 6.8, 4.6]);
  /* one piece of cloth, hung once or twice: one drawing call */
  const [, , w, h] = at[0],
    banner = cloth(w, h, lettering(lines, look), 512, 0.06, 2),
    mat = banner.material as THREE.MeshToonMaterial,
    hung = new THREE.InstancedMesh(banner.geometry, mat, at.length),
    pose = at.map(([y, z, wide]) => new THREE.Vector3(AVE - 0.3 - wide / 2, y - 0.08, z)),
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    S = new THREE.Vector3(),
    E = new THREE.Euler();
  for (const [y, z, wide] of at) {
    stage.soft('city', rod(v(AVE, y, z), v(AVE - 0.5 - wide, y, z), 0.1, 0x5a3324));
    stage.soft('city', rod(v(AVE, y + 1.4, z), v(AVE - wide * 0.8, y, z), 0.05, 0x5a3324));
  }
  const stir = (t: number) => {
    at.forEach(([, z, wide, high], i) => {
      Q.setFromEuler(E.set(stage.calm ? 0 : -hung_(h, t, z, windIn(0).z, 0.08, 0.05), 0, 0));
      hung.setMatrixAt(i, M.compose(pose[i], Q, S.set(wide / w, high / h, 1)));
    });
    hung.instanceMatrix.needsUpdate = true;
  };
  stir(0);
  hung.computeBoundingSphere();
  stage.mesh('city', hung);
  /* after dark a shop banner has a tube light on it */
  mat.emissive.set(0xffffff);
  mat.emissiveMap = mat.map;
  mat.emissiveIntensity = 0;
  stage.tick(t => {
    mat.emissiveIntensity = 0.42 * stage.sky.lit;
    if (!stage.calm) stir(t);
  });
}

/** where the two shopfronts of a slot stand: z along the avenue, y of the floor */
export const spotsOf = (slot: number): [z: number, y: number][] => [
  [-46 - slot * 12, 13.6],
  [-101 - slot * 20, 13.6],
];

/** an upper floor's open front: a slab out from the wall with a railing. In its frame x runs along the wall, +z out
 * over the street, and y 0 is the floor */
export function balcony(stage: Stage, z: number, y: number, long = 8) {
  const frame = inFrame(new THREE.Matrix4(), AVE - 0.05, y, z, -Math.PI / 2),
    wood = 0x5a3324,
    parts = [box(long, 0.3, 2.3, 0, -0.15, 1.15, 0xc9b49a), box(long, 0.1, 0.1, 0, 1.7, 2.2, wood)];
  for (let i = 0; i <= 6; i++)
    parts.push(box(0.08, 1.7, 0.08, -long / 2 + 0.05 + (i * (long - 0.1)) / 6, 0.85, 2.2, wood));
  for (const s of [-1, 1]) {
    const x = s * (long / 2 - 0.4);
    parts.push(
      rod(new THREE.Vector3(x, -1.5, 0), new THREE.Vector3(x, -0.3, 1.8), 0.09, wood),
      box(0.08, 0.1, 2.2, s * (long / 2 - 0.05), 1.7, 1.1, wood),
    );
  }
  for (const p of parts) stage.add('city', p, frame);
  return frame;
}

/** a striped cloth awning over such a front, `y` above its floor */
export function awning(stage: Stage, frame: THREE.Matrix4, a: number, b: number, long = 8.4, y = 4.4) {
  const strips = 8,
    wide = long / strips;
  for (let i = 0; i < strips; i++) {
    const x = -long / 2 + wide * (i + 0.5),
      c = i % 2 ? b : a;
    stage.add('city', box(wide, 0.08, 2.9, 0, 0, 0, c).rotateX(0.3).translate(x, y, 1.35), frame);
    stage.soft('city', box(wide, 0.55, 0.06, x, y - 0.68, 2.74, c), frame);
  }
}
