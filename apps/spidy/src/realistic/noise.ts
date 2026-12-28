/* small TSL helpers shared by the sample's surfaces. All noise is one look into the tiling noise picture, so shaders
   stay short; numbers are uniforms, so surfaces of one kind share one program */
import * as THREE from 'three/webgpu';
import {materialColor, mix, positionWorld, texture, uniform, vec2} from 'three/tsl';
import {bumpNormal} from 'three/examples/jsm/generators/city/CityGeneratorUtils.js';
import {NOISE} from './rain/noise';

type Num = number | THREE.Node<'float'>;

/** world place laid onto the noise sheet so that no face, level or upright, reads it in stripes */
const sheet = () =>
  vec2(positionWorld.x.add(positionWorld.y.mul(0.73)), positionWorld.z.add(positionWorld.y.mul(0.41)));

/** broad noise over the world, about -1 to 1, its features about 1/scale across */
export const grain = (scale: Num) => texture(NOISE, sheet().mul(scale).mul(0.2)).r.sub(0.5).mul(2.4);
export const speck = (scale: Num) => texture(NOISE, sheet().mul(scale).mul(0.016)).g.sub(0.5).mul(2.4);
/** noise stretched downward, for streaks on walls */
export const streaks = (scale: number) =>
  texture(NOISE, vec2(positionWorld.x.add(positionWorld.z), positionWorld.y.mul(0.08)).mul(scale * 0.12))
    .a.sub(0.5)
    .mul(2.4);

export interface Stone {
  base: number;
  dirt?: number;
  rough?: number;
  metal?: number;
  /** height of the fine relief, in units */ bump?: number;
  /** size of the grain */ scale?: number;
}

/** a mottled mineral or painted surface with micro relief in roughness and normal */
export function stone({base, dirt = 0x3b362f, rough = 0.85, metal = 0, bump = 0.012, scale = 1}: Stone) {
  const m = new THREE.MeshStandardNodeMaterial({color: base, metalness: metal}),
    size = uniform(scale),
    broad = grain(size.mul(0.55)),
    fine = speck(size.mul(14));
  m.colorNode = mix(
    materialColor.mul(fine.mul(0.1).add(broad.mul(0.16)).add(1)),
    uniform(new THREE.Color(dirt)),
    grain(size.mul(1.7)).smoothstep(0.05, 0.55).mul(0.55),
  );
  m.roughnessNode = broad.mul(0.18).add(fine.mul(0.08)).add(uniform(rough)).clamp(0.05, 1);
  m.normalNode = bumpNormal(
    fine
      .mul(0.35)
      .add(grain(size.mul(4)))
      .mul(uniform(bump)),
  );
  return m;
}
