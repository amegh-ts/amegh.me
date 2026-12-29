/* the turn of the year in Kozhikode. By day: rings and strings of bulbs, and the coming year written in bulbs on
 * one roof. There is no public display, so the sky stays empty until dark; then a neighbour's shell now and then,
 * far behind the buildings, and many of them from 11:55 at night to half past twelve */
import {query} from '@/app/forced';
import * as THREE from 'three';
import {kozhikodeToday} from '@/content/festivals';
import {NARROW} from '@/engine/lib/props';
import {claim, headline} from './first';
import {AVE} from '@/engine/city/layout';
import {makeRandom} from '@/engine/lib/random';
import {U} from '@/engine/sky/uniforms';
import {FULL, GRAVITY, wind} from '@/engine/sky/wind';
import {minutesThere} from '@/features/weather/mood';
import {homeWall, streetLine, STREET_LINES, tankRim} from './props';
import {rod, v} from './shapes';
import {softDot} from './stage';
import {teamLine, TRAVALET, UNITIDE} from './spots';
import words from './letters/newyear';
import type {Dress, Stage} from './stage';
import {curtain, curtainGlow} from './curtain';
import {bent, plumCake, STEEL} from './models';
import {lay, onTheLid} from './setpiece';

const COLORS = [0xffd23f, 0xff5a6e, 0x5ad1ff, 0x8dff9a, 0xff8ae0, 0xfff1d0];
const LIVES = 2.8,
  /** seconds a shell climbs before it opens */ RISE = 1.3,
  /** air on a spark, per second */ DRAG = 2.2;
/** a spark `t` seconds old, thrown at speed 1: how far it has gone, and how far gravity has pulled it down */
export function flight(t: number) {
  const reach = (1 - Math.exp(-DRAG * t)) / DRAG;
  return {reach, fall: (GRAVITY / DRAG) * (t - reach)};
}
/* each spark drags fainter ones behind it: how many seconds behind, how solid */
const TAIL = [
  [0, 1],
  [0.06, 0.85],
  [0.14, 0.6],
  [0.25, 0.38],
  [0.4, 0.2],
];

/** seconds between shells: 0 by day, seldom through the evening, thick and fast around midnight (Kozhikode time) */
export function shellGap(minutes: number, dark: number) {
  if (dark < 0.8) return 0;
  return minutes >= 23 * 60 + 55 || minutes < 30 ? 0.75 : 6;
}

function minutesNow() {
  const hour = new URLSearchParams(query()).get('hour');
  return hour !== null && Number.isFinite(Number(hour)) ? Number(hour) * 60 : minutesThere(new Date());
}

