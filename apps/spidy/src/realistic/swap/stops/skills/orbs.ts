import * as THREE from 'three/webgpu';
import {abs, attribute, materialColor, materialEmissive, normalView, positionViewDirection, vec3} from 'three/tsl';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type {Holds, Performer, SceneFrame} from '@/engine/core/types';
import {toward} from '@/app/ease';
import {store} from '@/app/store';
import {inProjects, usedIn} from '@/content/usage';
import {canvasTex, glow} from '@/engine/lib/canvas';
import {flat, toon} from '../../engine/lib/materials';
import {deg, V} from '@/engine/lib/math';
import {joined, place, still, type Part} from '@/engine/lib/merge';
import {label} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';
import {mesh} from '@/engine/lib/shapes';
import {darkness} from '@/engine/sky/day';
import {skill} from '@/stops/skills/choice';
import {HUB, makeWeb, onWeb, reach, TALL, WIDE} from './web';

/** a part of the silk, turned, sized and put where it belongs, ready to be joined with the rest */
function set(geo: THREE.BufferGeometry, at: THREE.Vector3, size = V(1, 1, 1), turn = new THREE.Quaternion()) {
  return geo.clone().applyMatrix4(new THREE.Matrix4().compose(at, turn, size));
}
const turned = (x: number, y: number, z: number) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z));

/** name, colour, and the spoke of the web it is stuck to, in degrees clockwise from the top */
const LIST: [string, number, number][] = [
  ['FRONTEND', 0xc8202c, -128],
  ['BACKEND', 0xf0a020, -90],
  ['MOBILE', 0xff5c52, -52],
  ['DATA', 0x1b1820, 35],
  ['CLOUD', 0x2f74d0, 72],
  ['PAYMENTS', 0xff5c52, 108],
  ['QUALITY', 0x8c1420, 145],
];
/** on the narrowest phones these two would sit under the weather chip and the round buttons */
const NARROWEST: Partial<Record<string, number>> = {MOBILE: -58, DATA: 13};
const R = 0.34;

/** a phone's layout, the same line the camera draws */
const isNarrow = () => innerWidth <= 820;
const nameWidth = () => (!isNarrow() ? 1.15 : Math.min(innerWidth, innerHeight * 0.6) < 350 ? 1.45 : 1.25);

/** a ball of wound yarn: a core, and bands of turns lying over one another, each turn a shade of its own */
function yarn() {
  const rnd = makeRandom(29),
    parts: THREE.BufferGeometry[] = [],
    add = (geo: THREE.BufferGeometry, shade: number) => {
      const g = geo.toNonIndexed(),
        colour = new Float32Array(g.attributes.position.count * 3).fill(shade);
      g.setAttribute('color', new THREE.BufferAttribute(colour, 3));
      parts.push(g);
    };
  add(new THREE.SphereGeometry(R * 0.955, 20, 14), 0.4);
  for (let band = 0; band < 5; band++) {
    const turn = turned(rnd(-1.5, 1.5), rnd(-1.5, 1.5), rnd(0, 3)),
      lift = 0.968 + band * 0.008;
    for (let i = 0; i < 6; i++) {
      const off = (i - 2.5 + rnd(-0.2, 0.2)) * 0.052,
        radius = Math.sqrt(Math.max(0.01, (R * lift) ** 2 - off * off)),
        ring = new THREE.TorusGeometry(radius, 0.0125, 4, 24).translate(0, 0, off).applyQuaternion(turn);
      add(ring, rnd(0.5, 1.4));
    }
  }
  return mergeGeometries(parts);
}

/** wool stands out in fibres that take the light round the edge, and every turn has its own shade: without both a dark
    ball is only a hole */
function fuzz(m: THREE.Material, much: number) {
  const node = m as unknown as THREE.MeshStandardNodeMaterial,
    turns = attribute<'vec3'>('color', 'vec3').x,
    edge = abs(normalView.dot(positionViewDirection)).oneMinus().pow(2),
    strand = turns.sub(0.5).max(0),
    lit = materialColor.rgb.add(vec3(0.12, 0.13, 0.2).mul(much));
  node.emissiveNode = vec3(materialEmissive as unknown as THREE.Node<'vec3'>).add(
    lit.mul(edge.mul(0.45).add(strand.mul(strand).mul(0.22 * much))),
  );
}

