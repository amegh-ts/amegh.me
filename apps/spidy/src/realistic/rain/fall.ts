/* everything that is water in the air: drops, far curtains, splashes, drips, mist and the halos round lamps. All of it
   moves in the vertex stage from LIVE.time, the same on WebGPU and WebGL 2 */
import {live} from '@/engine/core/shared';
import * as THREE from 'three/webgpu';
import type {Node} from 'three/webgpu';
import {
  abs,
  attribute,
  cameraPosition,
  clamp,
  cos,
  cross,
  dot,
  exp,
  float,
  floor,
  fract,
  length,
  max,
  min,
  mix,
  mod,
  normalize,
  pmremTexture,
  positionWorld,
  sin,
  smoothstep,
  sqrt,
  step,
  texture,
  uniform,
  uniformArray,
  varying,
  vec2,
  vec3,
} from 'three/tsl';
import {LIVE, METRE, type World} from '../world';
import {heightAt} from './map';
import {NOISE} from './noise';
import {hash12} from './wet';

const G = 16.7;
const LAMPS = 8;
const OFF = vec3(0, -10000, 0);
/** the drops come in over a second and a half once they are ready */
const FADE = uniform(0);

type Seed = 'vec4';

/** the things all the water shares, fed each frame */
function makeShared(world: World) {
  const places = Array.from({length: LAMPS}, () => new THREE.Vector3());
  const tints = Array.from({length: LAMPS}, () => new THREE.Vector3());
  const lampAt = uniformArray<'vec3'>(places, 'vec3');
  const lampTint = uniformArray<'vec3'>(tints, 'vec3');
  const pix = uniform(0.001),
    drift = uniform(new THREE.Vector2()),
    centre = uniform(new THREE.Vector3()),
    camVel = uniform(new THREE.Vector3()),
    forward = uniform(new THREE.Vector3(0, 0, -1)),
    envStrength = uniform(1),
    supply = uniform(0),
    calm = uniform(world.calm ? 1 : 0);
  const was = new THREE.Vector3().copy(world.camera.position),
    ahead = new THREE.Vector3(),
    move = new THREE.Vector3(),
    size = new THREE.Vector2();
  let env: ReturnType<typeof pmremTexture> | null = null,
    clock = 0,
    wet = 0;

  /** what a bit of water at `at` sends the eye from the lamps: most when it lies between eye and lamp */
  const lamps = (at: Node<'vec3'>): Node<'vec3'> => {
    const eye = normalize(cameraPosition.sub(at));
    let sum: Node<'vec3'> = vec3(0);
    for (let i = 0; i < LAMPS; i++) {
      const from = at.sub(lampAt.element(i));
      const d2 = dot(from, from);
      const toward = max(dot(normalize(from), eye), 0);
      const phase = toward.pow(10).mul(3.2).add(toward.pow(2).mul(0.35)).add(0.16);
      sum = sum.add(lampTint.element(i).mul(phase.mul(9).div(d2.add(3))));
    }
    /* by day they are nothing beside the sky */
    return sum.mul(mix(float(0.2), float(1), LIVE.dark));
  };

  /** the sky as a drop gathers it */
  const sky = (dir: Node<'vec3'>): Node<'vec3'> => {
    const flat = mix(vec3(0.55, 0.62, 0.7), vec3(0.035, 0.045, 0.07), LIVE.dark);
    const texEnv = world.scene.environment;
    if (!texEnv) return flat;
    env = pmremTexture(texEnv, dir, float(0.6));
    return (env as unknown as Node<'vec4'>).rgb.mul(envStrength);
  };

  /** the light a bit of water scatters from all round: the sky, with a floor so night rain is still there */
  const ambient = (dir: Node<'vec3'>): Node<'vec3'> => sky(dir).add(vec3(0.05, 0.065, 0.095).mul(LIVE.dark));

  return {
    ambient,
    forward,
    pix,
    drift,
    centre,
    camVel,
    supply,
    calm,
    lamps,
    sky,
    update(dt: number) {
      for (let i = 0; i < LAMPS; i++) {
        const lamp = world.lamps[i];
        if (lamp) {
          places[i]!.copy(lamp.at);
          tints[i]!.set(lamp.color.r, lamp.color.g, lamp.color.b);
        } else tints[i]!.set(0, 0, 0);
      }
      const {camera, renderer, scene} = world;
      /* by the pixels the scene is drawn with, which are fewer than the canvas's */
      size.y = live.target?.height ?? renderer.getDrawingBufferSize(size).y;
      pix.value = (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / camera.zoom / Math.max(1, size.y);
      if (env && scene.environment) env.value = scene.environment;
      envStrength.value = scene.environmentIntensity;
      move.copy(camera.position).sub(was);
      was.copy(camera.position);
      /* a jump is a cut, not speed */
      if (dt > 0 && move.lengthSq() < 4) camVel.value.lerp(move.divideScalar(dt), Math.min(1, dt * 8));
      else camVel.value.set(0, 0, 0);
      camera.getWorldDirection(ahead);
      ahead.y = 0;
      forward.value.copy(ahead.normalize());
      centre.value.copy(camera.position).addScaledVector(ahead, 8);
      if (!world.calm) {
        clock += dt;
        const gust = 1 + 0.35 * Math.sin(clock * 0.71) + 0.25 * Math.sin(clock * 1.9 + 1.3);
        drift.value.x = (drift.value.x + LIVE.windX.value * gust * dt) % 2200;
        drift.value.y = (drift.value.y + LIVE.windZ.value * gust * dt) % 2200;
      }
      wet = LIVE.rain.value > 0.03 ? 1 : Math.max(0, wet - dt / 40);
      supply.value = wet;
    },
  };
}
type Shared = ReturnType<typeof makeShared>;

/** quads drawn many times over: `corner` is -1..1 across and 0..1 along, `part` says which quad */
function quads(count: number, parts = 1) {
  const g = new THREE.InstancedBufferGeometry();
  const corner: number[] = [],
    part: number[] = [],
    index: number[] = [];
  for (let i = 0; i < parts; i++) {
    corner.push(-1, 0, 1, 0, 1, 1, -1, 1);
    part.push(i, i, i, i);
    const k = i * 4;
    index.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(parts * 12), 3));
  g.setAttribute('corner', new THREE.Float32BufferAttribute(corner, 2));
  g.setAttribute('part', new THREE.Float32BufferAttribute(part, 1));
  g.setIndex(index);
  const seeds = new Float32Array(count * 4);
  let s = 7919;
  for (let i = 0; i < seeds.length; i++) {
    s = (s * 48271) % 2147483647;
    seeds[i] = s / 2147483647;
  }
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  g.instanceCount = count;
  return g;
}
const seedOf = () => attribute<Seed>('seed', 'vec4');
const cornerOf = () => attribute<'vec2'>('corner', 'vec2');

