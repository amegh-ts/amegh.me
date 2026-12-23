import * as THREE from 'three';
import {mesh,NIGHT_RIM} from './toon';

export const U={uRimUp:NIGHT_RIM,uTime:{value:0},uFog:{value:new THREE.Color(0x6fa3e8)},uFogD:{value:.0046},uPower:{value:0},uNight:{value:0},uRain:{value:0},uShine:{value:0},
  uHor:{value:new THREE.Color()},uMid:{value:new THREE.Color()},uTop:{value:new THREE.Color()},uCloud:{value:new THREE.Color()},uInner:{value:new THREE.Color()},uEdge:{value:new THREE.Color()},
  uGlow:{value:new THREE.Color()},uDark:{value:new THREE.Color()},uLit:{value:new THREE.Color()},uStreet:{value:new THREE.Color()},uSea:{value:[new THREE.Color(),new THREE.Color(),new THREE.Color()]},uSun:{value:new THREE.Vector3(0,.17,-1)},
  uHero:{value:new THREE.Vector3(0,0,-1)}};
const FOG=`uniform vec3 uFog;uniform float uFogD;varying float vD;
vec3 fogged(vec3 c){return mix(c,uFog,1.-exp(-uFogD*uFogD*vD*vD));}`;
const HASH=`float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}`;
export const SHORE=-62;

/* comic blue city sky with hard-edged clouds and a warm hero halo */
export function makeSky(scene){
  const sky=mesh(new THREE.SphereGeometry(900,32,20),new THREE.ShaderMaterial({uniforms:U,side:THREE.BackSide,depthWrite:false,
    vertexShader:`varying vec3 vP;void main(){vP=position;/* the sky stays around the viewer however far the trip goes */gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
    fragmentShader:`uniform vec3 uFog,uHor,uMid,uTop,uCloud,uInner,uEdge,uGlow,uSun;uniform float uTime,uShine,uNight,uRain;varying vec3 vP;${HASH}
    void main(){vec3 d=normalize(vP);float y=d.y;
      vec3 c=mix(uHor,uMid,smoothstep(.02,.22,y));c=mix(c,uTop,smoothstep(.22,.65,y));
      /* stars, then a big moon behind the clouds */
      float dark=smoothstep(.6,1.,uNight);
      if(dark>0.){vec2 g=vec2(atan(d.x,-d.z)*34.,y*42.),id=floor(g),f=fract(g)-.5;float r=h(id);
        float s=step(.86,r)*(1.-smoothstep(.02,.07+.07*fract(r*31.),length(f-(vec2(h(id+3.),h(id+7.))-.5)*.6)));
        c+=s*dark*smoothstep(.1,.35,y)*(.6+.4*sin(uTime*2.+r*90.))*vec3(1.,.82,.82)*(1.-uRain*.7);
        vec3 moon=normalize(vec3(-.32,.36,-1.));float m=dot(d,moon);
        c+=dark*pow(max(m,0.),90.)*vec3(.55,.12,.16);vec2 k=vec2(dot(d,normalize(cross(moon,vec3(0.,1.,0.)))),d.y-moon.y)*22.;
        float disc=smoothstep(.99715,.99735,m),pit=smoothstep(.5,.54,n2(k*1.6+3.));c=mix(c,mix(vec3(1.,.93,.86),vec3(.93,.74,.70),pit*.7),disc*dark);}
      vec2 q=d.xz/(abs(y)+.22)*1.5+vec2(uTime*.02,uTime*.006);
      float cl=n2(q)*.55+n2(q*2.4)*.3+n2(q*5.3)*.15+uRain*.05;
      float a=smoothstep(.52,.54,cl),b=smoothstep(.63,.65,cl),vis=smoothstep(.0,.1,y);
      c=mix(c,uCloud,a*vis*.9);c=mix(c,uInner,b*vis);
      float lip=smoothstep(.52,.54,cl)-smoothstep(.55,.57,cl);c=mix(c,uEdge,lip*vis*.6);
      float sd=max(dot(d,uSun),0.);
      if(uShine>0.){float an=atan(d.x-uSun.x,d.y-uSun.y);float ray=smoothstep(.0,.25,sin(an*22.+uTime*.12))*smoothstep(.86,.99,sd)*(1.-smoothstep(.9974,.9977,sd));
        c=mix(c,uGlow,uShine*ray*.32);c+=uShine*pow(sd,30.)*uGlow*vec3(.32,.2,.1);
        c=mix(c,uGlow*vec3(1.,.9,.75),uShine*smoothstep(.9962,.9965,sd));c=mix(c,vec3(1.,.93,.74),uShine*smoothstep(.9974,.9977,sd));}
      c=mix(uFog,c,smoothstep(-.02,.07,y));
      gl_FragColor=vec4(c,1.);}`}),0,0,0,scene);
  sky.renderOrder=-2;sky.frustumCulled=false;return sky;
}

export function makeSea(scene,mobile){
  const g=new THREE.PlaneGeometry(1600,1900,mobile?110:220,mobile?130:260);g.rotateX(-Math.PI/2);g.translate(0,0,-450);
  const m=new THREE.ShaderMaterial({uniforms:U,
    vertexShader:`uniform float uTime;varying vec3 vW;varying float vD;
    void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;
      p.y+=sin(p.x*.14+uTime*1.2)*.3+sin(p.z*.11+p.x*.05+uTime*.9)*.4-.55;
      vW=p;vec4 mv=viewMatrix*vec4(p,1.);vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform float uTime,uNight;uniform vec3 uSea[3];varying vec3 vW;${FOG}${HASH}
    void main(){vec2 p=vW.xz;float t=uTime;
      vec3 c=uSea[0];
      float s=sin(p.y*1.1+sin(p.x*.19+t*.6)*2.6+t*1.3)*sin(p.x*.17-t*.5+sin(p.y*.23)*2.);
      c=mix(c,uSea[1],smoothstep(.3,.34,s));
      c=mix(c,uSea[2],smoothstep(.9,.92,s)*.7);
      float foam=smoothstep(6.,0.,${SHORE.toFixed(1)}-3.-p.x)*step(p.x,${SHORE.toFixed(1)});
      c=mix(c,vec3(.95,.98,1.),foam*smoothstep(.6,.64,sin(p.x*1.5+t*2.+sin(p.y*.2)*3.))*.8*(1.-uNight*.7));
      gl_FragColor=vec4(fogged(c),1.);}`});
  const s=mesh(g,m,0,0,0,scene);s.frustumCulled=false;return s;
}