/** a small card tag with the skill's name on it */
function card(name: string, wide: number) {
  const map = canvasTex(512, 154, (g, W, H) => {
    const rnd = makeRandom(name.length * 13);
    g.fillStyle = '#efe4c9';
    g.fillRect(0, 0, W, H);
    for (let i = 0; i < 80; i++) {
      g.fillStyle = 'rgba(120,85,45,.06)';
      g.beginPath();
      g.arc(rnd(0, W), rnd(0, H), rnd(4, 26), 0, 7);
      g.fill();
    }
    g.strokeStyle = '#4a3a2a';
    g.lineWidth = 6;
    g.strokeRect(12, 12, W - 24, H - 24);
    g.fillStyle = '#15121a';
    g.font = `${H * 0.66}px Bangers, Impact, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(name, W / 2, H * 0.55, W * 0.88);
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(wide, wide * 0.3), new THREE.MeshBasicMaterial({map}));
}

/** powers as charged orbs, caught in a great web: each one glued on with silk and wrapped in a few threads */
export function orbs(g: THREE.Group) {
  const web = makeWeb(g),
    rnd = makeRandom(5),
    gob = new THREE.IcosahedronGeometry(1, 1),
    wrap = new THREE.TorusGeometry(R * 1.05, 0.0042, 4, 48),
    ball = yarn(),
    board = new RoundedBoxGeometry(1, 0.3, 0.04, 2, 0.015);
  const ring = new THREE.TorusGeometry(R * 1.34, 0.022, 8, 56),
    gold = flat(0xffd23e);
  const items = LIST.map(([name, c, spoke], index) => {
    /* its own silk, so that it can be turned down with the orb */
    const silk = toon(0xbcb9b2, {side: THREE.DoubleSide, surface: 'fabric', emissive: 0x26262c});
    const o = new THREE.Group(),
      /** its place on the web as spun, and where that is in the window as it is now */
      home = onWeb(spoke, 1),
      at = home.clone();
    g.add(o);
    /* the near-black one is lifted so that its turns can be seen */
    const skin = toon(c === 0x1b1820 ? 0x4d4763 : c, {
      vertexColors: true,
      surface: 'fabric',
      emissive: c,
      emissiveIntensity: 0.08,
    });
    fuzz(skin, c === 0x1b1820 ? 1 : 0.25);
    const wound = mesh(ball, skin, 0, 0, 0, o);
    /* its own turn, so that no two balls look alike */
    wound.rotation.set(index * 1.3, index * 2.1, 0);
    wound.userData.airy = true;
    still(wound);
    const halo = glow(c, 1.5, 0.4, o),
      crown = mesh(ring, gold, 0, 0, 0.02, o),
      tag = label(inProjects(usedIn[index].length).toUpperCase(), 0.9, '#ffd23e');
    tag.rotation.z = 0.05;
    crown.visible = tag.visible = false;
    /* splayed fingers of silk hold it to the web behind it */
    const arms = 17,
      /* none of the silk moves on its orb: it is joined into one shape */
      spun: Part[] = [];
    for (let i = 0; i < arms; i++) {
      const a = (i / arms) * Math.PI * 2 + rnd(-0.12, 0.12),
        long = R + rnd(0.08, 0.2),
        w = rnd(0.008, 0.022),
        s = new THREE.Shape();
      s.moveTo(R * 0.72, -w);
      s.quadraticCurveTo(R * 1.12, -w * 0.3, long, -0.008);
      s.lineTo(long, 0.008);
      s.quadraticCurveTo(R * 1.12, w * 0.3, R * 0.72, w);
      spun.push(
        {geo: set(new THREE.ShapeGeometry(s, 5), V(0, 0, -0.13), undefined, turned(0, 0, a))},
        {geo: set(gob, V(Math.cos(a) * long, Math.sin(a) * long, -0.13), V(0.012, 0.012, 0.008))},
      );
    }
    /* a few turns of thread across it, crossing off the middle */
    for (let i = 0; i < 4; i++) {
      const turn = turned(rnd(-0.5, 0.5), Math.PI / 2 + rnd(-0.75, 0.75), i * 0.8 + rnd(0.4));
      spun.push({geo: set(wrap, V(), undefined, turn)});
    }
    const threads = place(o, joined(spun), silk);
    /* too fine to throw a shadow */
    threads.userData.airy = true;
    still(threads);
    const wide = nameWidth(),
      plate = new THREE.Group(),
      l = card(name, wide),
      back = mesh(board, toon(0xb9a27c, {surface: 'fabric'}), 0, 0, -0.022, plate);
    back.scale.set(wide, wide, 1);
    plate.position.set(0, -0.6, 0.12);
    plate.rotation.z = rnd(-0.045, 0.045);
    plate.add(l);
    o.add(plate);
    /* the name is stuck on too: a gob of web on each upper corner, with a thread up to the orb */
    const stuck: Part[] = [];
    for (const s of [-1, 1]) {
      const x = s * (wide / 2 - 0.07),
        y = wide * 0.15 - 0.03;
      stuck.push(
        {geo: set(gob, V(x, y, 0.02), V(0.034, 0.028, 0.02))},
        {geo: set(gob, V(x + s * 0.05, y - 0.05, 0.02), V(0.016, 0.024, 0.012))},
      );
      const from = V(x, y, 0.01),
        to = V(s * R * 0.75, 0.6 - R * 0.62, -0.1),
        line = new THREE.CylinderGeometry(0.0042, 0.007, from.distanceTo(to), 5),
        middle = from.clone().lerp(to, 0.5),
        along = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), to.sub(from).normalize());
      stuck.push({geo: set(line, middle, undefined, along)});
    }
    const ties = place(plate, joined(stuck), silk);
    ties.userData.airy = true;
    still(ties);
    tag.position.set(0.08, -0.6 - wide * 0.15 - 0.11, 0.16);
    o.add(tag);
    return {
      o,
      home,
      at,
      wide,
      /** the width its name was drawn for, and what holds the name */ built: wide,
      board: plate,
      skin,
      silk,
      halo,
      crown,
      tag,
      plate: l.material as THREE.MeshBasicMaterial,
      base: skin.color.clone(),
      /** 0 to 1: how far it has come forward, and how far it is turned down */ up: 0,
      dim: 0,
    };
  });
  const white = new THREE.Color(0xbcb9b2),
    reachFor = V(),
    /** his two arms toward the chosen orb */ arm = {L: 0, R: 0},
    look = {turn: 0, lift: 0, w: 0};
  let held = 0,
    free = false,
    last = 0;
  /* he points at the chosen orb and looks along his arm; his other hand keeps its grip */
  const performer: Performer = {
    get active() {
      return arm.L > 0.01 || arm.R > 0.01 || look.w > 0.01;
    },
    step(dt, now) {
      free = now;
      const {chosen} = skill.get(),
        side = chosen === null ? null : items[chosen].at.x > 0 ? 'L' : 'R',
        ease = 1 - Math.exp(-dt * 7);
      if (chosen !== null) {
        const {x, y} = items[chosen].at;
        items[chosen].o.getWorldPosition(reachFor);
        look.turn = x > 0 ? 30 : -30;
        look.lift = -deg(Math.atan2(y, Math.abs(x))) * 0.35;
      }
      for (const k of ['L', 'R'] as const) arm[k] += ((free && side === k ? 1 : 0) - arm[k]) * ease;
      look.w += ((chosen !== null ? 1 : 0) - look.w) * ease;
    },
    ready: () => skill.get().chosen === null,
    pose(out) {
      out.hd[1] += look.turn * look.w;
      out.hd[0] += look.lift * look.w;
      out.ch[1] += look.turn * 0.35 * look.w;
      return 0;
    },
    hold(hands: Holds) {
      for (const k of ['L', 'R'] as const) {
        if (arm[k] <= 0.01) continue;
        const h = hands[k];
        h.w = Math.max(h.w, arm[k]);
        h.to = reachFor;
        h.real = true;
        h.sign = arm[k];
        h.reach = 0.6;
      }
    },
    squint: () => -0.45 * look.w,
  };
  /* the web was spun for the window the page opened in. When that changes (a narrowed window, a turned phone) it is
     stretched to the new shape, and the orbs and their names go with it */
  const stretch = {x: 1, y: 1};
  let shape = '',
    narrow = isNarrow();
  function fit() {
    const now = `${innerWidth}x${innerHeight}`;
    if (now === shape) return;
    shape = now;
    narrow = isNarrow();
    const to = reach(narrow);
    stretch.x = to.x / WIDE;
    /* on the narrowest phones a little lower too, clear of the weather chip and the round buttons */
    stretch.y = (innerWidth <= 420 ? 2.05 : to.y) / TALL;
    web.group.scale.set(stretch.x, stretch.y, 1);
    const wide = nameWidth();
    for (const [i, it] of items.entries()) {
      it.home.copy(onWeb((innerWidth <= 360 && NARROWEST[LIST[i][0]]) || LIST[i][2], 1));
      it.at.set(it.home.x * stretch.x, it.home.y * stretch.y, 0);
      it.wide = wide;
      it.board.scale.setScalar(wide / it.built);
      it.tag.position.y = -0.6 - wide * 0.15 - 0.11;
    }
  }
  fit();
  const spot = V(),
    /** his own web on its way to the big one: where it lands and when */ shot = {
      x: 0,
      y: 0,
      at: Infinity,
      fired: false,
    };
  let before: number | null = null,
    here = false,
    /** the moment his hands reach the web */ lands = Infinity;
  return {
    items: items.map(it => it.o),
    /** which one is under a point of the screen: the orb itself or its name plate */
    pick(x: number, y: number, toScreen: (p: THREE.Vector3) => readonly number[]) {
      let best: number | null = null,
        least = Infinity;
      items.forEach(({o, wide}, i) => {
        const on = (px: number, py: number) => toScreen(o.localToWorld(spot.set(px, py, 0.1))),
          [cx, cy] = on(0, 0),
          [ex, ey] = on(R * 1.4, 0),
          [l, t] = on(-wide / 2, -0.6 + wide * 0.17),
          [r, b] = on(wide / 2, -0.6 - wide * 0.17),
          far = Math.hypot(x - cx, y - cy),
          hit = far < Math.max(22, Math.hypot(ex - cx, ey - cy)) || (x > l && x < r && y > t && y < b);
        if (hit && far < least) {
          least = far;
          best = i;
        }
      });
      return best;
    },
    /** he shoots along the web he sits on: the point under the pointer, never through himself nor past the rim */
    target(ray: THREE.Ray) {
      const from = g.worldToLocal(ray.origin.clone()).sub(HUB),
        way = ray.direction.clone().transformDirection(g.matrixWorld.clone().invert());
      from.addScaledVector(way, -from.z / way.z).setZ(0);
      const out = Math.max(0.01, Math.hypot(from.x / (WIDE * stretch.x), from.y / (TALL * stretch.y)));
      from.multiplyScalar(Math.min(1.5, Math.max(0.62, out)) / out);
      Object.assign(shot, {x: from.x / stretch.x, y: from.y / stretch.y, fired: true});
      return g.localToWorld(from.add(HUB));
    },
    dispose: web.dispose,
    performer,
    /** 0 to 1: how far one orb has the floor */
    calmed: () => held,
    update: ({time: t, calm, near}: SceneFrame) => {
      const {chosen} = skill.get(),
        power = chosen ?? store.get().power,
        dt = Math.min(0.1, Math.max(0, t - last)),
        ease = calm || !t ? 0.18 : toward(dt, 9),
        grow = calm || !t ? 0.2 : toward(dt, 13.4);
      last = t;
      fit();
      held += ((chosen === null ? 0 : 1) - held) * ease;
      web.light(chosen === null ? null : items[chosen].home, held);
      /* the web shivers where he grabs it, and where the visitor points */
      if (near && !here) lands = t + 0.4;
      if (shot.fired) Object.assign(shot, {at: t + 0.32, fired: false});
      if (t > shot.at) {
        web.pluck(shot.x, shot.y);
        shot.at = Infinity;
      }
      if (near && t > lands) {
        web.pluck(0, 0);
        lands = Infinity;
      } else if (power !== before && power !== null) web.pluck(items[power].home.x, items[power].home.y);
      here = near;
      before = power;
      web.update(t, calm);
      const dark = darkness();
      items.forEach((it, i) => {
        const {o, at} = it,
          pointed = store.get().power === i,
          want = chosen === i ? (narrow ? 1.16 : 1.3) : pointed ? 1.18 : chosen === null ? 1 : 0.86,
          k = o.scale.x + (want - o.scale.x) * grow,
          tilt = calm ? 0 : 0.03 * Math.sin(t * 0.9 + i * 1.7);
        it.up += ((chosen === i ? 1 : 0) - it.up) * ease;
        it.dim += ((chosen !== null && chosen !== i && !pointed ? 1 : 0) - it.dim) * ease;
        o.position.copy(HUB).add(at);
        /* a little inward as it grows, so the outermost ones stay on the screen */
        o.position.x -= at.x * 0.1 * it.up;
        o.position.z +=
          (calm ? 0 : web.sway(it.home.x, it.home.y)) + 0.16 + Math.max(0, k - 1) * 0.6 + it.up * (narrow ? 0.2 : 0.45);
        o.rotation.set(tilt, tilt * 1.4, 0);
        o.scale.setScalar(k);
        it.skin.color.copy(it.base).multiplyScalar(1 - 0.68 * it.dim);
        /* the near-black one gives a little of itself back, or at night it is only a hole */
        it.skin.emissiveIntensity = (i === 3 ? 0.22 : 0.08) * (1 - 0.85 * it.dim) + 0.22 * it.up;
        it.silk.color.copy(white).multiplyScalar(1 - 0.62 * it.dim);
        it.plate.color.setScalar((1 - 0.55 * it.dim) * (0.92 - 0.3 * dark));
        it.halo.material.opacity = (0.05 + 0.1 * dark) * (1 - it.dim) + 0.45 * it.up;
        it.halo.scale.setScalar(1.5 + (narrow ? 0.6 : 1.3) * it.up);
        it.halo.material.color.set(LIST[i][1]).lerp(gold.color, it.up);
        it.crown.visible = it.up > 0.02;
        it.crown.scale.setScalar(1.35 - 0.35 * it.up);
        it.tag.visible = it.up > 0.5;
      });
    },
  };
}