function sheet() {
  return new THREE.MeshBasicNodeMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
    /* water in the air only ever adds light: it is never a dark speck */
    blending: THREE.AdditiveBlending,
  });
}

function mesh(g: THREE.BufferGeometry, m: THREE.Material, order: number) {
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = order;
  o.userData.noRainMap = true;
  return o;
}

/* the quad turned to face the eye, its long side along `axis` */
const ribbon = (foot: Node<'vec3'>, axis: Node<'vec3'>, width: Node<'float'>): Node<'vec3'> => {
  const c = cornerOf();
  const at = foot.add(axis.mul(c.y));
  const side = normalize(cross(axis, cameraPosition.sub(at)));
  return at.add(side.mul(c.x.mul(width).mul(0.5)));
};

interface Fall {
  count: number;
  box: [number, number, number];
  /** how far ahead of the eye the box sits beyond the near one */ ahead: number;
  /** width in pixels at least */ px: number;
  /** fades in between the first two distances, out between the last two */ span: [number, number, number, number];
  strength: number;
}

function drops(sh: Shared, o: Fall) {
  const box = vec3(...o.box);
  const s = seedOf(),
    c = cornerOf();
  const extra = fract(s.w.mul(91.7).add(s.x.mul(37.1)));
  /* millimetres: mostly small, and the big ones only come with heavy rain */
  const mm = min(float(0.6).sub(float(1).sub(s.w.mul(0.995)).log().mul(0.75)), 5);
  const speed = float(9.65)
    .sub(exp(mm.mul(-0.6)).mul(10.3))
    .mul(METRE);
  /* drizzle, rain, heavy, storm: each plainly more than the last */
  const share = clamp(LIVE.rain.mul(LIVE.rain).mul(0.88).add(LIVE.rain.mul(0.12)), 0, 1).mul(
    mix(float(1), float(0.25), sh.calm),
  );
  const shown = step(extra, share)
    .mul(step(mm, LIVE.rain.mul(4).add(1.3)))
    .mul(step(0.001, LIVE.rain));
  const t = LIVE.time;
  const raw = s.xyz.mul(box).add(vec3(sh.drift.x, t.mul(speed).negate(), sh.drift.y));
  const low = sh.centre.add(sh.forward.mul(o.ahead)).sub(box.mul(0.5));
  const head = mod(raw.sub(low), box).add(low);
  const vel = vec3(LIVE.windX, speed.negate(), LIVE.windZ).sub(sh.camVel);
  /* what the film catches in a sixtieth of a second */
  /* no two drops draw the same length or shine alike */
  const streak = vel.div(60).mul(fract(s.x.mul(57.3)).mul(1.5).add(0.45));
  const foot = head.sub(streak);
  const along = foot.add(streak.mul(c.y));
  const dist = length(cameraPosition.sub(along));
  const real = mm.mul(0.0017);
  const width = max(real, dist.mul(sh.pix).mul(o.px));
  const floorAt = heightAt(head.xz);
  const alive = shown.mul(step(floorAt, head.y));
  const placed = ribbon(foot, streak, width.mul(alive));
  const clipped = vec3(placed.x, max(placed.y, floorAt), placed.z);

  const [a0, a1, b0, b1] = o.span;
  const fade = smoothstep(a0, a1, dist).mul(float(1).sub(smoothstep(b0, b1, dist)));
  const thin = mix(float(0.5), float(1), clamp(real.div(width).mul(2), 0, 1));
  const m = sheet();
  m.positionNode = mix(OFF, clipped, alive);
  const glow = varying(sh.lamps(head));
  const a = varying(
    fade
      .mul(thin)
      .mul(alive)
      .mul(fract(s.z.mul(91.3)).pow(2).mul(1.9).add(0.25)),
  );
  const uvw = varying(c);
  /* a drop is a tiny wide lens: it shows the sky above and round what is behind it */
  const gathered = sh.ambient(normalize(positionWorld.sub(cameraPosition).add(vec3(0, 6, 0))));
  const shape = float(1)
    .sub(abs(uvw.x).pow(2))
    .mul(smoothstep(0, 0.45, uvw.y))
    .mul(float(1).sub(smoothstep(0.8, 1, uvw.y)));
  m.colorNode = gathered.add(glow).add(vec3(0.6, 0.65, 0.8).mul(LIVE.flash));
  /* a bright sky swallows them: by day they need more to be seen at all */
  m.opacityNode = clamp(
    a
      .mul(shape)
      .mul(o.strength)
      .mul(mix(float(3.6), float(1), LIVE.dark)),
    0,
    1,
  );
  return mesh(quads(o.count), m, 5);
}

