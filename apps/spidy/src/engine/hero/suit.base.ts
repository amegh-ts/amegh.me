import * as THREE from 'three';
import {heroData, heroPicture, onFullHero, PICTURES, wantsFullHero} from '@/engine/lib/heroFiles';
import {inkMat, toon} from '@/engine/lib/materials';
import {smoothstep} from '@/engine/lib/math';
import {type Flesh, fleshed, shown} from '@/engine/hero/flesh';
import {LENS, lens} from '@/engine/hero/lens';
import {lampGlsl, lampSlots} from '@/engine/sky/lamps';
import {U} from '@/engine/sky/uniforms';

/* The hero's body: made from the MakeHuman base mesh (CC0), painted with our own suit and fitted to the skeleton in skeleton.ts.
   hero.bin holds every part with its bone weights; the scripts that make it are in hero-build/ */

type Part = {
  n: number;
  m: number;
  p: number;
  nr: number;
  uv: number;
  si: number;
  sw: number;
  i: number;
  f?: number;
  far?: number;
  kind?: number;
  flesh?: Flesh;
};
export type Kit = {
  names: string[];
  rest: Record<string, [number, number, number]>;
  parts: Record<'mask' | 'body' | 'cloth' | 'gold' | 'hair', Part>;
  data: ArrayBuffer;
  base: number;
  skin: THREE.Texture;
  cloth: THREE.Texture;
  mask: THREE.Texture;
  /** relief in red, gold thread in green */
  skinRelief?: THREE.Texture;
  clothRelief?: THREE.Texture;
  maskRelief?: THREE.Texture;
  /** strands: how light in red, where there is hair in green, how deep in blue */
  hair?: THREE.Texture;
};

/** `small`: half-size pictures, swapped for the full ones when a large picture of him is wanted */
export async function loadKit(small = false): Promise<Kit> {
  small &&= !wantsFullHero();
  const picture = async (url: string) => {
    const t = new THREE.Texture(await heroPicture(url));
    t.flipY = false;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  const [data, a, b, c, d, e, f, g] = await Promise.all([
    heroData(small),
    ...PICTURES[small ? 'small' : 'full'].map(picture),
  ] as const);
  if (small) {
    onFullHero(async () => {
      const full = await Promise.all(PICTURES.full.map(heroPicture));
      [a, b, c, d, e, f, g].forEach((t, i) => {
        /* a new size needs new room on the card */
        t.dispose();
        t.image = full[i];
        t.needsUpdate = true;
      });
    });
  }
  const size = new Uint32Array(data, 0, 1)[0];
  return {
    ...JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))),
    data,
    base: 4 + size,
    skin: a,
    cloth: b,
    mask: c,
    skinRelief: d,
    clothRelief: e,
    maskRelief: f,
    hair: g,
  };
}

/* the white of the eyes is drawn live over the painted black, so he can narrow and widen them: -1 to 1 */
const RIM = lens().map(p => `vec2(${p.map(v => v.toFixed(5)).join()})`);
const EYES = `
const vec2 E[${RIM.length}]=vec2[${RIM.length}](${RIM.join(',')});
float eye(vec2 p){float d=1e9;bool s=false;for(int i=0,j=${RIM.length - 1};i<${RIM.length};j=i++){vec2 e=E[j]-E[i],w=p-E[i];vec2 b=w-e*clamp(dot(w,e)/dot(e,e),0.,1.);d=min(d,dot(b,b));
  if((E[i].y>p.y)!=(E[j].y>p.y)&&p.x<(E[j].x-E[i].x)*(p.y-E[i].y)/(E[j].y-E[i].y)+E[i].x)s=!s;}return (s?-sqrt(d):sqrt(d))-.0012;}`;

/* The model came with the whole turn of an upper arm squeezed into a short ring at the biceps, and a shoulder cap that
   reached far down the arm, so raised arms looked bent there. Both are laid out again: a cap that fades out softly, then the
   turn spread evenly down to the elbow */
