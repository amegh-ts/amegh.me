import * as THREE from 'three';
import {makeDelta} from '@/engine/core/show';
import {makeRandom, rnd} from '@/engine/lib/random';
import {makeSplashes} from '@/engine/sky/splashes';
import {U} from '@/engine/sky/uniforms';

/* two triangles a drop: across (-1 or 1) and along (0 tail, 1 head). A line one pixel wide is lost on a sharp screen */
const CORNERS = [-1, 0, 1, 0, 1, 1, -1, 0, 1, 1, -1, 1];

/* rain around the camera, and where it strikes */
export function makeRain(scene: THREE.Scene, mobile: boolean) {
  const n = mobile ? 800 : 1800,
    seed = new Float32Array(n * 18),
    corner = new Float32Array(n * 12);
  /* the city's one row of random numbers runs on past here: take from it exactly what was always taken */
  for (let i = (mobile ? 420 : 900) * 3; i > 0; i--) rnd();
  const own = makeRandom(311);
  for (let i = 0; i < n; i++) {
    const p = [own(), own(), own()];
    for (let v = 0; v < 6; v++) seed.set(p, i * 18 + v * 3);
    corner.set(CORNERS, i * 12);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(seed, 3));
  g.setAttribute('corner', new THREE.BufferAttribute(corner, 2));
  const m = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: {
      uT: {value: 0},
      uCam: {value: new THREE.Vector3()},
      uAmount: {value: 0},
      uBlur: {value: new THREE.Vector3()},
      uWind: {value: new THREE.Vector3()},
      uDrift: {value: new THREE.Vector3()},
      uNight: U.uNight,
      uStorm: U.uStorm,
      uFlash: U.uFlash,
    },
    /* every drop lives in a box that travels with the camera and wraps around. How heavy the fall is decides how many
       of them there are, how long and how strong: drizzle fine and sparse, heavy dense, a storm driven in sheets */
    vertexShader: `attribute vec2 corner;uniform float uT,uAmount,uStorm;uniform vec3 uCam,uBlur,uWind,uDrift;varying float vA;varying vec2 vC;
      void main(){float heavy=smoothstep(.15,.9,uAmount),thin=fract(position.x*31.+position.z*7.);
        if(thin>.3+.7*heavy){gl_Position=vec4(2.,2.,2.,1.);vA=0.;vC=vec2(0.);return;}
        vec3 box=vec3(30.,22.,30.);float speed=24.+8.*fract(position.x*17.);vec3 lean=vec3(uWind.x,0.,uWind.z)*(1.+1.8*uStorm);
        vec3 p=position*box;p.y-=uT*speed;p.xz+=uDrift.xz*(1.+1.8*uStorm);p=mod(p-uCam,box)-box*.5+uCam;
        /* a streak points back along the way its drop has come */
        vec3 way=-normalize(vec3(lean.x,-speed,lean.z));float reach=mix(.35,1.5,heavy)*(1.+.6*fract(position.z*13.))*(1.+.2*uStorm);
        vec3 head=p+way*reach*corner.y+uBlur*corner.y;
        vec4 mv=viewMatrix*vec4(head,1.);float d=-mv.z;
        vec3 axis=mat3(viewMatrix)*way,side=normalize(cross(axis,vec3(0.,0.,1.)));
        mv.xyz+=side*corner.x*max(mix(.006,.011,heavy),d*.00105);
        /* gusts: sheets of thicker rain walking across */
        float sheet=1.+uStorm*.65*sin(p.x*.33+p.z*.21-uT*5.);
        vA=smoothstep(1.2,3.5,d)*(1.-smoothstep(12.,19.,d))*sheet;vC=corner;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uAmount,uNight,uFlash;varying float vA;varying vec2 vC;void main(){float day=1.-smoothstep(.2,.8,uNight);
      float edge=1.-vC.x*vC.x,ends=smoothstep(0.,.35,vC.y)*smoothstep(1.,.75,vC.y);
      float a=vA*edge*ends*(.42+.4*smoothstep(.15,.9,uAmount));
      gl_FragColor=vec4(mix(mix(vec3(.72,.8,1.),vec3(.9,.95,1.),day),vec3(1.),uFlash),a*(.95+.2*uFlash));}`,
  });
  const splash = makeSplashes(scene, mobile),
    drops = new THREE.Mesh(g, m);
  drops.frustumCulled = false;
  drops.renderOrder = 4;
  scene.add(drops);
  const delta = makeDelta();
  const breeze = new THREE.Vector3(1.5, 0, 0);
  /** `wind`: units a second it carries the drops. `still`: a visitor who wants no motion sees a few drops held */
  return (
    amount: number,
    time: number,
    camera: THREE.Camera,
    speed: THREE.Vector3,
    wind: THREE.Vector3,
    still = false,
  ) => {
    if (still) {
      splash(0, camera);
      drops.visible = amount > 0.02;
      m.uniforms.uT.value = 0;
      m.uniforms.uAmount.value = amount * 0.55;
      m.uniforms.uCam.value.copy(camera.position);
      m.uniforms.uWind.value.copy(breeze);
      return;
    }
    const dt = delta(time),
      drift = m.uniforms.uDrift.value as THREE.Vector3;
    /* added up frame by frame, so a gust never makes the rain jump; the box is 30 wide and wraps */
    drift.set((drift.x + wind.x * dt) % 150, 0, (drift.z + wind.z * dt) % 150);
    splash(amount, camera);
    drops.visible = amount > 0.02;
    if (!drops.visible) return;
    m.uniforms.uT.value = time;
    m.uniforms.uAmount.value = amount;
    m.uniforms.uCam.value.copy(camera.position);
    m.uniforms.uBlur.value.copy(speed).multiplyScalar(-0.018);
    m.uniforms.uWind.value.copy(wind);
  };
}
