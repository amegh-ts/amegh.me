/* what drifts in the air around the camera: dust in a low sun, blown leaves, petals, fireflies after dark. One cloud
 * of points and one shader, nothing kept from frame to frame: each point is worked out from its seed and the time */
import * as THREE from 'three';
import {LEVEL} from '@/engine/core/quality';
import {makeDelta} from '@/engine/core/show';
import {makeRandom} from '@/engine/lib/random';
import {SEASON} from '@/engine/sky/season';
import {darkness} from '@/engine/sky/day';
import {U} from '@/engine/sky/uniforms';
import {FULL} from '@/engine/sky/wind';

export interface AirNow {
  /** 0 to 1 */ rain: number;
  storm: number;
  cloud: number;
  /** strength, 0 to 1 */ wind: number;
  /** 0 in daylight, 1 at night */ darkness: number;
  /** 0 to 1: the sun stands low and warm */ golden: number;
  /** 0 to 1: how much of the monsoon the day is */ monsoon: number;
  /** share of street trees in flower */ bloom: number;
}

export interface AirMix {
  motes: number;
  leaves: number;
  petals: number;
  fireflies: number;
}

const ramp = (from: number, to: number, x: number) => {
  const q = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return q * q * (3 - 2 * q);
};

/** how much of each thing is in the air, 0 to 1. In heavy rain there is nothing: the air is the rain's then */
export function airMix({rain, storm, cloud, wind, darkness, golden, monsoon, bloom}: AirNow): AirMix {
  const dry = 1 - ramp(0, 0.15, rain),
    light = 1 - ramp(0.25, 0.5, rain),
    still = 1 - ramp(0.5, 0.8, wind);
  return {
    motes: dry * still * (1 - ramp(0, 0.6, darkness)) * (1 - 0.7 * cloud) * (1 - 0.6 * monsoon) * (0.5 + 0.5 * golden),
    leaves: light * Math.max(ramp(0.35, 0.65, wind), storm, 0.5 * monsoon),
    petals: light * Math.min(1, bloom),
    /* none over the avenue: glowing specks around the camera read as dirt while he flies */
    fireflies: 0,
  };
}

/** share of the points a quality level keeps: thinned with the rain, gone at the weakest */
export const airShare = (level: number) => (level >= LEVEL.lazy ? 0 : level >= LEVEL.sparse ? 0.5 : 1);

const MOTE = 0,
  LEAF = 1,
  PETAL = 2,
  FIREFLY = 3,
  EMBER = 4;
/* dealt round in this order, so that half of the points is still every kind in its share */
const DEAL = [MOTE, FIREFLY, LEAF, MOTE, PETAL, FIREFLY, MOTE, LEAF, MOTE, FIREFLY, PETAL, MOTE, LEAF, PETAL, MOTE];

