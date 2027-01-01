/* the hung girder as in the original: its swing is unchanged, its steel, rivets, cables and sign are new */
import * as THREE from 'three';
import {BODY, spring, ticker} from '@/engine/hero/give';
import {canvasTex} from '@/engine/lib/canvas';
import {UP, V} from '@/engine/lib/math';
import {NARROW} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';
import {swayRate} from '@/engine/sky/wind';
import {fused, put, rope, rounded, worn} from '@/engine/villains/kit';
import {box, capsule} from '@/engine/solids/shapes';

/** the beam with its slings and hook, in kilograms */
const MASS = 2500,
  /** where the crane holds the cable, the hook the slings meet at, and how far behind him both are */
  TOP = 46,
  HOOK = 9.5,
  BACK = -0.35,
  LONG = 8.4,
  /** what his speed becomes once the beam carries him */
  SHARE = BODY / (BODY + MASS);
/** the whole hung thing as a pendulum from the crane down to the middle of the beam */
export const PENDULUM = TOP + 0.33;

/* a steel beam slung over the avenue, with a sign under it */
export function beam(g: THREE.Group, yaw: number) {
  const hung = new THREE.Group(),
    /* all that swings */
    b = new THREE.Group();
  hung.rotation.y = yaw;
  g.add(hung);
  b.name = 'beamLoad';
  hung.add(b);
  b.userData.mirrored = true;
  const X = 3.6,
    SX = NARROW ? 0.7 : 1.9;
  /* red oxide paint gone dull, rubbed to rust along the edges */
  const paint = worn(0x99181e, {
      grain: [0.9, 2.6, 1.8],
      bump: 0.3,
      vary: 0.34,
      roughness: 0.48,
      metalness: 0.25,
      wear: 0.26,
      wearColor: 0x5a2a16,
      porous: 0.3,
    }),
    shade = worn(0x741218, {
      grain: [2, 0.8, 2],
      bump: 0.3,
      vary: 0.34,
      roughness: 0.52,
      metalness: 0.25,
      wear: 0.36,
      wearColor: 0x4a2412,
      porous: 0.3,
    }),
    iron = worn(0x4a4a52, {
      grain: [7, 7, 7],
      bump: 0.3,
      roughness: 0.42,
      metalness: 0.85,
      wear: 0.4,
      wearColor: 0x50301c,
    }),
    cord = worn(0x55555c, {
      grain: [9, 9, 9],
      bump: 0.2,
      roughness: 0.45,
      metalness: 0.8,
      wear: 0.35,
      wearColor: 0x4c3222,
    });

  const red: THREE.BufferGeometry[] = [],
    dull: THREE.BufferGeometry[] = [],
    heads: THREE.BufferGeometry[] = [];
  red.push(rounded(LONG, 0.12, 1.05, 0.022).translate(0, -0.06, 0));
  red.push(rounded(LONG, 0.12, 1.05, 0.022).translate(0, -0.6, 0));
  red.push(rounded(LONG, 0.44, 0.17, 0.012).translate(0, -0.33, 0));
  /* the rolled fillet where web meets flange */
  for (const y of [-0.12, -0.54])
    for (const z of [-0.085, 0.085])
      red.push(new THREE.CylinderGeometry(0.035, 0.035, LONG - 0.02, 8).rotateZ(Math.PI / 2).translate(0, y, z));
  const rivet = (x: number, y: number, z: number, axis: 'y' | 'z', way: number) => {
    const g = new THREE.SphereGeometry(0.034, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2);
    if (axis === 'z') g.rotateX((way * Math.PI) / 2);
    else if (way < 0) g.rotateX(Math.PI);
    heads.push(g.translate(x, y, z));
  };
  for (const x of [-3.9, -2.6, -1.3, 0, 1.3, 2.6, 3.9]) {
    dull.push(rounded(0.075, 0.42, 0.9, 0.012).translate(x, -0.33, 0));
    for (const s of [-1, 1])
      for (const y of [-0.2, -0.33, -0.46]) for (const dx of [-0.08, 0.08]) rivet(x + dx, y, s * 0.087, 'z', s);
  }
  for (let x = -4.05; x <= 4.06; x += 0.27)
    for (const z of [-0.38, 0.38]) {
      rivet(x, 0, z, 'y', 1);
      rivet(x, -0.66, z, 'y', -1);
    }
  put(fused(red), paint, b);
  put(fused(dull), shade, b);
  put(fused(heads), paint, b).castShadow = false;

  const taut = (p: THREE.Vector3, q: THREE.Vector3, r: number, to: THREE.Object3D, turns: number) => {
    const long = p.distanceTo(q),
      m = put(
        rope(new THREE.LineCurve3(V(0, -long / 2, 0), V(0, long / 2, 0)), r, turns, Math.ceil(long * turns * 4.5)),
        cord,
        to,
      );
    m.position.copy(p).add(q).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UP, q.clone().sub(p).normalize());
    return m;
  };
  const top = V(0, HOOK, BACK);
  for (const s of [-1, 1]) {
    taut(V(s * X, 0, BACK), top, 0.05, b, 2.6);
    put(rounded(0.3, 0.34, 1.2, 0.05), iron, b, s * X, -0.33, 0);
    put(new THREE.TorusGeometry(0.09, 0.03, 8, 20), iron, b, s * X, 0.05, BACK);
  }
  const crane = V(0, TOP, BACK),
    cable = taut(top, crane, 0.08, hung, 1.6),
    slack = top.distanceTo(crane);
  put(
    new THREE.TorusGeometry(0.26, 0.08, 14, 36),
    worn(0xd8a62c, {grain: [5, 5, 5], roughness: 0.4, metalness: 0.6, wear: 0.45, wearColor: 0x4a2c14}),
    b,
    0,
    HOOK + 0.1,
    BACK,
  );
  for (const s of [-1, 1]) taut(V(SX + s * 1.1, -0.66, 0), V(SX + s * 1.1, -1.35, 0), 0.032, b, 9);

  /* the sign: enamel on a steel plate, chipped at the edges */
  const chip = makeRandom(63),
    face = canvasTex(1024, 308, (c, W, H) => {
      c.fillStyle = '#1b1820';
      c.fillRect(0, 0, W, H);
      c.strokeStyle = '#0d0b1a';
      c.lineWidth = 32;
      c.strokeRect(0, 0, W, H);
      c.fillStyle = '#efe4cc';
      c.font = `${H * 0.66}px Bangers, Impact, sans-serif`;
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText('BOOK A SESSION', W / 2, H * 0.55, W * 0.9);
      for (let i = 0; i < 260; i++) {
        const edge = chip() < 0.7,
          x = chip(W),
          y = edge ? (chip() < 0.5 ? chip(0, 26) : H - chip(0, 26)) : chip(H);
        c.fillStyle = `rgba(${edge ? '132,72,34' : '150,140,130'},${chip(0.15, 0.7)})`;
        c.beginPath();
        c.ellipse(x, y, chip(1, edge ? 9 : 4), chip(1, 4), chip(3), 0, 7);
        c.fill();
      }
    }),
    enamel = new THREE.MeshStandardMaterial({
      map: face,
      emissive: 0xffffff,
      emissiveMap: face,
      emissiveIntensity: 0.14,
      roughness: 0.28,
      metalness: 0.15,
    });
  put(rounded(3.02, 0.92, 0.07, 0.02), iron, b, SX, -1.8, 0.02);
  for (const s of [-1, 1]) {
    const plate = put(new THREE.PlaneGeometry(2.96, 0.87), enamel, b, SX, -1.8, 0.02 + s * 0.037);
    if (s < 0) plate.rotation.y = Math.PI;
    for (const y of [-1.45, -2.15]) put(new THREE.SphereGeometry(0.028, 10, 6), iron, b, SX + s * 1.4, y, 0.058);
  }

  /* his momentum, shared with the beam: it swings on the whole drop of the cable, dips as the cable and the jib give, and
     turns a little because he does not sit under the hook */
  const rate = swayRate(PENDULUM),
    /* heavily damped: it has settled about six seconds after he lands */
    x = spring(rate, 0.85),
    z = spring(rate, 0.85),
    dip = spring(2 * Math.PI * 1.4, 0.2),
    twist = spring(1.2, 0.65),
    springs = [x, z, dip, twist],
    tick = ticker(),
    way = V(),
    hook = V();
  /** what the beam does to the point he sits on, in its own frame */
  const seat = (out: THREE.Vector3) => {
    const a = twist.value;
    return out.set(x.value - BACK * Math.sin(a), dip.value, z.value + BACK * (Math.cos(a) - 1));
  };
  /* the girder as one block, its hollows filled: nothing soft is to hang in them. Then the sign, slings and cable */
  const shapes = [
    box(0, -0.33, 0, LONG, 0.66, 1.05, {on: b, seat: true, over: true, room: 0.02}),
    box(SX, -1.8, 0.02, 3.02, 0.92, 0.09, {on: b}),
    ...[-1, 1].map(s => capsule(V(s * X, 0, BACK), top, 0.06, {on: b, room: 0.03})),
    capsule(top, V(0, HOOK + 9, BACK), 0.08, {on: b, room: 0.03}),
  ];

  return {
    shapes,
    impact(velocity: THREE.Vector3, late: number) {
      way.copy(velocity).applyAxisAngle(UP, -(g.rotation.y + yaw));
      x.kick(way.x * SHARE);
      z.kick(way.z * SHARE);
      dip.kick(way.y * SHARE);
      /* the moment about the cable, over the turning weight of a long bar */
      twist.kick((-BACK * way.x * BODY) / (((BODY + MASS) * LONG * LONG) / 12));
      for (const s of springs) s.advance(late);
    },
    support(out: THREE.Vector3) {
      seat(out).applyAxisAngle(UP, g.rotation.y + yaw);
    },
    /** draws it where `support` has just said it is, then moves it on. `ride` gets the same sway, in the stop's frame */
    update(time: number, calm: boolean, ride?: THREE.Object3D) {
      const a = twist.value;
      b.rotation.y = a;
      /* turned about the cable, not about his seat */
      b.position.set(x.value - BACK * Math.sin(a), dip.value, z.value + BACK * (1 - Math.cos(a)));
      hook.set(x.value, HOOK + dip.value, BACK + z.value);
      cable.position.copy(hook).add(crane).multiplyScalar(0.5);
      way.subVectors(crane, hook);
      cable.scale.y = way.length() / slack;
      cable.quaternion.setFromUnitVectors(UP, way.normalize());
      ride?.position.copy(b.position).applyAxisAngle(UP, yaw);
      const dt = tick(time);
      for (const s of springs) {
        if (calm || dt === null) s.reset();
        else s.advance(dt);
      }
    },
  };
}
