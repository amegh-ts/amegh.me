/* the water tank he stands on at the first stop, by season: dew and fallen leaves, dust and blossom, standing water
 * and drip stains. It is the biggest thing near the camera, on a phone too, so it says the season first */
import * as THREE from 'three';
import type {SeasonId} from '@/content/seasons';
import {canvasTex} from '@/engine/lib/canvas';
import {toon} from '@/engine/lib/materials';
import {makeRandom} from '@/engine/lib/random';
import {U} from '@/engine/sky/uniforms';

/* of stops/cover/waterTower.ts: the top's radius inside the rim, and the drum under it */
const TOP = 1.4,
  DRUM = 1.465,
  SIZE = 512,
  MID = SIZE / 2,
  UNIT = MID / TOP;

type G = CanvasRenderingContext2D;
type Rnd = ReturnType<typeof makeRandom>;

/** an uneven patch, `r` in world units */
function patch(g: G, rnd: Rnd, x: number, y: number, r: number, flat: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  const turn = rnd(0, 6);
  for (let i = 0; i <= 24; i++) {
    const a = (i / 24) * Math.PI * 2,
      k = r * UNIT * (0.78 + 0.22 * Math.sin(a * 3 + turn) * Math.sin(a * 5 + turn));
    g.lineTo(MID + x * UNIT + Math.cos(a) * k, MID + y * UNIT + Math.sin(a) * k * flat);
  }
  g.fill();
}
function dot(g: G, x: number, y: number, rx: number, ry: number, turn: number, fill: string) {
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(MID + x * UNIT, MID + y * UNIT, rx * UNIT, ry * UNIT, turn, 0, 7);
  g.fill();
}
/** things that have dropped, mostly round the edge and clear of his feet */
function scatter(g: G, rnd: Rnd, n: number, colors: string[], rx: number, ry: number) {
  for (let i = 0; i < n; i++) {
    const a = rnd(0, 7),
      r = TOP * (0.45 + 0.5 * Math.sqrt(rnd()));
    dot(g, Math.cos(a) * r, Math.sin(a) * r, rx, ry, rnd(0, 7), colors[i % colors.length]);
  }
}
/* where water lies: x, z, radius */
const POOLS: Partial<Record<SeasonId, [number, number, number][]>> = {
  monsoon: [
    [-0.55, 0.55, 0.62],
    [0.8, 0.25, 0.42],
    [0.2, -0.75, 0.5],
  ],
  thulavarsham: [
    [-0.6, 0.6, 0.5],
    [0.75, -0.35, 0.34],
  ],
};

function topFloor(id: SeasonId, g: G) {
  const rnd = makeRandom(211);
  g.save();
  g.beginPath();
  g.arc(MID, MID, MID - 1, 0, 7);
  g.clip();
  if (id === 'summer') {
    g.fillStyle = 'rgba(218,178,118,0.66)';
    g.fillRect(0, 0, SIZE, SIZE);
    for (let i = 0; i < 260; i++)
      dot(g, rnd(-TOP, TOP), rnd(-TOP, TOP), 0.02, 0.02, 0, i % 2 ? '#f0d8a866' : '#9a744855');
    scatter(g, rnd, 90, ['#e0301a', '#f0521c', '#ffcc14'], 0.075, 0.045);
  } else if (id === 'winter') {
    for (let i = 0; i < 6; i++) patch(g, rnd, rnd(-1, 1), rnd(-1, 1), rnd(0.25, 0.55), 0.8, 'rgba(20,40,80,0.3)');
    for (let i = 0; i < 260; i++) dot(g, rnd(-TOP, TOP), rnd(-TOP, TOP), 0.012, 0.012, 0, '#e8f4ffcc');
    scatter(g, rnd, 26, ['#c98a1e', '#8a5a20', '#e0b040'], 0.14, 0.055);
  } else {
    g.fillStyle = id === 'monsoon' ? 'rgba(6,18,24,0.5)' : 'rgba(8,16,36,0.24)';
    g.fillRect(0, 0, SIZE, SIZE);
    if (id === 'monsoon')
      for (let i = 0; i < 14; i++) patch(g, rnd, rnd(-1.2, 1.2), rnd(-1.2, 1.2), 0.18, 0.7, 'rgba(34,74,28,0.55)');
    scatter(g, rnd, id === 'monsoon' ? 16 : 10, ['#2e6a2a', '#4a8a2e'], 0.11, 0.05);
  }
  g.restore();
}

