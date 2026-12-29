/* Onam: the flower carpet grows ring by ring from Atham to Thiruvonam, a swing hangs from a tree by the water, small
 * marigold strings go round the doors and the stall fronts, and a flower seller has heaps of them on the pavement */
import * as THREE from 'three';
import {AVE, GY} from '@/engine/city/layout';
import {canvasTex} from '@/engine/lib/canvas';
import {toon} from '@/engine/lib/materials';
import {NARROW} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';
import {hung, windIn} from '@/engine/sky/wind';
import {SAND_TOP, sandbank} from './beach';
import {many, place, plain, type Placed} from './bits';
import {awning, balcony, claim, headline, spotsOf} from './first';
import {DOOR, EAVE, inFrame, points, tankRim} from './props';
import {box, cyl, merge, paint, rod, swag, v} from './shapes';
import {CHAI, chaiFrame, CONTACT, COVER, makeWalls, TRAVALET, UNITIDE} from './spots';
import words from './letters/onam';
import type {Dress, Stage, Zone} from './stage';
import {blade, blend, onathappan, plantain} from './models';
import {atTheDoor, brassLamp} from './setpiece';

const ORANGE = 0xf0700a,
  YELLOW = 0xf2ae08;

/* from the middle outward. Atham begins with white thumba and a touch of yellow */
const RING = ['#e8e2d0', '#d8600a', '#e09a08', '#96101c', '#36661c', '#6a1450'];
const EDGE = [0.2, 0.34, 0.49, 0.65, 0.8, 0.94];
const MOTIF: Record<number, [number, string]> = {1: [8, '#96101c'], 3: [10, '#e09a08'], 5: [16, '#e8e2d0']};

/** a ring's outer edge: round, pointed like petals, or scalloped */
function edgeOf(k: number, a: number) {
  const wave = [0, 0.026, 0, 0.034, 0, 0.022][k],
    n = [8, 8, 8, 10, 10, 24][k];
  return EDGE[k] + wave * (Math.abs(Math.cos((a * n) / 2)) * 2 - 1);
}

/** thousands of small petals laid side by side, so every border is a little ragged */
function carpet(rings: number, px: number) {
  return canvasTex(px, px, g => {
    const rnd = makeRandom(1),
      c = px / 2,
      pitch = px / (px > 512 ? 150 : 96),
      shade = new THREE.Color();
    g.clearRect(0, 0, px, px);
    for (let y = 0; y < px; y += pitch)
      for (let x = 0; x < px; x += pitch) {
        const sx = x + rnd(-0.5, 0.5) * pitch,
          sy = y + rnd(-0.5, 0.5) * pitch,
          dx = (sx - c) / c,
          dy = (sy - c) / c,
          r = Math.hypot(dx, dy),
          a = Math.atan2(dy, dx);
        let k = 0;
        while (k < rings && r > edgeOf(k, a)) k++;
        if (k === rings) continue;
        let color = k === 0 && r < 0.055 ? '#ffd21f' : RING[k];
        const motif = MOTIF[k];
        if (motif) {
          /* petals laid like a flower across the ring */
          const [n, other] = motif,
            step = (Math.PI * 2) / n,
            off = a - Math.round(a / step) * step,
            mid = (EDGE[k - 1] + EDGE[k]) / 2,
            half = (EDGE[k] - EDGE[k - 1]) / 2;
          if (Math.hypot((r - mid) / half, (off * r) / (half * 0.55)) < 1) color = other;
        }
        const turn = rnd(6.28),
          /* handfuls differ, and so does every petal */
          light = rnd(0.72, 1.12) * (0.92 + 0.1 * Math.sin(sx * 0.021 + sy * 0.017) * Math.sin(sy * 0.026));
        g.fillStyle = 'rgba(40,10,20,.55)';
        g.beginPath();
        g.ellipse(sx + pitch * 0.16, sy + pitch * 0.2, pitch * 0.82, pitch * 0.5, turn, 0, 7);
        g.fill();
        g.fillStyle = `#${shade.set(color).multiplyScalar(light).getHexString()}`;
        g.beginPath();
        g.ellipse(sx, sy, pitch * 0.82, pitch * 0.5, turn, 0, 7);
        g.fill();
      }
  });
}

