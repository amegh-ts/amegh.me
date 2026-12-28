import * as THREE from 'three';
import {mesh} from '@/engine/lib/shapes';
import {NOISE} from '@/engine/shaders';
import {MOON} from '@/engine/sky/day';
import {makeLampGlow} from '@/engine/sky/night';
import {U} from '@/engine/sky/uniforms';

/* comic blue city sky with hard-edged clouds and a warm hero halo */
export function makeSky(scene: THREE.Scene) {
  const sky = mesh(
    new THREE.SphereGeometry(900, 32, 20),
    new THREE.ShaderMaterial({
      uniforms: U,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 vP;void main(){vP=position;/* the sky stays around the viewer however far the trip goes */gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);}`,
      fragmentShader: `uniform vec3 uFog,uHor,uMid,uTop,uCloud,uInner,uEdge,uGlow,uSun;uniform float uTime,uShine,uMoon,uNight,uRain,uCover,uSkyClear,uTower,uDust,uDarkness;varying vec3 vP;${NOISE}
    void main(){vec3 d=normalize(vP);float y=d.y;
      vec3 c=mix(uHor,uMid,smoothstep(.02,.22,y));c=mix(c,uTop,smoothstep(.22,.65,y));
      /* stars after dark, then a big moon behind the clouds once the sun is gone */
      float dark=smoothstep(.6,1.,uNight);
      if(dark>0.){vec2 g=vec2(atan(d.x,-d.z)*34.,y*42.),id=floor(g),f=fract(g)-.5;float r=h(id);
        float s=step(.86,r)*(1.-smoothstep(.02,.07+.07*fract(r*31.),length(f-(vec2(h(id+3.),h(id+7.))-.5)*.6)));
        c+=s*dark*smoothstep(.1,.35,y)*(.6+.4*sin(uTime*2.+r*90.))*mix(vec3(1.,.82,.82),vec3(.86,.9,1.),uDarkness)*(1.-uRain*.7)*(1.-uCover);
      }
      if(uMoon>0.){vec3 moon=normalize(vec3(${MOON.map(n => n.toFixed(2)).join()}));float m=dot(d,moon);
        c+=uMoon*pow(max(m,0.),90.)*mix(vec3(.55,.12,.16),vec3(.14,.18,.3),uDarkness);vec2 k=vec2(dot(d,normalize(cross(moon,vec3(0.,1.,0.)))),d.y-moon.y)*22.;
        float disc=smoothstep(.99715,.99735,m),pit=smoothstep(.5,.54,n2(k*1.6+3.));c=mix(c,mix(vec3(1.,.93,.86),vec3(.93,.74,.70),pit*.7),disc*uMoon);}
      vec2 q=d.xz/(abs(y)+.22)*1.5+vec2(uTime*.02,uTime*.006);
      float cl=n2(q)*.55+n2(q*2.4)*.3+n2(q*5.3)*.15+uRain*.05+uCover*.1-uSkyClear*.17*(1.-uCover);
      float a=smoothstep(.52,.54,cl),b=smoothstep(.63,.65,cl),vis=smoothstep(.0,.1,y);
      c=mix(c,uCloud,a*vis*.9);c=mix(c,uInner,b*vis);
      float lip=smoothstep(.52,.54,cl)-smoothstep(.55,.57,cl);c=mix(c,uEdge,lip*vis*.6);
      float sd=max(dot(d,uSun),0.);
      if(uShine>0.){float an=atan(d.x-uSun.x,d.y-uSun.y);float ray=smoothstep(.0,.25,sin(an*22.+uTime*.12))*smoothstep(.86,.99,sd)*(1.-smoothstep(.9974,.9977,sd));
        c=mix(c,uGlow,uShine*ray*.32);c+=uShine*pow(sd,30.)*uGlow*vec3(.32,.2,.1);
        c=mix(c,uGlow*vec3(1.,.9,.75),uShine*smoothstep(.9962,.9965,sd));c=mix(c,vec3(1.,.93,.74),uShine*smoothstep(.9974,.9977,sd));}
      /* towering cloud standing on the horizon, flat shaded like the rest */
      if(uTower>0.){vec2 a=d.xz/max(length(d.xz),.001);float mass=smoothstep(.40,.56,n2(a*2.6+11.));
        float top=.06+.50*mass*mass+(n2(a*9.+vec2(y*11.,0.))-.5)*.13+(n2(a*23.+vec2(0.,y*27.))-.5)*.05;
        float t=smoothstep(top,top-.008,y)*smoothstep(.0,.25,mass)*uTower*(1.-uCover*.6);
        vec3 k=mix(uInner,uCloud,smoothstep(.35,.95,y/max(top,.01)+(n2(a*14.+vec2(y*17.,3.))-.5)*.5));
        k=mix(k,uEdge,(smoothstep(top-.03,top-.02,y))*.7);c=mix(c,k,t);}
      /* dust and heat lie pale along the horizon */
      c=mix(c,uFog*1.06,uDust*smoothstep(.34,.02,y)*.8);
      c=mix(uFog,c,smoothstep(-.02,.07,y));
      gl_FragColor=vec4(c,1.);}`,
    }),
    0,
    0,
    0,
    scene,
  );
  /* the street lamps are lit with the sky */
  const lamps = makeLampGlow(scene, matchMedia('(max-width:820px),(pointer:coarse)').matches);
  sky.onBeforeRender = lamps;
  sky.renderOrder = -2;
  sky.frustumCulled = false;
  return sky;
}