/* the far rain: soft falling sheets, too fine to tell drop from drop */
function curtains(world: World, sh: Shared) {
  const count = world.light ? 14 : 34;
  const box = vec3(64, 1, 64);
  const s = seedOf(),
    c = cornerOf();
  const low = sh.centre.sub(box.mul(0.5));
  const raw = vec3(s.x, 0, s.z)
    .mul(box)
    .add(vec3(sh.drift.x, 0, sh.drift.y));
  const home = mod(raw.sub(low), box).add(low);
  const foot = vec3(home.x, sh.centre.y.sub(9), home.z);
  const axis = vec3(LIVE.windX.mul(1.1), 18, LIVE.windZ.mul(1.1)).mul(vec3(-1, 1, -1));
  const placed = ribbon(foot, axis, float(7));
  const dist = length(cameraPosition.xz.sub(home.xz));
  const m = sheet();
  m.positionNode = placed;
  const uvw = varying(c);
  const id = varying(s.y);
  const falling = texture(
    NOISE,
    vec2(uvw.x.mul(1.3).add(id), uvw.y.mul(0.16).add(LIVE.time.mul(id.mul(0.2).add(0.75)))),
  ).g;
  const lines = smoothstep(0.52, 0.8, falling);
  const edge = float(1)
    .sub(abs(uvw.x))
    .mul(smoothstep(0, 0.25, uvw.y))
    .mul(float(1).sub(smoothstep(0.7, 1, uvw.y)));
  const under = smoothstep(-0.2, 0.6, positionWorld.y.sub(heightAt(positionWorld.xz)));
  m.colorNode = sh
    .ambient(vec3(0, 1, 0))
    .mul(0.9)
    .add(varying(sh.lamps(foot.add(axis.mul(c.y)))).mul(0.6));
  m.opacityNode = lines
    .mul(edge)
    .mul(under)
    .mul(varying(smoothstep(9, 17, dist)))
    .mul(smoothstep(0.2, 1, LIVE.rain).pow(1.5))
    .mul(mix(float(0.7), float(0.2), LIVE.dark));
  return mesh(quads(count), m, 4);
}

