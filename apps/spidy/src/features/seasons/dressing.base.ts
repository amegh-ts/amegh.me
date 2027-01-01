/* the season's things, built once for the seasons the day has. One drawing call for each kind of thing; at a
   boundary both seasons' things stand, fewer of each as its share goes */
import * as THREE from 'three';
import type {SeasonId, Weights} from '@/content/seasons';
import type {Engine} from '@/engine/core/engine';
import {inkMat, swaying, toon} from '@/engine/lib/materials';
import {makeRandom} from '@/engine/lib/random';
import {U} from '@/engine/sky/uniforms';
import {pavementSpots, roofSpots, teamRoof, treeSpots, type Spot} from './places';
import * as shape from './shapes';
import {live} from '@/engine/core/shared';
import {warmed} from '@/engine/core/warm';
import {caught} from './caught';
import {tank} from './tank';

/* the pavement chai stalls of features/kozhikode/chai.ts: x, z */
const CHAI = [
  [11.6, -52],
  [-11.6, -640],
];

const Y = new THREE.Vector3(0, 1, 0);
/** seconds the season's things take to come up */

export function dress(engine: Engine, weights: Weights) {
  const {scene, mobile} = engine,
    rnd = makeRandom(88),
    root = new THREE.Group();
  root.name = 'season';
  scene.add(root);
  /* what is out to dry, taken in when it rains */
  const dry = new THREE.Group();
  root.add(dry);

  const M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    S = new THREE.Vector3();
  const painted = toon(0xffffff, {vertexColors: true, side: THREE.DoubleSide}),
    /* the season's trees give to the wind as the ones they stand in for do */
    leafy = swaying(toon(0xffffff, {vertexColors: true, side: THREE.DoubleSide}));

  /** places `list` of one thing; ink round it on a desktop. All of them stay drawn: taking the far ones out and
      putting them back could be watched */
  function many(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    list: {at: THREE.Vector3; yaw: number; size?: number}[],
    {ink = 0, colors, into = root}: {ink?: number; colors?: number[]; into?: THREE.Group} = {},
  ) {
    const m = new THREE.InstancedMesh(geo, mat, list.length),
      c = new THREE.Color();
    list.forEach((s, i) => {
      m.setMatrixAt(i, M.compose(s.at, Q.setFromAxisAngle(Y, s.yaw), S.setScalar(s.size ?? 1)));
      if (colors) m.setColorAt(i, c.set(colors[i % colors.length]));
    });
    m.frustumCulled = false;
    if (!list.length) return m;
    into.add(m);
    if (ink && !mobile) {
      const edge = new THREE.InstancedMesh(geo, inkMat(ink), list.length);
      edge.instanceMatrix = m.instanceMatrix;
      edge.frustumCulled = false;
      into.add(edge);
    }
    return m;
  }

  /* every place belongs to one season of the day, by a number of its own: at a boundary each season has its share
     of the places and no two things stand in one */
  let from = 0;
  const some = <T extends {at: THREE.Vector3}>(list: T[], w: number) =>
    list.filter(({at}) => {
      const n = Math.abs(Math.sin(at.x * 12.9898 + at.z * 78.233) * 43758.5453) % 1;
      return n >= from && n < from + w;
    });
  const roofs = roofSpots(engine, mobile ? 4 : 7),
    /* what each roof spot of a stop carries, in turn */
    nth = (spots: Spot[]) => {
      const count = new Map<number, number>();
      return spots.map(s => {
        const n = count.get(s.stop) ?? 0;
        count.set(s.stop, n + 1);
        return {...s, n};
      });
    },
    onRoof = nth(roofs),
    pavement = pavementSpots(engine, mobile ? 1 : 2);
  /* what lies on the team's own roof: smaller, it is close to the camera */
  const own = teamRoof(engine).map(s => ({...s, size: 0.62}));
  const pick = (from: typeof onRoof, ...which: number[]) => from.filter(s => which.includes(s.n));
  const ticks: ((time: number) => void)[] = [];

  /* nothing is put here. These three draws a piece, five pieces a place, are thrown away so that what is placed
     after them stays as it was */
  function skip(list: Spot[]) {
    for (let i = 0; i < list.length * 5 * 3; i++) rnd();
  }

  /* water on the roofs gives the sky back */
  const water = new THREE.MeshBasicMaterial({color: 0x9fb8c8}),
    cool = new THREE.Color(0x8fb0c4);
  function puddles(list: Spot[]) {
    if (!list.length) return;
    many(
      shape.puddle(),
      water,
      list.map(s => ({...s, size: rnd(0.7, 1.3) * ('size' in s ? 0.8 : 1)})),
    );
    /* cooler and darker than the sky it mirrors, or on a red roof it reads as a stain */
    ticks.push(() => water.color.copy(U.uMid.value).lerp(U.uTop.value, 0.5).lerp(cool, 0.45));
  }

  const trees = treeSpots(engine, mobile ? 2 : 3),
    replaced: {index: number; was: THREE.Matrix4}[] = [];
  /** a season's tree in place of a small one */
  function plant(geo: THREE.BufferGeometry, list: (Spot & {index: number})[]) {
    if (!list.length) return;
    for (const t of list) {
      const was = new THREE.Matrix4();
      trees.mesh!.getMatrixAt(t.index, was);
      replaced.push({index: t.index, was});
    }
    many(
      geo,
      leafy,
      list.map(t => ({
        /* a little toward the road, clear of the walls */
        at: t.at.clone().setX(t.at.x - Math.sign(t.at.x) * 0.9),
        yaw: t.yaw,
        size: rnd(0.95, 1.15),
      })),
    );
  }

  const make: Record<SeasonId, (w: number) => void> = {
    winter(w) {
      skip(some(pick(onRoof, 0, 3), w));
      plant(shape.mango(), some(trees.spots, w));
      /* sweet potato and tapioca chips, sliced to dry while the air is */
      const chips = shape.dryingMat(true);
      many(chips.geo, toon(0xffffff, {map: chips.tex}), some(own.slice(0, 1), w), {ink: 0.7, into: dry});
    },
    summer(w) {
      const chilli = shape.dryingMat(false),
        pappadam = shape.dryingMat(true);
      /* the team's own roof has room for one */
      many(
        chilli.geo,
        toon(0xffffff, {map: chilli.tex}),
        some([...pick(onRoof, 0, 2, 5), ...own.slice(0, 1).map(s => ({...s, size: 0.85}))], w),
        {ink: 0.7, into: dry},
      );
      many(pappadam.geo, toon(0xffffff, {map: pappadam.tex}), some(pick(onRoof, 1, 4), w), {
        ink: 0.7,
        into: dry,
      });
      plant(
        shape.gulmohar(),
        some(
          trees.spots.filter((_, i) => i % 2 === 0),
          w,
        ),
      );
      plant(
        shape.kanikonna(),
        some(
          trees.spots.filter((_, i) => i % 2 === 1),
          w,
        ),
      );
      many(shape.coconutCart(), painted, some(pavement, w));
    },
    monsoon(w) {
      /* over what the roofs keep, and over what the team could not carry in */
      many(shape.tarp(), painted, some([...pick(onRoof, 0, 3), ...own.slice(0, 1).map(s => ({...s, size: 0.36}))], w), {
        ink: 0.9,
      });
      puddles(some([...own.slice(1), ...pick(onRoof, 1, 2, 4, 5)], w));
      many(shape.rainStall(), painted, some(pavement, w));
      if (w >= 0.5)
        many(
          shape.stallSheet(),
          painted,
          CHAI.map(([x, z]) => ({
            stop: engine.places.reduce(
              (best, p, i) => (Math.abs(p.position[2] - z) < Math.abs(engine.places[best].position[2] - z) ? i : best),
              0,
            ),
            at: new THREE.Vector3(x - Math.sign(x) * 0.3, 5.45, z),
            yaw: x > 0 ? -Math.PI / 2 : Math.PI / 2,
          })),
          {},
        );
    },
    thulavarsham(w) {
      puddles(some([...own.slice(1), ...pick(onRoof, 2, 4, 6)], w));
      /* the afternoons pour: drums and buckets stand ready to catch it */
      skip(some(pick(onRoof, 0, 5), w));
      many(
        shape.rainDrums(),
        painted,
        some([...own.slice(0, 1).map(s => ({...s, size: 0.5})), ...pick(onRoof, 1, 3)], w),
        {
          ink: 0.9,
        },
      );
    },
  };
  const first = engine.stops.findIndex(s => s.id === 'cover');
  /** what hangs in a stop's own things, to be taken out again */
  const owned: THREE.Mesh[] = [];
  for (const [id, w] of Object.entries(weights) as [SeasonId, number][]) {
    make[id](w);
    from += w;
    if (first < 0) continue;
    const {position, azimuth} = engine.places[first],
      on = tank(id, w, new THREE.Vector3(...position), (azimuth * Math.PI) / 180);
    root.add(on.group);
    ticks.push(on.update);
  }

  /** what the wind left on roofs and in the web, once every stop is there to be left on */
  let strewed = false,
    ended = false;
  const strew = () => {
    strewed = true;
    if (ended) return;
    for (const [id, w] of Object.entries(weights) as [SeasonId, number][])
      for (const {mesh, into} of caught(engine, id, w)) {
        (into ?? root).add(mesh);
        if (into) owned.push(mesh);
      }
  };
  if (live.whole) strew();

  /* the old trees go in the same frame the season's things are first shown: they may be held back until a flight */
  let sample: THREE.Object3D | null = null,
    shown = false;
  root.traverse(o => {
    if ('material' in o) sample ??= o;
  });
  function appear() {
    if (sample && !sample.visible) return;
    shown = true;
    const gone = new THREE.Matrix4().makeScale(0, 0, 0);
    for (const {index} of replaced) trees.mesh!.setMatrixAt(index, gone);
    if (replaced.length) trees.mesh!.instanceMatrix.needsUpdate = true;
  }

  return {
    update(time: number) {
      if (!shown) appear();
      if (!strewed && live.whole && live.resting) {
        strewed = true;
        void warmed(strew);
      }
      dry.visible = U.uRain.value < 0.15;
      for (const f of ticks) f(time);
    },
    dispose() {
      ended = true;
      scene.remove(root);
      for (const m of owned) {
        m.removeFromParent();
        m.geometry.dispose();
      }
      for (const {index, was} of replaced) trees.mesh!.setMatrixAt(index, was);
      if (trees.mesh) trees.mesh.instanceMatrix.needsUpdate = true;
      root.traverse(o => (o as THREE.Mesh).geometry?.dispose());
    },
  };
}
