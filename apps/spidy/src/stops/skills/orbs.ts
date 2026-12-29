/* powers as things caught in a great web: a window, a server, a phone, drums of data, a cloud, a card and a badge,
   each held by silk over an enamel sign with its name */
import * as THREE from 'three/webgpu';
import {attribute, materialEmissive, normalView, positionViewDirection, abs, vec3} from 'three/tsl';
import type {Holds, Performer, SceneFrame} from '@/engine/core/types';
import {toward} from '@/app/ease';
import {store} from '@/app/store';
import {canvasTex, glow} from '@/engine/lib/canvas';
import {toon} from '@/engine/lib/materials';
import {deg, smoothstep, V} from '@/engine/lib/math';
import {still} from '@/engine/lib/merge';
import {makeRandom} from '@/engine/lib/random';
import {mesh} from '@/engine/lib/shapes';
import {darkness} from '@/engine/sky/day';
import {skill} from './choice';
import {COLOURS, css} from './colours';
import {layout} from './layout';
import {makeThings, strands} from './things';
import {makeVeil} from './veil';
import {HUB, makeWeb, reach, TALL, WIDE} from './web';

const NAMES = ['FRONTEND', 'BACKEND', 'MOBILE', 'DATA', 'CLOUD', 'PAYMENTS', 'QUALITY'];
/** the drawn sign, and its height as a share of its width */
const PLATE = {w: 512, h: 180},
  TALLNESS = PLATE.h / PLATE.w;

/* a thing low down is behind his own leg, so his hand is aimed past the outside of his thigh instead. In the stop's
   frame, seen from the middle of the web */
/** how far to the side for each metre down counts as steep: fully below the first, not at all above the second */
const STEEP = [0.9, 1.4] as const,
  /** where the arm starts, out and up from the middle */ FROM = {x: 0.4, y: 0.55},
  /** how far out it goes for each metre down: 1 is half way between hanging and straight out */ SPLAY = 1.1;

