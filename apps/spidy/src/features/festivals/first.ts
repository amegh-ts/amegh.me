/* the places a visitor sees first, from the water tank: the fronts on the right of the avenue. An upright phone sees
 * them close by, to the right of him, and further down to the left of him; a wide screen sees the further ones between
 * the card and him. Every dressing that needs to be told at a glance hangs its banner and its shopfront there */
import * as THREE from 'three';
import {AVE} from '@/engine/city/layout';
import {NARROW} from '@/engine/lib/props';
import {hung as hung_, windIn} from '@/engine/sky/wind';
import {cloth} from './bits';
import {inFrame} from './props';
import {bent, block, CLAY, CLOTH, fine, STEEL, turned, WOOD} from './models';
import {rod, v} from './shapes';
import type {Stage} from './stage';

/** how many dressings have taken a place on each stage: at most two share a day, and they must not share a spot */
const taken = new WeakMap<Stage, number>();
/** call once in a dressing; 0 for the first of the day, 1 for the second */
export function claim(stage: Stage) {
  const n = taken.get(stage) ?? 0;
  taken.set(stage, n + 1);
  return n;
}

/** a phrase as outlines: `letters/` */
type Words = readonly [w: number, h: number, path: string];
interface Look {
  bg: string;
  fg: string;
  /** the border */ trim: string;
  /** the greeting in Malayalam, as every such banner here has it */ words?: Words;
}