/* where drops strike: a thin low crown gone in a blink, and a few tiny beads thrown from it */
function splashes(world: World, sh: Shared) {
  const count = world.light ? 320 : 1100;
  const CROWN = 9,
    BEADS = 3;
  const box = float(17);
  const s = seedOf(),
    c = cornerOf(),
    part = attribute<'float'>('part', 'float');
  const period = s.w.mul(0.25).add(0.2);
  const beat = LIVE.time.div(period).add(s.x.mul(17));
  const turn = floor(beat);
  const age = fract(beat).mul(period);
  const size = fract(s.y.mul(53.3).add(turn.mul(0.618)));
  const k = age.div(size.mul(0.05).add(0.06));
  const beadK = age.div(size.mul(0.06).add(0.11));
  const seed = vec2(s.z.mul(91).add(turn.mul(1.37)), s.x.mul(57).add(turn.mul(2.11)));
  const xz = sh.centre.xz.add(
    vec2(hash12(seed), hash12(seed.add(7.7)))
      .sub(0.5)
      .mul(box),
  );
  const y = heightAt(xz);
  const at = vec3(xz.x, y.add(0.004), xz.y);
  const isCrown = step(part, CROWN - 0.5);
  const alive = step(mix(beadK, k, isCrown), 1)
    .mul(step(s.y, LIVE.rain.mul(LIVE.rain).mul(0.8).add(LIVE.rain.mul(0.2))))
    .mul(step(-900, y))
    .mul(float(1).sub(sh.calm));
  const dist = length(cameraPosition.sub(at));
  const pixel = dist.mul(sh.pix);
  const R = size.mul(0.022).add(0.014);

  /* crown: a ring of hair-thin leaves, spreading low */
  const turnBy = hash12(seed.add(3.1)).mul(6.283);
  const angle = part
    .add(c.x.mul(c.y.mul(-0.12).add(0.16)))
    .div(CROWN)
    .mul(6.283)
    .add(turnBy);
  const jag = hash12(vec2(part, turn)).mul(0.9).add(0.3);
  const radius = R.mul(k.mul(1.1).add(0.3)).mul(c.y.mul(0.5).add(0.75));
  const rise = R.mul(0.8)
    .mul(sin(k.mul(3.1416)))
    .mul(jag);
  const crown = at.add(vec3(cos(angle).mul(radius), c.y.mul(max(rise, pixel.mul(0.6))), sin(angle).mul(radius)));

  /* beads: thrown out and pulled back down */
  const n = part.sub(CROWN);
  const h = hash12(vec2(n.add(1), turn.add(s.z.mul(9))));
  const out = n.mul(2.1).add(h.mul(2.4)).add(turnBy);
  const away = h.mul(0.5).add(0.2);
  const lift = fract(h.mul(7.3)).mul(0.7).add(0.5);
  const fly = at.add(
    vec3(cos(out).mul(away).mul(age), lift.mul(age).sub(age.mul(age).mul(G / 2)), sin(out).mul(away).mul(age)),
  );
  const fat = max(float(0.005), pixel.mul(1.1));
  const bead = ribbon(fly, vec3(0, fat.mul(1.3), 0), fat);

  const m = sheet();
  m.positionNode = mix(OFF, mix(bead, crown, isCrown), alive);
  const glow = varying(sh.lamps(at.add(vec3(0, 0.05, 0))));
  const fade = varying(
    float(1)
      .sub(clamp(mix(beadK, k, isCrown), 0, 1).pow(2))
      .mul(float(1).sub(smoothstep(8, 14, dist)))
      .mul(mix(float(1), float(0.55), isCrown)),
  );
  const uvw = varying(c);
  const ring = varying(isCrown);
  const across = float(1).sub(uvw.x.mul(uvw.x));
  const soft = mix(
    across.mul(float(1).sub(abs(uvw.y.mul(2).sub(1)).pow(2))),
    across
      .mul(smoothstep(0, 0.3, uvw.y))
      .mul(float(1).sub(uvw.y))
      .mul(1.5),
    ring,
  );
  m.colorNode = sh
    .ambient(vec3(0, 1, 0))
    .mul(1.8)
    .add(glow.mul(1.1))
    .add(vec3(LIVE.flash.mul(0.5)));
  m.opacityNode = fade.mul(soft);
  return mesh(quads(count, CROWN + BEADS), m, 3);
}