function fireworks(stage: Stage) {
  const rnd = makeRandom(101),
    {camera, scene} = stage.engine,
    N = stage.mobile ? 60 : 100,
    TRAIL = 12;
  /* spread evenly over a ball, a shell's stars in an outer and an inner layer */
  const ways = Array.from({length: N}, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / N,
      r = Math.sqrt(1 - y * y),
      a = i * 2.39996;
    return v(Math.cos(a) * r, y, Math.sin(a) * r).multiplyScalar(i % 4 ? 1 : 0.55);
  });
  const points = (count: number, alphas: number[], size: number) => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    geo.setAttribute(
      'color',
      new THREE.Float32BufferAttribute(
        alphas.flatMap(a => [1, 1, 1, a]),
        4,
      ),
    );
    const mat = new THREE.PointsMaterial({
        map: softDot(),
        size,
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        fog: false,
      }),
      p = new THREE.Points(geo, mat);
    p.frustumCulled = false;
    p.visible = false;
    stage.root.add(p);
    return {p, geo, mat};
  };
  const shells = Array.from({length: stage.mobile ? 3 : 4}, () => ({
    stars: points(N * TAIL.length, Array.from({length: N}, () => TAIL.map(t => t[1])).flat(), 6),
    trail: points(
      TRAIL,
      Array.from({length: TRAIL}, (_, i) => 0.85 * (1 - i / TRAIL)),
      2.2,
    ),
    flash: points(1, [1], 34),
    born: -99,
    at: v(0, 0, 0),
    size: 1,
  }));

  /* the sky must be open where a shell goes: nothing built in front of it or behind it, and not by the sun */
  const walls = scene.children.filter(o => o instanceof THREE.InstancedMesh && !!o.geometry.attributes.aInfo),
    ray = new THREE.Raycaster(),
    way = v(0, 0, 0),
    probe = v(0, 0, 0),
    right = v(0, 0, 0);
  const open = (at: THREE.Vector3, size: number) => {
    if (way.copy(at).sub(camera.position).normalize().angleTo(U.uSun.value) < 0.2) return false;
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    return [
      [0, 0],
      [size * 0.5, 0],
      [-size * 0.5, 0],
      [0, -size * 0.4],
    ].every(([x, y]) => {
      probe.copy(at).addScaledVector(right, x);
      probe.y += y;
      ray.set(camera.position, probe.sub(camera.position).normalize());
      return !ray.intersectObjects(walls, false).length;
    });
  };
  /* a place in the top of the picture where there is nothing but sky, far behind what can be seen */
  const find = (at: THREE.Vector3, size: number) => {
    for (let tries = 0; tries < 16; tries++) {
      probe.set(rnd(-0.9, 0.9), rnd(0.25, 0.95), 0.5).unproject(camera);
      at.copy(probe.sub(camera.position).normalize()).multiplyScalar(rnd(240, 340)).add(camera.position);
      if (at.y >= 62 && at.y <= 135 && open(at, size)) return true;
    }
    return false;
  };

  let next = 0,
    last = -99,
    wait = 1.5,
    count = 0;
  stage.tick(t => {
    const gap = shellGap(minutesNow(), stage.sky.lit);
    if (gap && t - last >= wait) {
      const s = shells[next],
        /* 25 to 70 units across: smaller ones fit narrower gaps */
        size = rnd(12.5, 35),
        /* only in open sky, behind the buildings: where none shows, nothing is fired */
        fits = [size, 12.5].find(r => find(s.at, r));
      if (fits) {
        s.born = t;
        s.size = fits;
        s.stars.mat.color.set(COLORS[count++ % COLORS.length]);
        s.flash.mat.color.set(0xfff6dc);
        s.trail.mat.color.set(0xffd9a0);
        next = (next + 1) % shells.length;
      }
      last = t;
      wait = fits ? gap * rnd(0.6, 1.5) : 0.3;
    }
    for (const s of shells) {
      const since = t - s.born,
        open = since - RISE;
      s.trail.p.visible = since >= 0 && open < 0.25;
      s.flash.p.visible = open >= 0 && open < 0.14;
      s.stars.p.visible = open >= 0 && open < LIVES;
      if (s.trail.p.visible) {
        /* climbing fast and slowing, a thin line of sparks below it */
        const p = s.trail.geo.attributes.position;
        for (let i = 0; i < TRAIL; i++) {
          const k = Math.max(0, Math.min(1, (since - i * 0.05) / RISE));
          p.setXYZ(i, s.at.x, s.at.y - 70 * (1 - k) * (1 - k), s.at.z);
        }
        p.needsUpdate = true;
      }
      if (s.flash.p.visible) {
        s.flash.geo.attributes.position.setXYZ(0, s.at.x, s.at.y, s.at.z);
        s.flash.geo.attributes.position.needsUpdate = true;
        s.flash.mat.opacity = 1 - open / 0.14;
        s.flash.mat.size = 34;
      }
      if (!s.stars.p.visible) continue;
      const p = s.stars.geo.attributes.position;
      TAIL.forEach(([behind], k) => {
        const age = Math.max(0, open - behind),
          {reach, fall} = flight(age),
          /* thrown hard, stopped by the air, then drooping and carried off */
          out = reach * DRAG * s.size,
          drift = (age - reach) * wind.strength * FULL * 0.5,
          x = s.at.x + wind.x * drift,
          z = s.at.z + wind.z * drift;
        for (let i = 0; i < N; i++)
          p.setXYZ(i * TAIL.length + k, x + ways[i].x * out, s.at.y + ways[i].y * out - fall, z + ways[i].z * out);
      });
      p.needsUpdate = true;
      const gone = open / LIVES;
      s.stars.mat.opacity = 1 - gone * gone;
      s.stars.mat.size = 8 - 3.5 * gone;
    }
  });
}

