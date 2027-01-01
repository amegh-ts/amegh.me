/* the far distance out of focus, as a film camera has it when it follows one man. Gathered at half size from what lies
   beyond him only, so nothing near bleeds into it, and laid back by each pixel's own depth, so his outline stays sharp */
import {float, Fn, mix, perspectiveDepthToViewZ, reference, screenUV, smoothstep, vec2, vec3, vec4} from 'three/tsl';
import type {cameraFar, cameraNear} from 'three/tsl';
import type * as THREE from 'three/webgpu';
import type {Node, TextureNode} from 'three/webgpu';

type F = Node<'float'>;
type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/** how wide a point grows at most, as a share of the picture's height, and how many readings make it */
const WIDE = 0.0034,
  TAPS = 14,
  TURN = Math.PI * (3 - Math.sqrt(5));

/** `away`: how far off he is. `much`: 0 where everything is in focus */
export function softFar(
  camera: THREE.PerspectiveCamera,
  scene: TextureNode,
  depth: TextureNode,
  texel: V2,
  away: F,
  much: F,
) {
  const near = reference('near', 'float', camera) as unknown as typeof cameraNear,
    far = reference('far', 'float', camera) as unknown as typeof cameraFar;
  /** 0 sharp, 1 as soft as it gets. The sky keeps its clouds and stars */
  const soft = (at: V2): F => {
    const d = perspectiveDepthToViewZ(depth.sample(at).r, near, far).negate();
    return smoothstep(away.mul(2.5), away.mul(11), d).mul(much).mul(smoothstep(500, 900, d).mul(0.8).oneMinus());
  };
  return {
    /** drawn at half size */
    blur: Fn(() => {
      const wide = vec2(texel.x.div(texel.y), 1).mul(WIDE).mul(soft(screenUV)),
        sum = vec3(0).toVar(),
        share = float(0).toVar();
      for (let i = 0; i < TAPS; i++) {
        const r = Math.sqrt((i + 0.5) / TAPS),
          at = screenUV.add(vec2(Math.cos(i * TURN) * r, Math.sin(i * TURN) * r).mul(wide)),
          w = soft(at).add(0.001);
        /* a lamp may bloom into a disc, but not into a flare */
        sum.addAssign(scene.sample(at).rgb.min(vec3(8)).mul(w));
        share.addAssign(w);
      }
      return vec4(sum.div(share), 1);
    })(),
    lay: (sharp: V3, blurred: TextureNode): V3 =>
      mix(sharp, blurred.sample(screenUV).rgb, smoothstep(0.05, 0.6, soft(screenUV))),
  };
}