/* beads that swell on an edge, let go, fall and splash */
function drips(world: World, sh: Shared, hero?: () => THREE.Vector3[]) {
  const onEdges = world.light ? 36 : 110,
    onHim = 10,
    count = onEdges + onHim;
  const g = quads(count);
  const from = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(-10000), 3);
  from.setUsage(THREE.DynamicDrawUsage);
  g.setAttribute('source', from);
  const s = seedOf(),
    c = cornerOf(),
    src = attribute<'vec3'>('source', 'vec3');
  const period = s.x.mul(3).add(1.3);
  const beat = LIVE.time.div(period).add(s.y.mul(11));
  const turn = floor(beat);
  const age = fract(beat).mul(period);
  const h = hash12(vec2(turn, s.w.mul(77)));
  const grow = period.mul(h.mul(0.45).add(0.2));
  /* below the edge: the lowest of the places just beside it */
  const q = src.xz;
  const under = min(
    min(heightAt(q.add(vec2(0.14, 0))), heightAt(q.add(vec2(-0.14, 0)))),
    min(heightAt(q.add(vec2(0, 0.14))), heightAt(q.add(vec2(0, -0.14)))),
  );
  const ground = max(under, src.y.sub(12));
  const drop = max(src.y.sub(ground), 0.01);
  const fallTime = sqrt(drop.mul(2 / G));
  const falling = age.sub(grow);
  const after = falling.sub(fallTime);
  const hanging = step(falling, 0),
    landed = step(0, after);
  const swell = clamp(age.div(grow), 0, 1);
  const r = h.mul(0.006).add(0.011).mul(swell.pow(0.5).mul(0.8).add(0.2));
  const y = mix(src.y.sub(falling.mul(falling).mul(G / 2)), src.y, hanging);
  const centre = vec3(src.x, y, src.z);
  const dist = length(cameraPosition.sub(centre));
  const fat = max(r.mul(2), dist.mul(sh.pix).mul(1.6));
  /* a bead stretches just before it goes, a falling one is drawn out by its speed */
  const long = mix(max(fat, falling.mul(G / 60)), fat.mul(smoothstep(0.75, 1, swell).mul(0.8).add(1)), hanging);
  const body = ribbon(vec3(src.x, y.sub(long.mul(hanging)), src.z), vec3(0, long, 0), fat);
  /* then a flat burst where it hits */
  const spread = after.div(0.16);
  const wide = spread.mul(0.13).add(0.03);
  const burst = ribbon(
    vec3(src.x, ground, src.z),
    vec3(0, wide.mul(float(1).sub(spread)).mul(0.6).add(0.008), 0),
    wide,
  );
  const active = step(s.z, sh.supply.mul(0.9))
    .mul(step(-9000, src.y))
    .mul(float(1).sub(sh.calm))
    .mul(mix(float(1), step(spread, 1), landed));
  const m = sheet();
  m.positionNode = mix(OFF, mix(body, burst, landed), active);
  const glow = varying(sh.lamps(centre));
  const uvw = varying(c);
  const hit = varying(landed);
  const gone = varying(clamp(spread, 0, 1));
  const p = vec2(uvw.x, uvw.y.mul(2).sub(1));
  const round = float(1).sub(smoothstep(0.55, 1, length(p)));
  const rim = smoothstep(0.2, 0.85, length(p));
  const crown = float(1)
    .sub(smoothstep(0.15, 0.4, abs(length(vec2(uvw.x, uvw.y)).sub(0.65))))
    .mul(float(1).sub(gone));
  const glint = exp(
    length(p.sub(vec2(-0.3, 0.3)))
      .pow(2)
      .mul(-14),
  );
  m.colorNode = sh
    .ambient(vec3(0, 1, 0))
    .mul(rim.add(0.4))
    .add(glow.mul(glint.mul(2.5).add(0.5)));
  m.opacityNode = mix(round.mul(rim.mul(0.45).add(0.3).add(glint)), crown.mul(0.5), hit);

  let known = -1,
    seen = -1;
  const P = new THREE.Vector3();
  function place() {
    const edges = world.edges;
    const lengths = edges.map(e => e.from.distanceTo(e.to));
    const total = lengths.reduce((a, b) => a + b, 0);
    for (let i = 0; i < onEdges; i++) {
      if (!total) {
        from.setXYZ(i, 0, -10000, 0);
        continue;
      }
      /* spread along all the edges by length, unevenly */
      let d = ((i * 0.618034 + 0.13) % 1) * total,
        e = 0;
      while (e < edges.length - 1 && d > lengths[e]!) d -= lengths[e++]!;
      P.lerpVectors(edges[e]!.from, edges[e]!.to, d / (lengths[e] || 1));
      from.setXYZ(i, P.x, P.y, P.z);
    }
    from.needsUpdate = true;
  }
  const o = mesh(g, m, 6);
  return {
    mesh: o,
    update() {
      const total = world.edges.reduce((a, e) => a + e.from.x + e.from.y + e.to.z, 0);
      if (world.edges.length !== known || total !== seen) {
        known = world.edges.length;
        seen = total;
        place();
      }
      if (!hero) return;
      const points = hero();
      for (let i = 0; i < onHim; i++) {
        const p = points[i % (points.length || 1)];
        if (p) from.setXYZ(onEdges + i, p.x, p.y, p.z);
        else from.setXYZ(onEdges + i, 0, -10000, 0);
      }
      from.needsUpdate = true;
    },
  };
}