/** printed cloth: a double border, the greeting in Malayalam and a line in English under it, hems and brass eyelets */
const lettering = (lines: string[], look: Look) => (g: CanvasRenderingContext2D, W: number, H: number) => {
  g.fillStyle = look.bg;
  g.fillRect(0, 0, W, H);
  /* the light falls through it unevenly, as through any cloth */
  const shade = g.createLinearGradient(0, 0, W, H);
  shade.addColorStop(0, 'rgba(255,255,255,.1)');
  shade.addColorStop(0.5, 'rgba(0,0,0,.05)');
  shade.addColorStop(1, 'rgba(0,0,0,.14)');
  g.fillStyle = shade;
  g.fillRect(0, 0, W, H);
  const edge = Math.max(8, H * 0.05),
    frame = (inset: number, wide: number) => {
      g.lineWidth = wide;
      g.strokeRect(inset, inset, W - inset * 2, H - inset * 2);
    };
  g.strokeStyle = look.trim;
  frame(edge / 2, edge);
  frame(edge * 1.7, edge * 0.16);
  /* a row of drops along the border, head and foot */
  g.fillStyle = look.trim;
  for (const y of [edge * 1.7, H - edge * 1.7])
    for (let x = edge * 2.6; x < W - edge * 2; x += edge * 1.15) {
      g.beginPath();
      g.arc(x, y, edge * 0.24, 0, 7);
      g.fill();
    }
  const {words} = look,
    room = W - edge * 5.4,
    top = edge * 2.6,
    high = H - top * 2,
    write = (text: string, y: number, size: number) => {
      g.font = `${size}px Bangers, Impact, sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, W / 2, y, room);
    };
  g.fillStyle = look.fg;
  if (words) {
    const [w, h, path] = words,
      k = Math.min(room / w, (high * 0.68) / h),
      ink = new Path2D(path);
    g.save();
    g.translate((W - w * k) / 2, top + (high * 0.66 - h * k) / 2);
    g.scale(k, k);
    /* printed a little out of register */
    g.fillStyle = 'rgba(0,0,0,.22)';
    g.translate(2.5 / k, 3 / k);
    g.fill(ink);
    g.translate(-2.5 / k, -3 / k);
    g.fillStyle = g.strokeStyle = look.fg;
    g.fill(ink);
    /* fatter strokes, so that it reads from across the street */
    g.lineWidth = (H * 0.012) / k;
    g.lineJoin = 'round';
    g.stroke(ink);
    g.restore();
    write(lines.join(' '), top + high * 0.86, high * 0.27);
  } else lines.forEach((text, i) => write(text, top + (high / lines.length) * (i + 0.54), (high / lines.length) * 0.9));
  /* hem, weave, eyelets */
  g.fillStyle = 'rgba(0,0,0,.05)';
  for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  g.strokeStyle = 'rgba(0,0,0,.25)';
  g.setLineDash([7, 5]);
  frame(edge * 0.34, 1.5);
  g.setLineDash([]);
  for (let i = 0; i <= 6; i++) {
    const x = edge * 0.6 + (i * (W - edge * 1.2)) / 6;
    g.fillStyle = '#c79a3c';
    g.beginPath();
    g.arc(x, edge * 0.55, edge * 0.26, 0, 7);
    g.fill();
    g.fillStyle = '#1a1410';
    g.beginPath();
    g.arc(x, edge * 0.55, edge * 0.12, 0, 7);
    g.fill();
  }
};

/** the day's words, on cloth that stands out from a wall: a big one well down the avenue, and on an upright phone a
 * smaller near one beside him as well */
export function headline(stage: Stage, slot: number, lines: string[], look: Look, near = true) {
  /* an upright phone's picture ends sooner on the left */
  /* both belong to the first stop alone. The far one hangs behind the camera of the next stop: further down the avenue
     it loomed at the foot of the beam, half behind the board there */
  const at: [y: number, z: number, w: number, h: number][] = [[26.5 + slot * 7, -76, NARROW ? 7.4 : 8, 4.4]];
  /* further out where the picture is wide, or he stands in front of the words; the first flight passes 3 units off */
  const out = NARROW ? 0 : 1.4;
  if (near && NARROW) at.push([23 - slot * 5.6, -45, 6.8, 4.6]);
  /* one piece of cloth, hung once or twice: one drawing call */
  const [, , w, h] = at[0],
    banner = cloth(w, h, lettering(lines, look), stage.mobile ? 512 : 1024, 0.07, 2),
    mat = banner.material as THREE.MeshToonMaterial,
    hung = new THREE.InstancedMesh(banner.geometry, mat, at.length),
    pose = at.map(([y, z, wide]) => new THREE.Vector3(AVE - 0.3 - out - wide / 2, y - 0.08, z)),
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    S = new THREE.Vector3(),
    E = new THREE.Euler();
  for (const [y, z, wide] of at) {
    stage.soft('city', rod(v(AVE, y, z), v(AVE - 0.5 - out - wide, y, z), 0.1, 0x5a3324));
    stage.soft('city', rod(v(AVE, y + 1.4, z), v(AVE - out - wide * 0.8, y, z), 0.05, 0x5a3324));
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
  mat.color.setScalar(0.72);
  mat.emissive.set(0xffffff);
  mat.emissiveMap = mat.map;
  mat.emissiveIntensity = 0;
  stage.tick(t => {
    mat.emissiveIntensity = 1.7 * stage.sky.lit;
    if (!stage.calm) stir(t);
  });
}

/** where the two shopfronts of a slot stand: z along the avenue, y of the floor */
export const spotsOf = (slot: number): [z: number, y: number][] => [
  [-46 - slot * 12, 13.6],
  [-101 - slot * 20, 13.6],
];

/** an upper floor's open front: a slab out from the wall on two brackets, with a rail on turned wooden posts. In its
 * frame x runs along the wall, +z out over the street, and y 0 is the floor */
export function balcony(stage: Stage, z: number, y: number, long = 8) {
  const frame = inFrame(new THREE.Matrix4(), AVE - 0.05, y, z, -Math.PI / 2),
    wood = 0x5a3324,
    posts = stage.mobile ? 8 : 15,
    put = (g: THREE.BufferGeometry) => stage.fine('city', g, frame);
  put(block(long, 0.24, 2.3, 0xb9a68c, CLAY, 0.03).translate(0, -0.12, 1.15));
  put(block(long + 0.1, 0.09, 2.42, 0x9c8a72, CLAY, 0.03).translate(0, -0.28, 1.18));
  put(block(long, 0.1, 0.17, wood, WOOD, 0.035).translate(0, 1.7, 2.2));
  put(block(long, 0.08, 0.1, wood, WOOD, 0.02).translate(0, 0.16, 2.2));
  const post = () =>
    turned(
      [
        [0.05, 0.18],
        [0.05, 0.4],
        [0.075, 0.46],
        [0.04, 0.54],
        [0.065, 0.95],
        [0.04, 1.3],
        [0.075, 1.38],
        [0.05, 1.44],
        [0.05, 1.68],
      ],
      wood,
      WOOD,
      stage.mobile ? 5 : 7,
      1,
    );
  for (let i = 0; i <= posts; i++) put(post().translate(-long / 2 + 0.07 + (i * (long - 0.14)) / posts, 0, 2.2));
  for (const s of [-1, 1]) {
    const x = s * (long / 2 - 0.4);
    put(bent([v(x, -1.7, 0.02), v(x, -1.0, 0.5), v(x, -0.5, 1.2), v(x, -0.32, 1.9)], 0.09, wood, WOOD, 6, 5));
    put(block(0.1, 0.1, 2.2, wood, WOOD, 0.03).translate(s * (long / 2 - 0.05), 1.7, 1.1));
    for (const dz of [0.4, 1, 1.6]) put(post().translate(s * (long / 2 - 0.05), 0, dz));
  }
  return frame;
}

/** a striped cloth awning over such a front, `y` above its floor: stretched over ribs, sagging a little between them,
 * a scalloped edge hanging in front */
export function awning(stage: Stage, frame: THREE.Matrix4, a: number, b: number, long = 8.4, y = 4.4) {
  const strips = stage.mobile ? 8 : 12,
    wide = long / strips,
    N = 4,
    DOWN = 4;
  for (let i = 0; i < strips; i++) {
    const x0 = -long / 2 + wide * i,
      top = new THREE.PlaneGeometry(1, 1, N, DOWN),
      p = top.attributes.position,
      edge = new THREE.PlaneGeometry(1, 1, 6, 2),
      q = edge.attributes.position,
      /* two strips to a rib */
      bay = (f: number) => Math.sin((((i % 2) + f) / 2) * Math.PI),
      at = (f: number, t: number) =>
        [
          x0 + f * wide,
          y + 0.43 - t * 0.9 - 0.13 * bay(f) * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.1)),
          t * 2.75,
        ] as const;
    for (let n = 0; n < p.count; n++) p.setXYZ(n, ...at(p.getX(n) + 0.5, 0.5 - p.getY(n)));
    for (let n = 0; n < q.count; n++) {
      const f = q.getX(n) + 0.5,
        t = 0.5 - q.getY(n),
        [x, h, z] = at(f, 1);
      q.setXYZ(n, x, h - t * (0.3 + 0.2 * Math.sin(Math.PI * f)), z + 0.02 + 0.05 * t * Math.sin(i * 1.7 + f * 3));
    }
    for (const g of [top, edge]) {
      g.computeVertexNormals();
      stage.fine('city', fine(g, i % 2 ? b : a, CLOTH), frame);
    }
  }
  const iron = 0x3a3a40,
    front = v(0, y - 0.47, 2.72);
  stage.fine(
    'city',
    bent([v(-long / 2, front.y, front.z), v(long / 2, front.y, front.z)], 0.035, iron, STEEL, 1, 5),
    frame,
  );
  for (const s of [-1, 0, 1]) {
    const x = s * (long / 2 - 0.05);
    stage.fine('city', bent([v(x, y + 0.4, 0), v(x, y - 0.5, 2.72)], 0.03, iron, STEEL, 1, 5), frame);
    if (s) stage.fine('city', bent([v(x, y - 1.2, 0), v(x, y - 0.5, 2.7)], 0.03, iron, STEEL, 1, 5), frame);
  }
}