function spreadArm(kit: Kit, pos: Int16Array, index: Uint8Array, weight: Uint8Array) {
  for (const e of ['L', 'R']) {
    const [cap, half, full] = ['delt', 'upS', 'up'].map(n => kit.names.indexOf(n + e)),
      from = new THREE.Vector3(...kit.rest['up' + e]),
      arm = new THREE.Vector3(...kit.rest['fore' + e]).sub(from),
      at = new THREE.Vector3();
    for (let i = 0; i < index.length; i += 4) {
      let sum = 0;
      const free: number[] = [];
      for (let j = i; j < i + 4; j++) {
        const mine = weight[j] > 0 && (index[j] === cap || index[j] === half || index[j] === full);
        if (mine) sum += weight[j];
        if (mine || weight[j] === 0) free.push(j);
      }
      if (!sum || free.length < 2) continue;
      const v = (i / 4) * 3,
        along =
          at
            .set(pos[v], pos[v + 1], pos[v + 2])
            .divideScalar(15000)
            .sub(from)
            .dot(arm) / arm.lengthSq(),
        near = along < 0.36,
        second = Math.round(
          sum * (near ? smoothstep(-0.12, 0.36, along) : THREE.MathUtils.clamp((along - 0.36) / 0.52, 0, 1)),
        );
      for (const j of free) weight[j] = 0;
      index[free[0]] = near ? cap : half;
      weight[free[0]] = sum - second;
      index[free[1]] = near ? half : full;
      weight[free[1]] = second;
    }
  }
}

/* After dark he is lit as a film lights a night scene: warm light thrown up off the street on the side we see, and a
   soft cool edge from the sky. A street lamp close by adds a warm edge on its side. All go by the clock and are nothing
   by day */
