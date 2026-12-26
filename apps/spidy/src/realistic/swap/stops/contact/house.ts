import * as THREE from 'three/webgpu';
import {mix, smoothstep, texture, uniform, uv, vec3} from 'three/tsl';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type {SceneFrame} from '@/engine/core/types';
import {canvasTex, glow} from '@/engine/lib/canvas';
import {flat, toon} from '../../engine/lib/materials';
import {makeRandom} from '@/engine/lib/random';
import {mesh} from '@/engine/lib/shapes';
import {darkness} from '@/engine/sky/day';
import {hung, windIn} from '@/engine/sky/wind';

/* Home at the end of the avenue: a small Kerala house with a clay tile roof, on the last rooftop. Same place and size
   as the original */

/* where it stands from the hero's perch, in street axes: [along x, down to the roof, along z] */
const AT = [-3.2, -0.5, -4.3],
  TURN = (5 * Math.PI) / 180;
/* what stops a web: [x, z, width, depth, bottom, top] */
export const houseBox = (p: number[]) => [p[0] + AT[0], p[2] + AT[2], 5.4, 3.7, p[1] + AT[1], p[1] + 4.6];

const W = 5.2,
  D = 3.3,
  WALL = 3.55,
  BASE = 0.32,
  EAVE = 0.5,
  RISE = 1.9;

/** one part of a merged shape, painted in its corners */
function piece(geo: THREE.BufferGeometry, color: number, at?: THREE.Matrix4) {
  const g = geo.index ? geo.toNonIndexed() : geo.clone();
  if (at) g.applyMatrix4(at);
  const n = g.attributes.position.count,
    c = new THREE.Color(color),
    a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(a, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
const move = (x: number, y: number, z: number) => new THREE.Matrix4().makeTranslation(x, y, z);
const soft = (w: number, h: number, d: number, r = 0.035) =>
  new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 3, h / 3, d / 3));

/** a length of timber: the grain of its picture runs along its longest side */
function timber(w: number, h: number, d: number, seed: number) {
  const g = soft(w, h, d, 0.02),
    at = g.attributes.position,
    uv = g.attributes.uv,
    size = [w, h, d],
    long = size.indexOf(Math.max(...size)),
    across = long === 0 ? 1 : 0,
    part = (i: number, axis: number) => at.getComponent(i, axis) / size[axis] + 0.5,
    shift = (seed * 0.37) % 0.6;
  for (let i = 0; i < at.count; i++) uv.setXY(i, part(i, long), shift + 0.4 * (long === across ? 0 : part(i, across)));
  return g;
}

function grain() {
  return canvasTex(512, 256, (g, w, h) => {
    const rnd = makeRandom(3);
    g.fillStyle = '#d8b394';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 240; i++) {
      const y = rnd(0, h);
      g.strokeStyle = rnd(0, 1) > 0.3 ? `rgba(60,30,15,${rnd(0.08, 0.35)})` : 'rgba(255,230,200,.18)';
      g.lineWidth = rnd(0.6, 3);
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= w; x += 64) g.lineTo(x, y + rnd(-2.5, 2.5));
      g.stroke();
    }
    for (let i = 0; i < 5; i++) {
      g.fillStyle = 'rgba(50,25,12,.5)';
      g.beginPath();
      g.ellipse(rnd(0, w), rnd(0, h), rnd(5, 12), rnd(2, 4), 0, 0, 7);
      g.fill();
    }
  });
}

/** limewash: uneven, damp at the foot, rain marks coming down from the eave */
function plaster() {
  return canvasTex(512, 384, (g, w, h) => {
    const rnd = makeRandom(12);
    g.fillStyle = '#efe3c8';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = rnd(0, 1) > 0.5 ? 'rgba(255,250,236,.16)' : 'rgba(150,126,90,.07)';
      g.beginPath();
      g.ellipse(rnd(0, w), rnd(0, h), rnd(8, 60), rnd(6, 34), rnd(0, 3), 0, 7);
      g.fill();
    }
    for (let i = 0; i < 34; i++) {
      const x = rnd(0, w),
        long = rnd(30, 190),
        run = g.createLinearGradient(0, 0, 0, long);
      run.addColorStop(0, 'rgba(96,82,60,.22)');
      run.addColorStop(1, 'rgba(96,82,60,0)');
      g.fillStyle = run;
      g.fillRect(x, 0, rnd(2, 11), long);
    }
    const damp = g.createLinearGradient(0, h, 0, h * 0.7);
    damp.addColorStop(0, 'rgba(104,82,54,.55)');
    damp.addColorStop(1, 'rgba(104,82,54,0)');
    g.fillStyle = damp;
    g.fillRect(0, h * 0.7, w, h * 0.3);
    for (let i = 0; i < 60; i++) {
      g.fillStyle = 'rgba(86,96,60,.2)';
      g.beginPath();
      g.arc(rnd(0, w), h - rnd(0, 46), rnd(3, 13), 0, 7);
      g.fill();
    }
    g.strokeStyle = 'rgba(90,76,58,.35)';
    g.lineWidth = 1.2;
    for (let i = 0; i < 9; i++) {
      let x = rnd(0, w),
        y = rnd(0, h);
      g.beginPath();
      g.moveTo(x, y);
      for (let k = 0; k < 7; k++) g.lineTo((x += rnd(-9, 9)), (y += rnd(2, 12)));
      g.stroke();
    }
  });
}

