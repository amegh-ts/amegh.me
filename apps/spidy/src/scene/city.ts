/* Big-city avenue: a grid of lots along z, tall on both sides, with room cut out for flights and cameras */
import * as THREE from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {rnd,toon,flat,mesh,ink,inkMat,canvasTex} from './toon';
import {U} from './world';
const FOG=`uniform vec3 uFog;uniform float uFogD;varying float vD;vec3 fogged(vec3 c){return mix(c,uFog,1.-exp(-uFogD*uFogD*vD*vD));}`;
const HASH=`float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`;
export const AVE=14,BLOCK=82,LOT=14,Z0=90,NB=13,GY=.5,INLET=[-320,-238],SHORE_X=-62;
const BANDS=[[14,30],[30,46],[60,76],[76,92],[106,122],[122,138]];

/* every lot as {x,z,w,d,cap,front} */
export function plan(ST,legs,mobile){
  const S:any[]=[],rad=d=>d*Math.PI/180;
  for(const l of legs)for(let i=0;i<=120;i++){const p=new THREE.Vector3();if(l.at(l.T*i/120,p).near<.02)S.push(p)}
  const lots:any[]=[];
  for(let k=0;k<NB;k++)for(let j=0;j<5;j++)for(const side of [-1,1])for(let b=0;b<(side<0?2:mobile?4:6);b++){
    const z=Z0-k*BLOCK-LOT/2-j*LOT,[x0,x1]=BANDS[b],x=side*(x0+x1)/2,w=x1-x0;
    if(side<0&&z<INLET[1]&&z>INLET[0])continue;
    let cap=999,own=-1;
    ST.forEach((s,i)=>{const [sx,sy,sz]=s.p;
      if(s.ground&&i!==3&&Math.abs(sx-x)<w/2&&Math.abs(sz-z)<LOT/2){own=i;return}
      const ux=Math.sin(rad(s.az)),uz=Math.cos(rad(s.az));
      for(const cx of [-w/2,0,w/2])for(const cz of [-7,0,7]){const dx=x+cx-sx,dz=z+cz-sz,t=dx*ux+dz*uz,off=Math.abs(dx*uz-dz*ux);
        if(t>-5&&t<30&&off<9)cap=Math.min(cap,sy-4.5);
        else if(t<=-5&&t>-34&&off<5-t*.34)cap=Math.min(cap,sy-2.5-(i===7?2:0));}
    });
    for(const p of S)if(Math.abs(p.x-x)<w/2+5&&p.z>z-LOT/2-7&&p.z<z+LOT/2+7)cap=Math.min(cap,p.y-6.5);
    lots.push({x,z,w,d:LOT,cap:Math.max(3,cap),front:b===0,side,own,b});
  }
  return lots;
}