function nightLit<M extends THREE.MeshToonMaterial>(m: M) {
  const before = m.onBeforeCompile.bind(m),
    key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, renderer) => {
    before(s, renderer);
    s.uniforms.uNightFill = U.uDarkness;
    Object.assign(s.uniforms, {uLamp: U.uLamp, uLampColor: U.uLampColor, uLampR: U.uLampR});
    s.fragmentShader =
      'uniform float uNightFill;\n' +
      lampGlsl(lampSlots()) +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `if(uNightFill>0.){vec3 eyeward=normalize(vViewPosition);float edge=1.-clamp(abs(dot(normal,eyeward)),0.,1.);
          float under=smoothstep(.7,-.6,normal.y);
          outgoingLight+=(diffuseColor.rgb*vec3(1.,.83,.68)*(.74+.3*under)+vec3(.058,.038,.032))*uNightFill;
          outgoingLight+=vec3(.34,.48,.8)*smoothstep(.42,.92,edge)*(.55+.45*smoothstep(-.5,.5,normal.x+normal.y))*.46*uNightFill;
          float warm=0.,side=0.;
          for(int i=0;i<LAMPS;i++){vec3 to=(viewMatrix*vec4(uLamp[i].xyz,1.)).xyz+vViewPosition;float d=max(length(to),.001);
            float near_=uLamp[i].w*(1.-smoothstep(uLampR*.6,uLampR*1.3,d)),facing=dot(normal,to/d);
            warm=max(warm,near_*smoothstep(0.,.2,facing));side=max(side,near_*smoothstep(.2,.35,facing));}
          /* and the street's own glow from below: a clear gold edge against the cool one from the sky */
          outgoingLight+=vec3(1.,.6,.2)*smoothstep(.55,.66,edge)*smoothstep(.3,-.3,normal.y)*.55*uNightFill;
          outgoingLight+=diffuseColor.rgb*uLampColor*side*.16+uLampColor*warm*smoothstep(.5,.62,edge)*.32;}
        #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => 'night-' + key;
  return m;
}

export function dress(kit: Kit, bones: Record<string, THREE.Object3D>, root: THREE.Object3D) {
  const list = kit.names.map(n => bones[n]);
  const skeleton = new THREE.Skeleton(
    list as THREE.Bone[],
    kit.names.map(n => {
      const [x, y, z] = kit.rest[n];
      return new THREE.Matrix4().makeTranslation(-x, -y, -z);
    }),
  );
  const mood = {value: 0};
  const suit = toon(0xffffff, {map: kit.skin, rim: 0.24, rimColor: 0xff6a62}),
    mask = toon(0xffffff, {map: kit.mask, rim: 0.22, rimColor: 0xff7a68}),
    rim = mask.onBeforeCompile;
  mask.onBeforeCompile = (s, r) => {
    rim.call(mask, s, r);
    s.uniforms.uMood = mood;
    s.vertexShader =
      'attribute vec3 face;varying vec3 vFace;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvFace=face;');
    s.fragmentShader =
      'uniform float uMood;varying vec3 vFace;' +
      EYES +
      '\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `#include <map_fragment>
      if(vFace.z>.5&&vFace.y>${LENS.low}&&vFace.y<${LENS.high}){vec2 q=vec2(abs(vFace.x),vFace.y),c=vec2(${LENS.middle.join()}),a=normalize(vec2(${LENS.slant.join()})),b=vec2(-a.y,a.x),d=q-c;
        float o=eye(q),k=uMood<0.?1.+uMood*.5:1.+uMood*.2;q=c+a*dot(d,a)+b*dot(d,b)/k;float e=eye(q),w=max(fwidth(o),.0002);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.045,.035,.055),1.-smoothstep(-w,w,o-${LENS.rim}));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(1.),1.-smoothstep(-w,w,e));}`,
      );
  };
  mask.customProgramCacheKey = () => 'mask';
  const mats = {
    mask: nightLit(mask),
    body: nightLit(suit),
    cloth: nightLit(toon(0xffffff, {map: kit.cloth, side: THREE.DoubleSide})),
    gold: nightLit(toon(0xe6a93a, {rim: 0.5, rimColor: 0xfff0c0})),
    hair: nightLit(toon(0x2b2027, {rim: 0.45, rimColor: 0x6d4a5c, side: THREE.DoubleSide})),
  };
  const widths = {mask: 0.75, body: 0.75, cloth: 0.75, gold: 0.4, hair: 0.45};
  const soft: THREE.SkinnedMesh[] = [],
    now = [0, 0, 0, 0],
    local = new THREE.Vector3();
  for (const k of Object.keys(kit.parts) as (keyof typeof mats)[]) {
    const q = kit.parts[k],
      at = (o: number) => kit.base + o,
      g = new THREE.BufferGeometry(),
      pos = new Int16Array(kit.data, at(q.p), q.n * 3);
    g.setAttribute(
      'position',
      new THREE.BufferAttribute(
        Float32Array.from(pos, v => v / 15000),
        3,
      ),
    );
    const n = new Int8Array(kit.data, at(q.nr), q.n * 4),
      n3 = new Float32Array(q.n * 3);
    for (let i = 0; i < q.n; i++) for (let j = 0; j < 3; j++) n3[i * 3 + j] = n[i * 4 + j] / 127;
    g.setAttribute('normal', new THREE.BufferAttribute(n3, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Uint16Array(kit.data, at(q.uv), q.n * 2), 2, true));
    const index = new Uint8Array(kit.data, at(q.si), q.n * 4).slice(),
      weight = new Uint8Array(kit.data, at(q.sw), q.n * 4).slice();
    spreadArm(kit, pos, index, weight);
    g.setAttribute('skinIndex', new THREE.BufferAttribute(index, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(weight, 4, true));
    if (q.f !== undefined)
      g.setAttribute('face', new THREE.BufferAttribute(new Float32Array(kit.data, at(q.f), q.n * 3), 3));
    g.setIndex(new THREE.BufferAttribute(new Uint16Array(kit.data, at(q.i), q.m), 1));
    const gives = fleshed(kit, q, g);
    for (const m of [mats[k], inkMat(widths[k])]) {
      const o = new THREE.SkinnedMesh(g, m);
      if (gives) soft.push(o);
      o.frustumCulled = false;
      root.add(o);
      o.bind(skeleton, new THREE.Matrix4());
    }
  }
  return {
    /** an arm (0 left, 1 right) has moved: where its upper half points, seen from the chest, and how far it is bent */
    flex(arm: number, to: THREE.Vector3, fold: number) {
      local.set(arm ? -to.x : to.x, to.y, to.z);
      shown(local, fold, now);
      for (const {morphTargetInfluences: a} of soft) if (a) for (let i = 0; i < 4; i++) a[arm * 4 + i] = now[i]!;
    },
    mood(m: number) {
      mood.value = Math.max(-1, Math.min(1, m));
    },
  };
}
