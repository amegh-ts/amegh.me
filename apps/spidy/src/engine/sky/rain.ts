import * as THREE from 'three';
import {rnd} from '@/engine/lib/random';

/* rain around the camera */
export function makeRain(scene: THREE.Scene, mobile: boolean) {
  const n = mobile ? 420 : 900,
    seed = new Float32Array(n * 6),
    end = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) {
    const p = [rnd(), rnd(), rnd()];
    seed.set(p, i * 6);
    seed.set(p, i * 6 + 3);
    end[i * 2 + 1] = 1;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  g.setAttribute('end', new THREE.BufferAttribute(end, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uT: {value: 0},
      uCam: {value: new THREE.Vector3()},
      uAmount: {value: 0},
      uSlant: {value: new THREE.Vector3()},
    },
    /* every drop lives in a box that travels with the camera and wraps around */
    vertexShader: `attribute float end;uniform float uT;uniform vec3 uCam,uSlant;varying float vA;
      void main(){vec3 box=vec3(26.,22.,26.);float speed=26.+8.*fract(position.x*17.);vec3 p=position*box;p.y-=uT*speed;p.x-=uT*3.;
        p=mod(p-uCam,box)-box*.5+uCam;p+=end*(vec3(.09,.75,0.)*(1.+.6*fract(position.z*13.))+uSlant);
        vec4 mv=viewMatrix*vec4(p,1.);float d=-mv.z;vA=smoothstep(1.2,3.5,d)*(1.-smoothstep(9.,13.,d))*(.35+.65*end);gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uAmount;varying float vA;void main(){gl_FragColor=vec4(1.,.86,.86,vA*uAmount*.62);}`,
  });
  const lines = new THREE.LineSegments(g, m);
  lines.frustumCulled = false;
  lines.renderOrder = 4;
  scene.add(lines);
  return (amount: number, time: number, camera: THREE.Camera, speed: THREE.Vector3) => {
    lines.visible = amount > 0.02;
    if (!lines.visible) return;
    m.uniforms.uT.value = time;
    m.uniforms.uAmount.value = amount;
    m.uniforms.uCam.value.copy(camera.position);
    m.uniforms.uSlant.value.copy(speed).multiplyScalar(-0.018);
  };
}