/** the carpet on the floor: its picture, a low heaped rim of real petals, and a few that have strayed */
function pookalam(stage: Stage, key: Zone, at: THREE.Vector3, radius: number, map: THREE.Texture, rings: number) {
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 48).rotateX(-Math.PI / 2),
    toon(0xffffff, {map, alphaTest: 0.4}),
  );
  disc.position.copy(at).y += 0.02;
  /* heaped a little higher in the middle than at the edge */
  disc.receiveShadow = true;
  stage.mesh(key, disc);

  const rnd = makeRandom(Math.round(radius * 100) + rings),
    out: Placed[] = [],
    rim = stage.mobile ? 170 : 320,
    put = (r: number, a: number, y: number, tilt: number, color: string) =>
      out.push({
        at: place(
          at.clone().add(v(Math.cos(a) * r, y, Math.sin(a) * r)),
          -Math.PI / 2 + rnd(-tilt, tilt),
          rnd(-tilt, tilt),
          rnd(6.28),
          rnd(0.75, 1.25) * Math.min(1, 0.42 + radius * 0.42),
        ),
        color: new THREE.Color(color).getHex(),
      });
  for (let i = 0; i < rim; i++) {
    const a = (i / rim) * Math.PI * 2 + rnd(0.02);
    put(radius * (edgeOf(rings - 1, a) - rnd(0.005, 0.03)), a, rnd(0.025, 0.05), 0.5, RING[rings - 1]);
  }
  for (let i = 0; i < rim / 4; i++)
    put(radius * (EDGE[rings - 1] + rnd(0.02, 0.22)), rnd(6.28), 0.03, 0.15, RING[(rnd(rings) | 0) % rings]);
  /* loose petals over all of it, standing up from the rest: without them it is a printed mat */
  const loose = stage.mobile ? 420 : 1300;
  for (let i = 0; i < loose; i++) {
    const r = Math.sqrt((i + 0.5) / loose) * EDGE[rings - 1] * 0.99,
      a = i * 2.39996;
    let k = 0;
    while (k < rings - 1 && r > edgeOf(k, a)) k++;
    let color = RING[k];
    const motif = MOTIF[k];
    if (motif) {
      const [n, other] = motif,
        step = (Math.PI * 2) / n,
        off = a - Math.round(a / step) * step,
        mid = (EDGE[k - 1] + EDGE[k]) / 2,
        half = (EDGE[k] - EDGE[k - 1]) / 2;
      if (Math.hypot((r - mid) / half, (off * r) / (half * 0.55)) < 1) color = other;
    }
    put(radius * r, a, rnd(0.024, 0.05), 0.75, color);
  }
  /* a petal: cupped, broad at the tip */
  const petal = new THREE.PlaneGeometry(0.1, 0.066, 3, 2),
    q = petal.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const f = q.getX(i) / 0.1 + 0.5,
      s = q.getY(i) / 0.033;
    q.setXYZ(
      i,
      q.getX(i),
      q.getY(i) * (0.35 + 0.75 * Math.sin(Math.PI * (0.12 + f * 0.7))),
      0.02 * s * s + 0.022 * f * f,
    );
  }
  petal.computeVertexNormals();
  many(stage, key, petal, toon(0xffffff, {side: THREE.DoubleSide, surface: 'fabric'}), out);
}

/** marigold heads, 9 cm across, threaded close along a path: orange and yellow in runs */
function string(into: Placed[], path: THREE.Vector3[], size = 1) {
  const step = 0.085 * size;
  let left = 0;
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      long = a.distanceTo(b);
    for (; left < long; left += step) {
      const n = into.length;
      into.push({
        at: place(a.clone().lerp(b, left / long), n * 1.3, n * 2.1, 0, size),
        color: ((n / 4) | 0) % 2 ? YELLOW : ORANGE,
      });
    }
    left -= long;
  }
}
const head = () => new THREE.IcosahedronGeometry(0.052, 0);
const hangHeads = (stage: Stage, key: Zone, list: Placed[]) => many(stage, key, head(), toon(0xffffff), list);

