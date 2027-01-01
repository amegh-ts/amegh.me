/* brings the finished picture up from the scene's pixels to the screen's, in one pass: a Catmull-Rom curve through the
   scene's pixels, then each point pushed away from its neighbours' mean. It is held between the darkest and the
   brightest of them, so no edge grows a halo */
import {clamp, float, floor, max, min, screenUV, vec2} from 'three/tsl';
import type {Node, TextureNode} from 'three/webgpu';

type V2 = Node<'vec2'>;
type V3 = Node<'vec3'>;

/** how far each point is pushed from its neighbours */
const SHARPEN = 0.5;

export function crisp(picture: TextureNode, texel: V2): V3 {
  const at = (uv: V2) => picture.sample(uv).rgb as V3;
  /* the curve in five readings: its two middle weights are taken as one, by the hardware's own blend */
  const pos = screenUV.div(texel),
    mid = floor(pos.sub(0.5)).add(0.5),
    f = pos.sub(mid),
    w0 = f.mul(f.mul(f.mul(-0.5).add(1)).sub(0.5)),
    w1 = f.mul(f).mul(f.mul(1.5).sub(2.5)).add(1),
    w2 = f.mul(f.mul(f.mul(-1.5).add(2)).add(0.5)),
    w3 = f.mul(f).mul(f.mul(0.5).sub(0.5)),
    w12 = w1.add(w2),
    p0 = mid.sub(1).mul(texel),
    p3 = mid.add(2).mul(texel),
    p12 = mid.add(w2.div(w12)).mul(texel),
    share = w12.x.mul(w0.y).add(w0.x.mul(w12.y)).add(w12.x.mul(w12.y)).add(w3.x.mul(w12.y)).add(w12.x.mul(w3.y)),
    curve = at(vec2(p12.x, p0.y))
      .mul(w12.x.mul(w0.y))
      .add(at(vec2(p0.x, p12.y)).mul(w0.x.mul(w12.y)))
      .add(at(p12).mul(w12.x.mul(w12.y)))
      .add(at(vec2(p3.x, p12.y)).mul(w3.x.mul(w12.y)))
      .add(at(vec2(p12.x, p3.y)).mul(w12.x.mul(w3.y)))
      .div(share);
  const west = at(screenUV.sub(vec2(texel.x, 0))),
    east = at(screenUV.add(vec2(texel.x, 0))),
    north = at(screenUV.sub(vec2(0, texel.y))),
    south = at(screenUV.add(vec2(0, texel.y))),
    here = at(screenUV),
    low = min(here, min(min(west, east), min(north, south))),
    high = max(here, max(max(west, east), max(north, south))),
    pushed = curve.add(curve.sub(west.add(east).add(north).add(south).mul(0.25)).mul(float(SHARPEN)));
  return clamp(pushed, low, high);
}
