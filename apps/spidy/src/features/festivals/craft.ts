/* what every dressing shares: the two things the sky tells them (are the lights on, is it raining), the sway of
 * strung things in the wind, and glow cards for lamps and bulbs */
import * as THREE from 'three';
import {canvasTex} from '@/engine/lib/canvas';
import {darkness} from '@/engine/sky/day';
import {asked} from '@/engine/sky/mood';
import {U} from '@/engine/sky/uniforms';
import {GRAVITY, wind} from '@/engine/sky/wind';

/** seconds after the start during which a change is taken at once: the first reading of the weather arrives late */
const SETTLING = 8;

/** `lit`: 0 by day, 1 when lamps and bulbs are on. `wet`: 0 dry, 1 raining on whatever is open to the sky */
export function makeSky(calm: boolean) {
  let lit = 0,
    wet = 0,
    start: number | null = null,
    before = 0;
  /* what every swaying material reads */
  const sway = {uSwayT: {value: 0}, uSwayW: {value: new THREE.Vector2()}};
  const step = (from: number, to: number, by: number) => from + Math.max(-by, Math.min(by, to - from));
  return {
    sway,
    get lit() {
      return lit;
    },
    get wet() {
      return wet;
    },
    update(time: number) {
      start ??= time;
      const dt = Math.max(0, time - before),
        /* lamps are lit in the dusk, before the sky is black (engine/sky/day.ts keeps the clock) */
        dusk = THREE.MathUtils.smoothstep(darkness(), 0.35, 0.7),
        rain = (asked.mood?.rain ?? 0) > 0.1 ? 1 : 0,
        snap = time - start < SETTLING;
      before = time;
      /* lamps come on over a minute; rain puts an open flame out in a few seconds */
      lit = snap ? dusk : step(lit, dusk, dt / 60);
      wet = snap ? rain : step(wet, rain, dt / 6);
      sway.uSwayT.value = time;
      /* without motion nothing swings */
      sway.uSwayW.value.set(wind.x, wind.z).multiplyScalar(calm ? 0 : wind.strength * (1 - 0.35 * wet));
    },
  };
}
export type Sky = ReturnType<typeof makeSky>;

/** radians a second of a string that hangs `drop` units below its chord: a period of 1.8 √(drop in metres) */
export const chordRate = (drop: number) => (Math.PI * 2) / (1.8 * Math.sqrt(Math.max(0.05, drop) / (GRAVITY / 9.81)));

/** the four numbers of one swaying point. `across`: level unit vector at right angles to the string. `drop`: how far
 * this point hangs below the chord. `most`: the deepest drop of the string, which sets its pace */
export const swayOf = (across: THREE.Vector3, drop: number, most: number, phase: number) =>
  [across.x * drop, across.z * drop, chordRate(most), phase] as const;

const SWAY = /* glsl */ `
  float drop=length(aSway.xy);
  if(drop>.001){
    float blow=length(uSwayW);
    float turn=dot(uSwayW,aSway.xy/drop)*.45+blow*.3*sin(aSway.z*uSwayT+aSway.w)+.015*sin(aSway.z*uSwayT*1.13+aSway.w*3.);
    transformed.xz+=aSway.xy*sin(turn);
    transformed.y+=drop*(1.-cos(turn));
  }`;

/** makes a material move the points that carry an `aSway` attribute (see `swayOf`). Instances must only be moved,
 * not turned */
export function swayed<M extends THREE.Material>(material: M, sky: Sky) {
  material.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, sky.sway);
    shader.vertexShader =
      'attribute vec4 aSway;uniform float uSwayT;uniform vec2 uSwayW;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>${SWAY}`);
  };
  material.customProgramCacheKey = () => 'swayed';
  return material;
}

export interface Glow {
  at: THREE.Vector3;
  /** radius in city units */ size: number;
  color: number;
  /** strength, 1 is a full light */ power: number;
  /** an open flame: out in rain */ open: boolean;
  /** never drawn smaller than this many pixels in radius */ least: number;
  /** a paper shade: its own beat, so that the light round it flickers with it. It has no white core */
  beat?: number;
}