/* boxes and drifts are chosen so that the drift, taken modulo 360, never jumps */
const VERTEX = `attribute float aKind;
uniform float uT,uH,uNight;uniform vec3 uCam,uEye,uDrift,uSun,uAt;uniform vec4 uMix;
varying vec4 vCol;varying float vKind,vTurn,vFlip,vPx;
void main(){
  vec3 s=position;float k=aKind,a=0.,size=.05,h=fract(s.x*31.7+s.z*11.3),j=fract(s.y*23.1+s.x*7.9);
  vec3 p=vec3(0.),col=vec3(1.);vKind=k;vTurn=0.;vFlip=1.;
  if(k<.5){
    vec3 box=vec3(18.,7.,18.);p=s*box;p.xz+=uDrift.xz*.1;
    p+=vec3(sin(uT*.31+h*40.),sin(uT*.23+j*40.),cos(uT*.27+h*23.))*.35;
    p=mod(p-uCam+box*.5,box)-box*.5+uCam;
    vec3 way=normalize(p-uEye);float toSun=pow(max(dot(way,uSun),0.),3.);
    size=.07+.07*j;col=mix(vec3(1.,.8,.48),vec3(1.,.95,.74),toSun);
    a=uMix.x*(.75+.25*toSun)*(.6+.4*sin(uT*(.8+h)+j*30.));
  }else if(k<2.5){
    bool leaf=k<1.5;vec3 box=vec3(18.,8.,18.);p=s*box;
    p.xz+=uDrift.xz*(leaf?1.:.5);p.y-=uT*(leaf?.9:.55)*(.7+.6*h);
    p+=vec3(sin(uT*1.7+h*40.),sin(uT*2.3+j*40.)*.6,cos(uT*1.3+j*23.))*(leaf?.5:.35);
    p=mod(p-uCam+box*.5,box)-box*.5+uCam;
    size=leaf?.2+.1*j:.13+.06*j;
    vTurn=h*6.28+uT*(j-.5)*5.;float c=cos(uT*(2.5+3.*h)+j*20.);vFlip=max(abs(c),.18);
    col*=1.-.55*uNight;a=(leaf?uMix.y:uMix.z);
  }else if(k<3.5){
    vec3 box=vec3(18.,1.,18.);p.xz=s.xz*box.xz+vec2(sin(uT*.37+h*40.)+sin(uT*.71+j*9.),cos(uT*.41+j*40.)+cos(uT*.63+h*9.))*.6;
    p.xz=mod(p.xz-uCam.xz+box.xz*.5,box.xz)-box.xz*.5+uCam.xz;
    /* in the height the camera sees: round him and along the roof edges */
    p.y=uCam.y-3.+s.y*4.5+sin(uT*.6+h*20.)*.35;
    float on=smoothstep(.15,.85,sin(uT*(1.1+h)+j*30.));
    size=.42;col=vec3(.84,1.,.4);a=uMix.w*(.4+.6*on);
  }else{
    float age=fract(s.y+uT*(.35+.3*h));
    p=uAt+vec3((s.x-.5)*.9+sin(uT*2.+h*40.)*.25*age,age*3.2,(s.z-.5)*.9+cos(uT*1.7+j*40.)*.25*age);
    size=.09*(1.-.5*age);col=mix(vec3(1.,.86,.42),vec3(1.,.36,.1),age);a=uMix.x*(1.-age)*smoothstep(0.,.08,age);
  }
  vec4 mv=viewMatrix*vec4(p,1.);float d=-mv.z;
  /* gone close to the lens, and before the edge of its box */
  a*=smoothstep(2.,4.,d)*(k>3.5?1.:1.-smoothstep(7.,9.,length(p.xz-uCam.xz)));
  float px=size*projectionMatrix[1][1]*uH*.5/max(d,.1);
  /* a speck under two pixels would flicker: hold its size and fade it instead */
  a*=min(1.,px*.5);
  /* dust stays a speck: a big soft one against the sky reads as a second sun */
  if(k<.5)px=min(px,uH*.012);
  vPx=clamp(px,2.,64.);gl_PointSize=vPx;
  if(k>.5&&k<1.5)col=vec3(j,0.,0.)*(1.-.55*uNight);
  vCol=vec4(col,a);gl_Position=a>.004?projectionMatrix*mv:vec4(2.,2.,2.,1.);
}`;

/* premultiplied: a glow adds its light (no cover), a leaf or a petal covers what is behind */
const FRAGMENT = `uniform float uNight;uniform vec3 uLeaf;varying vec4 vCol;varying float vKind,vTurn,vFlip,vPx;
void main(){
  vec2 q=gl_PointCoord*2.-1.;float k=vKind,aa=2./vPx;
  if(k>.5&&k<2.5){
    float c=cos(vTurn),s=sin(vTurn);q=mat2(c,s,-s,c)*q;q.y/=vFlip;
    bool leaf=k<1.5;float d=leaf?abs(q.y)-.5*(1.-q.x*q.x):length(vec2(q.x,q.y*(1.25+.45*q.x)))-.8;
    float a=(1.-smoothstep(-aa,aa,d))*vCol.a;if(a<.01)discard;
    vec3 col;
    if(leaf){float dim=1.-.55*uNight;col=mix(uLeaf,vec3(.86,.55,.18),step(.5,vCol.r/max(dim,.01)))*dim;
      col*=1.-.35*(1.-step(aa*.8,abs(q.y)));}
    else col=vCol.rgb*mix(vec3(1.,.46,.24),vec3(1.,.82,.28),step(.2,q.x));
    /* one inked edge, as on everything else */
    col*=1.-.55*smoothstep(-3.*aa,-aa,d)*step(9.,vPx);
    gl_FragColor=vec4(col*a,a);return;
  }
  float r=length(q);if(r>1.)discard;
  float core=1.-smoothstep(.22,.22+2.*aa,r),halo=(1.-r)*(1.-r);
  float a=vCol.a*(k<.5?1.-smoothstep(.2,1.,r):k<3.5?max(core,halo*.85):1.-smoothstep(.4,1.,r));
  /* dust covers a little too, or a warm speck is lost on a bright wall */
  gl_FragColor=vec4(vCol.rgb*a,k<.5?a*.75:0.);
}`;

