/* the light under each street lamp, seen when the night air is wet: one open cone a lamp, all in one drawing call,
 * painted in three flat bands like the rest of the city, with thin falling streaks while it rains */
import * as THREE from 'three';
import {FINE} from '@/engine/lib/merge';
import {HASH} from '@/engine/shaders';
import {U} from '@/engine/sky/uniforms';

type Post = {x: number; y: number; z: number};

/** from the lamp head down to just over the road; how wide at each end */
const TALL = 6.08,
  TOP = 0.22,
  BASE = 2.2;
/** how much light a cone adds at its brightest */
const GAIN = 0.45;
/** units from the eye at which a cone is gone */
const REACH = 230,
  PHONE_REACH = 150;

const ramp = (from: number, to: number, x: number) => {
  const q = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return q * q * (3 - 2 * q);
};

/** 0 to 1. `night`: as the lamps' own glow reads it; `soak`: live wet weather; `mist`: the season's mist in the
 * street, of which only the thick morning kind counts, so a clear dry night has none */
export function coneStrength(night: number, rain: number, soak: number, mist: number) {
  const wet = Math.max(ramp(0, 0.6, rain), 0.75 * ramp(0, 0.3, soak), ramp(0.4, 0.85, mist));
  return ramp(0.55, 0.95, night) * wet;
}

/** a phone lights every other lamp, taking both sides of the street in turn */
export const conePosts = <T extends Post>(posts: readonly T[], mobile: boolean): T[] =>
  posts.filter((_, i) => !mobile || i % 4 === 0 || i % 4 === 3);

const VERTEX = `uniform float uStrength,uFogD,uReach;
varying vec3 vN,vP;varying vec2 vUv;varying float vDown,vA,vSeed;
void main(){
  /* how far the lamp is, not the point: a whole cone fades as one, and a gone one costs no pixels */
  vec4 lamp=viewMatrix*modelMatrix*vec4(instanceMatrix[3].xyz,1.);float d=length(lamp.xyz);
  vA=uStrength*(1.-smoothstep(uReach*.55,uReach,d))*smoothstep(2.,8.,d)*exp(-.2*uFogD*uFogD*d*d);
  vec4 mv=modelViewMatrix*instanceMatrix*vec4(position,1.);
  vN=normalMatrix*normal;vP=mv.xyz;vUv=uv;vDown=-position.y/${TALL.toFixed(2)};vSeed=instanceMatrix[3].z;
  gl_Position=vA>.004?projectionMatrix*mv:vec4(2.,2.,2.,1.);
}`;

const FRAGMENT = `uniform vec3 uLampColor;uniform float uTime,uFlow,uRain;
varying vec3 vN,vP;varying vec2 vUv;varying float vDown,vA,vSeed;${HASH}
void main(){
  /* nothing at the outline, so the cone has no hard sides */
  float side=smoothstep(.05,.75,abs(dot(normalize(vN),normalize(vP))));
  /* three steps down from the lamp, and nothing left where it meets the road */
  float band=1.-.38*smoothstep(.3,.34,vDown)-.3*smoothstep(.62,.66,vDown);
  float a=vA*side*band*(1.-smoothstep(.72,1.,vDown));
  if(uRain>.01){
    float col=floor(vUv.x*28.),s=h(vec2(col,floor(vSeed)));
    float k=fract(vDown*1.8-uTime*uFlow*(.8+.4*s)+s*7.);
    float thin=1.-abs(fract(vUv.x*28.)*2.-1.);
    float streak=step(.55,s)*smoothstep(0.,.2,k)*(1.-smoothstep(.25,.6,k))*thin;
    a*=1.+min(1.,uRain*2.)*(1.3*streak-.12);
  }
  gl_FragColor=vec4(uLampColor,a*${GAIN.toFixed(2)});
}`;

/** `still`: a visitor who wants no motion. The returned step takes how dark the lamps find it */
export function makeCones(scene: THREE.Scene, posts: readonly Post[], mobile: boolean, still: boolean) {
  const at = conePosts(posts, mobile),
    geometry = new THREE.CylinderGeometry(TOP, BASE, TALL, mobile ? 12 : 16, 1, true).translate(0, -TALL / 2, 0);
  const strength = {value: 0};
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uStrength: strength,
      uReach: {value: mobile ? PHONE_REACH : REACH},
      uFlow: {value: still ? 0 : 1},
      uLampColor: U.uLampColor,
      uTime: U.uTime,
      uRain: U.uRain,
      uFogD: U.uFogD,
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  const cones = new THREE.InstancedMesh(geometry, material, at.length),
    matrix = new THREE.Matrix4();
  at.forEach((p, i) => cones.setMatrixAt(i, matrix.makeTranslation(p.x, p.y, p.z)));
  cones.name = 'lamp-cones';
  cones.frustumCulled = false;
  cones.renderOrder = 2;
  /* left out, with the other fine things, on a machine that struggles */
  cones.layers.set(FINE);
  /* shown from the start so that its program is made ready with the city's */
  scene.add(cones);
  return (night: number) => {
    strength.value = coneStrength(night, U.uRain.value, U.uSoak.value, U.uMist.value);
    cones.visible = strength.value > 0.01;
  };
}