/** a cloud of single leaves, lighter on top */
function foliage(r: number, color: number, seed: number, leaves: number) {
  const rnd = makeRandom(seed + 60),
    parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < leaves; i++) {
    const y = 1 - (2 * (i + 0.5)) / leaves,
      a = i * 2.39996,
      out = Math.sqrt(1 - y * y),
      d = r * rnd(0.55, 1.05);
    parts.push(
      blade(rnd(0.32, 0.5), 0.1, 0.12, blend(color, 0xa8c85a, 0.1 + 0.3 * Math.max(0, y) + rnd(0.12)).getHex(), 0.3, 2)
        .rotateZ(rnd(-0.6, 0.4))
        .rotateY(rnd(6.28))
        .translate(Math.cos(a) * out * d, y * d * 0.72, Math.sin(a) * out * d),
    );
  }
  return merge(parts);
}

/** an oonjal from a stout limb of a tree on the sand: two long ropes and a plank, a little flower wound at the ends */
function swing(stage: Stage) {
  const frame = stage.stopFrame(TRAVALET),
    /* to the left of him: the ferry and the card have the right of the picture */
    x = NARROW ? -2.9 : -7.5,
    z = NARROW ? -13 : -18,
    rope = 5.2,
    top = SAND_TOP + 0.8 + rope,
    bark = 0x6b4a32;
  sandbank(stage, TRAVALET, frame, x - 1, z - 0.4, 4.4, 3);

  const foot = v(x - 2.3, SAND_TOP - 0.2, z - 0.6),
    fork = v(x - 1.9, top + 0.1, z - 0.3);
  stage.add(TRAVALET, rod(foot, fork, 0.46, bark, 8), frame);
  stage.add(TRAVALET, rod(fork, v(x + 1.6, top + 0.15, z), 0.24, bark, 7), frame);
  stage.add(TRAVALET, rod(fork, v(x - 2.2, top + 2.2, z - 0.8), 0.3, bark, 6), frame);
  stage.add(TRAVALET, rod(v(x - 2.1, top - 1.6, z - 0.4), v(x - 4, top + 1, z), 0.18, bark, 5), frame);
  const rnd = makeRandom(91),
    leaf = [0x2f6b34, 0x3f8040, 0x4f8f3a];
  for (let i = 0; i < 13; i++) {
    const g = foliage(rnd(0.85, 1.35), leaf[i % 3], i, stage.mobile ? 60 : 170);
    g.translate(x - (1.7 + rnd(-2.4, 2.6)), top + 2.1 + rnd(-0.7, 1.2), z - 0.8 + rnd(-1.2, 1));
    stage.fine(TRAVALET, g, frame);
  }

  /* the moving part hangs from the limb */
  const moving = new THREE.Group(),
    parts = [box(1.8, 0.26, 0.7, 0, -rope, 0, 0x2e160c)];
  for (const s of [-0.75, 0.75]) {
    parts.push(rod(v(s, 0, 0), v(s, -rope, 0), 0.09, 0x4a2a1c, 5));
    /* wound with flowers from the plank up, as an Onam swing is */
    for (let i = 0; i < 30; i++) {
      const a = i * 1.4;
      parts.push(
        paint(new THREE.IcosahedronGeometry(0.13, 0), [ORANGE, ORANGE, YELLOW, 0xfdfbf2][((i / 2) % 4) | 0]).translate(
          s + Math.cos(a) * 0.07,
          -rope + 0.15 + i * 0.16,
          Math.sin(a) * 0.07,
        ),
      );
    }
  }
  const mesh = new THREE.Mesh(merge(parts), toon(0xffffff, {vertexColors: true}));
  mesh.castShadow = true;
  moving.add(mesh);
  moving.name = 'oonjal';
  const pivot = new THREE.Group(),
    turn = -0.3;
  pivot.applyMatrix4(inFrame(frame, x + 0.4, top + 0.05, z, turn));
  pivot.add(moving);
  stage.mesh(TRAVALET, pivot);
  /* nobody on it: the wind stirs it, at the rate its ropes give */
  const yaw = (stage.engine.places[TRAVALET].azimuth * Math.PI) / 180 + turn;
  if (!stage.calm) stage.tick(t => (moving.rotation.x = -hung(rope, t, 0, windIn(yaw).z, 0.07, 0.11)));
}

