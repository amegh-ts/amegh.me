/* the kanikonna (Cassia fistula) in full bloom: a slender tree 11 to 14 m tall with few leaves, hung all over with
 * loose chains of five-petalled yellow flowers, and what has dropped from it on the ground. 1 m is 1.7 units */
import * as THREE from 'three';
import {GY} from '@/engine/city/layout';
import {canvasTex} from '@/engine/lib/canvas';
import {toon} from '@/engine/lib/materials';
import {makeRandom} from '@/engine/lib/random';
import {swayRate, wind} from '@/engine/sky/wind';
import {many, place, type Placed} from './bits';
import {merge, rod, v} from './shapes';
import type {Stage, Zone} from './stage';

export const YELLOWS = [0xffd400, 0xffe436, 0xffc400];
const BARK = 0x8c7a66,
  LEAVES = [0x4f9a35, 0x6cb23f, 0x3c812c];

/** a five-petalled flower seen face on, white so that each copy can take its own yellow */
let bloom: THREE.Texture | undefined;
export const flowerTex = () =>
  (bloom ||= canvasTex(64, 64, g => {
    g.translate(32, 32);
    for (let k = 0; k < 5; k++) {
      g.rotate((Math.PI * 2) / 5);
      g.fillStyle = k % 2 ? '#ffffff' : '#fff3d8';
      g.beginPath();
      g.ellipse(0, -16, 12, 15, 0, 0, 7);
      g.fill();
    }
    g.fillStyle = '#ffd9a0';
    g.beginPath();
    g.arc(0, 0, 7, 0, 7);
    g.fill();
  }));

/** one raceme, one unit long, hanging from its stalk at the origin: flower cards, small buds at the tip */
export function racemeShape(flowers: number) {
  const rnd = makeRandom(31),
    out: THREE.BufferGeometry[] = [];
  for (let i = 0; i <= flowers; i++) {
    const f = i / flowers,
      wide = 0.15 * (1 - f * 0.75),
      a = i * 2.4,
      /* the last card is the string of buds */
      size = i === flowers ? 0.1 : 0.27 * (1 - f * 0.45);
    out.push(
      new THREE.PlaneGeometry(size, size)
        .rotateX(rnd(-0.5, 0.5))
        .rotateY(rnd(6.28))
        .translate(Math.cos(a) * wide, -0.06 - f * 0.92, Math.sin(a) * wide),
    );
  }
  return merge(out);
}

