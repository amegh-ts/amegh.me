/* the one paint every far copy is drawn with: colour, glow and whether it is lit or a leaf ride on the points */
import * as THREE from 'three/webgpu';
import {attribute, diffuseColor, dot, max, mix, step, texture, vec3, vec4, vertexColor} from 'three/tsl';
import {LEAF} from '@/engine/lib/materials';

export function farPaint(sheet: THREE.Texture, o: THREE.MeshStandardMaterialParameters) {
  /* the sheets are drawn pictures, authored as they should look */
  sheet.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshStandardNodeMaterial({roughness: 0.75, metalness: 0});
  m.setValues(o);
  const look = attribute<'vec2'>('aLook', 'vec2'),
    lit = look.x,
    base = texture(sheet).mul(vertexColor() as unknown as THREE.Node<'vec4'>),
    lum = vec3(0.3, 0.56, 0.14),
    leaf = (LEAF as unknown as {uLeaf: {value: THREE.Color}}).uLeaf as unknown as THREE.Node<'vec3'>,
    mixAmount = (LEAF as unknown as {uLeafMix: THREE.Node<'float'>}).uLeafMix,
    green = step(base.r.mul(1.08), base.g).mul(look.y),
    k = dot(base.rgb, lum)
      .div(max(dot(leaf, lum), 0.01))
      .clamp(0.55, 1.6),
    colour = mix(base.rgb, mix(base.rgb, leaf.mul(k), mixAmount), green);
  const own = m.setupDiffuseColor.bind(m);
  m.setupDiffuseColor = (builder: THREE.NodeBuilder) => {
    own(builder);
    /* unlit parts give their colour off and take none */
    diffuseColor.assign(vec4(colour.mul(lit), base.a));
  };
  m.emissiveNode = attribute<'vec3'>('aEmit', 'vec3').add(colour.mul(lit.oneMinus()));
  m.customProgramCacheKey = () => 'far';
  return m;
}
