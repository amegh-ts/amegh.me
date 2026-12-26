import * as THREE from 'three';
import {mesh} from '@/engine/lib/shapes';
import {FOG, NOISE} from '@/engine/shaders';
import {U} from '@/engine/sky/uniforms';
import {SEA_GLSL} from '@/engine/sky/waves';

export const SHORE = -62;

export function makeSea(scene: THREE.Scene, mobile: boolean) {
  const g = new THREE.PlaneGeometry(1600, 1900, mobile ? 110 : 220, mobile ? 130 : 260);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -450);
  const m = new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `uniform float uTime,uSwell;varying vec3 vW;varying float vD;
    void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;
      p.y+=${SEA_GLSL};
      vW=p;vec4 mv=viewMatrix*vec4(p,1.);vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
    /* waves in three sizes; the flatter you look, the more sky they mirror; the sun breaks into glitter below itself */
    fragmentShader: `uniform float uTime,uNight,uShine,uChop;uniform vec3 uSea[3],uSun,uGlow,uHor,uMid;varying vec3 vW;${FOG}${NOISE}
    float swell(vec2 p){float t=uTime;return n2(p*vec2(.10,.16)+vec2(t*.10,t*.06))*.55+n2(p*vec2(.33,.46)+vec2(-t*.22,t*.16))*.3+n2(p*vec2(1.1,1.4)+vec2(t*.4,-t*.34))*.15;}
    void main(){vec2 p=vW.xz;float t=uTime,far=clamp(vD/260.,0.,1.),e=.35+vD*.012;
      float s=swell(p),sx=swell(p+vec2(e,0.))-s,sz=swell(p+vec2(0.,e))-s;
      vec3 n=normalize(vec3(-sx/e*2.6,1.,-sz/e*2.6)),v=normalize(cameraPosition-vW);
      float flat_=pow(1.-max(dot(n,v),0.),4.);vec3 r=reflect(-v,n);
      vec3 sky=mix(uHor,uMid,smoothstep(.02,.5,abs(r.y)));
      vec3 c=mix(uSea[0],uSea[1],smoothstep(.40,.66,s));
      c=mix(c,sky*.92,clamp(flat_*.85+.06,0.,.8));
      /* thin bright lines along the crests keep it a drawing */
      float line=smoothstep(.012,.0,abs(s-.60-.03*sin(p.x*.4)))*(1.-far);c=mix(c,uSea[2],line*.14);
      /* a rough monsoon sea breaks white all over */
      float cap=smoothstep(.64,.70,swell(p*1.9+vec2(t*.6,0.)))*uChop*(1.-far*.6);c=mix(c,vec3(.84,.88,.85)*(1.-uNight*.6),cap);
      float sp=max(dot(normalize(r+vec3(0.,.02,0.)),uSun),0.),grain=n2(p*vec2(5.,7.)*(1.-.6*far)+vec2(t*1.3,-t));
      c+=uGlow*(pow(sp,60.)*.3+smoothstep(.68,.8,grain)*pow(sp,16.)*1.1)*(.25+uShine);
      float foam=smoothstep(6.,0.,${SHORE.toFixed(1)}-3.-p.x)*step(p.x,${SHORE.toFixed(1)});
      c=mix(c,vec3(.95,.98,1.),foam*smoothstep(.6,.64,sin(p.x*1.5+t*2.+sin(p.y*.2)*3.))*.8*(1.-uNight*.7));
      gl_FragColor=vec4(fogged(c),1.);}`,
  });
  const s = mesh(g, m, 0, 0, 0, scene);
  s.frustumCulled = false;
  return s;
}
