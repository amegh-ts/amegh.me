/* rings where drops strike what is flat and near: roofs, the tank he stands on, the jetty. The floor is found by
 * looking down from above where the camera looks, a few looks a frame; one drawing call, only while it rains */
import * as THREE from 'three';
import {makeRandom} from '@/engine/lib/random';
import {U} from '@/engine/sky/uniforms';

/** water and other very fine meshes are too dear to look through */
const FINE = 6000;
const DOWN = new THREE.Vector3(0, -1, 0);

export function makeSplashes(scene: THREE.Scene, mobile: boolean) {
  const most = mobile ? 50 : 110,
    ring = new THREE.RingGeometry(0.75, 1, 12).rotateX(-Math.PI / 2),
    geo = new THREE.InstancedBufferGeometry(),
    at = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4);
  geo.index = ring.index;
  geo.setAttribute('position', ring.getAttribute('position'));
  geo.setAttribute('at', at);
  geo.instanceCount = 0;
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {uTime: U.uTime, uRain: U.uRain, uNight: U.uNight},
    vertexShader: `attribute vec4 at;uniform float uTime,uRain;varying float vA;
      void main(){float k=fract(uTime*(1.6+at.w)+at.w*13.);
        /* each strike a little apart from the last */
        float turn=floor(uTime*(1.6+at.w)+at.w*13.);vec2 off=(vec2(fract(sin(turn*7.3+at.w*31.)*437.5),fract(sin(turn*3.1+at.w*17.)*951.3))-.5)*.7;
        vec3 p=position*(.05+.24*k)+at.xyz+vec3(off.x,.02,off.y);vA=(1.-k)*min(1.,uRain*1.5);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform float uNight;varying float vA;void main(){gl_FragColor=vec4(mix(vec3(.93,.96,1.),vec3(.68,.76,.95),uNight),vA*.8);}`,
  });
  const rings = new THREE.Mesh(geo, material);
  rings.frustumCulled = false;
  rings.renderOrder = 3;
  scene.add(rings);

  const rnd = makeRandom(97),
    ray = new THREE.Raycaster(),
    from = new THREE.Vector3(),
    middle = new THREE.Vector3(),
    was = new THREE.Vector3(1e9, 0, 0),
    ahead = new THREE.Vector3(),
    normal = new THREE.Matrix3();
  let floors: THREE.Object3D[] = [],
    found = 0,
    tries = 0;

  function gather() {
    floors = [];
    scene.traverseVisible(o => {
      const m = o as THREE.Mesh,
        mat = m.material as THREE.Material | undefined;
      if (!m.isMesh || (o as THREE.SkinnedMesh).isSkinnedMesh || !mat || mat.transparent || o === rings) return;
      if (mat.side === THREE.BackSide || (m.geometry.attributes.position?.count ?? 0) > FINE) return;
      floors.push(o);
    });
  }

  return (amount: number, camera: THREE.Camera) => {
    rings.visible = amount > 0.15;
    if (!rings.visible) return;
    camera.getWorldDirection(ahead);
    middle.copy(camera.position).addScaledVector(ahead, 11);
    if (was.distanceTo(middle) > 7) {
      was.copy(middle);
      found = tries = 0;
      geo.instanceCount = 0;
      gather();
    }
    if (found >= most || tries >= most * 3) return;
    ray.camera = camera;
    ray.far = 22;
    for (let i = 0; i < 4 && found < most; i++, tries++) {
      const a = rnd(6.28),
        r = 9 * rnd() * (i ? 1 : rnd());
      from.set(was.x + Math.cos(a) * r, was.y + 6, was.z + Math.sin(a) * r);
      ray.set(from, DOWN);
      const hit = ray.intersectObjects(floors, false)[0];
      if (!hit?.face) continue;
      if (hit.face.normal.clone().applyMatrix3(normal.getNormalMatrix(hit.object.matrixWorld)).normalize().y < 0.9)
        continue;
      at.setXYZW(found++, hit.point.x, hit.point.y, hit.point.z, rnd());
    }
    geo.instanceCount = found;
    at.needsUpdate = true;
  };
}