/* how a sign maker bends each figure: strokes of points, 0 to 1 across and 0 to 1 up */
const oval = (x: number, y: number, rx: number, ry: number, from = 0, to = 1, n = 12) =>
  Array.from({length: n + 1}, (_, i) => {
    const a = (from + ((to - from) * i) / n) * Math.PI * 2;
    return [x + Math.sin(a) * rx, y + Math.cos(a) * ry];
  });
const FIGURES: number[][][][] = [
  [oval(0.5, 0.5, 0.5, 0.5)],
  [
    [
      [0.2, 0.78],
      [0.55, 1],
      [0.55, 0.5],
      [0.55, 0],
    ],
  ],
  [[...oval(0.5, 0.7, 0.48, 0.3, -0.24, 0.36, 9), [0.5, 0.26], [0.02, 0.0], [0.5, 0.0], [1, 0.0]]],
  [[...oval(0.48, 0.75, 0.42, 0.25, -0.2, 0.47, 8), ...oval(0.48, 0.27, 0.5, 0.27, 0.03, 0.72, 9)]],
  [
    [
      [0.72, 0],
      [0.72, 0.5],
      [0.72, 1],
      [0.0, 0.3],
      [0.5, 0.3],
      [1, 0.3],
    ],
  ],
  [[[0.92, 1], [0.5, 1], [0.14, 1], [0.08, 0.56], ...oval(0.46, 0.32, 0.52, 0.32, -0.06, 0.7, 9)]],
  [[[0.8, 0.98], [0.3, 0.75], ...oval(0.5, 0.3, 0.48, 0.3, -0.25, 0.75, 12)]],
  [
    [
      [0.02, 1],
      [0.5, 1],
      [0.98, 1],
      [0.62, 0.5],
      [0.36, 0],
    ],
  ],
  [oval(0.5, 0.76, 0.4, 0.24), oval(0.5, 0.26, 0.5, 0.26)],
  [[...oval(0.5, 0.7, 0.48, 0.3, 0.25, 1.25, 12), [0.7, 0.25], [0.2, 0.02]]],
];

/** the year that is coming (or has just come), as the squares here are lit for it: figures in metal troughs with a
 * tube of light bent along each, bulbs down their edges, on a frame of angle iron out from the wall */