/** the room behind the glass: a warm wall, a curtain, a shelf and a hanging lamp */
function room() {
  return canvasTex(256, 256, (g, w, h) => {
    const wall = g.createRadialGradient(w * 0.62, h * 0.24, 8, w * 0.62, h * 0.3, w);
    wall.addColorStop(0, '#fff0c0');
    wall.addColorStop(0.35, '#f2b766');
    wall.addColorStop(1, '#6e3a22');
    g.fillStyle = wall;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#4a2a1c';
    g.fillRect(w * 0.5, h * 0.62, w * 0.5, 7);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = ['#7a2e24', '#2f5a48', '#8a6a2a'][i % 3];
      g.fillRect(w * 0.55 + i * 15, h * 0.62 - 26 - (i % 2) * 8, 11, 26 + (i % 2) * 8);
    }
    g.strokeStyle = '#3a2418';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(w * 0.62, 0);
    g.lineTo(w * 0.62, h * 0.16);
    g.stroke();
    g.fillStyle = '#7a4a26';
    g.beginPath();
    g.moveTo(w * 0.62 - 20, h * 0.23);
    g.lineTo(w * 0.62, h * 0.15);
    g.lineTo(w * 0.62 + 20, h * 0.23);
    g.fill();
    g.fillStyle = '#fffbe4';
    g.fillRect(w * 0.62 - 7, h * 0.23, 14, 8);
    /* the curtain, gathered to one side */
    for (let i = 0; i < 9; i++) {
      g.fillStyle = i % 2 ? '#a8402e' : '#7c2a22';
      g.beginPath();
      g.moveTo(i * 9, 0);
      g.lineTo(i * 9 + 10, 0);
      g.quadraticCurveTo(i * 7 + 2, h * 0.6, i * 8 + 14, h);
      g.lineTo(i * 8, h);
      g.quadraticCurveTo(i * 5 - 6, h * 0.55, i * 9, 0);
      g.fill();
    }
    /* what the glass itself gives back */
    g.fillStyle = 'rgba(200,220,255,.12)';
    g.beginPath();
    g.moveTo(w * 0.3, 0);
    g.lineTo(w * 0.55, 0);
    g.lineTo(w * 0.15, h);
    g.lineTo(0, h);
    g.fill();
  });
}

/** clay tiles of real shape laid course on course over one slope. `a` and `b` are the eave's ends, `p` and `q` the
    ridge above them */