/* low soft banks drifting just off the surfaces; with `fine` and small it is the spray thrown up in heavy rain */
function haze(
  world: World,
  sh: Shared,
  o: {count: number; wide: number; tall: number; lift: number; strength: number; from: number; flow: number},
) {
  const box = vec3(26, 1, 26);
  const s = seedOf(),
    c = cornerOf();
  const low = sh.centre.sub(box.mul(0.5));
  const raw = vec3(s.x, 0, s.z)
    .mul(box)
    .add(
      vec3(
        sh.drift.x.add(LIVE.time.mul(s.y.sub(0.5).mul(o.flow))),
        0,
        sh.drift.y.add(LIVE.time.mul(s.w.sub(0.5).mul(o.flow))),
      ),
    );
  const home = mod(raw.sub(low), box).add(low);
  const ground = heightAt(home.xz);
  const wide = s.y.mul(0.8).add(0.6).mul(o.wide);
  const tall = s.w.mul(0.6).add(0.7).mul(o.tall);
  const foot = vec3(home.x, ground.add(o.lift).sub(tall.mul(0.35)), home.z);
  const placed = ribbon(foot, vec3(0, tall, 0), wide);
  const m = sheet();
  m.positionNode = mix(OFF, placed, step(-900, ground));
  const uvw = varying(c);
  const id = varying(s.x);
  const soft = max(float(1).sub(length(vec2(uvw.x, uvw.y.mul(2).sub(1)))), 0).pow(1.6);
  const cloud = texture(
    NOISE,
    vec2(uvw.x.mul(0.35).add(id.mul(7)).add(LIVE.time.mul(0.012)), uvw.y.mul(0.25).add(id.mul(3))),
  ).a;
  /* never a hard line where it meets a surface */
  const clear = smoothstep(0, 0.3, positionWorld.y.sub(heightAt(positionWorld.xz)));
  const nearCam = smoothstep(1.5, 5, length(cameraPosition.sub(positionWorld)));
  m.colorNode = sh
    .ambient(vec3(0, 1, 0))
    .mul(0.8)
    .add(varying(sh.lamps(foot.add(vec3(0, o.lift, 0)))).mul(0.45));
  m.opacityNode = soft
    .mul(smoothstep(0.2, 0.75, cloud))
    .mul(clear)
    .mul(nearCam)
    .mul(smoothstep(o.from, o.from + 0.5, LIVE.rain))
    .mul(o.strength);
  return mesh(quads(o.count), m, 4);
}

