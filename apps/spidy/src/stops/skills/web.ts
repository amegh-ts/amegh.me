/* one great orb web he clings to, spun between the houses: fine silk that catches the light along part of its length,
   hangs a little under its own weight, and holds dew when the air is wet. It breathes in the wind and shivers when
   something touches it */
import * as THREE from 'three/webgpu';
import {
  abs,
  attribute,
  clamp,
  dot,
  exp,
  float,
  length,
  max,
  min,
  mix,
  positionGeometry,
  sin,
  smoothstep as smooth_,
  step,
  texture,
  uniform,
  vec2,
  vec3,
} from 'three/tsl';
import {spring, ticker} from '@/engine/hero/give';
import {sample} from '@/engine/look/sample';
import {rad, smoothstep, UP, V} from '@/engine/lib/math';
import {NARROW} from '@/engine/lib/props';
import {makeRandom} from '@/engine/lib/random';
import {darkness} from '@/engine/sky/day';
import {U} from '@/engine/sky/uniforms';
import {NOISE} from '@/engine/core/shared';

/** middle of the web in the stop's own frame, right at his back, and how far out the skills sit */
export const HUB = V(0, 1.85, -0.3);
/** how far out the skills sit, across and up, in a phone's layout or a wide one */
export const reach = (narrow: boolean) => (narrow ? {x: 1.8, y: 2.3} : {x: 2.95, y: 2.35});
export const {x: WIDE, y: TALL} = reach(NARROW);
/* degrees clockwise from the top; the skills sit on every spoke named in orbs.ts */
const SPOKES = [-164, -146, -128, -109, -90, -71, -52, -29, -9, 13, 35, 53, 72, 90, 108, 126, 145, 171];
/** the spiral, as a share of the way out to the skills */
const FIRST = 0.36,
  STEP = 0.088,
  EDGE = 1.72,
  FAR = 5;

/** how far from the middle the web moves as one with him (hands and feet are inside that), and where it is held fast */
const HELD = 1.9;

/* his weight on the web. Silk gives most across its own plane and little along it. A man is far heavier than the web, so
   it takes nearly all of his speed, stretches, comes back once and stops */
function makeWeight() {
  const across = spring(11, 0.4),
    side = spring(18, 0.4),
    up = spring(18, 0.4),
    all = [across, side, up],
    tick = ticker(),
    way = V(),
    /** turn of the stop it hangs at */ stop = {yaw: 0},
    /** where it has given to, in the stop's own frame */ sag = V();
  return {
    sag,
    impact(velocity: THREE.Vector3, yaw: number, late: number) {
      stop.yaw = yaw;
      way.copy(velocity).applyAxisAngle(UP, -yaw);
      side.kick(way.x);
      up.kick(way.y);
      across.kick(way.z);
      for (const s of all) s.advance(late);
    },
    support(out: THREE.Vector3) {
      out.set(side.value, up.value, across.value).applyAxisAngle(UP, stop.yaw);
    },
    /** what is drawn now is what `support` has just said; then it moves on */
    step(time: number, calm: boolean) {
      sag.set(side.value, up.value, across.value);
      const dt = tick(time);
      for (const s of all) {
        if (calm || dt === null) s.reset();
        else s.advance(dt);
      }
    },
  };
}
export const weight = makeWeight();
/** how much of his movement the web makes at this distance from its middle */
const share = (out: number) => 1 - smoothstep(HELD, FAR, out);

/** a point of the web, seen from its middle */
export const onWeb = (angle: number, out: number, to = V()) =>
  to.set(Math.sin(rad(angle)) * WIDE * out, Math.cos(rad(angle)) * TALL * out, 0);

