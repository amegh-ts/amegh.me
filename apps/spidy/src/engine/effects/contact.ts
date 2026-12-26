/* painted contact shading: flat, hard-edged tones of a darker, cooler colour where things meet what they stand on.
   Under buildings the street works it out from the plan; trees, lamps and cars share one drawing of patches */
import * as THREE from 'three';
import {AVE, BLOCK, GY, INLET, NB, Z0} from '@/engine/city/layout';
import {U} from '@/engine/sky/uniforms';

/** how strong the painting is under this sky, 0 to 1: weaker after dark, and under cloud, rain or mist */
export const GROUNDING = `float grounding(float night,float dark,float mist,float cover,float veil){
  return (1.-.55*clamp(max(night,dark),0.,1.))*(1.-.4*clamp(max(max(mist,cover),veil),0.,1.));}
  float tone(float d,float edge,float soft_){return 1.-smoothstep(edge-soft_,edge+soft_,d);}
`;

/** how much of each block is built along z, from its near end */
export const BUILT = 70;

/** the strips along z that `plan` builds on, as distances from the middle of the avenue: toward the sea (x < 0) and
    inland */
export function strips(mobile: boolean) {
  const inland: [number, number][] = [
    [AVE, 46],
    [60, 92],
  ];
  if (!mobile) inland.push([106, 138]);
  return {sea: [[AVE, 46]] as [number, number][], inland};
}

const n = (v: number) => v.toFixed(1);

/** `footing(p)`: how far the street at (x, z) is from the nearest building */
export function footing(mobile: boolean) {
  const {sea, inland} = strips(mobile),
    across = (list: [number, number][]) =>
      list.map(([a, b]) => `max(${n(a)}-ax,ax-${n(b)})`).reduce((out, one) => `min(${out},${one})`),
    end = Z0 - (NB - 1) * BLOCK - BUILT;
  return `float footing(vec2 p){
  if(p.x<0.&&p.y>${n(INLET[0] + 3)}&&p.y<${n(INLET[1])})return 1000.;
  float ax=abs(p.x),dx=p.x<0.?${across(sea)}:${across(inland)};
  float m=mod(${n(Z0)}-p.y,${n(BLOCK)}),dz=p.y>${n(Z0)}?p.y-${n(Z0)}:p.y<${n(end)}?${n(end)}-p.y:min(m-${n(BUILT)},${n(BLOCK)}-m);
  return length(max(vec2(dx,dz),0.));}
`;
}

/** a patch under something that stands on the street: where, and how wide and long */
export type Patch = [x: number, z: number, wide: number, long: number];

/** all the patches in one drawing call. `fixed` stay; `moving` more are put down with `move`, then `moved` */
export function makeContact(scene: THREE.Scene, fixed: Patch[], moving: Patch[]) {
  const mesh = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      vertexShader: `varying vec2 vP;varying float vD;void main(){vP=position.xz*2.;vec4 mv=viewMatrix*instanceMatrix*vec4(position,1.);vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
      fragmentShader: `uniform float uNight,uDarkness,uMist,uCover,uVeil;varying vec2 vP;varying float vD;${GROUNDING}
  void main(){float d=length(vP),e=fwidth(d)*.7+.001;
    float a=(.32*tone(d,.62,e)+.28*tone(d,.98,e))*grounding(uNight,uDarkness,uMist,uCover,uVeil)*(1.-smoothstep(60.,220.,vD));
    gl_FragColor=vec4(.09,.07,.20,a);}`,
    }),
    fixed.length + moving.length,
  );
  const M = new THREE.Matrix4();
  const put = (i: number, [x, z, wide, long]: Patch) =>
    mesh.setMatrixAt(i, M.makeScale(wide, 1, long).setPosition(x, GY + 0.02, z));
  [...fixed, ...moving].forEach((p, i) => put(i, p));
  mesh.name = 'contact';
  mesh.frustumCulled = false;
  scene.add(mesh);
  return {
    mesh,
    move: (i: number, patch: Patch) => put(fixed.length + i, patch),
    /** only the moving ones are sent to the graphics card again */
    moved() {
      const range = mesh.instanceMatrix;
      range.clearUpdateRanges();
      range.addUpdateRange(fixed.length * 16, moving.length * 16);
      range.needsUpdate = true;
    },
  };
}