function halos(world: World) {
  const places = Array.from({length: LAMPS}, () => new THREE.Vector3());
  const tints = Array.from({length: LAMPS}, () => new THREE.Vector3());
  const at = uniformArray<'vec3'>(places, 'vec3'),
    tint = uniformArray<'vec3'>(tints, 'vec3');
  const g = quads(LAMPS);
  const which = new Float32Array(LAMPS).map((_, i) => i);
  g.setAttribute('which', new THREE.InstancedBufferAttribute(which, 1));
  const i = attribute<'float'>('which', 'float').toInt(),
    c = cornerOf();
  const home = at.element(i);
  const to = cameraPosition.sub(home);
  const centre = home.add(normalize(to).mul(0.45));
  const size = float(2.6);
  const placed = ribbon(centre.sub(vec3(0, size.mul(0.5), 0)), vec3(0, size, 0), size);
  const m = sheet();
  m.positionNode = placed;
  const uvw = varying(c);
  const r = length(vec2(uvw.x, uvw.y.mul(2).sub(1)));
  const glow = exp(r.mul(r).mul(-9))
    .mul(0.6)
    .add(exp(r.mul(-4)).mul(0.4))
    .mul(max(float(1).sub(r), 0));
  m.colorNode = varying(tint.element(i));
  m.opacityNode = glow
    .mul(smoothstep(0, 0.8, LIVE.rain).mul(0.3).add(LIVE.film.mul(0.03)))
    .mul(LIVE.dark.mul(0.85).add(0.15));
  const o = mesh(g, m, 7);
  return {
    mesh: o,
    update() {
      for (let n = 0; n < LAMPS; n++) {
        const lamp = world.lamps[n];
        if (lamp) {
          places[n]!.copy(lamp.at);
          tints[n]!.set(lamp.color.r, lamp.color.g, lamp.color.b);
        } else tints[n]!.set(0, 0, 0);
      }
    },
  };
}

