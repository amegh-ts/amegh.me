/* the task board as a real thing: a powder-coated steel frame, cork faces, worn headers, paper cards with thickness and
   pins. The moves are those of the original, line for line */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {GRAVITY} from '@/engine/sky/wind';
import type {SceneFrame} from '@/engine/core/types';
import {canvasTex} from '@/engine/lib/canvas';
import {flat, toon} from '@/engine/lib/materials';
import {worn} from '@/engine/villains/kit';
import {V} from '@/engine/lib/math';
import {NARROW, strand} from '@/engine/lib/props';
import {splat} from '@/engine/lib/webbing';
import {makeRandom} from '@/engine/lib/random';
import {mesh} from '@/engine/lib/shapes';
import {WORK, type Work} from './work';

/* he works the task board by hand: web a card, rip it off, catch it, throw it onto the next column */
/* the board stands to his right at an angle, DONE closest to him */
export const BOARD = {
  x: NARROW ? -2.45 : -3.9,
  z: NARROW ? -2.7 : -2,
  turn: 0.45,
  size: NARROW ? 0.76 : 0.85,
  half: NARROW ? 2.35 : 2.95,
};
/* [card, from column, from row, to column, to row] */
const MOVES = [
  [2, 1, 0, 2, 0],
  [0, 0, 0, 1, 0],
  [3, 1, 1, 2, 1],
  [1, 0, 1, 1, 1],
  [0, 1, 0, 2, 2],
  [1, 1, 1, 2, 3],
];
const HOME = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
];

/** how a card hangs, and the way its face looks */
const HANGS = new THREE.Quaternion(),
  FACING = V(0, 0, 1);

/** one part of a merged shape: where it goes, and its paint in the corners */
function piece(geo: THREE.BufferGeometry, color: number, x: number, y: number, z: number) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  g.translate(x, y, z);
  const n = g.attributes.position.count,
    c = new THREE.Color(color),
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const rounded = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 2, r);

