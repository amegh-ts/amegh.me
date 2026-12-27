/* a point is one pixel on the new engine, whatever size it asks for. Every cloud of points in the scene is found and
   drawn as turned squares over the same numbers, so the features that move them need no change */
import * as THREE from 'three/webgpu';
import {instancedBufferAttribute, texture, uniform, uv, vec4} from 'three/tsl';
import {live} from '@/engine/core/shared';

function squares(points: THREE.Points, from: THREE.PointsMaterial) {
  const position = points.geometry.getAttribute('position') as THREE.BufferAttribute,
    color = from.vertexColors
      ? (points.geometry.getAttribute('color') as THREE.BufferAttribute | undefined)
      : undefined;
  const copy = (a: THREE.BufferAttribute) => ({
    own: a,
    seen: a.version,
    drawn: new THREE.InstancedBufferAttribute(a.array, a.itemSize, a.normalized),
  });
  const at = copy(position),
    tint = color && copy(color),
    size = uniform(0),
    paint = uniform(new THREE.Color()),
    opacity = uniform(1);
  const m = new THREE.SpriteNodeMaterial({
    transparent: true,
    depthWrite: false,
    blending: from.blending,
    fog: from.fog,
  });
  m.positionNode = instancedBufferAttribute<'vec3'>(at.drawn, 'vec3');
  m.scaleNode = size;
  let out: THREE.Node<'vec4'> = vec4(paint, opacity);
  if (tint)
    out = out.mul(
      tint.own.itemSize === 4
        ? instancedBufferAttribute<'vec4'>(tint.drawn, 'vec4')
        : vec4(instancedBufferAttribute<'vec3'>(tint.drawn, 'vec3'), 1),
    );
  if (from.map) out = out.mul(texture(from.map, uv()));
  m.colorNode = out;
  m.alphaTest = from.alphaTest;
  const sprite = new THREE.Sprite(m);
  sprite.frustumCulled = false;
  sprite.renderOrder = points.renderOrder;
  sprite.userData.noRainMap = true;
  points.add(sprite);
  from.visible = false;
  return () => {
    for (const c of [at, tint]) {
      if (!c || c.seen === c.own.version) continue;
      c.seen = c.own.version;
      c.drawn.needsUpdate = true;
    }
    const fov = (live.camera as THREE.PerspectiveCamera).fov;
    size.value = from.size * Math.tan((fov * Math.PI) / 360);
    paint.value.copy(from.color);
    opacity.value = from.opacity;
    sprite.count = Math.min(position.count, points.geometry.drawRange.count);
    sprite.visible = sprite.count > 0 && from.opacity > 0.01;
  };
}

export function drawPoints(scene: THREE.Scene) {
  const done = new Map<THREE.Points, () => void>();
  let looked = 0;
  live.before.add(() => {
    const now = performance.now();
    if (now - looked > 500) {
      looked = now;
      scene.traverse(o => {
        const p = o as THREE.Points,
          from = p.material as THREE.PointsMaterial;
        if (!p.isPoints || done.has(p) || !from.isPointsMaterial) return;
        /* the street lamps' glow is drawn with the sky */
        if (p.name === 'lamp-glow') from.visible = false;
        else done.set(p, squares(p, from));
      });
    }
    done.forEach(update => update());
  });
}