export function makeFall(world: World, hero?: () => THREE.Vector3[]) {
  const sh = makeShared(world);
  const group = new THREE.Group();
  group.name = 'rain';
  group.userData.noRainMap = true;
  group.visible = false;
  world.scene.add(group);
  let parts: THREE.Mesh[] = [],
    drip: ReturnType<typeof drips> | null = null,
    halo: ReturnType<typeof halos> | null = null,
    builtWithSky: boolean | null = null;

  function clear() {
    for (const p of parts) {
      group.remove(p);
      p.geometry.dispose();
      (p.material as THREE.Material).dispose();
    }
    parts = [];
  }
  /* built on the first frame, and again should the sky's map arrive later */
  function build() {
    clear();
    drip = drips(world, sh, hero);
    halo = halos(world);
    parts = [
      drops(sh, {
        count: world.light ? 9000 : 16000,
        box: [22, 15, 22],
        ahead: 0,
        px: world.light ? 1.6 : 1.25,
        span: [0.8, 2.2, 9, 16],
        strength: world.light ? 0.75 : 0.62,
      }),
      /* the veil: a crowd of fine far ones */
      drops(sh, {
        count: world.light ? 13000 : 18000,
        box: [46, 24, 46],
        ahead: 12,
        px: 1,
        span: [8, 13, 24, 32],
        strength: world.light ? 0.4 : 0.3,
      }),
      curtains(world, sh),
      splashes(world, sh),
      drip.mesh,
      haze(world, sh, {
        count: world.light ? 24 : 70,
        wide: 4.2,
        tall: 1.1,
        lift: 0.35,
        strength: 0.12,
        from: 0.1,
        flow: 0.5,
      }),
      haze(world, sh, {
        count: world.light ? 50 : 240,
        wide: 0.9,
        tall: 0.3,
        lift: 0.09,
        strength: 0.14,
        from: 0.45,
        flow: 1.6,
      }),
      halo.mesh,
    ];
    for (const p of parts) {
      const m = p.material as THREE.MeshBasicNodeMaterial;
      m.opacityNode = (m.opacityNode as Node<'float'>).mul(FADE);
    }
    group.add(...parts);
  }
  let on = false,
    share = 1;
  FADE.value = 0;
  const thin = () => {
    for (const p of parts) {
      const g = p.geometry as THREE.InstancedBufferGeometry;
      p.userData.all ??= g.instanceCount;
      if (p !== halo?.mesh && p !== drip?.mesh) g.instanceCount = Math.round((p.userData.all as number) * share);
    }
  };

  const rebuild = () => {
    const sky = !!world.scene.environment;
    if (sky === builtWithSky) return;
    builtWithSky = sky;
    build();
    thin();
  };

  return {
    prepare() {
      rebuild();
      return group;
    },
    show() {
      on = true;
    },
    less(few: boolean) {
      share = few ? 0.2 : 1;
      thin();
    },
    update(dt: number) {
      group.visible = on;
      if (!on) return;
      FADE.value = Math.min(1, FADE.value + dt / 1.5);
      rebuild();
      sh.update(dt);
      drip!.update();
      halo!.update();
      const raining = LIVE.rain.value > 0.001;
      for (const p of parts) if (p !== halo!.mesh) p.visible = raining || (p === drip!.mesh && sh.supply.value > 0);
    },
    dispose() {
      clear();
      world.scene.remove(group);
    },
  };
}