/** a flower seller's bench on the pavement: heaps of marigold, white and red, strings hung above */
function flowerStall(stage: Stage, frame: THREE.Matrix4) {
  const parts = [box(3.6, 0.12, 1.4, 0, 1.2, 0, 0xb98a5c)];
  for (const x of [-1.7, 1.7]) {
    parts.push(rod(v(x, 0, -0.55), v(x, 3.4, -0.55), 0.06, 0x5a3324));
    for (const z of [-0.55, 0.55]) parts.push(box(0.14, 1.2, 0.14, x, 0.6, z, 0x5a3324));
  }
  parts.push(rod(v(-1.75, 3.35, -0.55), v(1.75, 3.35, -0.55), 0.05, 0x5a3324));
  [ORANGE, YELLOW, 0xfdfbf2, 0xd5202f].forEach((c, i) => {
    const x = -1.32 + i * 0.88;
    parts.push(cyl(0.46, 0.5, 0.2, x, 1.36, 0.1, 0x9c7048, 12));
    parts.push(cyl(0.06, 0.42, 0.42, x, 1.66, 0.1, c, 12));
  });
  plain(stage, 'city', parts, frame);
  const heads: Placed[] = [];
  for (let i = 0; i < 8; i++) {
    const x = -1.55 + i * 0.44;
    string(heads, points(frame, [x, 3.3, -0.5], [x, 2.1 + (i % 3) * 0.2, -0.5]), 2);
  }
  hangHeads(stage, 'city', heads);
}

/** what the first stop sees of Onam week: flower strings down the fronts, the tank garlanded, a small pookalam on
 * its lid, and the flower sellers' heaps on mats along the pavement */
function firstStop(stage: Stage, slot: number, map: THREE.Texture, rings: number) {
  headline(stage, slot, ['HAPPY ONAM'], {bg: '#f7efd8', fg: '#8a1220', trim: '#c8982e', words});
  const wall = makeWalls(stage),
    heads: Placed[] = [],
    tones = [ORANGE, YELLOW, ORANGE, 0xfdfbf2];
  for (const [from, to, step, foot, size] of [
    [-38, -66, 2.2, 19, 4.6],
    [-84, -136, 3.2, 17, 6],
  ]) {
    let n = 0;
    for (let z = from; z > to; z -= stage.mobile ? step * 1.8 : step, n++) {
      if (!wall(1, 24, z)) continue;
      const at = heads.length;
      string(heads, [v(AVE - 0.3, 31, z), v(AVE - 0.3, foot + (n % 2) * 2, z)], size);
      for (let i = at; i < heads.length; i++) heads[i].color = tones[n % 4];
      string(heads, swag(v(AVE - 0.35, 31, z), v(AVE - 0.35, 31, z - step), 1.4, 8), size);
    }
  }
  many(stage, 'city', new THREE.OctahedronGeometry(0.052, 0), toon(0xffffff, {emissive: 0x2a1600}), heads);

  const round = tankRim(stage, -0.3, 1.68, 5),
    around: Placed[] = [];
  for (let i = 1; i < round.length; i++) {
    string(around, swag(round[i - 1], round[i], 0.55, 10), 1.4);
    string(around, [round[i - 1], v(round[i - 1].x, round[i - 1].y - 0.9, round[i - 1].z)], 1.3);
  }
  hangHeads(stage, 'city', around);

  const tank = stage.stopFrame(COVER);
  pookalam(stage, COVER, v(-0.85, 0.01, 0.85).applyMatrix4(tank), 0.52, map, rings);

  for (const [z, y] of spotsOf(slot)) {
    const frame = balcony(stage, z, y);
    awning(stage, frame, 0xe8690f, 0xffd21f);
    for (const x of [-3.3, 3.3]) stage.fine('city', plantain(3.1), inFrame(frame, x, 0, 1.5, x, 1));
  }
  /* flower sellers' mats along the pavement, heaped, nobody at them */
  for (let z = -84; z > -132; z -= 9) {
    const x = AVE - 1.7;
    stage.soft('city', box(2.6, 0.08, 6, x, GY + 0.05, z, 0xb98a5c));
    [ORANGE, YELLOW, 0xfdfbf2].forEach((c, i) =>
      stage.add('city', cyl(0.12, 1, 1.25, x, GY + 0.7, z - 1.9 + i * 1.9, c, 10)),
    );
  }
}