/** flowers that swing from their stalks with the wind */
export function racemes(stage: Stage, key: Zone, list: Placed[], flowers: number) {
  const mat = toon(0xffffff, {map: flowerTex(), alphaTest: 0.45, side: THREE.DoubleSide, emissive: 0xffffff}),
    time = {value: 0},
    way = {value: new THREE.Vector3()},
    glow = {value: 0.3},
    dusk = {value: 0};
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, {uT: time, uWay: way, uGlow: glow, uDusk: dusk});
    s.vertexShader =
      'uniform float uT;uniform vec3 uWay;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
      vec3 root=instanceMatrix[3].xyz;
      float s=length(instanceMatrix[0].xyz);
      vec3 dir=transpose(mat3(instanceMatrix))*uWay/(s*s);
      float phase=root.x*1.7+root.y*2.3+root.z*.9;
      transformed+=dir*(-position.y)*(1.+.8*sin(uT*${swayRate(1.2).toFixed(2)}+phase));`,
      );
    s.vertexShader = 'varying float vHigh;\n' + s.vertexShader;
    s.vertexShader = s.vertexShader.replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      vHigh=(instanceMatrix*vec4(transformed,1.)).y;`,
    );
    /* lit a little by its own colour, so yellow stays yellow on the shaded side. After dark the street lamps below
       light it warm, fading up into the crown */
    s.fragmentShader =
      'uniform float uGlow,uDusk;varying float vHigh;\n' +
      s.fragmentShader.replace(
        'vec3 totalEmissiveRadiance = emissive;',
        `vec3 totalEmissiveRadiance = emissive*mix(vec3(uGlow),vec3(1.,.74,.36)*(1.05-.6*smoothstep(${(GY + 9).toFixed(1)},${(GY + 24).toFixed(1)},vHigh)),uDusk);`,
      );
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      totalEmissiveRadiance*=diffuseColor.rgb;`,
    );
  };
  mat.customProgramCacheKey = () => 'konna';
  many(stage, key, racemeShape(flowers), mat, list);
  stage.tick(t => {
    glow.value = 0.42;
    dusk.value = stage.sky.lit;
    if (stage.calm) return;
    time.value = t;
    way.value.set(wind.x, 0, wind.z).multiplyScalar(0.03 + 0.22 * wind.strength);
  });
}

export interface Tree {
  x: number;
  z: number;
  /** units, ground to crown */ high: number;
}

/** plants the trees: all their flowers, leaves and fallen petals are one drawing call each */
export function konnas(stage: Stage, trees: Tree[]) {
  const rnd = makeRandom(814),
    flowers: Placed[] = [],
    leaves: Placed[] = [],
    fallen: Placed[] = [];
  const bunches = stage.mobile ? 110 : 200;
  for (const {x, z, high} of trees) {
    const fork = v(x - Math.sign(x) * 0.5, GY + high * 0.4, z + rnd(-0.6, 0.6)),
      mid = GY + high * 0.72,
      rx = 3.2,
      ry = high * 0.25,
      rz = 4.6;
    stage.add('city', rod(v(x, GY, z), fork, 0.34, BARK, 7));
    /* limbs out to the crown, each forking once */
    for (let i = 0; i < 7; i++) {
      const a = i * 0.9 + rnd(0.5),
        up = i / 7,
        end = v(x + Math.cos(a) * rx * 0.7, mid + ry * (up - 0.25), z + Math.sin(a) * rz * 0.75),
        half = fork.clone().lerp(end, 0.5);
      half.y += 1.2;
      stage.add('city', rod(fork, half, 0.18, BARK, 5));
      stage.add('city', rod(half, end, 0.1, BARK, 4));
      stage.add('city', rod(half, end.clone().add(v(rnd(-1.5, 1.5), rnd(1, 2), rnd(-2, 2))), 0.07, BARK, 4));
    }
    /* a raceme hangs from the outside of the crown more often than from its heart */
    for (let i = 0; i < bunches; i++) {
      const a = rnd(6.28),
        h = rnd(-0.75, 1),
        out = Math.sqrt(rnd(0.3, 1)) * Math.sqrt(1 - h * h * 0.8),
        top = v(x + Math.cos(a) * rx * out, mid + h * ry, z + Math.sin(a) * rz * out),
        long = rnd(1, 2);
      /* bigger than life by a little, so a chain still reads across the street */
      flowers.push({at: place(top, 0, rnd(6.28), 0, long), color: YELLOWS[(rnd(3) | 0) % 3]});
      if (i % 2 === 0)
        leaves.push({
          at: place(
            top.clone().add(v(rnd(-0.4, 0.4), rnd(0, 0.5), rnd(-0.4, 0.4))),
            rnd(-1, 1),
            rnd(6.28),
            rnd(-0.6, 0.6),
          ),
          color: LEAVES[(rnd(3) | 0) % 3],
        });
    }
    for (let i = 0; i < (stage.mobile ? 50 : 100); i++) {
      const a = rnd(6.28),
        r = Math.sqrt(rnd()) * 5.5,
        px = x + Math.cos(a) * r * 0.7;
      if (Math.abs(px) > 13.6) continue;
      fallen.push({
        at: place(v(px, GY + 0.04 + rnd(0.02), z + Math.sin(a) * r), -Math.PI / 2, 0, rnd(6.28), rnd(0.8, 1.3)),
        color: YELLOWS[(rnd(3) | 0) % 3],
      });
    }
  }
  racemes(stage, 'city', flowers, stage.mobile ? 6 : 8);
  /* a compound leaf, seen as one long leaflet */
  const leaf = new THREE.CircleGeometry(0.42, 5).scale(1, 0.4, 1);
  many(stage, 'city', leaf, toon(0xffffff, {side: THREE.DoubleSide}), leaves);
  many(
    stage,
    'city',
    new THREE.PlaneGeometry(0.28, 0.28),
    toon(0xffffff, {map: flowerTex(), alphaTest: 0.45, side: THREE.DoubleSide}),
    fallen,
  );
}
