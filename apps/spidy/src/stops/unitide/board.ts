import * as THREE from 'three';
import {GRAVITY} from '@/engine/sky/wind';
import type {SceneFrame} from '@/engine/core/types';
import {flat} from '@/engine/lib/materials';
import {V} from '@/engine/lib/math';
import {NARROW, box, card, label, strand} from '@/engine/lib/props';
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
  const cols = heads.map(([name, c]: [string, number], i) => {
    const col = new THREE.Group();
    col.position.set(X[i], 0, 0);
    col.scale.x = W;
    g.add(col);
    box(2.05, 4.2, 0.16, 0x1b1820, 0, 1.9, -0.12, col, 1.6);
    box(2.15, 0.62, 0.2, c, 0, 3.85, -0.08, col);
    const l = label(name, 1.5, '#fff5e1');
    l.position.set(0, 3.85, 0.06);
    col.add(l);
    for (const x of [-0.8, 0.8]) box(0.12, 0.5, 0.12, 0x0d0b1a, x, -0.3, -0.12, col, 0.8);
    return col;
  });
  const tags = ['#c8202c', '#1b1820', '#8c1420', '#8a8088'];
  const make = (n: number) => {
    const m = card(1.75, 0.72, (q: CanvasRenderingContext2D, w: number, h: number) => {
      q.fillStyle = '#fff5e1';
      q.fillRect(0, 0, w, h);
      q.strokeStyle = '#0d0b1a';
      q.lineWidth = 12;
      q.strokeRect(0, 0, w, h);
      q.fillStyle = tags[n % 4];
      q.fillRect(18, 18, 62, 16);
      q.fillStyle = '#1b1820';
      q.fillRect(18, 48, w * 0.72, 12);
      q.fillStyle = '#9a8fb8';
      q.fillRect(18, 70, w * 0.45, 9);
    });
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
  const line = strand(g, 0xffffff, 20, 0.042),
    blob = mesh(new THREE.SphereGeometry(0.1, 10, 8), flat(0xffffff), 0, 0, 0, g);
  const pop = mesh(
    new THREE.RingGeometry(0.86, 1, 28),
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
        const hold = 1 - es(1.62, 1.86, s),
          dip = Math.exp(-(s - K.grab) * 12);
        /* held by its near edge, clear of his face */
        m.position.copy(palm);
        m.position.x -= 0.5 * hold;
        m.position.y += 0.02 * hold + 0.08 * (1 - hold);
        m.rotation.set(-0.2 - 0.75 * (1 - hold) - 0.3 * dip, 0.35, 0.1 - 0.35 * (1 - hold));
        m.scale.set(W * 0.78, 0.78, 1);
        left.copy(m.position);
      } else if (s < K.land) {
        /* thrown flat and spinning, straightens as it hits */
        const q = (s - K.toss) / (K.land - K.toss);
        m.position.lerpVectors(left, to, q);
        m.position.y += arch(K.land - K.toss, q);
        m.rotation.set(-0.95 * (1 - q * q), 0.35 * (1 - q), -0.25 * (1 - q) - Math.PI * 2 * (1 - q));
        m.rotation.z += Math.PI * 2;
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
    if (line.visible) {
      if (s < K.hit) grip.lerpVectors(fist, grip, (s - K.shoot) / (K.hit - K.shoot));
      line.set(fist, grip);
    }
    pop.visible = near && since > 0 && since < 0.28;
    if (pop.visible) {
      const q = since / 0.28;
      pop.position.set(to.x, to.y, 0.14);
      pop.scale.set(0.6 + q * 1.1, 0.35 + q * 0.8, 1);
      (pop.material as THREE.MeshBasicMaterial).opacity = 1 - q;
    }
  };
}