function makeCloud(scene: THREE.Scene, seeds: number, kindOf: (i: number) => number, seed: number) {
  const own = makeRandom(seed),
    at = new Float32Array(seeds * 3),
    kind = new Float32Array(seeds);
  for (let i = 0; i < seeds; i++) {
    at.set([own(), own(), own()], i * 3);
    kind[i] = kindOf(i);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3));
  geometry.setAttribute('aKind', new THREE.BufferAttribute(kind, 1));
  const uniforms = {
    uT: {value: 0},
    /* the camera itself; `uCam` is the middle of the boxes, a little ahead of it */
    uEye: {value: new THREE.Vector3()},
    uH: {value: 800},
    uCam: {value: new THREE.Vector3()},
    uDrift: {value: new THREE.Vector3()},
    uAt: {value: new THREE.Vector3()},
    uMix: {value: new THREE.Vector4()},
    uLeaf: {value: new THREE.Color(0.36, 0.5, 0.22)},
    uSun: U.uSun,
    uNight: U.uNight,
  };
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    premultipliedAlpha: true,
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
  });
  const points = new THREE.Points(geometry, material),
    viewport = new THREE.Vector4();
  points.frustumCulled = false;
  points.renderOrder = 4;
  /* point sizes are in pixels of whatever is being drawn into */
  points.onBeforeRender = renderer => {
    uniforms.uH.value = renderer.getCurrentViewport(viewport).w;
  };
  scene.add(points);
  return {points, uniforms};
}

/* what drifts around the camera */
export function makeAir(scene: THREE.Scene, mobile: boolean) {
  const n = mobile ? 150 : 300,
    {points, uniforms} = makeCloud(scene, n, i => DEAL[i % DEAL.length], 523);
  points.name = 'air';
  const delta = makeDelta(),
    ahead = new THREE.Vector3(),
    mix = uniforms.uMix.value;
  let first = true;
  /** `gale`: units a second the wind carries things. `still`: a visitor who wants no motion sees it all held */
  return (time: number, camera: THREE.Camera, gale: THREE.Vector3, level: number, still = false) => {
    const dt = delta(time),
      share = airShare(level),
      look = SEASON.look;
    const to = airMix({
      rain: U.uRain.value,
      storm: U.uStorm.value,
      cloud: U.uCover.value,
      wind: gale.length() / FULL,
      darkness: darkness(),
      golden: Math.min(1, Math.abs(U.uRake.value)),
      monsoon: look?.moss ?? 0,
      bloom: look?.bloom ?? 0,
    });
    /* what the page opens into is there already; after that one thing fades into another */
    const k = first ? 1 : 1 - Math.exp(-dt * 0.8);
    first = false;
    mix.x += (to.motes - mix.x) * k;
    mix.y += (to.leaves - mix.y) * k;
    mix.z += (to.petals - mix.z) * k;
    mix.w += (to.fireflies - mix.w) * k;
    points.visible = share > 0 && Math.max(mix.x, mix.y, mix.z, mix.w) > 0.01;
    points.geometry.setDrawRange(0, Math.round(n * share));
    if (!points.visible) return;
    const drift = uniforms.uDrift.value;
    if (still) drift.set(0, 0, 0);
    else drift.set((drift.x + gale.x * dt) % 360, 0, (drift.z + gale.z * dt) % 360);
    uniforms.uT.value = still ? 0 : time;
    uniforms.uEye.value.copy(camera.position);
    /* between the camera and him, so that it is all in the picture */
    uniforms.uCam.value.copy(camera.position).addScaledVector(camera.getWorldDirection(ahead), 8);
    if (look) uniforms.uLeaf.value.setRGB(...look.leaf);
  };
}

/** warm sparks rising from a point in the world, for a flame. Not used yet */
export function makeEmbers(scene: THREE.Scene, at: THREE.Vector3, mobile: boolean) {
  const {points, uniforms} = makeCloud(scene, mobile ? 20 : 40, () => EMBER, 541);
  points.name = 'embers';
  uniforms.uAt.value.copy(at);
  /** `amount`: 0 to 1, how much the flame is alight */
  return (time: number, amount = 1, still = false) => {
    points.visible = amount > 0.01;
    uniforms.uMix.value.x = amount;
    uniforms.uT.value = still ? 0 : time;
  };
}
