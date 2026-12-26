/* the dressed roof of a stop, built from the one-stop sample's own parts: felt deck in lapped strips, chipped concrete
   and coping, the brick stair hut with its door lamp, air unit, pipes and vents. All of it goes wet with the live rain.
   Everything he stands on or by keeps its place and height */
import * as THREE from 'three/webgpu';
import type {Vec3} from '@/engine/lib/math';
import type {Lot} from '@/engine/city/layout';
import {onPhone} from '@/engine/sky/lamps';
import {still} from '@/engine/lib/merge';
import {setLight} from '@/realistic/rain';
import {
  airUnit,
  drain,
  gooseneck,
  join,
  ledgeBlock,
  mast,
  parapet,
  roofBuilder,
  roofMaterials,
  services,
  stairHut,
  turbine,
  type RoofMaterials,
} from '@/realistic/roof';
import {stops} from '@/stops/scenes';
import {live} from '../../shared';

/** one set for the three roofs, so their programs are made once */
let paints: RoofMaterials | null = null;

export function roof(scene: THREE.Scene, l: Lot, y: number, ledge: Vec3 | null, _color?: number) {
  const phone = onPhone();
  if (!paints) {
    setLight(phone);
    paints = roofMaterials(true);
    /* a phone has few drawing calls to spend: near alike paints share one, and so one call each roof */
    if (phone) paints = {...paints, rubber: paints.iron, old: paints.concrete};
  }
  const g = new THREE.Group(),
    B = roofBuilder(g, paints, 1),
    {M, add, box, tube} = B,
    seg = phone ? 1 : 2,
    s = l.side,
    x0 = l.x - l.w / 2 - 0.05,
    x1 = l.x + l.w / 2 + 0.05,
    z0 = l.z - l.d / 2 - 0.05,
    z1 = l.z + l.d / 2 + 0.05;
  scene.add(g);

  add(new THREE.BoxGeometry(l.w + 0.4, 0.34, l.d + 0.4), M.coping, l.x, y - 0.47, l.z, false);
  add(new THREE.BoxGeometry(l.w, 0.3, l.d), M.tar, l.x, y - 0.15, l.z);

  /* the parapet stands open where the ledge reaches the edge */
  const side = (x: number) => {
    if (ledge && Math.abs(ledge[0] - x) < 1.9) {
      parapet(B, y, x, z0, x, ledge[2] - 1.5, seg);
      parapet(B, y, x, ledge[2] + 1.5, x, z1, seg);
    } else parapet(B, y, x, z0, x, z1, seg);
  };
  side(x0);
  side(x1);
  for (const z of [z0, z1]) parapet(B, y, x0, z, x1, z, seg);
  if (ledge) ledgeBlock(B, ledge[0], y, ledge[2], phone ? 4 : 8);

  /* his own roof is laid out as the sample's, from where he is. The others keep their back corners */
  const home = stops.find(stop => stop.id === 'experience')!.place.position,
    sample = !!ledge && Math.abs(ledge[0] - home[0]) + Math.abs(ledge[2] - home[2]) < 0.1;
  if (sample) {
    const [fx, , fz] = ledge;
    /* the sample's hut, a step nearer to him: the site's picture is narrower and its door must be in it */
    live.huts.push(stairHut(B, fx + 2.7, y, fz - 6.6));
    services(B, fx, y, fz, x0, phone ? 4 : 8, {hut: [2.7, -6.6], unit: [4.3, -3.4], run: -4.9});
    turbine(B, fx + 4.9, y, fz - 1.2);
    drain(B, fx + 2, y, fz + 1.7);
    mast(B, x1 - 6.5, y, z0 + 0.8);
  } else {
    live.huts.push(stairHut(B, l.x + s * 5.6, y, l.z - 4.8));
    gooseneck(B, l.x + s * 1.6, y, l.z - 5.6, 1.1);
    gooseneck(B, l.x + s * 2.7, y, l.z - 5.6, 0.8);
    airUnit(B, l.x + s * 6, y, l.z + 4.6);
    tube(
      [
        [l.x + s * 6.9, y + 0.08, l.z + 4.6],
        [l.x + s * 6.95, y + 0.08, l.z],
        [l.x + s * 6.9, y + 0.08, l.z - 3.5],
      ],
      0.04,
      M.rubber,
      4,
      5,
    );
    for (const [r, z] of [
      [0.08, l.z - l.d / 2 + 0.42],
      [0.04, l.z - l.d / 2 + 0.64],
    ] as const) {
      const run = new THREE.CylinderGeometry(r, r, l.w * 0.42, 8).rotateZ(Math.PI / 2);
      add(run, M.zinc, l.x - s * l.w * 0.2, y + 0.16, z);
      for (let k = 0; k < 4; k++) box(0.18, 0.1, 0.16, M.old, l.x - s * l.w * (0.02 + k * 0.11), y + 0.05, z);
    }
    for (const x of [-l.w / 2 + 0.55, l.w / 2 - 0.55]) drain(B, l.x + x, y, l.z + l.d / 2 - 0.55);
  }
  join(g);
  still(g);
  return g;
}