function tiles(
  out: THREE.BufferGeometry[],
  rnd: ReturnType<typeof makeRandom>,
  a: THREE.Vector3,
  b: THREE.Vector3,
  p: THREE.Vector3,
  q: THREE.Vector3,
) {
  const along = b.clone().sub(a),
    long = along.length();
  along.normalize();
  const up = p.clone().sub(a).addScaledVector(along, -p.clone().sub(a).dot(along)),
    high = up.length();
  up.normalize();
  const normal = along.clone().cross(up).normalize();
  if (normal.y < 0) normal.negate();
  const rows = Math.round(high / 0.3),
    row = high / rows,
    left = p.clone().sub(a).dot(along),
    right = q.clone().sub(b).dot(along),
    TILE = 0.235,
    /* a channel and a raised roll, as the Mangalore tile has */
    shape = [0.024, 0.004, 0.008, 0.052, 0.02],
    tones = [0xc25a34, 0xce6e40, 0xb04c2e, 0xa35a3c, 0xc8643a, 0xb8502c],
    at = new THREE.Vector3();
  for (let j = 0; j < rows; j++) {
    const t = j / rows,
      from = left * t,
      to = long + right * t,
      count = Math.max(1, Math.round((to - from) / TILE)),
      wide = (to - from) / count;
    for (let i = 0; i < count; i++) {
      const tone = rnd(0, 1) > 0.92 ? 0x77503c : tones[Math.floor(rnd(0, tones.length))],
        lift = rnd(0, 0.009),
        slip = rnd(-0.012, 0.012),
        pos: number[] = [],
        index: number[] = [];
      /* three lines of points: the lip, its top edge, and the end under the next course */
      for (let line = 0; line < 3; line++)
        for (let k = 0; k < 5; k++) {
          const s = from + i * wide + (k / 4) * wide * 0.98,
            d = t * high + (line === 2 ? row * 1.12 : slip),
            rise = line === 0 ? 0.012 : shape[k] + lift + (line === 1 ? 0.035 : 0.008);
          at.copy(a).addScaledVector(along, s).addScaledVector(up, d).addScaledVector(normal, rise);
          pos.push(at.x, at.y, at.z);
        }
      for (let line = 0; line < 2; line++)
        for (let k = 0; k < 4; k++) {
          const n = line * 5 + k;
          index.push(n, n + 1, n + 5, n + 1, n + 6, n + 5);
        }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(30).fill(0), 2));
      g.setIndex(index);
      g.computeVertexNormals();
      /* wound the other way on some slopes */
      const flip = g.attributes.normal.getX(7) * normal.x + g.attributes.normal.getY(7) * normal.y;
      if (flip + g.attributes.normal.getZ(7) * normal.z < 0) {
        index.reverse();
        g.setIndex(index);
        g.computeVertexNormals();
      }
      out.push(piece(g, tone));
    }
  }
}