function wallMat(){return new THREE.ShaderMaterial({uniforms:U,
  vertexShader:`attribute vec3 aInfo;varying vec2 vUv,vSz;varying float vD,vTop,vShade,vY;varying vec3 vI,vP;varying float vN;
  void main(){vec3 sc=vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[2].z);vec3 q=position*sc;
    vTop=step(.5,normal.y);bool sx=abs(normal.x)>.5;
    vUv=vTop>.5?q.xz+sc.xz*.5:vec2(sx?q.z+sc.z*.5:q.x+sc.x*.5,q.y);vSz=vTop>.5?sc.xz:vec2(sx?sc.z:sc.x,sc.y);
    vI=aInfo;vShade=vTop>.5?1.:sx?(normal.x>0.?1.08:.66):.86;
    vec4 w=instanceMatrix*vec4(position,1.);vY=w.y;vP=w.xyz;vN=normal.x;vec4 mv=viewMatrix*w;vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform float uPower,uNight;uniform vec3 uDark,uLit;varying vec2 vUv,vSz;varying float vTop,vShade,vY;varying vec3 vI,vP;varying float vN;${FOG}${HASH}
  float box(vec2 f,vec2 a,vec2 b,vec2 e){vec2 s=smoothstep(a-e,a+e,f)*(1.-smoothstep(b-e,b+e,f));return s.x*s.y;}
  void main(){float seed=vI.x,type=vI.y,ground=vI.z;float k=h(vec2(floor(seed*61.),3.));
    vec3 base,trim;vec2 cell;vec2 lo,hi;
    if(type<.5){base=k<.35?vec3(.62,.27,.21):k<.6?vec3(.50,.25,.23):k<.8?vec3(.70,.40,.27):vec3(.45,.31,.31);trim=vec3(.88,.78,.64);cell=vec2(2.,3.1);lo=vec2(.26,.2);hi=vec2(.74,.78);}
    else if(type<1.5){base=k<.5?vec3(.80,.71,.57):vec3(.70,.65,.60);trim=vec3(.93,.87,.74);cell=vec2(1.75,3.3);lo=vec2(.27,.1);hi=vec2(.73,.86);}
    else if(type<2.5){base=k<.5?vec3(.20,.36,.50):vec3(.17,.40,.45);trim=vec3(.62,.78,.86);cell=vec2(1.55,3.);lo=vec2(.06,.05);hi=vec2(.94,.95);}
    else{base=k<.5?vec3(.36,.37,.46):vec3(.55,.50,.52);trim=vec3(.75,.74,.78);cell=vec2(5.,3.2);lo=vec2(.03,.32);hi=vec2(.97,.82);}
    float n=max(1.,floor(vSz.x/cell.x));cell.x=vSz.x/n;
    vec2 g=vUv/cell,id=floor(g),f=fract(g),e=fwidth(g)*.7+.001;float far=smoothstep(.35,.9,max(e.x,e.y));
    vec3 c,lamp=vec3(0.);float on=0.;
    if(vTop>.5){c=mix(vec3(.42,.40,.44),vec3(.52,.46,.42),k);float b=min(min(vUv.x,vSz.x-vUv.x),min(vUv.y,vSz.y-vUv.y));c=mix(trim*.9,c,step(.55,b));c*=1.-.35*step(.55,b)*step(b,.75);}
    else{
      float w=box(f,lo,hi,e)*step(vUv.y,floor((vSz.y-1.4)/cell.y)*cell.y);
      float r=h(id+floor(seed*97.));float lit=step(.80-uPower*.3-uNight*.27,r);
      float sky=clamp(vUv.y/max(vSz.y,1.),0.,1.);
      vec3 pane=mix(vec3(.12,.18,.30),vec3(.36,.58,.78),sky*.65+.12*step(.5,fract((vUv.x+vUv.y)*.055+seed*3.)));
      if(type>1.5&&type<2.5)pane=mix(pane,vec3(.60,.82,.93),.35*sky+.16*step(.62,fract((vUv.x*.7+vUv.y)*.035+seed)));
      pane=mix(pane,mix(vec3(1.,.80,.42),vec3(1.,.93,.70),r),lit*.9);
      lamp=mix(vec3(1.,.66,.26),vec3(1.,.90,.62),fract(r*7.));if(fract(r*23.)<.16)lamp=vec3(1.,.24,.24);lamp*=.72+.28*smoothstep(lo.y,hi.y,f.y);
      vec3 wall=base;
      if(type<.5)wall*=1.-.10*step(.5,fract(vUv.y*2.2))*(1.-smoothstep(.1,.5,fwidth(vUv.y)*2.2));
      if(type>.5&&type<1.5)wall=mix(wall,trim,step(f.x,.13)+step(.87,f.x));
      float sill=box(f,vec2(lo.x-.06,lo.y-.07),vec2(hi.x+.06,lo.y),e);if(type<1.5)wall=mix(wall,trim,sill);
      float area=(hi.x-lo.x)*(hi.y-lo.y);
      c=mix(mix(wall,pane,w),mix(wall,pane,area*.8),far);
      on=mix(w*lit,area*.8*(.2+uPower*.3+uNight*.27),far);
      float cor=vSz.y-vUv.y;on*=step(1.35,cor);c=mix(c,trim,step(cor,1.));c*=1.-.45*step(1.,cor)*step(cor,1.35);
      if(ground>.5&&vUv.y<4.4){float sw=vSz.x/max(1.,floor(vSz.x/4.7)),si=floor(vUv.x/sw),sf=fract(vUv.x/sw),sh=h(vec2(si,floor(seed*41.)));
        vec3 aw=sh<.25?vec3(.80,.20,.16):sh<.5?vec3(.14,.42,.38):sh<.75?vec3(.93,.64,.16):vec3(.22,.24,.44);
        c=mix(base*.6,mix(vec3(1.,.84,.52),vec3(.20,.30,.40),step(.55,sh)),step(.07,sf)*step(sf,.93)*step(.5,vUv.y)*step(vUv.y,2.9));
        c=mix(c,mix(aw,vec3(.96,.92,.84),step(.5,fract(vUv.x*1.1))*step(.5,fract(sh*7.))),step(2.9,vUv.y)*step(vUv.y,3.8));
        on=step(.07,sf)*step(sf,.93)*step(.5,vUv.y)*step(vUv.y,2.9);lamp=mix(vec3(1.,.74,.38),vec3(1.,.28,.26),step(.7,sh));}
    }
    c*=vShade;c*=mix(vec3(.56,.55,.74),vec3(1.),smoothstep(-6.,34.,vY));
    /* sunlight rakes across the avenue; the opposite skyline throws a stepped shadow */
    {float zz=vP.z+vP.y*.45,hh=mix(16.,50.,h(vec2(floor(zz/14.),7.)));float lit=smoothstep(-.3,.3,vP.y-hh);
     float sunny=vN>.5?lit:0.;c*=mix(vec3(1.),vec3(1.13,1.06,.98),sunny);if(vN>.5)c*=mix(vec3(.74,.76,.94),vec3(1.),lit);}
    c*=mix(uDark,uLit,smoothstep(.62,1.08,vShade));
    /* lit windows keep their own colour after dark, and roof edges catch the red glow of the sky */
    c=mix(c,lamp,clamp(on,0.,1.)*smoothstep(.1,.8,uNight)*.95);
    float b=min(vUv.x,vSz.x-vUv.x);b=min(b,vSz.y-vUv.y);float lw=max(.05,vD*.0011);
    c=mix(vec3(.05,.04,.10),c,smoothstep(lw*.6,lw*1.4,b));
    gl_FragColor=vec4(fogged(c),1.);}`})}