/** a slow, small unsteadiness, each light on its own beat `p` */
export const FLICKER = /* glsl */ `
  float flicker(float t,float p){return 1.+.06*sin(t*2.3+p)+.04*sin(t*3.7+p*1.9);}`;

/** soft lights that face the camera: a white core, a warm body, a wide faint halo. Two triangles each, added light.
 * Shows only when `sky.lit` */
export function makeGlows(list: Glow[], sky: Sky, calm: boolean) {
  const quad = new THREE.PlaneGeometry(2, 2),
    lit = {value: 0},
    wet = {value: 0},
    half = {value: 450},
    time = {value: 0},
    each = new Float32Array(list.length * 3),
    own = new Float32Array(list.length * 2);
  list.forEach((g, i) => {
    each.set([g.power, g.open ? 1 : 0, g.least], i * 3);
    own.set([g.beat ?? g.at.x * 1.7 + g.at.y * 2.3 + g.at.z * 1.3, g.beat === undefined ? 1 : 0], i * 2);
  });
  quad.setAttribute('iGlow', new THREE.InstancedBufferAttribute(each, 3));
  quad.setAttribute('iOwn', new THREE.InstancedBufferAttribute(own, 2));
  const material = new THREE.ShaderMaterial({
      uniforms: {uLit: lit, uWet: wet, uHalf: half, uT: time, uStir: {value: calm ? 0 : 1}, uFogD: U.uFogD},
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
      attribute vec3 iGlow;attribute vec2 iOwn;uniform float uLit,uWet,uHalf,uFogD,uT,uStir;
      varying vec2 vUv;varying vec3 vC;varying float vA,vCore;${FLICKER}
      void main(){
        vec4 mv=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
        float s=length(instanceMatrix[0].xyz),far=max(.1,-mv.z),px=s*projectionMatrix[1][1]*uHalf/far;
        float grow=max(1.,iGlow.z/max(px,.001));
        /* drawn a little nearer than it is, so the wall or ledge behind does not cut it in half */
        mv.xyz*=1.-min(.5,s*.7)/far;
        mv.xy+=position.xy*s*grow*(1.-min(.5,s*.7)/far);
        gl_Position=projectionMatrix*mv;
        vUv=position.xy;vC=instanceColor;
        float haze=uFogD*far*.6;
        vA=iGlow.x*uLit*(1.-uWet*iGlow.y)*exp(-haze*haze)/sqrt(grow)*mix(1.,flicker(uT,iOwn.x),uStir);
        vCore=iOwn.y;
      }`,
      fragmentShader: /* glsl */ `
      varying vec2 vUv;varying vec3 vC;varying float vA,vCore;
      void main(){
        float r=length(vUv);
        if(r>1.||vA<.004)discard;
        vec3 c=vec3(1.,.93,.78)*smoothstep(.17,0.,r)*vCore+vC*(exp(-r*r*11.)*.7+pow(1.-r,3.)*.3);
        gl_FragColor=vec4(c*vA,1.);
        #include <colorspace_fragment>
      }`,
    }),
    mesh = new THREE.InstancedMesh(quad, material, list.length),
    M = new THREE.Matrix4(),
    color = new THREE.Color();
  list.forEach((g, i) => {
    mesh.setMatrixAt(i, M.makeScale(g.size, g.size, g.size).setPosition(g.at));
    mesh.setColorAt(i, color.set(g.color));
  });
  mesh.frustumCulled = false;
  return {
    mesh,
    update(now: number) {
      time.value = now;
      lit.value = sky.lit;
      wet.value = sky.wet;
      half.value = (window.innerHeight * Math.min(2, window.devicePixelRatio)) / 2;
      mesh.visible = sky.lit > 0.02;
    },
  };
}

/** a soft dark spot for under a thing that stands on something: lay it flat, never floating */
let spot: THREE.Texture | undefined;
export const shadowMat = () => {
  spot ||= canvasTex(64, 64, g => {
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(10,6,20,.62)');
    r.addColorStop(0.55, 'rgba(10,6,20,.34)');
    r.addColorStop(1, 'rgba(10,6,20,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
  });
  return new THREE.MeshBasicMaterial({
    map: spot,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
};