/** dark cork behind the cards: speckle, old pin holes and the pale shapes where cards hung for weeks */
function cork() {
  return canvasTex(256, 512, (g, w, h) => {
    const rnd = makeRandom(91);
    g.fillStyle = '#8a6a4a';
    g.fillRect(0, 0, w, h);
    /* pressed granules, light and dark */
    for (let i = 0; i < 4200; i++) {
      g.fillStyle = ['#a9855c', '#6b4d33', '#b99a6e', '#4c3525'][i % 4]!;
      g.globalAlpha = rnd(0.25, 0.8);
      g.beginPath();
      g.ellipse(rnd(0, w), rnd(0, h), rnd(1, 3.4), rnd(0.8, 2.4), rnd(0, 3), 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    /* where cards hang: the cork there has not faded, a thin shadow lies under each place, and the pins have left holes */
    for (let r = 0; r < 4; r++) {
      const y = (0.45 + 0.86 * r) * (h / 3.62) - 49;
      g.fillStyle = 'rgba(60,36,18,.2)';
      g.fillRect(16, y, w - 32, 98);
      g.fillStyle = 'rgba(25,14,8,.5)';
      g.fillRect(19, y + 98, w - 33, 3);
      g.fillRect(w - 16, y + 3, 3, 96);
      g.strokeStyle = 'rgba(240,220,190,.3)';
      g.lineWidth = 2;
      g.setLineDash([9, 7]);
      g.strokeRect(16, y, w - 32, 98);
      g.setLineDash([]);
      g.fillStyle = '#1c110a';
      for (const [x, dy] of [
        [w / 2 - 4, 12],
        [w / 2 + 7, 17],
      ]) {
        g.beginPath();
        g.arc(x!, y + dy!, 2.2, 0, 7);
        g.fill();
      }
    }
    for (let i = 0; i < 70; i++) {
      g.fillStyle = '#24170e';
      g.fillRect(rnd(8, w - 8), rnd(8, h - 8), 2, 2);
    }
    const shade = g.createLinearGradient(0, 0, 0, h);
    shade.addColorStop(0, 'rgba(0,0,0,.28)');
    shade.addColorStop(0.12, 'rgba(0,0,0,0)');
    g.fillStyle = shade;
    g.fillRect(0, 0, w, h);
  });
}

/** the card label over a column, scuffed and a little chipped */
function header(name: string, seed: number) {
  return canvasTex(512, 154, (g, W, H) => {
    const rnd = makeRandom(seed);
    g.fillStyle = '#f1e6cd';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = 'rgba(110,80,50,.07)';
      g.beginPath();
      g.arc(rnd(0, W), rnd(0, H), rnd(3, 22), 0, 7);
      g.fill();
    }
    g.strokeStyle = '#1a1620';
    g.lineWidth = 12;
    g.strokeRect(6, 6, W - 12, H - 12);
    g.fillStyle = '#15121a';
    g.font = `${H * 0.66}px Bangers, Impact, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name, W / 2, H * 0.55, W * 0.9);
    g.strokeStyle = 'rgba(245,238,222,.55)';
    for (let i = 0; i < 40; i++) {
      const x = rnd(0, W),
        y = rnd(0, H);
      g.lineWidth = rnd(1, 2.5);
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + rnd(-30, 30), y + rnd(-5, 5));
      g.stroke();
    }
  });
}

/** of a card's picture, the share above this is its face; below is bare white for edges and pin */
const FACE = 105 / 128,
  BARE = 0.08;

/** a paper card with thickness, its lower corners lifting a little, and the pin that holds it */
function paper(pin: number) {
  const slab = new THREE.BoxGeometry(1.75, 0.72, 0.056, 8, 3, 1),
    at = slab.attributes.position,
    normal = slab.attributes.normal,
    uv = slab.attributes.uv,
    colour = new Float32Array(at.count * 3),
    face = new THREE.Color(0xffffff),
    edge = new THREE.Color(0xb3a283),
    back = new THREE.Color(0xe6dcc4);
  for (let i = 0; i < at.count; i++) {
    const front = normal.getZ(i) > 0.5;
    if (front) uv.setY(i, 1 - FACE + uv.getY(i) * FACE);
    else uv.setXY(i, 0.5, BARE);
    (front ? face : normal.getZ(i) < -0.5 ? back : edge).toArray(colour, i * 3);
    const x = at.getX(i) / 0.875;
    at.setZ(i, at.getZ(i) + 0.022 * x * x * Math.max(0, -at.getY(i) / 0.36));
  }
  slab.setAttribute('color', new THREE.BufferAttribute(colour, 3));
  const head = piece(new THREE.SphereGeometry(0.052, 10, 8), pin, 0, 0.27, 0.075),
    neck = piece(new THREE.CylinderGeometry(0.02, 0.032, 0.05, 10).rotateX(Math.PI / 2), pin, 0, 0.27, 0.042);
  for (const g of [head, neck]) {
    const own = g.attributes.uv;
    for (let i = 0; i < own.count; i++) own.setXY(i, 0.5, BARE);
  }
  return mergeGeometries([slab.toNonIndexed(), head, neck]);
}

/** the soft dark where a card all but touches the board */
function contact() {
  const map = canvasTex(128, 64, (g, w, h) => {
    g.filter = 'blur(7px)';
    g.fillStyle = '#000';
    g.fillRect(12, 12, w - 24, h - 24);
  });
  return new THREE.MeshBasicMaterial({map, transparent: true, opacity: 0.55, depthWrite: false});
}

export function board(parent: THREE.Object3D, work: Work) {
  const g = new THREE.Group();
  g.position.set(BOARD.x, 0, BOARD.z);
  g.rotation.y = BOARD.turn;
  g.scale.setScalar(BOARD.size);
  parent.add(g);
  const heads: [string, number][] = [
      ['TO DO', 0xc8202c],
      ['DOING', 0x8c1420],
      ['DONE', 0x3d3640],
    ],
    X = NARROW ? [-1.55, 0, 1.55] : [-1.95, 0, 1.95],
    W = NARROW ? 0.72 : 0.9;
  const coat = toon(0xffffff, {vertexColors: true, surface: 'paint', roughness: 0.46, metalness: 0.45}),
    felt = worn(0xffffff, {map: cork(), grain: [11, 11, 11], bump: 0.9, vary: 0.3, roughness: 0.94, porous: 0.6});
  const cols = heads.map(([name, c]: [string, number], i) => {
    const col = new THREE.Group();
    col.position.set(X[i], 0, 0);
    col.scale.x = W;
    g.add(col);
    const steel = 0x2b2a33,
      parts = [
        piece(rounded(2.09, 0.11, 0.17, 0.04), steel, 0, -0.16, -0.1),
        piece(rounded(2.09, 0.11, 0.17, 0.04), steel, 0, 3.55, -0.1),
        piece(rounded(0.11, 3.75, 0.17, 0.04), steel, -0.99, 1.69, -0.1),
        piece(rounded(0.11, 3.75, 0.17, 0.04), steel, 0.99, 1.69, -0.1),
        /* the back sheet, and the header cap in the column's paint */
        piece(rounded(2.02, 3.7, 0.04, 0.015), 0x1d1b22, 0, 1.69, -0.14),
        piece(rounded(2.15, 0.62, 0.2, 0.07), c, 0, 3.85, -0.08),
      ];
    for (const x of [-0.99, 0.99])
      for (const y of [-0.16, 3.55])
        parts.push(
          piece(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 10).rotateX(Math.PI / 2), 0x9a9ca4, x, y, -0.008),
        );
    for (const x of [-0.8, 0.8])
      parts.push(
        piece(new THREE.CylinderGeometry(0.055, 0.055, 0.55, 12), 0x50525c, x, -0.3, -0.12),
        piece(rounded(0.24, 0.07, 0.5, 0.03), steel, x, -0.55, -0.08),
      );
    mesh(mergeGeometries(parts), coat, 0, 0, 0, col);
    mesh(rounded(1.9, 3.62, 0.06, 0.012), felt, 0, 1.69, -0.07, col);
    mesh(new THREE.PlaneGeometry(1.5, 0.45), toon(0xffffff, {map: header(name, 7 + i)}), 0, 3.85, 0.028, col);
    return col;
  });
  const tags = ['#c8202c', '#1b1820', '#8c1420', '#8a8088'],
    pins = [0xd8a534, 0x2f74d0, 0xc8202c, 0x3f8f52],
    shade = contact(),
    under = new THREE.PlaneGeometry(1.96, 0.92),
    soft: THREE.Mesh[] = [];
  const make = (n: number) => {
    const map = canvasTex(256, 128, q => {
      const rnd = makeRandom(40 + n),
        w = 256,
        h = 105;
      q.fillStyle = '#ffffff';
      q.fillRect(0, 0, 256, 128);
      q.fillStyle = ['#f4ead2', '#efe6d3', '#f6eecf', '#ece3cf'][n % 4];
      q.fillRect(0, 0, w, h);
      for (let i = 0; i < 700; i++) {
        q.fillStyle = 'rgba(120,95,60,.08)';
        q.fillRect(rnd(0, w), rnd(0, h), rnd(1, 3), 1);
      }
      q.fillStyle = tags[n % 4];
      q.fillRect(18, 18, 62, 16);
      q.fillStyle = '#26222c';
      q.fillRect(18, 48, w * 0.72, 10);
      q.fillStyle = '#8d84a4';
      q.fillRect(18, 70, w * 0.45, 8);
      /* a dog ear and a thumbed edge */
      q.fillStyle = 'rgba(90,70,40,.18)';
      q.beginPath();
      q.moveTo(w, h - 22);
      q.lineTo(w, h);
      q.lineTo(w - 26, h);
      q.fill();
      q.strokeStyle = 'rgba(90,70,45,.3)';
      q.lineWidth = 4;
      q.strokeRect(1, 1, w - 2, h - 2);
    });
    const m = new THREE.Mesh(paper(pins[n % 4]), toon(0xffffff, {map, vertexColors: true, surface: 'fabric'}));
    const dark = mesh(under, shade, 0.055, -0.085, -0.024, m);
    soft.push(dark);
    g.add(m);
    return m;
  };
  const slot = (c: number, r: number, out: THREE.Vector3) => out.set(X[c], 3.05 - r * 0.86, 0.0);
  const cards = [0, 1, 2, 3].map(make);
  /* the backlog that waits its turn */
  const backlog = [
    [0, 2, 6],
    [0, 3, 7],
    [1, 2, 4],
    [1, 3, 5],
  ].map(([c, r, n]) => {
    const m = make(n);
    slot(c, r, m.position);
    m.scale.x = W;
    return {c, m};
  });
  const line = strand(g, 0xf2efe6, 20, 0.022),
    /* where the web has struck the card: a small burst of silk on its face */
    blob = splat(8, 0.5, 0.36, 4);
  blob.geometry.translate(0, 0, -8);
  g.add(blob);
  const pop = mesh(
    new THREE.RingGeometry(0.9, 1, 40),
    flat(0xffffff, {transparent: true, depthWrite: false}),
    0,
    0,
    0.12,
    g,
  );
  const from = V(),
    to = V(),
    palm = V(),
    fist = V(),
    grip = V(),
    p = V(),
    left = V(),
    chest = V(),
    turned = new THREE.Euler(),
    /* how the card was turned when it left his hand */
    leaving = new THREE.Quaternion(),
    spin = new THREE.Quaternion(),
    half = 0.875 * W;
  /* where each card was drawn last; a cut-short move glides on from there */
  const seen = cards.map(() => ({p: V(), r: new THREE.Euler(), s: V(1, 1, 1), t: -9})),
    home = V(),
    size = V();
  let before = 0;
  const cl = (v: number) => Math.max(0, Math.min(1, v)),
    es = (a: number, b: number, v: number) => {
      const q = cl((v - a) / (b - a));
      return q * q * (3 - 2 * q);
    },
    K = WORK,
    /* real gravity, in the board's own measure */
    gravity = GRAVITY / BOARD.size,
    /** how far above the straight line a thing is, `q` of the way through `time` seconds of free flight */
    arch = (time: number, q: number) => 0.5 * gravity * time * time * q * (1 - q);
  return ({time: t, hero, calm, near}: SceneFrame) => {
    const clock = calm ? 0 : work.clock,
      n = Math.floor(clock / K.length),
      s = clock - n * K.length,
      round = n % MOVES.length,
      [who, c0, r0, c1, r1] = MOVES[round];
    g.updateWorldMatrix(true, false);
    if (work.active) {
      g.worldToLocal(palm.copy(hero.palmL));
      g.worldToLocal(fist.copy(hero.handR));
    }
    const since = s - K.land,
      shake = since > 0 ? Math.exp(-since * 7) * Math.sin(since * 38) : 0,
      strain =
        es(K.hit + 0.06, K.tear, s) * (s < K.tear ? 1 : Math.exp(-(s - K.tear) * 9) * Math.cos((s - K.tear) * 30));
    /* a column leans with the pull and rocks when hit; its cards lean with it */
    const tilt = (i: number) => (i === c1 ? -0.035 * shake : 0) + (i === c0 ? 0.03 * strain : 0);
    cols.forEach((c, i) => {
      c.rotation.x = tilt(i);
    });
    backlog.forEach(({c, m}) => {
      const a = tilt(c);
      m.position.z = 0.02 + m.position.y * Math.sin(a);
      m.rotation.x = a;
    });
    const cut = Math.abs(clock - before) > 0.2;
    before = clock;
    if (cut)
      cards.forEach((m, k) => {
        const q = seen[k];
        q.p.copy(m.position);
        q.r.copy(m.rotation);
        q.s.copy(m.scale);
        q.t = t;
      });
    cards.forEach((m, k) => {
      /* where this card rests before the current move */
      let [c, r] = HOME[k];
      for (let i = 0; i < round; i++) if (MOVES[i][0] === k) [c, r] = [MOVES[i][3], MOVES[i][4]];
      slot(c, r, m.position);
      m.rotation.set(0, 0, 0);
      m.scale.set(W, 1, 1);
      if (round === 0 && n > 0 && s < 0.55) {
        /* finished round: done cards drop off, fresh ones are pinned up */
        const last = MOVES.filter(q => q[0] === k).pop()!;
        if (s < 0.36) {
          slot(last[3], last[4], m.position);
          const f = Math.max(0, s - k * 0.03);
          m.position.y -= 0.5 * gravity * f * f;
          m.position.z += f * 1.2;
          m.rotation.set(f * 3, 0, (k % 2 ? 1 : -1) * f * 2);
        } else {
          const z = Math.max(0.001, es(0.36, 0.5, s));
          m.scale.set(W * z, z, 1);
        }
        return;
      }
      if (k !== who) {
        const a = tilt(c);
        m.rotation.x = a;
        m.position.z = 0.02 + m.position.y * Math.sin(a);
        return;
      }
      slot(c0, r0, from);
      slot(c1, r1, to);
      if (s < K.tear) {
        /* the web tugs one edge loose while the far edge still sticks */
        const jolt = s > K.hit ? Math.exp(-(s - K.hit) * 16) * Math.sin((s - K.hit) * 60) * 0.05 : 0,
          a = 0.62 * es(K.hit + 0.06, K.tear, s) ** 2 + jolt;
        m.rotation.y = -a;
        m.position.x += half * (Math.cos(a) - 1);
        m.position.z += half * Math.sin(a) + m.position.y * Math.sin(tilt(c0));
        left.copy(m.position);
      } else if (s < K.grab) {
        /* ripped off: tumbles along an arc into the open hand */
        const q = (s - K.tear) / (K.grab - K.tear);
        p.copy(palm);
        p.x -= 0.5;
        p.y += 0.02;
        /* thrown off the board: steady across, up and over under gravity */
        m.position.lerpVectors(left, p, q);
        m.position.y += arch(K.grab - K.tear, q);
        m.position.z += Math.sin(q * Math.PI) * 0.5;
        m.rotation.set(
          -0.55 * Math.sin(q * Math.PI) - 0.2 * q,
          -0.62 * (1 - q) + 0.35 * q,
          0.95 * Math.sin(q * Math.PI) * (1 - q) - 0.4 * Math.sin(q * Math.PI) * q + 0.1 * q,
        );
        const z = 1 - 0.22 * q;
        m.scale.set(W * z, z, 1);
      } else if (s < K.toss) {
        /* held by its near edge, always pointing away from him: it goes round him in front, flat like a tray, and
           never through him. `aim` is the way from his chest to his hand, as a turn of the card */
        g.worldToLocal(chest.copy(hero.chest));
        let aim = Math.atan2(palm.z - chest.z, chest.x - palm.x);
        if (aim < -Math.PI / 2) aim += Math.PI * 2;
        const round = es(K.grab, 1.66, s),
          flatten = es(1.5, 1.85, s),
          dip = Math.exp(-(s - K.grab) * 12),
          yaw = 0.35 + (aim - 0.35) * round;
        /* the turn takes over from how it was caught */
        m.quaternion.setFromEuler(turned.set(-0.2 - 1.05 * flatten - 0.3 * dip, yaw, 0.1 * (1 - round), 'YXZ'));
        const arm = Math.min(0.5, half * 0.78 - 0.06),
          along = 0.5 + (arm - 0.5) * round;
        m.position.copy(palm);
        m.position.x -= along * (1 - round + Math.cos(yaw) * round);
        m.position.z += along * Math.sin(yaw) * round;
        m.position.y += 0.02 + 0.05 * flatten;
        m.scale.set(W * 0.78, 0.78, 1);
        left.copy(m.position);
        leaving.copy(m.quaternion);
      } else if (s < K.land) {
        /* thrown flat and spinning, straightens as it hits */
        const q = (s - K.toss) / (K.land - K.toss);
        m.position.lerpVectors(left, to, q);
        m.position.y += arch(K.land - K.toss, q);
        m.quaternion
          .slerpQuaternions(leaving, HANGS, q * q * (3 - 2 * q))
          .multiply(spin.setFromAxisAngle(FACING, -Math.PI * 2 * (1 - q)));
        const z = 0.78 + 0.22 * q;
        m.scale.set(W * z, z, 1);
      } else {
        /* caught by the pin: it hangs straight at once */
        m.position.copy(to);
        m.scale.set(W, 1, 1);
      }
      m.position.z += 0.02;
    });
    if (!calm)
      cards.forEach((m, k) => {
        const q = seen[k],
          f = (t - q.t) / 0.45;
        if (f < 0 || f >= 1) return;
        const e = es(0, 1, f);
        home.copy(m.position);
        size.copy(m.scale);
        m.position.lerpVectors(q.p, home, e);
        m.position.z += Math.sin(e * Math.PI) * 0.35 * Math.min(1, q.p.distanceTo(home));
        m.scale.lerpVectors(q.s, size, e);
        m.rotation.set(
          q.r.x + (m.rotation.x - q.r.x) * e,
          q.r.y + (m.rotation.y - q.r.y) * e,
          q.r.z + (m.rotation.z - q.r.z) * e,
        );
      });
    /* only a card that hangs against the board shades it */
    for (const dark of soft) {
      const m = dark.parent!;
      dark.visible = m.position.z < 0.14 && Math.abs(m.rotation.x) < 0.15 && Math.abs(m.rotation.y) < 0.15;
    }
    /* web: loose edge of the card to his fist */
    const m = cards[who];
    grip.set(0.8, 0, 0.04).applyEuler(m.rotation);
    grip.x *= m.scale.x;
    grip.add(m.position);
    if (s < K.toss - 0.25 && s < K.grab) g.localToWorld(work.card.copy(grip));
    slot(c1, r1, to);
    g.localToWorld(work.goal.copy(to));
    line.visible = near && !calm && work.active && s > K.shoot && s < K.grab - 0.12;
    blob.visible = line.visible && s > K.hit;
    blob.position.copy(grip);
    blob.position.z += 0.03;
    blob.quaternion.copy(cards[who]!.quaternion);
    if (line.visible) {
      if (s < K.hit) grip.lerpVectors(fist, grip, (s - K.shoot) / (K.hit - K.shoot));
      line.set(fist, grip);
    }
    pop.visible = near && since > 0 && since < 0.28;
    if (pop.visible) {
      const q = since / 0.28;
      pop.position.set(to.x, to.y, 0.14);
      pop.scale.set(0.6 + q * 1.1, 0.35 + q * 0.8, 1);
      (pop.material as THREE.MeshBasicMaterial).opacity = (1 - q) * 0.8;
    }
  };
}