export const onam: Dress = (stage, about) => {
  const map = carpet(about.rings, stage.mobile ? 512 : 1024),
    team = stage.stopFrame(UNITIDE),
    home = stage.stopFrame(CONTACT),
    house = stage.houseFrame();
  pookalam(stage, UNITIDE, v(-2.2, 0, 1.1).applyMatrix4(team), 1.3, map, about.rings);
  const near = NARROW ? v(-1.15, -0.5, 1) : v(-1.62, -0.5, 1.9);
  pookalam(stage, CONTACT, near.clone().applyMatrix4(home), NARROW ? 0.8 : 1.25, map, about.rings);
  /* Thrikkakara Appan in the middle of it, a big one between two small, and the lamp beside */
  brassLamp(stage, atTheDoor(stage, -1.35, 2.9), 0, 0, 1.5);
  for (const [spot, k] of [
    [near.clone().applyMatrix4(home), NARROW ? 0.75 : 1],
    [v(-2.2, 0, 1.1).applyMatrix4(team), 1],
  ] as const)
    for (const [dx, size] of [
      [0, 0.62],
      [-0.36, 0.4],
      [0.36, 0.4],
    ])
      stage.fine(
        k === 1 && spot.z > -600 ? UNITIDE : CONTACT,
        onathappan(size * k),
        new THREE.Matrix4()
          .makeRotationY(0.25)
          .setPosition(spot.x + dx * k, spot.y + 0.03, spot.z - Math.abs(dx) * 0.1),
      );
  swing(stage);
  firstStop(stage, claim(stage), map, about.rings);
  /* on the pavement ahead of the first stop, facing across the street */
  flowerStall(stage, inFrame(new THREE.Matrix4(), 11.9, 0.5, -197, -Math.PI / 2, 1.25));

  /* round the door and along the eave */
  const door: Placed[] = [],
    [left, topLeft, topRight, right] = DOOR.map(([x, y, z]) => v(x, y, z + 0.08).applyMatrix4(house));
  string(door, [left.clone().lerp(topLeft, 0.25), topLeft, topRight, right.clone().lerp(topRight, 0.25)]);
  for (const x of [0.35, 0.65, 0.95, 1.25, 1.55])
    string(door, points(house, [x, 2.94, 1.9], [x, 2.66 + (x === 0.95 ? -0.1 : 0), 1.9]), 0.8);
  const eave = points(house, ...EAVE.map(([x, y, z]) => [x, y - 0.1, z + 0.06]));
  for (let i = 1; i < eave.length; i++) string(door, swag(eave[i - 1], eave[i], 0.3, 10));
  hangHeads(stage, CONTACT, door);

  const stalls: Placed[] = [];
  for (const spot of CHAI) {
    const frame = chaiFrame(spot);
    for (const [a, b] of [
      [-1.4, 0],
      [0, 1.4],
    ])
      string(
        stalls,
        swag(...(points(frame, [a, 2.92, 1.16], [b, 2.92, 1.16]) as [THREE.Vector3, THREE.Vector3]), 0.4, 10),
        1.4,
      );
  }
  hangHeads(stage, 'city', stalls);
  about.festoon = [YELLOW, ORANGE, 0xfff6e2];
};