export function house(stop: THREE.Object3D) {
  const home = new THREE.Group(),
    a = stop.rotation.y,
    rnd = makeRandom(7);
  home.position.set(AT[0] * Math.cos(a) - AT[2] * Math.sin(a), AT[1], AT[0] * Math.sin(a) + AT[2] * Math.cos(a));
  home.rotation.y = TURN - a;
  stop.add(home);
  const F = D / 2,
    wood = 0x8a5334,
    door = 0xa4663f,
    iron = 0x2a1c16;
  /* everything of one stuff is one shape */
  const stone: THREE.BufferGeometry[] = [],
    timbers: THREE.BufferGeometry[] = [],
    panes: THREE.BufferGeometry[] = [];
  let cut = 0;
  const block = (w: number, h: number, d: number, c: number, x: number, y: number, z: number) =>
    stone.push(piece(soft(w, h, d), c, move(x, y, z)));
  const beam = (w: number, h: number, d: number, c: number, at: THREE.Matrix4) =>
    timbers.push(piece(timber(w, h, d, ++cut), c, at));

  /* red-oxide plinth and steps, limewashed walls */
  block(W + 0.5, BASE, D + 0.5, 0x8c2a20, 0, BASE / 2, 0);
  block(1.7, 0.16, 0.5, 0x7d2a22, 0.95, 0.08, F + 0.48);
  block(1.9, 0.07, 0.22, 0x6e645c, 0.95, 0.035, F + 0.82);
  block(W + 0.05, 0.34, D + 0.05, 0xa63a28, 0, BASE + 0.17, 0);
  mesh(
    new RoundedBoxGeometry(W, WALL - BASE, D, 2, 0.05),
    toon(0xffffff, {map: plaster(), surface: 'stone'}),
    0,
    (WALL + BASE) / 2,
    0,
    home,
  );

  /* double door, one leaf ajar with the lamp on inside */
  const dx = 0.95,
    dh = 2.5,
    dy = BASE + dh / 2;
  for (const s of [-1, 1]) beam(0.13, dh + 0.12, 0.17, wood, move(dx + s * 0.745, dy + 0.06, F + 0.06));
  beam(1.66, 0.15, 0.19, wood, move(dx, BASE + dh + 0.08, F + 0.06));
  panes.push(new THREE.PlaneGeometry(1.36, dh).applyMatrix4(move(dx, dy, F + 0.035)));
  beam(0.68, dh, 0.07, door, move(dx - 0.34, dy, F + 0.09));
  for (const y of [-0.62, 0.55]) beam(0.42, 0.78, 0.04, 0x8a5031, move(dx - 0.34, dy + y, F + 0.135));
  stone.push(piece(new THREE.SphereGeometry(0.035, 10, 8), 0xc8a24a, move(dx - 0.07, dy, F + 0.17)));
  const leaf = new THREE.Group();
  leaf.position.set(dx + 0.68, dy, F + 0.1);
  leaf.rotation.y = 1.05;
  home.add(leaf);

  /* barred windows with a lit room, front and avenue side */
  const window_ = (w: number, at: THREE.Matrix4) => {
    const put = (x: number, y: number, z: number) => at.clone().multiply(move(x, y, z));
    for (const s of [-1, 1]) {
      beam(0.11, 1.42, 0.14, wood, put((s * (w + 0.11)) / 2, 0, 0.03));
      beam(w + 0.22, 0.11, 0.14, wood, put(0, s * 0.655, 0.03));
    }
    panes.push(new THREE.PlaneGeometry(w, 1.2).applyMatrix4(put(0, 0, 0.004)));
    for (let i = 1; i < 5; i++)
      stone.push(piece(new THREE.CylinderGeometry(0.018, 0.018, 1.2, 8), iron, put(-w / 2 + (i * w) / 5, 0, 0.07)));
    beam(w, 0.06, 0.05, wood, put(0, 0.05, 0.085));
    stone.push(piece(soft(w + 0.4, 0.09, 0.26), 0xa63a28, put(0, -0.76, 0.08)));
  };
  window_(1.3, move(-1.25, 2.02, F + 0.02));
  window_(1.2, move(W / 2 + 0.02, 2.02, 0).multiply(new THREE.Matrix4().makeRotationY(Math.PI / 2)));

  /* the roof: dark boards, clay tiles course on course, ridge and hip tiles */
  const x = W / 2 + EAVE,
    z = D / 2 + EAVE,
    r = x - z * 0.95;
  const v = (px: number, py: number, pz: number) => new THREE.Vector3(px, py, pz);
  const A = v(-x, WALL, z),
    B = v(x, WALL, z),
    C = v(x, WALL, -z),
    E = v(-x, WALL, -z),
    P = v(-r, WALL + RISE, 0),
    Q = v(r, WALL + RISE, 0);
  const under = new THREE.BufferGeometry().setFromPoints([
    A,
    B,
    Q,
    A,
    Q,
    P,
    C,
    E,
    P,
    C,
    P,
    Q,
    B,
    C,
    Q,
    E,
    A,
    P,
    A,
    E,
    C,
    A,
    C,
    B,
  ]);
  under.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(48).fill(0), 2));
  under.computeVertexNormals();
  stone.push(piece(under, 0x54201a));
  tiles(stone, rnd, A, B, P, Q);
  tiles(stone, rnd, C, E, Q, P);
  tiles(stone, rnd, B, C, Q, Q);
  tiles(stone, rnd, E, A, P, P);
  const turn = new THREE.Quaternion(),
    axis = v(0, 1, 0),
    one = v(1, 1, 1);
  /* half-round tiles lapping one another along every edge */
  const cap = (p: THREE.Vector3, q: THREE.Vector3) => {
    const way = q.clone().sub(p),
      count = Math.max(1, Math.round(way.length() / 0.34)),
      long = way.length() / count;
    turn.setFromUnitVectors(axis, way.normalize());
    for (let i = 0; i < count; i++) {
      const at = p.clone().addScaledVector(way, (i + 0.5) * long);
      at.y += 0.06;
      stone.push(
        piece(
          new THREE.CylinderGeometry(0.085, 0.112, long * 1.12, 10),
          i % 3 ? 0x8c2a20 : 0x9c3c2a,
          new THREE.Matrix4().compose(at, turn, one),
        ),
      );
    }
  };
  cap(P, Q);
  for (const [from, to] of [
    [A, P],
    [E, P],
    [B, Q],
    [C, Q],
  ])
    cap(from, to);
  for (const s of [-1, 1]) {
    stone.push(piece(new THREE.SphereGeometry(0.14, 14, 10), 0x8c2a20, move(s * r, WALL + RISE + 0.14, 0)));
    stone.push(piece(new THREE.ConeGeometry(0.09, 0.3, 12), 0x8c2a20, move(s * r, WALL + RISE + 0.38, 0)));
  }
  /* wooden eaves: a fascia all round and the ends of the rafters under it */
  for (const s of [-1, 1]) {
    beam(2 * x + 0.04, 0.13, 0.07, wood, move(0, WALL - 0.04, s * (z - 0.02)));
    beam(0.07, 0.13, 2 * z, wood, move(s * (x - 0.02), WALL - 0.04, 0));
  }
  for (let i = -5; i <= 5; i++) beam(0.09, 0.1, EAVE, 0x70412a, move(i * 0.5, WALL - 0.08, F + EAVE / 2));
  for (let i = -2; i <= 2; i++) beam(EAVE, 0.1, 0.09, 0x70412a, move(W / 2 + EAVE / 2, WALL - 0.08, i * 0.6));

  const wooden = toon(0xffffff, {map: grain(), vertexColors: true, surface: 'wood'});
  mesh(mergeGeometries(stone), toon(0xffffff, {vertexColors: true, surface: 'stone'}), 0, 0, 0, home);
  mesh(mergeGeometries(timbers), wooden, 0, 0, 0, home);
  mesh(
    mergeGeometries([
      piece(timber(0.68, dh, 0.07, 9), door, move(-0.34, 0, 0)),
      ...[-0.62, 0.55].map(y => piece(timber(0.42, 0.78, 0.11, 4), 0x8a5031, move(-0.34, y, 0))),
    ]),
    wooden,
    0,
    0,
    0,
    leaf,
  );
  /* by day it is glass: dark, with the sky lying across it. After dusk the lamp is lit and the room shows */
  const inside = room(),
    on = uniform(0),
    lit = new THREE.MeshBasicNodeMaterial(),
    seen = texture(inside, uv()).rgb,
    slant = uv().x.mul(0.7).add(uv().y),
    sheen = smoothstep(0.75, 1.05, slant)
      .mul(smoothstep(1.45, 1.1, slant))
      .add(uv().y.pow(2).mul(0.6)),
    glass = vec3(0.012, 0.016, 0.022)
      .add(vec3(0.07, 0.11, 0.17).mul(sheen))
      .add(seen.mul(0.012));
  lit.colorNode = mix(glass, seen.mul(vec3(1.2, 1.12, 1)), on);
  mesh(mergeGeometries(panes), lit, 0, 0, 0, home);

  /* his own web under the eave */
  const pts: number[] = [],
    c = [-W / 2 - 0.02, WALL - 0.1],
    ray = (i: number, d: number) => {
      const t = ((-i / 5) * Math.PI) / 2;
      return [c[0] + Math.cos(t) * d, c[1] + Math.sin(t) * d, F + 0.05];
    };
  for (let i = 0; i <= 5; i++) pts.push(c[0], c[1], F + 0.05, ...ray(i, 1.05));
  for (const d of [0.35, 0.6, 0.85]) for (let i = 0; i < 5; i++) pts.push(...ray(i, d), ...ray(i + 1, d));
  const web = new THREE.BufferGeometry();
  web.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  home.add(new THREE.LineSegments(web, new THREE.LineBasicMaterial({color: 0x8d8790})));

  /* brass lantern by the door */
  const lamp = new THREE.Group();
  lamp.name = 'door-lamp';
  lamp.position.set(2.05, WALL - 0.1, F + 0.32);
  home.add(lamp);
  const brass: THREE.BufferGeometry[] = [
    piece(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 6), 0x3a2e20, move(0, -0.25, 0)),
    piece(new THREE.ConeGeometry(0.17, 0.14, 16), 0x9a7a34, move(0, -0.53, 0)),
    piece(new THREE.CylinderGeometry(0.1, 0.12, 0.05, 16), 0x9a7a34, move(0, -0.87, 0)),
  ];
  for (let i = 0; i < 4; i++) {
    const t = (i * Math.PI) / 2 + 0.4;
    brass.push(
      piece(
        new THREE.CylinderGeometry(0.008, 0.008, 0.27, 6),
        0x9a7a34,
        move(Math.cos(t) * 0.115, -0.72, Math.sin(t) * 0.115),
      ),
    );
  }
  mesh(mergeGeometries(brass), toon(0xffffff, {vertexColors: true, surface: 'metal'}), 0, 0, 0, lamp);
  const flame = flat(0xffe7a8);
  mesh(new THREE.CylinderGeometry(0.1, 0.09, 0.24, 16), flame, 0, -0.72, 0, lamp);
  const shine = glow(0xffb84d, 1.7, 0.55, lamp, 0, -0.72, 0);

  return ({time: t, calm}: SceneFrame) => {
    const s = calm ? 0 : 1,
      dark = darkness();
    const q = Math.max(0, Math.min(1, (dark - 0.2) / 0.45)),
      burning = q * q * (3 - 2 * q);
    on.value = burning;
    flame.color.setRGB(1, 0.8, 0.42).multiplyScalar(0.1 + 1.45 * burning);
    /* 0.7 from the hook to the lantern */
    const way = windIn(TURN);
    lamp.rotation.z = s * hung(0.7, t, 0, way.x, 0.12, 0.1);
    lamp.rotation.x = -s * hung(0.7, t, 1.7, way.z, 0.12, 0.04);
    shine.material.opacity = (0.55 + s * Math.sin(t * 7) * Math.sin(t * 2.3) * 0.06) * burning;
  };
}