/** a dark enamel plate, cream lettering and a thin edge in the power's colour */
function sign(name: string, colour: string) {
  const map = canvasTex(PLATE.w, PLATE.h, (g, W, H) => {
    const box = (inset: number, r: number, fill: string | CanvasGradient) => {
      g.fillStyle = fill;
      g.beginPath();
      g.roundRect(inset, inset, W - inset * 2, H - inset * 2, r);
      g.fill();
    };
    box(0, 36, colour);
    const enamel = g.createLinearGradient(0, 0, 0, H);
    enamel.addColorStop(0, '#2c2440');
    enamel.addColorStop(0.5, '#171223');
    enamel.addColorStop(1, '#100c1a');
    box(12, 26, enamel);
    g.fillStyle = '#fff0d2';
    g.font = `700 138px 'Barlow Condensed', 'Arial Narrow', sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.fillText(name, W / 2, H / 2 + 49, W - 44);
  });
  return new THREE.Mesh(
    new THREE.PlaneGeometry(1, TALLNESS),
    new THREE.MeshBasicMaterial({map, transparent: true, alphaTest: 0.5}),
  );
}

/* one for all of them, or each would be a program built anew */
const edge = abs(normalView.dot(positionViewDirection)).oneMinus().pow(3),
  shining = attribute<'vec3'>('color', 'vec3')
    .add(edge.mul(0.9))
    .mul(materialEmissive as unknown as THREE.Node<'vec3'>)
    .add(vec3(0.1, 0.1, 0.14).mul(edge));
/** painted metal, enamel and glass: its own colour comes back out of it so it reads at night, and its turning edges
    catch a pale light */
function paint() {
  const m = toon(0xffffff, {vertexColors: true, surface: 'paint', roughness: 0.34, metalness: 0.15});
  (m as unknown as THREE.MeshStandardNodeMaterial).emissiveNode = shining;
  return m;
}

export function orbs(g: THREE.Group) {
  const web = makeWeb(g),
    veil = makeVeil(g),
    rnd = makeRandom(5),
    things = makeThings();
  const items = things.map((thing, i) => {
    const o = new THREE.Group(),
      /** what is turned and sized for the window: the thing and its silk */ body = new THREE.Group(),
      skin = paint(),
      light = new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide}),
      silk = toon(0xd8d5ce, {side: THREE.DoubleSide, surface: 'fabric', emissive: 0x3a3a44});
    g.add(o);
    o.add(body);
    const halo = glow(COLOURS[i], 2, 0, o, 0, 0, -0.25);
    for (const [geo, material] of [
      [thing.body, skin],
      [thing.lit, light],
      [strands(thing, rnd), silk],
    ] as const) {
      const m = mesh(geo, material, 0, 0, 0, body);
      /* small and hanging in the air: no shadow to throw */
      m.userData.airy = true;
      m.castShadow = false;
      still(m);
    }
    const plate = sign(NAMES[i], css(COLOURS[i]));
    o.add(plate);
    return {
      o,
      thing,
      body,
      plate,
      skin,
      light,
      silk,
      halo,
      /** where it hangs, seen from the middle of the web */ at: V(),
      /** the same on the web as spun, before it is stretched to the window */ home: V(),
      /** how wide the thing and its sign are now */ size: 1,
      wide: 1.2,
      sign: 0,
      /** 0 to 1: how far it has come forward, and how far it is turned down */ up: 0,
      dim: 0,
    };
  });
  /** the thread from him to the one pointed at or chosen, lit along its length */
  const cord = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1).translate(0.5, 0, 0),
    new THREE.MeshBasicMaterial({color: 0xffd96a, transparent: true, opacity: 0, depthWrite: false}),
  );
  cord.position.copy(HUB).z += 0.02;
  g.add(cord);

  const reachFor = V(),
    /** where his hand is aimed: the thing, or past his knee on the way to it */ aimAt = V(),
    /** his two arms toward the chosen one */ arm = {L: 0, R: 0},
    look = {turn: 0, lift: 0, w: 0};
  let held = 0,
    /** how far to the side of the chosen one that is */ aside = 0,
    shine = 0,
    fade = 0,
    free = false,
    last = 0;
  /* he points at the chosen thing and looks along his arm; his other hand keeps its grip */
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
        /* out on the side of the arm that points */
        const sx = x > 0 ? 1 : -1,
          steep = y < 0 ? 1 - smoothstep(STEEP[0], STEEP[1], Math.abs(x / y)) : 0,
          past = steep * Math.max(0, FROM.x + SPLAY * (FROM.y - y) - Math.abs(x));
        aside += (sx * past - aside) * ease;
        aimAt.copy(items[chosen].o.position).x += aside;
        g.localToWorld(aimAt);
      }
      for (const k of ['L', 'R'] as const) arm[k] += ((free && side === k ? 1 : 0) - arm[k]) * ease;
      look.w += ((chosen !== null ? 1 : 0) - look.w) * ease;
    },
    ready: () => skill.get().chosen === null,
    get asked() {
      return skill.get().chosen !== null;
    },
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
        if (arm[k] > h.w) h.free = true;
        h.w = Math.max(h.w, arm[k]);
        h.to = aimAt;
        h.real = true;
        h.sign = arm[k];
        h.reach = 0.6;
      }
    },
    squint: () => -0.45 * look.w,
  };
  /* the web was spun for the window the page opened in. When that changes (a narrowed window, a turned phone) it is
     stretched to the new shape, and the things take their places for it */
  const stretch = {x: 1, y: 1};
  let shape = '',
    narrow = false;
  function fit() {
    const now = `${innerWidth}x${innerHeight}`;
    if (now === shape) return;
    shape = now;
    const plan = layout(innerWidth, innerHeight),
      to = reach(plan.narrow);
    narrow = plan.narrow;
    stretch.x = to.x / WIDE;
    stretch.y = to.y / TALL;
    web.group.scale.set(stretch.x, stretch.y, 1);
    veil.fit(to.x, to.y);
    for (const [i, it] of items.entries()) {
      const [x, y] = plan.at[i];
      it.at.set(x, y, 0);
      it.home.set(x / stretch.x, y / stretch.y, 0);
      it.size = plan.size;
      it.wide = plan.sign;
      it.body.scale.setScalar(it.size);
      it.plate.scale.setScalar(it.wide);
      it.sign = -(it.thing.h * it.size) / 2 - 0.06 - (it.wide * TALLNESS) / 2;
      it.plate.position.set(0, it.sign, 0.14);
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
    /** which one is under a point of the screen: the thing itself or its sign */
    pick(x: number, y: number, toScreen: (p: THREE.Vector3) => readonly number[]) {
      let best: number | null = null,
        least = Infinity;
      items.forEach((it, i) => {
        const on = (px: number, py: number) => toScreen(it.o.localToWorld(spot.set(px, py, 0.1))),
          within = (w: number, h: number, cy: number) => {
            const [l, t] = on(-w / 2, cy + h / 2),
              [r, b] = on(w / 2, cy - h / 2);
            return x > l && x < r && y > t && y < b;
          },
          [cx, cy] = on(0, 0),
          far = Math.hypot(x - cx, y - cy),
          hit =
            far < 22 ||
            within(it.thing.w * it.size, it.thing.h * it.size, 0) ||
            within(it.wide, it.wide * TALLNESS, it.sign);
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
    dispose() {
      web.dispose();
      veil.dispose();
      for (const top of [...items.map(it => it.o), cord])
        top.traverse(o => {
          const {geometry, material} = o as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
          if (!material) return;
          /* a sprite's shape and picture are shared by the whole city */
          if (!(o as THREE.Sprite).isSprite) {
            geometry.dispose();
            material.map?.dispose();
          }
          material.dispose();
        });
    },
    performer,
    update: ({time: t, calm, near}: SceneFrame) => {
      const {chosen} = skill.get(),
        power = chosen ?? store.get().power,
        dt = Math.min(0.1, Math.max(0, t - last)),
        ease = calm || !t ? 0.18 : toward(dt, 9),
        grow = calm || !t ? 0.2 : toward(dt, 13.4);
      last = t;
      fit();
      held += ((chosen === null ? 0 : 1) - held) * ease;
      shine += ((power === null ? 0 : 1) - shine) * ease;
      /* the veil belongs to this stop alone: gone at once when he leaves */
      fade = near ? fade + (1 - fade) * (calm ? 1 : toward(dt, 4)) : 0;
      veil.fade(fade);
      web.light(power === null ? null : items[power].home, shine);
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
          want = chosen === i ? (narrow ? 1.12 : 1.22) : pointed ? 1.1 : chosen === null ? 1 : 0.92,
          k = o.scale.x + (want - o.scale.x) * grow,
          tilt = calm ? 0 : 0.03 * Math.sin(t * 0.9 + i * 1.7);
        it.up += ((chosen === i ? 1 : pointed ? 0.5 : 0) - it.up) * ease;
        it.dim += ((chosen !== null && chosen !== i && !pointed ? 1 : 0) - it.dim) * ease;
        o.position.copy(HUB).add(at);
        /* a little inward as it grows, so the outermost ones stay on the screen */
        o.position.x -= at.x * 0.07 * it.up;
        o.position.z += (calm ? 0 : web.sway(it.home.x, it.home.y)) + 0.16 + it.up * (narrow ? 0.15 : 0.35);
        o.scale.setScalar(k);
        /* turned a little to show its depth, and face on to the light when chosen */
        it.body.rotation.set(tilt - 0.06, (at.x > 0 ? -0.1 : 0.34) * (1 - it.up) + 0.14 * it.up + tilt, 0);
        const bright = 1 - 0.7 * it.dim;
        it.skin.color.setScalar(bright);
        (it.skin as unknown as THREE.MeshStandardMaterial).emissive.setScalar(
          (0.07 + 0.4 * dark) * (1 - 0.8 * it.dim) + 0.16 * it.up,
        );
        it.light.color.setScalar(bright * (1 - 0.14 * dark));
        it.silk.color.set(0xd8d5ce).multiplyScalar(1 - 0.6 * it.dim);
        (it.plate.material as THREE.MeshBasicMaterial).color.setScalar(1 - 0.5 * it.dim);
        it.halo.material.opacity = (0.04 + 0.12 * dark) * (1 - it.dim) + 0.3 * it.up;
      });
      const to = power === null ? null : items[power].o.position;
      if (to) {
        const x = to.x - HUB.x,
          y = to.y - HUB.y;
        cord.rotation.z = Math.atan2(y, x);
        cord.scale.set(Math.hypot(x, y), 0.028, 1);
      }
      cord.material.opacity = shine * 0.95 * (to ? 1 : 0.5);
    },
  };
}