/** flat ribbons, all in one geometry */
function ribbons() {
  const at: number[] = [],
    /** from the middle of its ribbon to each edge, for widening it where the things hang */
    half: number[] = [],
    index: number[] = [];
  return {
    line(points: THREE.Vector3[], width: number) {
      const start = at.length / 3;
      points.forEach((p, i) => {
        const a = points[Math.max(0, i - 1)],
          b = points[Math.min(points.length - 1, i + 1)],
          long = Math.hypot(b.x - a.x, b.y - a.y) || 1,
          x = (-(b.y - a.y) / long) * width,
          y = ((b.x - a.x) / long) * width;
        at.push(p.x + x, p.y + y, p.z, p.x - x, p.y - y, p.z);
        half.push(x, y, -x, -y);
        if (i) {
          const k = start + i * 2;
          index.push(k - 2, k - 1, k, k - 1, k + 1, k);
        }
      });
    },
    done() {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
      g.setAttribute('halfWidth', new THREE.Float32BufferAttribute(half, 2));
      g.setIndex(index);
      return g;
    },
  };
}

export function makeWeb(parent: THREE.Object3D) {
  const rnd = makeRandom(17),
    group = new THREE.Group(),
    thread = ribbons(),
    beads: THREE.Vector3[] = [],
    n = SPOKES.length;
  group.name = 'skillsWeb';
  group.position.copy(HUB);
  parent.add(group);

  /* spokes, a little uneven; every third one runs on to the houses */
  const reach = SPOKES.map((_, i) => EDGE + rnd(-0.1, 0.14) + (i % 3 ? 0 : 0.12));
  SPOKES.forEach((a, i) => {
    /* in short pieces, so that they can bend under him */
    const along = (from: number, to: number) =>
      Array.from({length: 9}, (_, k) => onWeb(a, from + ((to - from) * k) / 8));
    thread.line(along(0.02, reach[i]), 0.0064);
    if (i % 3 === 0) thread.line(along(reach[i], FAR), 0.0088);
  });
  /* a thread from spoke to spoke hangs in toward the middle */
  const span = (i: number, from: number, to: number, sag: number, width: number, wet: boolean) => {
    const a = onWeb(SPOKES[i % n], from),
      b = onWeb(SPOKES[(i + 1) % n], to),
      /* silk has weight: the middle of each thread hangs below its ends */
      droop = a.distanceTo(b) * 0.055,
      points = Array.from({length: 7}, (_, k) => {
        const f = k / 6,
          p = V().lerpVectors(a, b, f);
        p.multiplyScalar(1 - sag * 4 * f * (1 - f));
        p.y -= droop * 4 * f * (1 - f);
        return p;
      });
    thread.line(points, width);
    if (wet && rnd(0, 1) > 0.45) {
      const p = points[2 + Math.floor(rnd(0, 3))];
      if (Math.hypot(p.x / 1.3, p.y / 1.9) > 1) beads.push(p);
    }
  };
  for (let i = 0; i < n; i++) span(i, reach[i], reach[(i + 1) % n], 0.07, 0.0072, false);
  for (let r = 0.05; r < 0.24; r += 0.045) for (let i = 0; i < n; i++) span(i, r, r, 0.01, 0.0038, false);
  const turns = Math.floor((EDGE - 0.12 - FIRST) / STEP);
  for (let k = 0; k < turns * n; k++) {
    const out = (j: number) => FIRST + (j / n) * STEP + 0.012 * Math.sin(j * 2.7);
    span(k % n, out(k), out(k + 1), 0.045 + 0.02 * Math.sin(k * 1.9), 0.0042, k % 2 === 0);
  }

  const uniforms = {
    uTime: uniform(0),
    uTouch: uniform(new THREE.Vector3(0, 0, -1)),
    /* where the chosen skill hangs, and how strongly its threads shine */
    uAt: uniform(new THREE.Vector2(1, 0)),
    uLit: uniform(0),
    /* how far his weight has pushed the middle, in the web's own frame */
    uSag: uniform(new THREE.Vector3()),
    /* how much light there is to catch */
    uDay: uniform(1),
    uWet: uniform(0),
    /* 1 under a bright sky, 0 after dark */
    uNoon: uniform(1),
    /* the low sun on the silk, in the city's lighting */
    uGold: uniform(0),
  };
  group.userData.sag = weight.sag;
  const xy = positionGeometry.xy,
    out = length(xy),
    {uTime, uTouch, uSag, uAt, uLit, uDay, uWet, uNoon, uGold} = uniforms,
    ring = length(xy.sub(uTouch.xy)),
    touched = exp(uTouch.z.mul(-2.4).sub(ring.mul(0.5)))
      .mul(0.2)
      .mul(sin(ring.mul(3).sub(uTouch.z.mul(19))))
      .mul(step(0, uTouch.z)),
    /* his weight keeps the middle still */
    swing = sin(uTime.mul(0.9).add(xy.x.mul(0.45)))
      .mul(0.09)
      .mul(min(float(1), out.div(1.5)))
      .add(sin(uTime.mul(1.6).add(xy.y.mul(0.8))).mul(0.05))
      .add(touched)
      .mul(smooth_(0.7, 2.1, out));
  /* 1 in the ring where the things hang: thicker and brighter silk there */
  const rim = length(xy.div(vec2(WIDE, TALL))),
    hung = float(1).sub(smooth_(0.2, 0.6, abs(rim.sub(1))));
  const paint = new THREE.MeshBasicNodeMaterial({side: THREE.DoubleSide, transparent: true, depthWrite: false});
  paint.positionNode = positionGeometry
    .add(vec3(attribute<'vec2'>('halfWidth', 'vec2').mul(hung.mul(0.85).add(0.2)), swing))
    .add(uSag.mul(float(1).sub(smooth_(HELD, FAR, out))));
  const along = clamp(dot(xy, uAt).div(dot(uAt, uAt)), 0, 1),
    d = length(xy.sub(uAt)),
    way = length(xy.sub(uAt.mul(along))),
    /* faint right behind him, so his outline stays clear */
    him = smooth_(0.5, 1, length(xy.div(vec2(0.75, 1.5)))),
    lit = uLit.mul(max(exp(d.mul(d).mul(-1.1)), exp(way.mul(way).mul(-16)))),
    /* light lies on some stretches only, and wanders slowly with the sway */
    patch = smooth_(0.5, 0.78, texture(NOISE, xy.mul(0.19).add(vec2(uTime.mul(0.006), 0.31))).r),
    fine = texture(NOISE, xy.mul(0.61)).a,
    catches = clamp(patch.add(smooth_(0.62, 0.85, fine).mul(0.45)), 0, 1),
    a = mix(float(0.3), float(0.14), smooth_(3, 9, out))
      .add(catches.mul(0.62))
      .add(uWet.mul(0.2))
      .add(hung.mul(0.24))
      .mul(mix(float(0.45), float(1), him))
      .mul(float(1).sub(uLit.mul(0.45))),
    silver = mix(
      mix(vec3(0.42, 0.47, 0.56), vec3(1, 0.95, 0.86), catches),
      mix(vec3(0.95, 0.66, 0.36), vec3(1.7, 1.2, 0.55), catches),
      uGold,
    ).mul(uDay),
    /* high up and past the veil the sky is behind it, and against a bright sky silk is seen dark */
    shaded = smooth_(-1.4, 0.8, xy.y)
      .mul(smooth_(1.25, 1.9, rim))
      .mul(uNoon),
    /* by night a lamp is caught here and there, and moves on as the web breathes */
    glint = smooth_(0.66, 0.8, texture(NOISE, xy.mul(1.7).add(vec2(uTime.mul(0.021), uTime.mul(-0.013)))).g)
      .mul(patch.add(0.25))
      .mul(uNoon.oneMinus()),
    thread_ = mix(
      silver,
      vec3(0.02, 0.03, 0.055),
      shaded.mul(float(1).sub(catches.mul(0.25))).mul(uGold.mul(-0.75).add(1)),
    ).add(vec3(1.5, 1.7, 2.2).mul(glint));
  paint.colorNode = mix(thread_, vec3(1, 0.6, 0.01), min(float(1), lit.mul(1.5)));
  paint.opacityNode = mix(a.add(shaded.mul(0.36)).add(glint.mul(0.6)).min(1), mix(float(0.55), float(1), him), lit);
  const silk = new THREE.Mesh(thread.done(), paint);
  silk.frustumCulled = false;
  group.add(silk);

  /* dew, there only when the air is wet or misty */
  const drops = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1, 1),
      new THREE.MeshBasicMaterial({color: 0xffffff}),
      beads.length,
    ),
    place = new THREE.Matrix4(),
    still = new THREE.Quaternion(),
    at = V(),
    size = V(),
    touch = {x: 0, y: 0, since: -1};
  drops.frustumCulled = false;
  group.add(drops);

  /** the same movement as in the shader, for what sticks to the web */
  function sway(x: number, y: number) {
    const t = uniforms.uTime.value;
    let z =
      0.09 * Math.sin(t * 0.9 + x * 0.45) * Math.min(1, Math.hypot(x, y) / 1.5) + 0.05 * Math.sin(t * 1.6 + y * 0.8);
    if (touch.since >= 0) {
      const d = Math.hypot(x - touch.x, y - touch.y);
      z += 0.2 * Math.exp(-touch.since * 2.4 - d * 0.5) * Math.sin(d * 3 - touch.since * 19);
    }
    return z * smoothstep(0.7, 2.1, Math.hypot(x, y)) + uniforms.uSag.value.z * share(Math.hypot(x, y));
  }
  let last = 0;
  return {
    /** everything spun, to be stretched when the window changes shape */ group,
    sway,
    /** shine on the threads to a point of the web, 0 to 1; without a point the last one fades out */
    light(at: THREE.Vector3 | null, k: number) {
      if (at) uniforms.uAt.value.set(at.x, at.y);
      uniforms.uLit.value = k;
    },
    /** something touches the web here, seen from its middle */
    pluck(x: number, y: number) {
      Object.assign(touch, {x, y, since: 0});
    },
    update(time: number, calm: boolean) {
      if (touch.since >= 0)
        touch.since = touch.since > 2.5 ? -1 : touch.since + Math.min(0.1, Math.max(0, time - last));
      last = time;
      uniforms.uTime.value = calm ? 0 : time;
      weight.step(time, calm);
      const dark = darkness(),
        wet = Math.min(1, Math.max(U.uWet.value, U.uRain.value * 1.5, U.uMist.value * 1.3));
      uniforms.uDay.value = 1 - 0.52 * dark + U.uFlash.value;
      /* wet silk is heavy with water and shows more */
      uniforms.uWet.value = wet;
      uniforms.uGold.value = sample.dusk;
      uniforms.uNoon.value = (1 - smoothstep(0.35, 0.75, dark)) * (1 - Math.min(1, U.uCover.value) * 0.5);
      drops.visible = wet > 0.04;
      (drops.material as THREE.MeshBasicMaterial).color.setRGB(0.75, 0.85, 1).multiplyScalar(1.25 - 0.6 * dark);
      /* the web may be stretched to fit the window; his weight is not */
      uniforms.uSag.value.copy(weight.sag).divide(group.scale);
      uniforms.uTouch.value.set(touch.x, touch.y, calm ? -1 : touch.since);
      beads.forEach((p, i) => {
        const r = (0.0105 + 0.006 * Math.sin(i * 5.1)) * (0.4 + 0.6 * wet);
        at.copy(p)
          .addScaledVector(uniforms.uSag.value, share(Math.hypot(p.x, p.y)))
          .setZ(sway(p.x, p.y) + 0.01);
        drops.setMatrixAt(i, place.compose(at, still, size.set(r, r * 1.3, r)));
      });
      drops.instanceMatrix.needsUpdate = true;
    },
    dispose: () => drops.dispose(),
  };
}