function groundMat(){return new THREE.ShaderMaterial({uniforms:U,
  vertexShader:`varying vec3 vW;varying float vD,vN;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;vN=normal.y;vec4 mv=viewMatrix*w;vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform float uNight,uRain,uTime;uniform vec3 uStreet;varying vec3 vW;varying float vN;${FOG}${HASH}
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
    c*=mix(vec3(.74,.74,.88),vec3(1.),smoothstep(12.,45.,ax));c*=uStreet;
    if(uNight>.4){float n=smoothstep(.4,1.,uNight),side=x<0.?-1.:1.,lz=(84.-z)/13.7,dz=(fract(lz+.5)-.5)*13.7,dx=ax-8.2;
      /* pools under the street lamps, and shop lights drawn long on the wet road */
      c+=n*vec3(1.,.62,.30)*.42*smoothstep(1.,.0,length(vec2(dx/5.,dz/5.5)));
      float sx=floor(x*1.3),st=h(vec2(sx,floor(z/9.+h(vec2(sx,1.))*4.))),wob=.6+.4*sin(z*2.3+uTime*3.+sx);
      c+=n*uRain*step(ax,10.)*step(.66,st)*wob*mix(vec3(.75,.10,.12),vec3(.75,.45,.16),step(.86,st))*.42*smoothstep(.5,.15,abs(fract(x*1.3)-.5));}
    gl_FragColor=vec4(fogged(c),1.);}`})}

const paintGeo=(g,c)=>{g=g.index?g.toNonIndexed():g;const n=g.attributes.position.count,a=new Float32Array(n*3),k=new THREE.Color(c);for(let i=0;i<n;i++)k.toArray(a,i*3);g.setAttribute('color',new THREE.BufferAttribute(a,3));g.deleteAttribute('uv');return g};
const bx=(w,h,d,x,y,z,c)=>paintGeo(new THREE.BoxGeometry(w,h,d).translate(x,y,z),c);
const cy=(a,b,h,x,y,z,c,n=10)=>paintGeo(new THREE.CylinderGeometry(a,b,h,n).translate(x,y,z),c);