/** the water itself, white, so that the sky's colour can be laid on it */
function water(id: SeasonId, g: G) {
  const rnd = makeRandom(212);
  for (const [x, z, r] of POOLS[id]!) {
    patch(g, rnd, x, z, r, 0.66, 'rgba(215,225,235,0.9)');
    patch(g, rnd, x - r * 0.2, z - r * 0.12, r * 0.45, 0.36, 'rgba(255,255,255,0.95)');
    g.strokeStyle = 'rgba(255,255,255,0.8)';
    g.lineWidth = 3;
    for (const k of id === 'monsoon' ? [0.3, 0.62] : []) {
      g.beginPath();
      g.ellipse(MID + (x + r * 0.2) * UNIT, MID + z * UNIT, r * k * UNIT, r * k * 0.6 * UNIT, 0, 0, 7);
      g.stroke();
    }
  }
}

/** what has run down the drum, or settled on it */
function side(id: SeasonId, g: G, w: number, h: number) {
  const rnd = makeRandom(213);
  const run = (color: string, n: number, long: [number, number], wide: [number, number]) => {
    for (let i = 0; i < n; i++) {
      const x = rnd(0, w),
        y = rnd(long[0], long[1]) * h,
        half = rnd(wide[0], wide[1]),
        fade = g.createLinearGradient(0, 0, 0, y);
      fade.addColorStop(0, color);
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fade;
      g.fillRect(x - half, 0, half * 2, y);
    }
  };
  if (id === 'monsoon') {
    g.fillStyle = 'rgba(8,20,28,0.32)';
    g.fillRect(0, 0, w, h);
    run('rgba(4,12,20,0.85)', 80, [0.4, 1], [3, 10]);
    run('rgba(200,225,235,0.5)', 26, [0.2, 0.8], [1, 2]);
    for (let i = 0; i < 420; i++) {
      g.fillStyle = i % 3 ? 'rgba(46,92,34,0.7)' : 'rgba(30,62,26,0.8)';
      g.beginPath();
      g.arc(rnd(0, w), h - rnd(0, 1) ** 2 * h * 0.4, rnd(3, 10), 0, 7);
      g.fill();
    }
  } else if (id === 'thulavarsham') run('rgba(6,14,32,0.6)', 36, [0.15, 0.6], [2, 6]);
  else if (id === 'summer') {
    const dust = g.createLinearGradient(0, 0, 0, h);
    dust.addColorStop(0, 'rgba(232,200,140,0.12)');
    dust.addColorStop(1, 'rgba(232,200,140,0.75)');
    g.fillStyle = dust;
    g.fillRect(0, 0, w, h);
    run('rgba(255,236,196,0.5)', 30, [0.2, 0.7], [3, 12]);
  } else run('rgba(210,230,255,0.28)', 50, [0.06, 0.3], [1, 3]);
}

/** `share` is how much of the day the season has; returns the parts and what keeps the water the sky's colour */
export function tank(id: SeasonId, share: number, at: THREE.Vector3, yaw: number) {
  const group = new THREE.Group();
  group.position.copy(at);
  group.rotation.y = yaw;
  const sheet = (map: THREE.Texture, geo: THREE.BufferGeometry, lit: boolean, y: number, order: number) => {
    const o = {map, transparent: true, depthWrite: false, opacity: share},
      m = new THREE.Mesh(geo, lit ? toon(0xffffff, o) : new THREE.MeshBasicMaterial(o));
    m.position.y = y;
    m.renderOrder = order;
    m.receiveShadow = lit;
    group.add(m);
    return m;
  };
  const flat = () => new THREE.CircleGeometry(TOP, 40).rotateX(-Math.PI / 2);
  const floor = sheet(
    canvasTex(SIZE, SIZE, g => topFloor(id, g)),
    flat(),
    true,
    0.014,
    1,
  );
  const pool = POOLS[id]
      ? sheet(
          canvasTex(SIZE, SIZE, g => water(id, g)),
          flat(),
          false,
          0.02,
          2,
        )
      : null,
    drum = new THREE.CylinderGeometry(DRUM, DRUM - 0.04, 2.25, 48, 1, true);
  sheet(
    canvasTex(1024, 256, (g, w, h) => side(id, g, w, h)),
    drum,
    true,
    -1.36,
    1,
  );
  const sky = new THREE.Color();
  return {
    group,
    update() {
      /* rain darkens whatever lies there, the dust of summer most of all */
      (floor.material as THREE.MeshToonMaterial).color.setScalar(1 - 0.5 * U.uSoak.value);
      if (!pool) return;
      sky.copy(U.uMid.value).lerp(U.uHor.value, 0.55);
      (pool.material as THREE.MeshBasicMaterial).color.copy(sky).multiplyScalar(0.95);
    },
  };
}
