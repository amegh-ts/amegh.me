/* the corner shade, made smooth. Ambient occlusion is measured with a few samples turned at random for each pixel, which
   shows as dark dots unless it is blurred: here by depth at its own half size, then brought up by depth, so that nothing
   bleeds round an outline */
import {abs, exp, float, floor, Fn, perspectiveDepthToViewZ, reference, screenUV, vec2, vec4} from 'three/tsl';
import type {cameraFar, cameraNear} from 'three/tsl';
import type * as THREE from 'three/webgpu';
import type {Node, TextureNode} from 'three/webgpu';

type F = Node<'float'>;
type V2 = Node<'vec2'>;

/** the measured shade's own pattern repeats every five pixels: the blur is as wide */
const REACH = 2;

export function smoothShade(camera: THREE.PerspectiveCamera, depth: TextureNode, texel: V2) {
  /* read from uniforms of the scene's camera: in these passes the camera that draws is the flat one of the sheet */
  const near = reference('near', 'float', camera) as unknown as typeof cameraNear,
    far = reference('far', 'float', camera) as unknown as typeof cameraFar;
  const ahead = (at: V2): F => perspectiveDepthToViewZ(depth.sample(at).r, near, far).negate();
  /* one pixel of the half sized picture */
  const step = texel.mul(2);
  const alike = (there: F, here: F): F => exp(abs(there.sub(here)).div(here.mul(0.02).add(0.05)).negate());
  return {
    /** drawn at half size: the shade in red, the depth it belongs to in green */
    blur: (shade: TextureNode) =>
      Fn(() => {
        const here = ahead(screenUV),
          sum = float(0).toVar(),
          share = float(0).toVar();
        for (let y = -REACH; y <= REACH; y++)
          for (let x = -REACH; x <= REACH; x++) {
            const at = screenUV.add(vec2(x, y).mul(step)),
              weight = alike(ahead(at), here);
            sum.addAssign(shade.sample(at).r.mul(weight));
            share.addAssign(weight);
          }
        return vec4(sum.div(share.max(0.001)), here, 0, 1);
      })(),
    /** the four half sized pixels round a full one, weighted toward those at its own depth */
    read: (small: TextureNode): F =>
      Fn(() => {
        const here = ahead(screenUV),
          cell = screenUV.div(step).sub(0.5),
          base = floor(cell),
          part = cell.sub(base),
          sum = float(0).toVar(),
          share = float(0).toVar();
        for (let y = 0; y <= 1; y++)
          for (let x = 0; x <= 1; x++) {
            const tap = small.sample(base.add(vec2(x + 0.5, y + 0.5)).mul(step)),
              weight = (x ? part.x : part.x.oneMinus())
                .mul(y ? part.y : part.y.oneMinus())
                .add(0.02)
                .mul(alike(tap.g, here).add(0.001));
            sum.addAssign(tap.r.mul(weight));
            share.addAssign(weight);
          }
        return sum.div(share);
      })() as unknown as F,
  };
}
