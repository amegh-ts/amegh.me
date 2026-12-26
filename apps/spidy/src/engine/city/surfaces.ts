import * as THREE from 'three';
import {BLOCK, Z0} from '@/engine/city/layout';
import building from '@/engine/shaders/building.frag.glsl?raw';
import {FOG, NOISE} from '@/engine/shaders';
import {U} from '@/engine/sky/uniforms';

/* walls and streets */
export function wallMat() {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `attribute vec3 aInfo;varying vec2 vUv,vSz;varying float vD,vTop,vShade,vY;varying vec3 vI,vP;varying float vN;
  void main(){vec3 sc=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);vec3 q=position*sc;
    vTop=step(.5,normal.y);bool sx=abs(normal.x)>.5;
    vUv=vTop>.5?q.xz+sc.xz*.5:vec2(sx?q.z+sc.z*.5:q.x+sc.x*.5,q.y);vSz=vTop>.5?sc.xz:vec2(sx?sc.z:sc.x,sc.y);
    vI=aInfo;vShade=vTop>.5?1.:sx?(normal.x>0.?1.08:.66):.86;
    vec4 w=instanceMatrix*vec4(position,1.);vY=w.y;vP=w.xyz;vN=normal.x;vec4 mv=viewMatrix*w;vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: FOG + NOISE + building,
  });
}

export function groundMat() {
  return new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `varying vec3 vW;varying float vD,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normal.y;vec4 mv=viewMatrix*w;vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uNight,uRain,uWet,uTime,uDust,uMoss,uMist;uniform vec3 uStreet,uHor;varying vec3 vW;varying float vN;${FOG}${NOISE}
  float road(float a,float half_){return 1.-smoothstep(half_-.05,half_+.05,abs(a));}
  void main(){vec3 c=vec3(.60,.58,.62);float x=vW.x,z=vW.z;
    c*=1.-.10*step(.94,max(fract(x*.5),fract(z*.5)));
    float cz=mod(${Z0.toFixed(1)}-z,${BLOCK.toFixed(1)})-76.;
    float ax=abs(x),xr=abs(ax-53.)<abs(ax)?(abs(ax-99.)<abs(ax-53.)?ax-99.:ax-53.):x;float hw=ax<30.?9.5:4.6;
    float av=road(xr,hw),cr=road(cz,3.6);vec3 tar=vec3(.27,.27,.35)*(1.+.08*(h(floor(vW.xz*.7))-.5));
    float curb=max(road(xr,hw+.35),road(cz,3.95));c=mix(c,vec3(.80,.78,.78),curb);c=mix(c,tar,max(av,cr));
    if(av>.5&&abs(cz)>7.){
      if(ax<30.){float dash=step(.5,fract(z*.14));c=mix(c,vec3(.95,.93,.88),dash*(road(ax-4.9,.1)));c=mix(c,vec3(.98,.76,.18),road(ax-.25,.09));}
      else c=mix(c,vec3(.98,.76,.18),road(xr,.1)*step(.5,fract(z*.14)));}
    if(cr>.5&&abs(xr)>hw+3.)c=mix(c,vec3(.98,.76,.18),road(cz,.1)*step(.5,fract(x*.14)));
    if(av>.5&&abs(abs(cz)-5.4)<1.2)c=mix(c,vec3(.95,.94,.90),step(.45,fract(xr*.62)));
    if(cr>.5&&abs(abs(xr)-hw-1.6)<1.1)c=mix(c,vec3(.95,.94,.90),step(.45,fract(cz*.62)));
    if(vN<.5)c=vec3(.42,.40,.46);
    c*=mix(vec3(.74,.74,.88),vec3(1.),smoothstep(12.,45.,ax));
    /* dust drifts in from the kerbs in summer; in the monsoon green comes up at the edges */
    float edge_=smoothstep(hw-4.,hw+.5,abs(xr))*(.55+.45*n2(vW.xz*.7));
    c=mix(c,vec3(.82,.66,.45),uDust*(1.-min(1.,uWet))*(.2+.5*edge_));c=mix(c,vec3(.16,.27,.11),uMoss*.55*edge_*step(.42,n2(vW.xz*1.9))*step(abs(abs(xr)-hw),3.));
    c*=uStreet;
    /* after real rain: the street darkens, and puddles and the far end of the road give the sky back */
    if(uWet>0.&&vN>.5){float wet=uWet*(1.-smoothstep(28.,42.,ax)*.6),pool=smoothstep(.5,.62,n2(vW.xz*vec2(.23,.085))),graze=smoothstep(10.,150.,vD);
      c*=mix(vec3(1.),vec3(.68,.72,.82),wet);c=mix(c,uHor,wet*clamp(pool*.34+graze*.3,0.,.5));
      c+=uHor*wet*.14*smoothstep(.45,.1,abs(fract(x*.9)-.5))*step(.72,h(vec2(floor(x*.9),floor(z/7.))));}
    if(uNight>.4){float n=smoothstep(.4,1.,uNight),side=x<0.?-1.:1.,lz=(84.-z)/13.7,dz=(fract(lz+.5)-.5)*13.7,dx=ax-8.2;
      /* pools under the street lamps, and shop lights drawn long on the wet road */
      c+=n*vec3(1.,.62,.30)*.42*smoothstep(1.,.0,length(vec2(dx/5.,dz/5.5)));
      float sx=floor(x*1.3),st=h(vec2(sx,floor(z/9.+h(vec2(sx,1.))*4.))),wob=.6+.4*sin(z*2.3+uTime*3.+sx);
      c+=n*max(uRain,uWet)*step(ax,10.)*step(.66,st)*wob*mix(vec3(.75,.10,.12),vec3(.75,.45,.16),step(.86,st))*.42*smoothstep(.5,.15,abs(fract(x*1.3)-.5));}
    gl_FragColor=vec4(mix(fogged(c),mix(uFog,vec3(1.,.96,.92),.45),uMist*smoothstep(12.,90.,vD)*(1.-uNight*.6)),1.);}`,
  });
}
