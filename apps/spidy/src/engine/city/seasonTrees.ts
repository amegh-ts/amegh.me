/* the trees a season stands in the street's places (mango in flower, gulmohar, kanikonna) come as faceted domes with
   cones on them: each is grown again from leaf cards, at its own height and in its own colours. Not a swap itself */
import * as THREE from 'three/webgpu';
import {live} from '@/engine/core/shared';
import {scatter} from './scatter';
import {leafPaint, treeShape, type Crown} from './tree';

/** its leaves, flowers and bark, read from the colours its points have */
function colours(geo: THREE.BufferGeometry) {
  const a = geo.attributes.color as THREE.BufferAttribute,
    count = new Map<number, number>(),
    c = new THREE.Color();
  for (let i = 0; i < a.count; i++) {
    const hex = c.fromBufferAttribute(a, i).getHex();
    count.set(hex, (count.get(hex) ?? 0) + 1);
  }
  const greens: number[] = [],
    flowers: number[] = [];
  let bark = 0x52423a,
    leaf = 0,
    bloom = 0;
  const hsl = {h: 0, s: 0, l: 0};
  for (const [hex, n] of count) {
    c.setHex(hex);
    c.getHSL(hsl, THREE.SRGBColorSpace);
    if (c.g > c.r * 1.04) {
      greens.push(hex);
      leaf += n;
    } else if (hsl.s < 0.4 && hsl.l < 0.42) bark = hex;
    else {
      flowers.push(hex);
      bloom += n;
    }
  }
  return {greens, flowers, bark, share: bloom > leaf * 0.6 ? 0.7 : 0.28};
}

function crownOf(geo: THREE.BufferGeometry, thin: boolean): Crown {
  geo.computeBoundingBox();
  const {max} = geo.boundingBox!,
    {greens, flowers, bark, share} = colours(geo),
    high = max.y,
    wide = Math.min(2.6, Math.max(max.x, 1.8)),
    fork = new THREE.Vector3(0, high * 0.48, 0);
  const clumps = [{at: new THREE.Vector3(0, high - wide * 0.55, 0), r: wide * 0.55}];
  for (let i = 0; i < 8; i++) {
    const a = i * 2.39996,
      out = wide * (i < 5 ? 0.66 : 0.4),
      y = high - wide * (i < 5 ? 1.05 : 0.7) + Math.sin(i * 4.7) * 0.25;
    clumps.push({at: new THREE.Vector3(Math.cos(a) * out, y, Math.sin(a) * out), r: wide * 0.45});
  }
  const limbs = [{from: new THREE.Vector3(), to: fork, r0: 0.34, r1: 0.22}];
  if (!thin) for (const c of clumps) limbs.push({from: fork, to: c.at, r0: 0.11, r1: 0.04});
  return {
    limbs,
    clumps,
    greens: greens.length ? greens : [0x2a6134],
    bloom: flowers.length ? {colors: flowers, share} : undefined,
    bark,
  };
}

export function seasonTrees(scene: THREE.Scene, mobile: boolean) {
  const done = new WeakSet<THREE.Object3D>(),
    shapes = new Map<string, [THREE.BufferGeometry, THREE.BufferGeometry]>();
  live.before.add(() => {
    const season = scene.children.find(o => o.name === 'season');
    if (!season || done.has(season)) return;
    done.add(season);
    for (const o of season.children.slice()) {
      const mesh = o as THREE.InstancedMesh;
      if (!mesh.isInstancedMesh || !mesh.count || !mesh.geometry.attributes.color) continue;
      const geo = mesh.geometry;
      geo.computeBoundingBox();
      const {min, max} = geo.boundingBox!;
      /* only a tree stands this high on its own foot */
      if (max.y < 5 || min.y < -0.5) continue;
      const key = `${geo.attributes.position!.count}/${max.y.toFixed(2)}`;
      let pair = shapes.get(key);
      if (!pair)
        shapes.set(
          key,
          (pair = [treeShape(crownOf(geo, false), 5, 24, 0.6, 4), treeShape(crownOf(geo, true), 5, 8, 1, 4)]),
        );
      mesh.castShadow = !mobile;
      const paint = leafPaint();
      scatter(
        mesh,
        [
          {geo: pair[0], material: paint, to: mobile ? 20 : 55},
          {geo: pair[1], material: paint, to: mobile ? 130 : 260},
        ],
        season,
      );
    }
  });
}