function yearSign(stage: Stage) {
  const {date} = kozhikodeToday(),
    year = String(Number(date.slice(0, 4)) + (date.slice(5, 7) === '12' ? 1 : 0)),
    /* narrower on a phone, where the hero has the middle of the picture */
    wide = NARROW ? 0.95 : 1.15,
    tall = NARROW ? 2.4 : 2.5,
    gap = NARROW ? 0.36 : 0.44,
    board = year.length * wide + (year.length + 1) * gap,
    /* out from the front of a building ahead of the first stop, under the first flight */
    /* an upright phone at the first stop sees the right side only */
    side = NARROW ? 1 : -1,
    middle = v(side * (AVE - board / 2 - (NARROW ? 0.25 : 1.7)), NARROW ? 21.5 : 18.8, -46),
    left = middle.x - board / 2 + gap,
    low = middle.y - tall / 2,
    iron = 0x55555c,
    bar = (a: THREE.Vector3, b: THREE.Vector3, r = 0.05) => stage.fine('city', bent([a, b], r, iron, STEEL, 1, 5));
  for (const y of [-0.34, 0, 0.34]) {
    const h = middle.y + y * tall;
    bar(v(middle.x - board / 2, h, middle.z - 0.12), v(middle.x + board / 2 + side * 0.4, h, middle.z - 0.12));
  }
  for (let i = 0; i <= year.length; i++) {
    const x = middle.x - board / 2 + (i * board) / year.length;
    bar(v(x, low - 0.25, middle.z - 0.16), v(x, low + tall + 0.25, middle.z - 0.16));
  }
  for (const y of [-1.2, 1.2])
    stage.bracket(
      'city',
      v(side * AVE, middle.y + y, middle.z - 0.18),
      v(side * (AVE - board - (NARROW ? -0.2 : 1.25)), middle.y + y, middle.z - 0.18),
    );
  [...year].forEach((digit, n) => {
    const x = left + n * (wide + gap);
    for (const stroke of FIGURES[Number(digit)]) {
      const path = stroke.map(([a, b]) => v(x + a * wide, low + b * tall, middle.z)),
        moved = (dz: number) => path.map(p => p.clone().setZ(p.z + dz)),
        steps = stage.mobile ? 24 : 44;
      stage.fine('city', bent(path, 0.2, 0xa8182e, [0.35, 0.3, 0], steps, 8).scale(1, 1, 1));
      stage.fine('city', bent(moved(0.13), 0.12, 0xf4ead0, [0.4, 0, 0.5], steps, 6));
      stage.fine('city', bent(moved(0.23), 0.052, 0xffe2a0, [0.3, 0, 2.6], steps, 6));
      const curve = new THREE.CatmullRomCurve3(moved(0.2)),
        bulbs = Math.round(curve.getLength() / 0.36);
      stage.lights(curve.getSpacedPoints(Math.max(2, bulbs >> 1)), [0xffd070], 0, 0.36, 1.5);
      stage.halo(curve.getPointAt(0.3), 0xffb850);
      stage.halo(curve.getPointAt(0.75), 0xffb850);
    }
  });
}

export const newyear: Dress = (stage, about) => {
  const many = [0xffd76a, 0xff6a9c, 0xfff3d0, 0x6fd0ff, 0x8dffb0];
  STREET_LINES.forEach((line, i) => {
    const [z, y] = line;
    stage.lights(streetLine([z - 9, y + 2.5], i + 1), many, 1, 0.75);
  });
  stage.lights(tankRim(stage, -0.7, 1.64), many, 0.16, 0.22);
  stage.lights(homeWall(stage), many, 0.42, 0.3);
  const at = (stop: number, x: number, y: number, z: number) => v(x, y, z).applyMatrix4(stage.stopFrame(stop));
  /* the jetty's pole stands where December's star does: apart from the signpost */
  const [px, high] = NARROW ? [-1.55, 3.2] : [2.45, 2.2];
  const team = teamLine(stage);
  team.feet.forEach((foot, i) => stage.add(UNITIDE, rod(foot, team.tops[i], 0.075, 0xb08a4a)));
  stage.add(TRAVALET, rod(at(TRAVALET, px, 0, -2.25), at(TRAVALET, px, high, -2.25), 0.075, 0xb08a4a));
  stage.lights([team.tops[0], team.at(-7.2, 5.5), team.tops[1]], many, 0.5, 0.36);
  stage.lights([at(TRAVALET, px, high - 0.05, -2.25), at(TRAVALET, NARROW ? -2.6 : 2.45, 0.8, 1.6)], many, 0.3, 0.3);
  yearSign(stage);
  /* warm white let down the fronts, as the square at Mananchira is lit for the last week of the year */
  const glows = {at: [] as THREE.Vector3[], tint: [] as number[]};
  curtain(stage, glows, -82, -132, stage.mobile ? 6 : 3, 30, 13, [0xffd88a, 0xfff0d0]);
  curtainGlow(stage, glows);
  lay(stage, onTheLid(stage, 0.72), plumCake(), 0, 0, 0, 0, 0.6);
  headline(stage, claim(stage), ['HAPPY NEW YEAR'], {bg: '#1b1440', fg: '#ffd76a', trim: '#ff6a9c', words}, false);
  if (!stage.calm) fireworks(stage);
  else {
    /* without motion: a still glow low over the buildings down the avenue, after dark */
    for (const [x, y, c] of [
      [-30, 62, 0xffd23f],
      [24, 74, 0xff8ae0],
    ]) {
      const p = v(x, y, -420);
      stage.halo(p, c);
    }
  }
  about.festoon = many;
};