export function build(scene,lots,ST,mobile){
  const boxes:any[]=[],tanks:any[]=[],acs:any[]=[],escapes:any[]=[],signs:any[]=[];
  const put=(x,z,w,d,y0,y1,seed,type,g)=>boxes.push([x,z,w,d,y0,y1,seed,type,g]);
  for(const l of lots){
    const seed=rnd(),r=rnd();let H,type;
    if(l.own>=0){H=ST[l.own].p[1]-(l.own===0?5.6:l.own>5?.8:.3);type=0;put(l.x,l.z,l.w,l.d,GY,H,seed,type,1);l.h=H;continue}
    H=l.front?rnd(44,78):l.b<2?rnd(34,84):rnd(30,95);
    if(r>.93&&!l.front)H+=40;
    if(l.z<-690)H=l.front?rnd(20,36):rnd(28,52);
    const capped=H>l.cap;H=Math.min(H,l.cap);l.h=H;
    type=H<30?(rnd()<.75?0:3):[0,1,1,2,2,3][(rnd()*6)|0];
    if(H>40&&!capped&&type!==2){
      const a=GY+(H-GY)*rnd(.5,.62),b=a+(H-a)*.6;
      put(l.x,l.z,l.w,l.d,GY,a,seed,type,1);put(l.x,l.z,l.w*.78,l.d*.78,a,b,seed,type,0);put(l.x,l.z,l.w*.5,l.d*.5,b,H,seed,type,0);
      if(rnd()<.35)tanks.push([l.x+l.w*.31,a,l.z+l.d*.3,.8]);
      l.steps=[a,b];
    }else{
      put(l.x,l.z,l.w,l.d,GY,H,seed,type,1);
      if(rnd()<.6)tanks.push([l.x+rnd(-4,4),H,l.z+rnd(-3.5,3.5),rnd(.85,1.2)]);
      for(let i=0;i<2;i++)acs.push([l.x+rnd(-5.5,5.5),H,l.z+rnd(-5,5),rnd(.8,1.4)]);
    }
    const top=l.steps?l.steps[0]:H;
    if(l.front&&type===0){for(let y=5.6;y<Math.min(top-3,48);y+=3.1)escapes.push([-l.side,l.x-l.side*l.w/2,y,l.z+(seed-.5)*5])}
    else if(l.front&&rnd()<.45&&top>16)signs.push([l,rnd(8,Math.min(top-6,24))]);
  }
  const M=new THREE.Matrix4(),P=new THREE.Vector3(),Q=new THREE.Quaternion(),S=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  const inst=(geo,mat,list,f,edge?:number)=>{const m=new THREE.InstancedMesh(geo,mat,Math.max(1,list.length));m.count=list.length;list.forEach((v,i)=>{f(v);m.setMatrixAt(i,M)});m.frustumCulled=false;scene.add(m);
    if(edge&&!mobile){const o=new THREE.InstancedMesh(geo,inkMat(edge),Math.max(1,list.length));o.count=list.length;o.instanceMatrix=m.instanceMatrix;o.frustumCulled=false;scene.add(o)}return m};
  const geo=new THREE.BoxGeometry(1,1,1);geo.translate(0,.5,0);
  const info=new Float32Array(boxes.length*3);boxes.forEach((b,i)=>info.set([b[6],b[7],b[8]],i*3));geo.setAttribute('aInfo',new THREE.InstancedBufferAttribute(info,3));
  inst(geo,wallMat(),boxes,([x,z,w,d,a,b])=>M.compose(P.set(x,a,z),Q.identity(),S.set(w,b-a,d)));
  const vc=toon(0xffffff,{vertexColors:true});
  const legs:any[]=[];for(const x of [-.9,.9])for(const z of [-.9,.9])legs.push(bx(.16,1.6,.16,x,.8,z,0x3a3140));
  inst(mergeGeometries([...legs,cy(1.35,1.35,2.4,0,2.8,0,0x8a5a3a),cy(1.38,1.38,.1,0,2.2,0,0x3a3140),cy(1.38,1.38,.1,0,3.4,0,0x3a3140),cy(.05,1.6,1,0,4.5,0,0x5b4038)]),vc,tanks,([x,y,z,s])=>M.compose(P.set(x,y,z),Q.identity(),S.setScalar(s)),1);
  inst(mergeGeometries([bx(1.8,1.1,1.4,0,.55,0,0xa9adba),bx(1.2,.12,1,0,1.12,0,0x4a4a58)]),vc,acs,([x,y,z,s])=>M.compose(P.set(x,y,z),Q.identity(),S.setScalar(s)),.8);
  const iron=0x2a2230,esc=[bx(1.1,.1,4.2,.55,0,0,iron),bx(.07,.07,4.2,1.08,.95,0,iron),bx(.07,.07,4.2,1.08,.5,0,iron)];
  for(let i=0;i<=5;i++)esc.push(bx(.06,.95,.06,1.08,.48,-2.1+i*.84,iron));
  const st=new THREE.BoxGeometry(.12,4.1,.5).rotateX(.72).translate(.55,1.5,0);esc.push(paintGeo(st,iron));
  inst(mergeGeometries(esc),vc,escapes,([s,x,y,z])=>M.compose(P.set(x,y,z),Q.setFromAxisAngle(up,s>0?0:Math.PI),S.set(1,1,1)));
  const names=[['NIGHT MARKET','#0f5a55','#fff1d0'],['MONSOON FM','#7a1f3d','#ffd23f'],['HOTEL MALABAR','#23264f','#ffb347'],['CHAI & CODE','#b8431a','#fff1d0'],['UPTOWN RECORDS','#1f1a33','#8dffe0'],['PIZZA','#c4301f','#fff1d0']];
  const texs=names.map(([t,bg,fg])=>canvasTex(128,512,(g,W,H)=>{g.fillStyle=bg;g.fillRect(0,0,W,H);g.strokeStyle=fg;g.lineWidth=7;g.strokeRect(9,9,W-18,H-18);g.fillStyle=fg;g.translate(W/2,H/2);g.rotate(Math.PI/2);g.textAlign='center';g.textBaseline='middle';g.font='78px Bangers, Impact, sans-serif';g.fillText(t,0,6,H-50)}));
  signs.forEach(([l,y],i)=>{const m=ink(mesh(new THREE.BoxGeometry(2,8,.4),flat(0xffffff,{map:texs[i%6]}),l.x-l.side*(l.w/2+1.15),y+4,l.z+3,scene),1.2);m.name='sign'});

  /* ground: avenue side, and the river side with a notch for the harbour */
  const gm=groundMat(),slab=(x0,x1,z0,z1)=>mesh(new THREE.BoxGeometry(x1-x0,4,z1-z0),gm,(x0+x1)/2,GY-2,(z0+z1)/2,scene);
  slab(-AVE,300,-1000,140);slab(SHORE_X,-AVE,INLET[1],140);slab(SHORE_X,-AVE,-1000,INLET[0]);
  /* lamps and street trees */
  const lamps:any[]=[],trees:any[]=[];
  for(let z=84;z>-960;z-=13.7)for(const s of [-1,1]){if((((Z0-z)%BLOCK)+BLOCK)%BLOCK>69)continue;if(s<0&&z<INLET[1]&&z>INLET[0])continue;(((z*7)|0)%2?lamps:trees).push([s,z])}
  inst(mergeGeometries([cy(.09,.14,6.4,0,3.2,0,0x2b3a3a,6),bx(2.4,.1,.12,1.1,6.3,0,0x2b3a3a),bx(.8,.14,.34,2.1,6.2,0,0xffe7a8)]),vc,lamps,([s,z])=>M.compose(P.set(s*10.4,GY,z),Q.setFromAxisAngle(up,s>0?Math.PI:0),S.set(1,1,1)));
  const crown=(r,x,y,z,c)=>paintGeo(new THREE.IcosahedronGeometry(r,1).translate(x,y,z),c);
  inst(mergeGeometries([cy(.13,.18,2.4,0,1.2,0,0x5a4238,6),crown(1.2,0,3.2,0,0x3f8f52),crown(.85,.6,2.7,.3,0x347a48),crown(.8,-.5,2.8,-.3,0x55a75c)]),vc,trees,([s,z])=>M.compose(P.set(s*11.6,GY,z),Q.setFromAxisAngle(up,z),S.setScalar(1)),1);
  /* traffic */
  const car=c=>mergeGeometries([bx(1.75,.62,4.1,0,.62,0,c),bx(1.5,.55,2,0,1.18,-.15,0x26304a),bx(1.45,.08,1.7,0,1.48,-.15,c),bx(.5,.18,.25,0,1.6,-.1,0xfff1d0),
    bx(1.5,.14,.06,0,.68,2.06,0xfff3c4),bx(1.5,.14,.06,0,.68,-2.06,0xd8301e),...[-1,1].flatMap(x=>[-1.3,1.3].map(z=>paintGeo(new THREE.CylinderGeometry(.36,.36,.2,10).rotateZ(Math.PI/2).translate(x*.82,.36,z),0x17141f)))]);
  const fleets=[[0xffc21c,mobile?26:52],[0x8f98ab,mobile?8:18],[0xb23a2c,mobile?6:14]].map(([c,n])=>{const cars=Array.from({length:n},()=>({lane:(rnd()*4)|0,z:rnd(-900,100),v:rnd(6,9)}));return {cars,m:inst(car(c),vc,cars,()=>M.identity(),.9)}});
  /* after dark: light thrown ahead and red light behind */
  const beamTex=canvasTex(64,256,(g,W,H)=>{const cone=(y0,y1,c)=>{const r=g.createLinearGradient(0,y0,0,y1);r.addColorStop(0,c);r.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=r;g.beginPath();g.moveTo(W*.3,y0);g.lineTo(W*.7,y0);g.lineTo(W,y1);g.lineTo(0,y1);g.fill()};cone(150,0,'rgb(255,226,170)');cone(218,256,'rgb(255,40,36)')});
  const beams=new THREE.MeshBasicMaterial({map:beamTex,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,opacity:0,polygonOffset:true,polygonOffsetFactor:-2});
  const beamGeo=new THREE.PlaneGeometry(3,14).rotateX(-Math.PI/2).rotateY(Math.PI).translate(0,.06,3);
  const glare=fleets.map(({cars,m})=>{const o=new THREE.InstancedMesh(beamGeo,beams,cars.length);o.instanceMatrix=m.instanceMatrix;o.frustumCulled=false;o.renderOrder=1;scene.add(o);return o});
  const LX=[-7,-2.8,2.8,7];
  const traffic=t=>{const dark=U.uNight.value;beams.opacity=Math.max(0,dark-.35)*.8;glare.forEach(o=>o.visible=dark>.36);fleets.forEach(({cars,m})=>{cars.forEach((c,i)=>{const d=c.lane<2?1:-1,sp=6.2+c.lane*.7,z=((c.z+d*sp*t+900)%1000+1000)%1000-900;M.compose(P.set(LX[c.lane],GY,z),Q.setFromAxisAngle(up,d>0?0:Math.PI),S.set(1,1,1));m.setMatrixAt(i,M)});m.instanceMatrix.needsUpdate=true})};
  traffic(0);

  bridge(scene);
  return {traffic,boxes};
}

