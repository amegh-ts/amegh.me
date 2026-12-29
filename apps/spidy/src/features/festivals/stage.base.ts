/* what the dressings hang their things on. Everything of one kind is one drawing call: stars, little lights and lamp
 * flames for the whole city, painted props once per stop */
import * as THREE from 'three';
import type {Engine} from '@/engine/core/engine';
import {canvasTex} from '@/engine/lib/canvas';
import {inkMat, toon} from '@/engine/lib/materials';
import {makeRandom} from '@/engine/lib/random';
import {U} from '@/engine/sky/uniforms';
import {makeEmbers} from '@/engine/sky/air';
import {hung, wind} from '@/engine/sky/wind';
import {makeGlows, makeSky, shadowMat, swayed, swayOf, type Glow} from './craft';
import {cable, chirath, flameShape, SPOUT, WICK} from './light';
import {box, merge, rod, v} from './shapes';
import {HANG, makeStar} from './star';
import {hungLines} from './street';

/** a stop's number, or the whole city */
export type Zone = number | 'city';

const Y = v(0, 1, 0);

/** open flames that give off sparks: each emitter is one drawing call */
const EMBERS = 2;

/** a soft round spot, for halos and sparks */
let soft: THREE.Texture | undefined;
export const softDot = () =>
  (soft ||= canvasTex(64, 64, g => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.35, 'rgba(255,255,255,.35)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  }));

interface Lamp {
  /** the foot of the bowl, or the wick of a bare flame */ at: THREE.Vector3;
  size: number;
  /** open to the sky: rain puts it out */ open: boolean;
  bowl: boolean;
  /** burning by day too, as the lamp before a kani or a flower carpet does */ day?: boolean;
}

/** no two lamps are set down with their spouts the same way, but all more or less forward */
const turnOf = (at: THREE.Vector3) => Math.sin(at.x * 7.3 + at.z * 4.1) * 0.5;
const wickOf = ({at, size, bowl}: Lamp) => {
  if (!bowl) return at.clone();
  const a = turnOf(at);
  return at.clone().add(v(Math.sin(a) * SPOUT * size, WICK * size, Math.cos(a) * SPOUT * size));
};

export function makeStage(engine: Engine, calm: boolean) {
  const {scene, mobile, places, trip} = engine,
    rnd = makeRandom(2512),
    root = new THREE.Group(),
    zones = new Map<Zone, THREE.Group>(),
    painted = new Map<Zone, THREE.BufferGeometry[]>(),
    lit = new Map<Zone, THREE.BufferGeometry[]>(),
    bare = new Map<Zone, THREE.BufferGeometry[]>(),
    models = new Map<Zone, THREE.BufferGeometry[]>(),
    ticks: ((time: number, night: number) => void)[] = [],
    sky = makeSky(calm);
  hungLines.clear();
  root.name = 'festival';
  scene.add(root);

  const zone = (key: Zone) => {
    let g = zones.get(key);
    if (!g) {
      zones.set(key, (g = new THREE.Group()));
      root.add(g);
    }
    return g;
  };
  const keep = (map: Map<Zone, THREE.BufferGeometry[]>, key: Zone, geo: THREE.BufferGeometry) => {
    zone(key);
    let list = map.get(key);
    if (!list) map.set(key, (list = []));
    list.push(geo);
  };

  /* ---- where things are ---- */
  /** a stop's own frame: +z toward the camera, +x to the right of the screen, origin at his feet */
  const stopFrame = (i: number) =>
    new THREE.Matrix4().compose(
      v(...places[i].position),
      new THREE.Quaternion().setFromAxisAngle(Y, (places[i].azimuth * Math.PI) / 180),
      v(1, 1, 1),
    );
  /** the house at the contact stop, as stops/contact/house.ts builds it: front to +z, its foot at y 0 */
  const houseFrame = () => {
    const [x, y, z] = places[7].position;
    return new THREE.Matrix4().compose(
      v(x - 3.2, y - 0.5, z - 4.3),
      new THREE.Quaternion().setFromAxisAngle(Y, (5 * Math.PI) / 180),
      v(1, 1, 1),
    );
  };

  /* ---- things that are gathered and built at the end ---- */
  const starList: {at: THREE.Vector3; size: number; color: number; beat: number}[] = [],
    bulbList: {at: THREE.Vector3; color: number; sway: readonly number[]; big: number}[] = [],
    wires: THREE.Vector3[] = [],
    wireSway: number[] = [],
    lampList: Lamp[] = [],
    glowList: Glow[] = [],
    shadowList: {at: THREE.Vector3; r: number}[] = [],
    emberList: {at: THREE.Vector3; open: boolean}[] = [];

  /** a wall plate, an arm out to where a thing is tied, and a strut under the arm */
  function bracket(key: Zone, wall: THREE.Vector3, tip: THREE.Vector3) {
    const way = tip.clone().sub(wall).setY(0),
      long = way.length(),
      turn = Math.atan2(way.x, way.z),
      wood = 0x4a3024,
      /* over the avenue they are seen from far off: a thin arm vanishes and what it holds seems to float */
      thick = key === 'city' ? 0.085 : 0.04;
    keep(painted, key, box(0.24, 0.34, 0.07, 0, 0, 0, wood).rotateY(turn).translate(wall.x, wall.y, wall.z));
    keep(painted, key, rod(wall, tip, thick, wood, 4));
    if (long > 0.6)
      keep(
        painted,
        key,
        rod(wall.clone().add(v(0, -Math.min(0.6, long * 0.4), 0)), wall.clone().lerp(tip, 0.6), thick * 0.62, wood, 4),
      );
  }

  function finish() {
    /* a hook on the wall at both ends of every line across the avenue */
    for (const [z, y] of hungLines.values())
      for (const [x, up] of [
        [-1, 1.5],
        [1, 0.5],
      ]) {
        const wall = v(x * 14, y + up, z);
        bracket('city', wall, wall.clone().add(v(-x * 0.14, 0, 0)));
      }
    const toonMat = toon(0xffffff, {vertexColors: true, side: THREE.DoubleSide}),
      flatMat = new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.DoubleSide});
    for (const [key, list] of painted) {
      const geo = merge(list),
        m = new THREE.Mesh(geo, toonMat);
      m.receiveShadow = true;
      zone(key).add(m);
      /* a phone does without the ink: every outline is one more drawing call */
      if (!mobile) zone(key).add(new THREE.Mesh(geo, inkMat(0.8)));
    }
    for (const [key, list] of bare) {
      const m = new THREE.Mesh(merge(list), toonMat);
      m.receiveShadow = true;
      zone(key).add(m);
    }
    for (const [key, list] of models) {
      const m = new THREE.Mesh(merge(list), toonMat);
      m.receiveShadow = m.castShadow = true;
      zone(key).add(m);
    }
    for (const [key, list] of lit) zone(key).add(new THREE.Mesh(merge(list), flatMat));

    /* little lights on black wire; the whole string swings about its two ends */
    let bulbs: THREE.InstancedMesh | null = null,
      bulbHalo: THREE.Points | null = null;
    const bulbColor = bulbList.map(b => new THREE.Color(b.color));
    if (bulbList.length) {
      const geo = new THREE.OctahedronGeometry(mobile ? 0.056 : 0.047, 0),
        sway = new Float32Array(bulbList.flatMap(b => b.sway));
      geo.setAttribute('aSway', new THREE.InstancedBufferAttribute(sway, 4));
      bulbs = new THREE.InstancedMesh(
        geo,
        swayed(new THREE.MeshBasicMaterial({color: 0xffffff}), sky),
        bulbList.length,
      );
      const M = new THREE.Matrix4();
      bulbList.forEach((b, i) => {
        /* a bulb's own size; the bigger ones are on signs, which do not swing */
        bulbs!.setMatrixAt(i, M.makeScale(b.big, b.big, b.big).setPosition(b.at));
        bulbs!.setColorAt(i, bulbColor[i]);
      });
      const points = new THREE.BufferGeometry().setFromPoints(bulbList.map(b => b.at));
      points.setAttribute(
        'color',
        new THREE.Float32BufferAttribute(
          bulbColor.flatMap(c => [c.r, c.g, c.b]),
          3,
        ),
      );
      points.setAttribute('aSway', new THREE.BufferAttribute(sway, 4));
      bulbHalo = new THREE.Points(
        points,
        swayed(
          new THREE.PointsMaterial({
            map: softDot(),
            size: 0.46,
            vertexColors: true,
            transparent: true,
            blending: THREE.AdditiveBlending,
            depthWrite: false,
            fog: false,
          }),
          sky,
        ),
      );
      bulbs.frustumCulled = bulbHalo.frustumCulled = false;
      root.add(bulbs, bulbHalo);
    }
    if (wires.length) {
      const g = new THREE.BufferGeometry().setFromPoints(wires);
      g.setAttribute('aSway', new THREE.Float32BufferAttribute(wireSway, 4));
      const l = new THREE.LineSegments(g, swayed(new THREE.LineBasicMaterial({color: 0x15101c}), sky));
      l.frustumCulled = false;
      root.add(l);
      /* near a stop a line one pixel thin is no wire: there it is a twisted pair of cables */
      const eyes = places.map(p => v(...p.position)),
        close: number[] = [];
      for (let i = 0; i < wires.length; i += 2)
        if (eyes.some(e => e.distanceToSquared(wires[i]) < (mobile ? 64 : 200))) close.push(i);
      if (close.length) {
        const thick = new THREE.Mesh(
          cable(wires, wireSway, close),
          swayed(new THREE.MeshBasicMaterial({color: 0x0d2414}), sky),
        );
        thick.frustumCulled = false;
        root.add(thick);
      }
    }

    /* paper stars */
    const stars = starList.length ? makeStar(starList, calm, mobile) : null;
    if (stars) {
      starList.forEach(s => {
        glowList.push({
          at: s.at.clone().setY(s.at.y - HANG * s.size),
          size: 2.1 * s.size,
          color: s.color,
          power: 0.3,
          open: false,
          least: 0,
          beat: s.beat,
        });
      });
      root.add(stars.body);
    }
    const M = new THREE.Matrix4(),
      Q = new THREE.Quaternion(),
      E = new THREE.Euler(),
      S = new THREE.Vector3(),
      P = new THREE.Vector3(),
      hang = new THREE.Matrix4().makeTranslation(0, -HANG, 0),
      eye = engine.camera.position;
    const sway = (t: number) => {
      if (!stars) return;
      const gale = wind.strength * wind.strength,
        heavy = 1 - 0.4 * sky.wet,
        twist = (0.1 + 0.35 * wind.strength) * heavy;
      starList.forEach((s, i) => {
        /* light paper on a short loop: a breeze only stirs it, a gale lays it over and throws it about */
        const long = HANG * s.size,
          lean = (0.16 + 0.55 * gale) * heavy,
          swing = (0.08 + 0.3 * gale) * heavy;
        /* it turns on its loop, but never so far that it is seen edge on (it has a face on both sides) */
        let front = Math.atan2(eye.x - s.at.x, eye.z - s.at.z);
        front -= Math.PI * Math.round(front / Math.PI);
        const drift = Math.sin(t * 0.6 + s.beat * 2) * twist + (s.beat % 1) * 0.3 - 0.15;
        E.set(
          -hung(long, t, s.beat * 3, wind.z, lean, swing),
          Math.max(front - 0.7, Math.min(front + 0.7, drift)),
          hung(long, t, s.beat, wind.x, lean, swing),
        );
        M.compose(s.at, Q.setFromEuler(E), S.setScalar(s.size)).multiply(hang);
        stars.body.setMatrixAt(i, M);
      });
      stars.body.instanceMatrix.needsUpdate = true;
    };
    sway(0);

    /* clay lamps and their flames. Far off only the light shows: a bowl under 12 pixels is nothing but noise, so
       the clay is drawn for the nearest ones only */
    const near = mobile ? 64 : 110;
    let clay: THREE.InstancedMesh | null = null,
      flames: THREE.InstancedMesh | null = null,
      under: THREE.InstancedMesh | null = null;
    if (lampList.length) {
      clay = new THREE.InstancedMesh(chirath(mobile ? 14 : 22), toon(0xffffff, {vertexColors: true}), near);
      flames = new THREE.InstancedMesh(
        flameShape(),
        new THREE.MeshBasicMaterial({vertexColors: true, toneMapped: false}),
        near,
      );
      under = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadowMat(), near);
      clay.frustumCulled = flames.frustumCulled = under.frustumCulled = false;
      clay.count = flames.count = under.count = 0;
      root.add(under, clay, flames);
      for (const l of lampList)
        glowList.push({
          at: wickOf(l).add(v(0, 0.035 * l.size, 0)),
          size: 0.3 * l.size,
          color: 0xff8a1c,
          power: 0.85,
          open: l.open,
          least: 4.5,
        });
    }
    const picked: {lamp: Lamp; i: number; far: number}[] = [];
    const lamps = (t: number) => {
      if (!clay || !flames || !under) return;
      /* how near a bowl 0.16 across is still 11 pixels wide */
      const fov = (engine.camera.fov * Math.PI) / 360,
        reach = ((0.16 * window.innerHeight) / (2 * Math.tan(fov)) / 11) ** 2;
      picked.length = 0;
      lampList.forEach((lamp, i) => {
        const far = lamp.at.distanceToSquared(eye);
        if (far < reach * lamp.size * lamp.size) picked.push({lamp, i, far});
      });
      if (picked.length > near) picked.sort((a, b) => a.far - b.far).length = near;
      let bowls = 0,
        burning = 0;
      const gust = wind.strength * wind.strength;
      for (const {lamp, i} of picked) {
        if (lamp.bowl) {
          Q.setFromAxisAngle(Y, turnOf(lamp.at));
          clay.setMatrixAt(bowls, M.compose(lamp.at, Q, S.setScalar(lamp.size)));
          P.copy(lamp.at).y += 0.004;
          under.setMatrixAt(bowls++, M.compose(P, Q.identity(), S.setScalar(0.27 * lamp.size)));
        }
        const on = (lamp.day ? Math.max(0.85, sky.lit) : sky.lit) * (lamp.open ? 1 - sky.wet : 1);
        if (on < 0.03) continue;
        /* a small steady teardrop. It leans with the wind and only flutters in a gust */
        const flutter = !calm ? Math.sin(t * 1.9 + i * 2.4) * 0.05 + Math.sin(t * 11 + i) * 0.2 * gust : 0,
          lean = wind.strength * 0.7 + flutter;
        Q.setFromEuler(E.set(wind.z * lean, 0, -wind.x * lean));
        P.copy(wickOf(lamp));
        flames.setMatrixAt(burning++, M.compose(P, Q, S.setScalar(lamp.size * on)));
      }
      clay.count = under.count = bowls;
      flames.count = burning;
      clay.instanceMatrix.needsUpdate = under.instanceMatrix.needsUpdate = flames.instanceMatrix.needsUpdate = true;
    };

    if (shadowList.length) {
      const flat = new THREE.InstancedMesh(
        new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
        shadowMat(),
        shadowList.length,
      );
      shadowList.forEach((s, i) =>
        flat.setMatrixAt(i, M.makeScale(s.r, 1, s.r).setPosition(s.at.x, s.at.y + 0.01, s.at.z)),
      );
      flat.frustumCulled = false;
      root.add(flat);
    }

    const glows = glowList.length ? makeGlows(glowList, sky, calm) : null;
    if (glows) root.add(glows.mesh);

    const embers = emberList.map(({at, open}) => {
      const update = makeEmbers(scene, at, mobile);
      /* the cloud it has just put in the scene goes with the dressing */
      root.add(scene.children[scene.children.length - 1]);
      return {update, open};
    });

    let beatAt = -1;
    const c = new THREE.Color();
    ticks.push(t => {
      if (stars) {
        stars.lit.value = sky.lit;
        stars.time.value = t;
        /* wet paper is darker and hangs heavier */
        stars.wet.value = sky.wet;
        if (!calm) sway(t);
      }
      if (bulbs && bulbHalo) {
        /* dim coloured glass by day, a light after dusk */
        (bulbs.material as THREE.MeshBasicMaterial).color.setScalar(0.62 + 0.62 * sky.lit);
        (bulbHalo.material as THREE.PointsMaterial).opacity = 0.8 * sky.lit;
        bulbHalo.visible = sky.lit > 0.02;
        /* a slow shimmer, a few times a second at most */
        const beat = (t * 3) | 0;
        if (!calm && sky.lit > 0.02 && beat !== beatAt) {
          beatAt = beat;
          bulbColor.forEach((base, i) =>
            bulbs!.setColorAt(i, c.copy(base).multiplyScalar(0.84 + 0.16 * Math.sin(t * 1.3 + i * 1.9))),
          );
          bulbs.instanceColor!.needsUpdate = true;
        }
      }
      lamps(t);
      glows?.update(t);
      for (const e of embers) e.update(t, sky.lit * (e.open ? 1 - sky.wet : 1), calm);
    });
  }

  return {
    engine,
    calm,
    mobile,
    rnd,
    root,
    zone,
    stopFrame,
    houseFrame,
    /** a painted prop, outlined in ink. `frame` moves it from a stop's own coordinates into the city */
    add(key: Zone, geo: THREE.BufferGeometry, frame?: THREE.Matrix4) {
      keep(painted, key, frame ? geo.applyMatrix4(frame) : geo);
    },
    /** painted with no ink line: for beads, petals, sweets and other things a few pixels wide */
    soft(key: Zone, geo: THREE.BufferGeometry, frame?: THREE.Matrix4) {
      keep(bare, key, frame ? geo.applyMatrix4(frame) : geo);
    },
    /** a model from `models.ts`, with its own colours and surfaces: throws a shadow, no outline */
    fine(key: Zone, geo: THREE.BufferGeometry, frame?: THREE.Matrix4) {
      keep(models, key, frame ? geo.applyMatrix4(frame) : geo);
    },
    sky,
    bracket,
    /** a soft contact shadow lying flat at `at` */
    shadow(at: THREE.Vector3, r: number) {
      shadowList.push({at, r});
    },
    /** painted, but giving its own light: no shade, no outline */
    glowing(key: Zone, geo: THREE.BufferGeometry, frame?: THREE.Matrix4) {
      keep(lit, key, frame ? geo.applyMatrix4(frame) : geo);
    },
    mesh(key: Zone, object: THREE.Object3D, frame?: THREE.Matrix4) {
      if (frame) object.applyMatrix4(frame);
      zone(key).add(object);
      return object;
    },
    /** `at` is where its loop is tied; its middle hangs `HANG` sizes below. A star is 2 sizes across */
    star(at: THREE.Vector3, size: number, color: number) {
      starList.push({at, size, color, beat: rnd(6.28)});
    },
    /** little lights on a wire from point to point, `gap` apart, taking the colors in turn */
    lights(points: THREE.Vector3[], colors: number[], sag = 0.2, gap = mobile ? 0.6 : 0.46, big = 1) {
      for (let s = 1; s < points.length; s++) {
        const a = points[s - 1],
          b = points[s],
          n = Math.max(2, Math.round(a.distanceTo(b) / gap)),
          across = v(a.z - b.z, 0, b.x - a.x).normalize(),
          phase = (a.x + b.z) % 6.28,
          at = (f: number) =>
            a
              .clone()
              .lerp(b, f)
              .add(v(0, -sag * 4 * f * (1 - f), 0)),
          swing = (f: number) => swayOf(across, sag * 4 * f * (1 - f), sag, phase);
        for (let i = 0; i < n; i++) {
          wires.push(at(i / n), at((i + 1) / n));
          wireSway.push(...swing(i / n), ...swing((i + 1) / n));
          bulbList.push({
            at: at((i + 0.5) / n).add(v(0, -0.06, 0)),
            color: colors[bulbList.length % colors.length],
            sway: swing((i + 0.5) / n),
            big,
          });
        }
      }
    },
    /** a small clay lamp standing on `at`. `open`: no roof over it, so rain puts it out */
    lamp(at: THREE.Vector3, size = 1, open = true) {
      lampList.push({at, size, open, bowl: true});
    },
    /** a flame with no clay bowl under it, for a brass lamp's wick */
    flame(at: THREE.Vector3, size = 1, open = true, day = false) {
      lampList.push({at, size, open, bowl: false, day});
    },
    /** sparks rising off the flames at `at`, after dusk. The first `EMBERS` asked for are made. `open`: rain stops them */
    embers(at: THREE.Vector3, open = true) {
      if (emberList.length < EMBERS) emberList.push({at, open});
    },
    /** lamps in a row from `a` to `b` */
    lampRow(a: THREE.Vector3, b: THREE.Vector3, gap: number, size = 1, open = true) {
      const n = Math.max(1, Math.round(a.distanceTo(b) / (mobile ? gap * 1.35 : gap)));
      for (let i = 0; i <= n; i++) lampList.push({at: a.clone().lerp(b, i / n), size, open, bowl: true});
    },
    /** a soft light round something that shines after dusk */
    halo(at: THREE.Vector3, color: number, size = 0.8, power = 0.5) {
      glowList.push({at, color, size, power, open: false, least: 0, beat: at.x + at.z});
    },
    tick(f: (time: number, night: number) => void) {
      ticks.push(f);
    },
    finish,
    update() {
      const night = U.uNight.value;
      sky.update(trip.time);
      for (const f of ticks) f(trip.time, night);
    },
    dispose() {
      scene.remove(root);
      root.traverse(o => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose();
      });
    },
  };
}
export type Stage = ReturnType<typeof makeStage>;

/** what a dressing is told about today. `festoon`: new colors for the lamps over the avenue, if it wants them */
export interface About {
  date: string;
  /** rings of the flower carpet */ rings: number;
  festoon: number[];
}
export type Dress = (stage: Stage, about: About) => void;
