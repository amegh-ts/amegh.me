/* The hero's body: Quaternius "Superhero Male" (CC0) painted with our own suit and fitted to the skeleton in runner.ts.
   hero.bin holds every part with its bone weights; the scripts that make it are in hero-source/ */
import * as THREE from 'three';
import {toon, inkMat} from './toon';
import bin from '../assets/hero.bin?url';
import skin from '../assets/hero.webp?url';
import cloth from '../assets/wrap.webp?url';
import face from '../assets/mask.webp?url';

type Part = {n: number; m: number; p: number; nr: number; uv: number; si: number; sw: number; i: number; f?: number};
export type Kit = {names: string[]; rest: Record<string, [number, number, number]>; parts: Record<'mask' | 'body' | 'cloth' | 'gold' | 'hair', Part>; data: ArrayBuffer; base: number; skin: THREE.Texture; cloth: THREE.Texture; mask: THREE.Texture};

export async function loadKit(): Promise<Kit> {
  const image = async (url: string) => { const t = await new THREE.TextureLoader().loadAsync(url); t.flipY = false; t.anisotropy = 8; return t; };
  const [data, a, b, c] = await Promise.all([fetch(bin).then(r => { if (!r.ok) throw new Error('hero.bin ' + r.status); return r.arrayBuffer(); }), image(skin), image(cloth), image(face)]);
  const size = new Uint32Array(data, 0, 1)[0];
  return {...JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))), data, base: 4 + size, skin: a, cloth: b, mask: c};
}

/* the white of the eyes is drawn live over the painted black, so he can narrow and widen them: -1 to 1 */
const RIM = (() => {
  const a = [.0225, 1.6900], b = [.0715, 1.7435], n = 8, p: string[] = [];
  const curve = (from: number[], by: number[], to: number[]) => { for (let i = 0; i < n; i++) { const t = i / n, q = (k: number) => ((1 - t) ** 2 * from[k] + 2 * t * (1 - t) * by[k] + t * t * to[k]).toFixed(5); p.push(`vec2(${q(0)},${q(1)})`); } };
  curve(a, [.0570, 1.6945], b); curve(b, [.0450, 1.7195], a);
  return p;
})();
const EYES = `
const vec2 E[${RIM.length}]=vec2[${RIM.length}](${RIM.join(',')});
float eye(vec2 p){float d=1e9;bool s=false;for(int i=0,j=${RIM.length - 1};i<${RIM.length};j=i++){vec2 e=E[j]-E[i],w=p-E[i];vec2 b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));
  if((E[i].y>p.y)!=(E[j].y>p.y)&&p.x<(E[j].x-E[i].x)*(p.y-E[i].y)/(E[j].y-E[i].y)+E[i].x)s=!s;}return (s?-sqrt(d):sqrt(d))-.0012;}`;

export function dress(kit: Kit, bones: Record<string, THREE.Object3D>, root: THREE.Object3D) {
  const list = kit.names.map(n => bones[n]);
  const skeleton = new THREE.Skeleton(list as THREE.Bone[], kit.names.map(n => { const [x, y, z] = kit.rest[n]; return new THREE.Matrix4().makeTranslation(-x, -y, -z); }));
  const mood = {value: 0};
  const suit = toon(0xffffff, {map: kit.skin, rim: .24, rimColor: 0xff6a62}), mask = toon(0xffffff, {map: kit.mask, rim: .22, rimColor: 0xff7a68}), rim = mask.onBeforeCompile;
  mask.onBeforeCompile = (s, r) => {
    rim.call(mask, s, r); s.uniforms.uMood = mood;
    s.vertexShader = 'attribute vec3 face;varying vec3 vFace;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace=face;');
    s.fragmentShader = 'uniform float uMood;varying vec3 vFace;' + EYES + '\n' + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      if(vFace.z>.5&&vFace.y>1.64&&vFace.y<1.78){vec2 q=vec2(abs(vFace.x),vFace.y),c=vec2(.043,1.7105),a=normalize(vec2(.72,.69)),b=vec2(-a.y,a.x),d=q-c;
        float o=eye(q),k=uMood<0.?1.+uMood*.5:1.+uMood*.2;q=c+a*dot(d,a)+b*dot(d,b)/k;float e=eye(q),w=max(fwidth(o),.0002);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.035,.055),1.-smoothstep(-w,w,o-.0022));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),1.-smoothstep(-w,w,e));}`);
  };
  mask.customProgramCacheKey = () => 'mask';
  const mats = {mask, body: suit, cloth: toon(0xffffff, {map: kit.cloth, side: THREE.DoubleSide}), gold: toon(0xe6a93a, {rim: .5, rimColor: 0xfff0c0}), hair: toon(0x2b2027, {rim: .45, rimColor: 0x6d4a5c, side: THREE.DoubleSide})};
  const widths = {mask: .75, body: .75, cloth: .75, gold: .4, hair: .45};
  for (const k of Object.keys(kit.parts) as (keyof typeof mats)[]) {
    const q = kit.parts[k], at = (o: number) => kit.base + o, g = new THREE.BufferGeometry(), pos = new Int16Array(kit.data, at(q.p), q.n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(pos, v => v / 15000), 3));
    const n = new Int8Array(kit.data, at(q.nr), q.n * 4), n3 = new Float32Array(q.n * 3); for (let i = 0; i < q.n; i++) for (let j = 0; j < 3; j++) n3[i * 3 + j] = n[i * 4 + j] / 127;
    g.setAttribute('normal', new THREE.BufferAttribute(n3, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(kit.data, at(q.uv), q.n * 2), 2, true));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(new Uint8Array(kit.data, at(q.si), q.n * 4), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(new Uint8Array(kit.data, at(q.sw), q.n * 4), 4, true));
    if (q.f !== undefined) g.setAttribute('face', new THREE.BufferAttribute(new Float32Array(kit.data, at(q.f), q.n * 3), 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(kit.data, at(q.i), q.m), 1));
    for (const m of [mats[k], inkMat(widths[k])]) { const o = new THREE.SkinnedMesh(g, m); o.frustumCulled = false; root.add(o); o.bind(skeleton, new THREE.Matrix4()); }
  }
  return {mood(m: number) { mood.value = Math.max(-1, Math.min(1, m)); }};
}