/* long suspension bridge over the river, seen from the pier */
function bridge(scene){
  const g=new THREE.Group();g.position.set(0,0,-372);scene.add(g);
  const stone=toon(0xa8674a),steel=toon(0x5a5f7c),b=(w,h,d,x,y,z,m)=>ink(mesh(new THREE.BoxGeometry(w,h,d),m,x,y,z,g),1);
  b(260,1.1,8,-190,13,0,steel);b(260,.25,.25,-190,14.6,4,steel);b(260,.25,.25,-190,14.6,-4,steel);
  const T=[-112,-232];
  for(const x of T){for(const z of [-4.6,0,4.6])b(4,40,1.9,x,19,z,stone);b(4.6,3,12.4,x,39.5,0,stone);b(4.4,2,12,x,26,0,stone);b(6,8,14,x,1,0,stone)}
  const cable=x=>x>T[0]?15+25*((x+62)/(T[0]+62)):x<T[1]?15+25*Math.max(0,1-(T[1]-x)/60):16+24*((x+172)/60)**2;
  const pts:any[]=[];
  for(const z of [-4.2,4.2])for(let x=-62;x>-292;x-=4){const a=new THREE.Vector3(x,cable(x),z),c=new THREE.Vector3(x-4,cable(x-4),z);
    const m=mesh(new THREE.CylinderGeometry(.22,.22,a.distanceTo(c),5),steel,0,0,0,g);m.position.copy(a).add(c).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),c.sub(a).normalize());pts.push(x,cable(x),z,x,13.5,z)}
  const lg=new THREE.BufferGeometry();lg.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));g.add(new THREE.LineSegments(lg,new THREE.LineBasicMaterial({color:0x3c4058})));
}

