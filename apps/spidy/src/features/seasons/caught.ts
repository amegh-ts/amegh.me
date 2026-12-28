/* what each season leaves lying: fallen leaves, blossom or water, on the ledge and the roof he stands on, and caught in
   the great web. One drawing call for the floor and one for the web */
import * as THREE from 'three';
import type {SeasonId} from '@/content/seasons';
import type {Engine} from '@/engine/core/engine';
import {toon} from '@/engine/lib/materials';
import {makeRandom} from '@/engine/lib/random';

/* what lies there: its colours, how long a piece is in units, and how many of every ten are drops of water */
const LIES: Record<SeasonId, {colors: number[]; long: number; drops: number}> = {
  /* mango leaves the dry wind has brought down, and dew */
  winter: {colors: [0xc08a2e, 0x8f5a20, 0xd9ad45], long: 0.3, drops: 3},
  /* konna and gulmohar petals, dry leaves */
  summer: {colors: [0xffd31c, 0xffc20e, 0xe2401c, 0xb98a4a], long: 0.2, drops: 0},
  /* leaves torn off green, and water */
  monsoon: {colors: [0x2f7a2c, 0x4c9a30, 0x23602a], long: 0.34, drops: 5},
  thulavarsham: {colors: [0x57a834, 0x9bc23a, 0x2f8a3a], long: 0.26, drops: 3},
};
const WATER = 0xd6ecff;

/** a pointed leaf or petal, 1 long, lying flat, its midrib a little raised */
function leaf() {
  const g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute([-0.5, 0, 0, 0, 0.02, 0.24, 0, 0.09, 0, 0.5, 0, 0, 0, 0.02, -0.24], 3),
  );
  g.setIndex([0, 1, 2, 2, 1, 3, 0, 2, 4, 4, 2, 3]);
  g.computeVertexNormals();
  return g;
}

interface Strewn {
  mesh: THREE.InstancedMesh;
  /** a stop's own group to hang in; without one it lies in the city */
  into?: THREE.Object3D;
}

export function caught(engine: Engine, id: SeasonId, share: number): Strewn[] {
  const {colors, long, drops} = LIES[id],
    rnd = makeRandom(523),
    geo = leaf(),
    look = toon(0xffffff, {side: THREE.DoubleSide}),
    M = new THREE.Matrix4(),
    Q = new THREE.Quaternion(),
    E = new THREE.Euler(),
    S = new THREE.Vector3(),
    out: Strewn[] = [];
  const piece = (at: THREE.Vector3, turn: THREE.Quaternion, i: number) => {
    const wet = i % 10 < drops,
      size = long * rnd(0.75, 1.25);
    return {
      matrix: M.compose(at, turn, wet ? S.set(size * 0.22, size * 0.7, size * 0.4) : S.set(size, size, size)).clone(),
      color: new THREE.Color(wet ? WATER : colors[i % colors.length]),
    };
  };
  const make = (list: ReturnType<typeof piece>[]) => {
    const mesh = new THREE.InstancedMesh(geo, look, list.length);
    list.forEach((p, i) => {
      mesh.setMatrixAt(i, p.matrix);
      mesh.setColorAt(i, p.color);
    });
    mesh.name = 'strewn';
    mesh.frustumCulled = false;
    return mesh;
  };

  /* underfoot: looked for from just above, so that nothing hangs in the air past an edge */
  const floors: THREE.Object3D[] = [];
  engine.scene.traverse(o => {
    const m = o as THREE.Mesh,
      mat = m.material as THREE.Material | undefined;
    if (!m.isMesh || (o as THREE.SkinnedMesh).isSkinnedMesh || !mat || mat.transparent) return;
    if (mat.side === THREE.BackSide || (m.geometry.attributes.position?.count ?? 0) > 6000) return;
    floors.push(o);
  });
  const ray = new THREE.Raycaster(),
    from = new THREE.Vector3(),
    DOWN = new THREE.Vector3(0, -1, 0),
    lying: ReturnType<typeof piece>[] = [];
  ray.camera = engine.camera;
  ray.far = 2;
  engine.scene.updateMatrixWorld(true);
  for (const [name, round, many] of [
    ['experience', 3.2, 46],
    ['unitide', 5.5, 34],
  ] as const) {
    const stop = engine.stops.findIndex(s => s.id === name);
    if (stop < 0) continue;
    const [x, y, z] = engine.places[stop].position,
      want = Math.round(many * share * (engine.mobile ? 0.7 : 1));
    for (let found = 0, tries = 0; found < want && tries < want * 5; tries++) {
      const a = rnd(0, 6.283),
        /* thicker toward the edges, clear of his feet */
        r = 0.55 + (round - 0.55) * Math.sqrt(rnd());
      from.set(x + Math.cos(a) * r, y + 0.7, z + Math.sin(a) * r);
      ray.set(from, DOWN);
      const hit = ray.intersectObjects(floors, false)[0];
      if (!hit?.face || Math.abs(hit.point.y - y) > 1.2) continue;
      Q.setFromEuler(E.set(rnd(-0.12, 0.12), rnd(0, 6.283), rnd(-0.12, 0.12)));
      lying.push(piece(hit.point.clone().setY(hit.point.y + 0.025), Q, found));
      found++;
    }
  }
  if (lying.length) out.push({mesh: make(lying)});

  /* in the web, away from him and from the skills stuck to it */
  const web = engine.scene.getObjectByName('skillsWeb');
  if (web) {
    const held: ReturnType<typeof piece>[] = [],
      want = Math.round(34 * share);
    for (let tries = 0; held.length < want && tries < 400; tries++) {
      const x = rnd(-4.2, 4.2) * (engine.mobile ? 0.55 : 1),
        y = rnd(-3.4, 3.6);
      if (Math.hypot(x / 1.1, y / 1.8) < 1) continue;
      Q.setFromEuler(E.set(Math.PI / 2 + rnd(-0.5, 0.5), 0, 0)).premultiply(
        new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), rnd(0, 6.283)),
      );
      held.push(piece(new THREE.Vector3(x, y, 0.06), Q, held.length));
    }
    out.push({mesh: make(held), into: web});
  }
  return out;
}