/* roof dressing for a stop */
export function roof(scene,l,y,ledge,color=0x8d7f86){
  const g=new THREE.Group();g.position.set(l.x,y,l.z);scene.add(g);const b=(w,h,d,x,yy,z,c)=>ink(mesh(new THREE.BoxGeometry(w,h,d),toon(c),x,yy,z,g),1.2);
  b(l.w+.5,.3,l.d+.5,0,-.15,0,color);
  for(const s of [-1,1]){b(.4,.5,l.d+.5,s*(l.w/2+.05),.25,0,0xd9c6a4);b(l.w+.5,.5,.4,0,.25,s*(l.d/2+.05),0xd9c6a4)}
  if(ledge){b(2.6,.5,2.6,ledge[0]-l.x,.25,ledge[2]-l.z,0xd9c6a4);b(2.9,.3,2.9,ledge[0]-l.x,-.15,ledge[2]-l.z,0xb9a27e)}
  const c=(r,h,x,z,k)=>ink(mesh(new THREE.CylinderGeometry(r,r,h,12),toon(k),x,h/2,z,g),1.1),s=l.side;
  /* back corners stay clear of the hero and the camera */
  b(3,2.6,2.6,s*5.6,1.3,-4.8,0x9c5f45);b(1.1,1.9,.1,s*5.6,.95,-3.46,0x2f5f63);b(3.3,.2,2.9,s*5.6,2.7,-4.8,0xd9c6a4);
  for(const [x,z] of [[1.6,-5.6],[2.7,-5.6]]){c(.2,1.3,s*x,z,0xa9adba);c(.32,.22,s*x,z,0x4a4a58).position.y=1.4}
  b(1.7,1,1.4,s*6,.5,4.6,0xa9adba);b(1.2,.1,1,s*6,1.05,4.6,0x4a4a58);
  for(const z of [-2.3,2.3])mesh(new THREE.BoxGeometry(l.w-.6,.02,.08),flat(0x655b66),0,.012,z,g);
  for(const x of [-4,0,4])mesh(new THREE.BoxGeometry(.08,.02,l.d-.6),flat(0x655b66),x,.012,0,g);
  return g;
}

/* a flagpole off a facade, or a dock crane where there is no wall, so every thread has an anchor */
export function anchorArm(scene,leg,n,lots,craneFallback){
  const a=leg.anchors[n],s=Math.sign(leg.left.x*leg.sides[n])||1;
  const l=lots.find(l=>l.front&&l.side===s&&Math.abs(l.z-a.z)<=LOT/2);
  if(!l||Math.min(l.h,l.steps?l.steps[0]:999)<a.y+1)return craneFallback();
  const g=new THREE.Group();scene.add(g);const X=s*AVE,len=Math.abs(X-a.x)+.4;
  const p=ink(mesh(new THREE.CylinderGeometry(.13,.2,len,8),toon(0xe2b04a),(X+a.x)/2,a.y+.1,a.z,g),1);p.rotation.z=s*Math.PI/2;
  ink(mesh(new THREE.SphereGeometry(.32,12,8),toon(0xffcf5a),a.x,a.y+.1,a.z,g),1);
  ink(mesh(new THREE.BoxGeometry(.5,1.6,1.6),toon(0x4a4050),X-s*.2,a.y,a.z,g),1);
  const w=Math.min(3.2,len*.45),f=ink(mesh(new THREE.BoxGeometry(w,4.6,.07),toon(n?0x1f6f6a:0xc8452a),X-s*(w/2+1),a.y-2.5,a.z,g),1);f.name='flag';
  return g;
}
