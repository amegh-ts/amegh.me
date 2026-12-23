import * as THREE from 'three';
import {inkK,rnd} from './toon';
import {makeRunner,makeLine,lens as zoomed} from './runner';
import {POSES,mix,mirror} from './poses';
import {drift,footing,glances,springs,track as timeline} from './motion';
import {makeLeg,HIP,LEAN,RUN} from './swing';
import {makeTingle,makeWords} from './comic';
import * as W from './world';
import {setLight} from './day';
import {makeRain,makeSignal} from './weather';
import * as S from './sets';
import * as C from './city';
import * as A_ from './sound';
import {makePlay} from './play';
import {reduced,store} from '../store';
import {loadKit,type Kit} from './suit';
import {makeBangle} from './bangle';
import {HOUSE,house,houseBox} from './house';
import type {Scroll} from '../scroll';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),rad=d=>d*Math.PI/180;
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),ss=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t)};
const SC=1.7, TALL=3.4;
const ST=[
  {p:[-18,26,1],    az:-24,el:5, pose:'perch', yaw:30, side:1, frac:.6,ground:1,mfrac:.36,cy:1.25,ext:[1.8,1.8]},
  {p:[0,31,-94],    az:-14,el:3, pose:'sit',yaw:24, side:-1,frac:.46,ground:1,mfrac:.3,cy:1.05,span:4.7,up:.45,ext:[2.2,3.2]},
  {p:[3,30,-188],   az:20, el:4, pose:'hangReach',yaw:-62,side:1,frac:.46,mfrac:.31,mx:.3,span:4.4,ext:[4.5,1.3]},
  {p:[-27,2.4,-280],az:74, el:9, pose:'lookout', yaw:24,side:-1,frac:.46,ground:1,mfrac:.3,mx:-.2,cy:1.3,ext:[2.7,2.8]},
  {p:[21.5,24,-383],az:22, el:7, pose:'haul',yaw:-50,side:1, frac:.39,ground:1,mfrac:.3,cy:1.35,mx:.42,wide:5.6,ext:[6,1.9],span:4.4,up:-.5},
  {p:[0,33,-478],   az:12, el:3, pose:'bat',yaw:14,side:-1,frac:.44,mfrac:.28,span:5.3,ext:[3.5,3.5]},
  {p:[14.6,26.5,-573],az:-13,el:5, pose:'ledge', yaw:-26,side:1, frac:.52,ground:1,mfrac:.3},
  {p:[-14.6,30.5,-669],az:15,el:5, pose:'perch',yaw:38, side:-1,frac:.4,ground:1,mfrac:.26,cy:1.25},
];

const centers=ST.map(s=>V(s.p[0],s.p[1]+(s.cy??TALL*.5),s.p[2]));
/* stations where he hangs from a single thread instead of standing */
const HANG={2:1,5:1};
/* the stop where he hangs head down, and the flight with a run along a facade */
const BAT=5,WALL=1;
const legs=ST.slice(0,-1).map((a,i)=>makeLeg(a.p,ST[i+1].p,i,i===WALL?{x:-C.AVE,y:30.5,side:1}:undefined));

const POST=`uniform sampler2D tD,tOld;uniform vec2 uRes;uniform float uWipe,uPull,uSide,uSplit,uR,uSpeed,uTime;uniform vec2 uFocus;varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float seg(vec2 p,vec2 a,vec2 b){vec2 q=p-a,e=b-a;return length(q-e*clamp(dot(q,e)/dot(e,e),0.,1.));}
float oval(vec2 p,vec2 r){float k=length(p/r);return (k-1.)*min(r.x,r.y);}
/* his spider, head up. e: softness of the edges, run: how much the legs work */
vec3 spider(vec3 c,vec2 q,float e,float run){
  float sx=q.x<0.?-1.:1.,step_=uTime*(13.+9.*run),leg=9.;vec2 m=vec2(abs(q.x),q.y);
  for(int i=0;i<4;i++){float k=float(i),w=sin(step_+k*2.1+sx*1.6)*(.05+.07*run),y=.20-k*.10;
    vec2 A=vec2(.12,y*.8),B=vec2(.46+.05*sin(k*2.),y*2.3+.10+w),C=vec2(.66-.10*abs(k-1.5),y*3.9-.10+w*2.);leg=min(leg,min(seg(m,A,B)-.034,seg(m,B,C)-.024));}
  float body=min(oval(q-vec2(0.,-.16),vec2(.21,.29)),oval(q-vec2(0.,.17),vec2(.155,.15))),all=min(body,leg);
  c=mix(c,vec3(.05,.03,.06),smoothstep(e,-e,all-.045));c=mix(c,vec3(1.,.97,.93),smoothstep(e,-e,leg));c=mix(c,vec3(.86,.10,.17),smoothstep(e,-e,body));
  c=mix(c,vec3(1.),smoothstep(e,-e,oval(m-vec2(.068,.20),vec2(.052,.04))));return mix(c,vec3(.05,.03,.06),smoothstep(e,-e,abs(oval(q-vec2(0.,-.16),vec2(.10,.15)))-.018));}
/* first view of the page: a closed web that tears open from the middle while the spider climbs out on his thread */
vec3 web(vec3 c){float big=max(uRes.x,uRes.y),px=1./big;vec2 p=(vUv-.5)*uRes/big;
  float r=length(p)+1e-4,u=1.-uWipe,a=(atan(p.y,p.x)+.13)/6.28318*13.;a+=sin(a*2.9)*.13;
  float f=fract(a),sag=4.*f*(1.-f),rr=r*(1.+.17*sag),v=log(rr/.035)*2.7,g=fract(v),cell=h(vec2(mod(floor(a),13.),floor(v)));
  float shut=clamp(r*2.+1.15-u*2.9-cell*.35*step(.001,u),0.,1.);
  float spoke=r*sin(min(f,1.-f)*.4833),ring=min(g,1.-g)/2.7*rr,d=min(spoke,ring),room=min(r*.2417,rr*.186);
  vec3 dark=mix(vec3(.56,.04,.11),vec3(.055,.03,.06),smoothstep(.0,.42,r+cell*.07));
  float grow=smoothstep(.12,1.,shut);c=mix(c,dark,smoothstep(px,-px,d-room*grow*1.12)*step(.001,grow));
  float line=(1.3+1.5*min(1.,r*3.))*px*max(1.,big/1500.);
  c=mix(c,vec3(1.,.97,.93),smoothstep(line+px,line-px,d)*smoothstep(0.,.1,shut));
  vec2 q=p-vec2(0.,u*u*1.5);c=mix(c,vec3(1.,.97,.93),smoothstep(line*1.3+px,line*1.3-px,q.y>0.?abs(q.x):1.));
  float size=min(.155,.30*min(uRes.x,uRes.y)/big);return spider(c,q/size,px/size,0.);}
/* long jumps: he webs the edge of the old picture and runs off with it like a sheet, the new place lies underneath.
   x runs from the side he leaves by (0) to the side he comes from (1), everything is measured in screen widths */
float hem(float n,float e,float s){float w=sin(3.14159*(n-.2)/.3),o=(n-.5)*2.;return e+smoothstep(0.,.12,s)*(.022*w*w+.085*o*o)+.006*sin(n*23.+uTime*9.)*s;}
vec3 pull(vec3 c){float px=1./uRes.x,tall=uRes.y/uRes.x,x=uSide>0.?vUv.x:1.-vUv.x,size=mix(.115,.25,clamp((tall-.6)/1.2,0.,1.)),t=uPull;
  /* he runs in, digs in for one short tug, then goes for good */
  float in_=smoothstep(0.,.2,t),go=clamp((t-.34)/.66,0.,1.),s=.045*smoothstep(.2,.27,t)-.012*smoothstep(.27,.34,t)+.967*pow(go,1.75);
  float e=1.03-s*1.42+.007*sin(t*62.)*go,E=hem(vUv.y,e,s),lead=size*1.55;
  vec2 at=vec2(mix(1.+size*1.2,1.-lead,in_)-(1.03-e),.5*tall);
  if(x<E){
    /* the sheet bunches up: narrower, with folds that deepen toward the pulled edge */
    float k=clamp(x/max(E,.001),0.,1.),fold=sin(k*34.+sin(vUv.y*7.)*1.6-s*9.)*smoothstep(.05,.5,s)*k,X=clamp(k+fold*.012,0.,1.);
    vec3 old=texture2D(tOld,vec2(uSide>0.?X:1.-X,vUv.y)).rgb;old*=1.+fold*.24-.12*s*k;
    float rim=E-x,w=.0055+.004*tall;old=mix(old,vec3(1.,.96,.88),step(rim,w*1.7)*step(.001,s));old=mix(old,vec3(.05,.03,.06),max(step(rim,w*.45),step(abs(rim-w*1.7),w*.22))*step(.001,s));c=old;
  }else c*=1.-.55*exp(-(x-E)*15.)*smoothstep(0.,.08,s);
  vec2 P=vec2(x,vUv.y*tall);float shot=smoothstep(.12,.2,t),line=2.1*px*max(1.,uRes.x/1500.)*mix(1.,1.15,clamp(tall-.6,0.,1.));
  for(int i=0;i<3;i++){float n=.2+.3*float(i);vec2 to=vec2(hem(n,e,s)-.004,n*tall),from=at+vec2(size*.3,0.);float d=seg(P,from,mix(from,to,shot));
    if(shot>0.){c=mix(c,vec3(.05,.03,.06),smoothstep(line*2.1+px,line*2.1-px,d));c=mix(c,vec3(1.,.97,.93),smoothstep(line+px,line-px,d));
      c=mix(c,vec3(1.,.97,.93),smoothstep(line*3.4+px,line*3.4-px,length(P-to))*step(.99,shot));}}
  /* head toward the way he runs, leaning into it */
  vec2 q=(P-at-vec2(0.,.05*size*sin(t*62.)))/size;q=vec2(uSide>0.?q.y:-q.y,-q.x);return spider(c,q,px/size,1.);}
void main(){vec3 c=texture2D(tD,vUv).rgb;
  /* badly aligned print: red and blue slip apart */
  if(uSplit>.05){vec2 o=vec2(uSplit,-uSplit*.45)*uR/uRes;c.r=texture2D(tD,vUv+o).r;c.b=texture2D(tD,vUv-o).b;}
  vec2 px=gl_FragCoord.xy/uR;
  vec3 gl=vec3(0.);for(int i=0;i<12;i++){float a=float(i)*2.4,r=3.+float(i)*1.5;gl+=max(texture2D(tD,vUv+vec2(cos(a),sin(a))*r*uR/uRes).rgb-.80,0.);}
  c+=gl*vec3(1.,.9,.78)*.09;
  float l=dot(c,vec3(.3,.56,.14));
  /* halftone screen in the shadows */
  vec2 q=mat2(.707,-.707,.707,.707)*px/5.2;float dist=length(fract(q)-.5);
  float sh=smoothstep(.36,.1,l);float dt=1.-smoothstep(sh*.46-.09,sh*.46+.09,dist);
  c=mix(c,c*.7,dt*step(.01,sh)*.55);c=mix(vec3(dot(c,vec3(.3,.56,.14))),c,1.12);
  float hi=smoothstep(.3,.45,l)*smoothstep(.7,.5,l);c+=(1.-smoothstep(.12,.22,length(fract(q*.999+.5)-.5)))*hi*.035;
  if(uSpeed>.01){vec2 d=(vUv-uFocus)*vec2(uRes.x/uRes.y,1.);float a=atan(d.y,d.x),r=length(d);
    float id=floor(a*46.),n=h(vec2(id,floor(uTime*14.)));float line=step(.8,n)*smoothstep(.5,.1,abs(fract(a*46.)-.5));
    float m=line*smoothstep(.34+n*.2,.85,r)*uSpeed;c=mix(c,h(vec2(id,3.))<.5?vec3(1.,.95,.85):vec3(.05,.04,.1),m*.85);}
  c+=(h(px+fract(uTime)*7.)-.5)*.018;
  vec2 v=vUv-.5;c*=1.-dot(v,v)*.28;
  if(uPull>0.)c=pull(c);
  if(uWipe>0.)c=web(c);
  gl_FragColor=vec4(c,1.);}`;

function init(canvas:HTMLCanvasElement,{station,wanted}:Scroll,kit:Kit){
  const life=new AbortController(),{signal}=life;
  const mobile=matchMedia('(max-width:820px),(pointer:coarse)').matches;
  
  THREE.ColorManagement.enabled=false;
  const renderer=new THREE.WebGLRenderer({canvas,antialias:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
  const sharp=Math.min(devicePixelRatio||1,mobile?1.25:1.75);let ratio=sharp;
  const scene=new THREE.Scene();const fog=scene.fog=new THREE.FogExp2(0x6fa3e8,.0046);
  const camera=new THREE.PerspectiveCamera(40,1,.3,1500);
  const hemi=new THREE.HemisphereLight(0xd8e8ff,0x354375,1.8);scene.add(hemi);
  const key=new THREE.DirectionalLight(0xfff4df,2.1);scene.add(key,key.target);
  /* his shadow falls on whatever he stands on */
  renderer.shadowMap.enabled=key.castShadow=true;renderer.shadowMap.type=THREE.PCFShadowMap;
  {const m=key.shadow,c=m.camera;m.mapSize.setScalar(mobile?768:1536);c.left=c.bottom=-6;c.right=c.top=6;c.near=1;c.far=46;m.bias=-.0012;m.normalBias=.035;c.updateProjectionMatrix()}

  W.makeSky(scene);W.makeSea(scene,mobile);
  const lots=C.plan(ST,legs,mobile),city=C.build(scene,lots,ST,mobile);
  const roofs=lots.filter(l=>l.own>0).map(l=>C.roof(scene,l,ST[l.own].p[1]-(l.own>5?.5:0),l.own>5?ST[l.own].p:null));
  const groups=ST.map((s,i)=>{const g=new THREE.Group();g.position.fromArray(s.p);g.rotation.y=rad(s.az);scene.add(g);return g});
  S.waterTower(groups[0],ST[0].p[1]);
  const orbs=S.orbs(groups[5]),fx=[null,S.beam(groups[1],rad(ST[1].yaw)),S.ledger(groups[2]),S.travel(groups[3],ST[3].p[1]),null,orbs.update,null,null];
  S.dock(groups[3],ST[3].p[1]);
  fx[4]=S.board(groups[4]);
  if(HOUSE)fx[7]=house(groups[7]);
  const shaded=(o:THREE.Object3D,cast:boolean)=>o.traverse(m=>{const k=m as THREE.Mesh,toony=(k.material as THREE.Material)?.type==='MeshToonMaterial';if(k.isMesh&&toony){k.receiveShadow=true;k.castShadow=cast&&!k.userData.airy}});
  groups.forEach(g=>shaded(g,true));roofs.forEach(g=>shaded(g,true));

  const hero=makeRunner(kit);hero.root.scale.setScalar(SC);scene.add(hero.root);const bangles={L:makeBangle(scene,SC),R:makeBangle(scene,SC)},tail=makeLine(scene),string=[makeLine(scene,0xffffff),makeLine(scene,0xffffff)];for(const k of ['L','R'] as const)shaded(bangles[k].root,true);shaded(hero.root,true);
  const lines:(ReturnType<typeof makeLine>&{use?:any})[]=[makeLine(scene),makeLine(scene)],dust=S.makeDust(scene),words=makeWords(scene),tingle=makeTingle(scene),shade=S.makeShade(scene),rain=makeRain(scene,mobile),beacon=makeSignal(scene,ST[6].p);
  const cranes=legs.map(l=>[0,1].map(n=>C.anchorArm(scene,l,n,lots,()=>S.crane(scene,l,n))));

  /* things close to him that also stop a web: his own perch, the ledger and the task board */
  const near_=[[-18,1,2.7,2.7,22,26],[0,-94,1,1,30.3,31],[-27,-280,4,4,2,2.4]];
  if(HOUSE)near_.push(houseBox(ST[7].p));
  for(const [i,x0,x1,z,y0,y1] of [[2,-5.8,-2,-4.5,-.4,3.8]])for(let x=x0;x<x1;x+=.45){
    const [px_,py_,pz_]=ST[i].p,a=rad(ST[i].az);near_.push([px_+x*Math.cos(a)+z*Math.sin(a),pz_-x*Math.sin(a)+z*Math.cos(a),.5,.4,py_+y0,py_+y1])}
  for(let s=-S.BOARD.half*S.BOARD.size;s<S.BOARD.half*S.BOARD.size;s+=.4){const [px_,py_,pz_]=ST[4].p,a=rad(ST[4].az),x=S.BOARD.x+s*Math.cos(S.BOARD.turn),z=S.BOARD.z-s*Math.sin(S.BOARD.turn);
    near_.push([px_+x*Math.cos(a)+z*Math.sin(a),pz_-x*Math.sin(a)+z*Math.cos(a),.42,.4,py_,py_+3.6])}
  const play=makePlay(scene,[...city.boxes,...near_]);

  let rt:THREE.WebGLRenderTarget,old:THREE.WebGLRenderTarget,postScene:THREE.Scene,postCam:THREE.Camera,postMat:THREE.ShaderMaterial;
  {
    rt=new THREE.WebGLRenderTarget(4,4,{samples:mobile?2:4});old=new THREE.WebGLRenderTarget(4,4,{depthBuffer:false});
    postMat=new THREE.ShaderMaterial({uniforms:{tD:{value:rt.texture},uRes:{value:new THREE.Vector2()},uR:{value:1},uSpeed:{value:0},uTime:{value:0},uWipe:{value:0},uPull:{value:0},uSide:{value:1},tOld:{value:old.texture},uSplit:{value:0},uFocus:{value:new THREE.Vector2(.5,.5)}},
      vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:POST,depthTest:false,depthWrite:false});
    postScene=new THREE.Scene();postScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2,2),postMat));postCam=new THREE.Camera();
  }

  renderer.info.autoReset=false;
  
  /* long jump: 0 none, else how far the spider has got with the old picture */
  let pull=0;const PULL=1.45;
  let width=0,height=0,narrow=false,fov=40,views:any[]=[];
  function layout(){
    width=canvas.clientWidth;height=canvas.clientHeight;narrow=width<=820;
    const aspect=width/height;fov=narrow?46:40;
    renderer.setPixelRatio(ratio);renderer.setSize(width,height,false);
    rt.setSize(Math.round(width*ratio),Math.round(height*ratio));old.setSize(rt.width,rt.height);pull=0;
    postMat.uniforms.uRes.value.set(width*ratio,height*ratio);postMat.uniforms.uR.value=ratio;
    camera.aspect=aspect;
    const tan=Math.tan(rad(fov/2)),shortish=height<700&&!narrow;
    views=ST.map((s,i)=>{
      /* phones: the scene gets exactly the space left between the menu and this stop's card */
      let frac=s.frac,room=0;
      if(narrow){
        const pin=document.querySelectorAll<HTMLElement>('.pin')[i],top=document.querySelector('nav')!.offsetHeight,panel=pin.querySelector<HTMLElement>('.panel')!;
        const bottom=Math.min(pin.offsetHeight,innerHeight)-panel.offsetHeight-34,free=Math.max(110,bottom-top);
        const seen=Math.max((s.span||3.5)*height/free,TALL/(s.mfrac*1.2),(s.wide||0)*height/width);
        frac=TALL/seen;room=1-(top*2+free)/height+2*(s.up||0)/seen;
      }else frac=s.frac*(aspect<1.3?.8:1);
      /* beside a card: everything he works with has to fit between the card and the edge of the screen */
      let ox=s.side*(i===0?.42:i===4?.63:i===6?.6:.46)*Math.min(1,2/aspect);
      if(!narrow){
        const panel=document.querySelectorAll<HTMLElement>('.pin .panel')[i],[l,r]=s.ext||[1.6,1.6],edge=height<500?16:62;
        const x0=s.side>0?panel.offsetLeft+panel.offsetWidth+26:18,x1=s.side>0?width-edge:panel.offsetLeft-22,room_=Math.max(160,x1-x0);
        frac=Math.min(frac,room_*TALL/(height*(l+r)));
        const unit=height*frac/TALL,x=clamp((ox+1)/2*width,x0+l*unit,Math.max(x0+l*unit,x1-r*unit));ox=x/width*2-1;
      }
      const d=TALL/(frac*2*tan),a=rad(s.az),e=rad(s.el);
      const off=V(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)).multiplyScalar(d);
      return {off,d,ox:narrow?(s.mx||0):ox,oy:narrow?room:(i===7?-.1:-.03)};
    });
  }
  layout();


  const PERIOD=1.75;                          /* playback speed of a flight */
  let time=0,last=performance.now(),px=0,py=0,sx=0,sy=0,slow=0,frames=0,level=0,heavy=0,calm=0,raised=false,snap=true;
  let at:number|null=Math.round(station());
  let u=station(),lastU=u,goal=Math.round(u),leg=0,tau=0,rate=0,since=9,charge=0,dir=1;
  /* the entrance plays once a day; coming back lands straight on the page */
  const SEEN='spidy-entrance',fresh=(()=>{try{const old=+(localStorage.getItem(SEEN)||0);return Date.now()-old>864e5}catch{return true}})();
  let intro:number|null=reduced||scrollY>40||!fresh?null:0;
  let hurry=false;
  /* entrance: he is already swinging down the avenue toward the first stop; only the camera is special */
  const enter=()=>{intro=0;goal=0;leg=0;tau=legs[0].T*.86;at=null;dir=-1;rate=-PERIOD;snap=true;hurry=false;document.documentElement.classList.add('intro')};
  const endIntro=()=>{if(intro===null)return;try{localStorage.setItem(SEEN,String(Date.now()))}catch{/* private mode */}intro=null;document.documentElement.classList.remove('intro','named')};
  const skip=()=>{hurry=true};
  for(const n of ['wheel','touchmove','pointerdown','keydown'])addEventListener(n,skip,{passive:true,signal});
  addEventListener('pointermove',e=>{px=e.clientX/innerWidth*2-1;py=-(e.clientY/innerHeight*2-1)},{passive:true,signal});

  let aligned=false;const armDir=V(),shotPose:any={};const letGo=[V(),V()],camAt=V(),track=V(),aimS=V();let zoom=8;
  /* keeps the picture on screen as it is, for the spider to carry off */
  const keep=()=>{postMat.uniforms.uPull.value=postMat.uniforms.uWipe.value=0;postMat.uniforms.tOld.value=null;renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.setRenderTarget(old);renderer.render(postScene,postCam);renderer.setRenderTarget(null);postMat.uniforms.tOld.value=old.texture};
  let wipe=0,trick=0,lastSince=9,orbHeld=false;const probe=V(),ray=new THREE.Raycaster(),pointer=new THREE.Vector2();const wasLive=[false,false];
  const overHero=e=>{const [x,y]=toScreen(heroW.chest),r=height*(narrow?.1:.16);return Math.hypot(e.clientX-x,e.clientY-y)<r&&!e.target.closest?.('a,button,.copy,dialog')};
  const onPage=(e:Event)=>!(e.target as Element).closest?.('a,button,.copy,dialog');
  const orbAt=(e:MouseEvent)=>{if(at!==5)return null;let best:number|null=null,d=44;orbs.items.forEach((o,i)=>{const [x,y]=toScreen(o.getWorldPosition(probe)),q=Math.hypot(e.clientX-x,e.clientY-y);if(q<d){d=q;best=i}});return best};
  /* nobody touched the page for a while: he shoots a web straight up, flips over and hangs head down until somebody does.
     chill runs 0 to 1 on the way up and back again on the way down; bored fades his little wave in and out */
  const IDLE=20;let idle=0,chill=0,bored=0,restless=false,seenX=-1,seenY=-1;
  const wake=()=>{idle=0};
  for(const n of ['wheel','touchstart','touchmove','pointerdown','keydown','scroll'])addEventListener(n,wake,{passive:true,signal});
  /* browsers also report a move when only the page under a resting mouse changed */
  addEventListener('pointermove',e=>{if(Math.hypot(e.clientX-seenX,e.clientY-seenY)>2){seenX=e.clientX;seenY=e.clientY;idle=0}},{passive:true,signal});
  const settled=()=>intro===null&&at!==null&&goal===at&&trick===0&&chill===0;
  /* a tap sends one web, a long press splits it. Phones send no click after a long press, so that one is caught here */
  let press:{x:number;y:number;t:number}|null=null,buzz=0,pressed=0;const HELD=350;
  const letGoOf=()=>{press=null;clearTimeout(buzz)};
  addEventListener('pointerdown',e=>{letGoOf();if(!e.isPrimary||e.button||!onPage(e))return;press={x:e.clientX,y:e.clientY,t:e.timeStamp};if(e.pointerType==='touch')buzz=window.setTimeout(()=>navigator.vibrate?.(12),HELD)},{passive:true,signal});
  addEventListener('pointermove',e=>{if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>14)letGoOf()},{passive:true,signal});
  addEventListener('pointercancel',letGoOf,{signal});
  addEventListener('pointerup',e=>{const p=press;letGoOf();if(p&&e.timeStamp-p.t>=HELD){pressed=e.timeStamp;tap(e,true)}},{signal});
  addEventListener('contextmenu',e=>{if(press&&onPage(e))e.preventDefault()},{signal});
  addEventListener('click',e=>{if(!pressed||e.timeStamp-pressed>400)tap(e,false)},{signal});
  const tap=(e:MouseEvent,split:boolean)=>{
    if(!settled()||!onPage(e))return;
    if(reduced||orbAt(e)!==null)return;
    if(overHero(e)&&!HANG[at!]){if(!play.busy())trick=.001;return}
    ray.setFromCamera(pointer.set(e.clientX/innerWidth*2-1,1-e.clientY/height*2),camera);
    play.shoot(ray.ray,{from:heroW.chest,yaw:stYaw(at!),hanging:!!HANG[at!],flipped:at===BAT&&over>.3,
      side:V(1,0,0).applyQuaternion(camera.quaternion).multiplyScalar(e.clientX<toScreen(heroW.chest)[0]?-1:1),
      sees:p=>{const [x,y]=toScreen(p),m=narrow?24:50;return x>m&&x<width-m&&y>70&&y<height-m&&!document.elementFromPoint(x,y)?.closest('a,button,.copy')}},split);
  };
  addEventListener('pointermove',e=>{
    const free=settled()&&onPage(e),orb=free&&e.pointerType!=='touch'?orbAt(e):null;
    if(orb!==null||orbHeld){store.set({power:orb});orbHeld=orb!==null}
    document.body.style.cursor=!free?'':orb!==null||(!reduced&&!HANG[at!]&&overHero(e))?'pointer':reduced?'':'crosshair';
  },{passive:true,signal});
  const UP=V(0,1,0),center=V(),look=V(),lookS=V(),tmp=V(),tmp2=V(),scr=V(),camDir=V(),a0=V(),anchor=V(),F=V(),lft=V(),handW=V(),shoulder=V();
  const target:any={},pose:any={},held:Record<'L'|'R',{w:number;dir:THREE.Vector3;to?:THREE.Vector3;reach?:number;real?:boolean;sign?:number}>={L:{w:0,dir:V()},R:{w:0,dir:V()}};
  const heroW={handL:V(),handR:V(),palmL:V(),palmR:V(),chest:V(),card:V(),goal:V(),haul:0,hauling:false};
  const rootQ=new THREE.Quaternion(),wantQ=new THREE.Quaternion(),qA=new THREE.Quaternion(),iq=new THREE.Quaternion();
  const lerpAng=(a,b,t)=>a+Math.atan2(Math.sin(b-a),Math.cos(b-a))*t;
  const toScreen=v=>{scr.copy(v).project(camera);return [(scr.x+1)/2*width,(1-scr.y)/2*height]};
  const LM=Object.fromEntries(Object.entries(POSES).map(([k,p])=>[k,mirror(p)]));
  /* one unbroken line of poses for a whole flight, from push-off to touchdown */
  const flights:Record<string,ReturnType<typeof timeline>>={};
  const flight=(n:number,back:boolean)=>flights[n+(back?'b':'f')]||=(()=>{
    const l=legs[n],d=back?-1:1,m=[0,1,2,3].map(k=>back?l.T-l.ends[3-k]:l.ends[k]),flying=(n+(back?1:0))%2,to=back?n:n+1,k:[number,any][]=[];
    const left=[0,1].map(q=>l.sides[back?1-q:q]*d>0),add=(t,name,mirrored)=>k.push([t,(mirrored?LM:POSES)[name]]);
    const swing=q=>{const a=m[q*2],b=m[q*2+1]-a;add(a,'catch',left[q]);add(a+b*.3,'trail',left[q]);add(a+b*.58,'low',left[q]);add(a+b*.9,'kick',left[q])};
    const air=m[2]-m[1],fall=l.T-m[3];
    add(0,'leap',left[0]);add(m[0]*.5,'sprawl',left[0]);const runs=q=>!!l.wall&&(back?1-q:q)===0;if(!runs(0))swing(0);
    add(m[1]+air*.12,'fling',left[0]);
    if(flying){add(m[1]+air*.34,'twist',false);add(m[1]+air*.6,'twist',false)}else{add(m[1]+air*.34,'tuck',false);add(m[1]+air*.58,'tuck',false)}
    if(runs(1))add(m[2],'trail',false);else swing(1);add(m[3]+fall*.12,'fling',left[1]);
    if(flying){add(m[3]+fall*.34,'tuck',false);add(m[3]+fall*.56,'tuck',false)}else add(m[3]+fall*.45,'sprawl',HANG[to]?false:left[1]);
    if(HANG[to])k.push([l.T,POSES.catch]);else{add(m[3]+fall*.82,'drop',false);add(l.T,'touch',false)}
    return timeline(k);
  })();
  /* lean along travel and toward the anchor, in radians */
  const lean=(from,to,f)=>{tmp.subVectors(to,from);lft.set(f.z,0,-f.x);return [Math.atan2(tmp.dot(f),tmp.y)*.92,Math.atan2(tmp.dot(lft),tmp.y)*.9]};
  /* task board: [second, pose, body turn in degrees] */
  const TASK=timeline(([[0,'ready',0],[.42,'haul',-8],[.66,'haul',-9],[.96,'strain',-2],[1.13,'yank',12],[1.4,'grab',-10],[1.58,'absorb',-6],[1.83,'carry',1],[2.06,'wind',5],[2.24,'toss',-34],[2.6,'toss',-37],[3.35,'ready',0],[S.WORK.length,'ready',0]] as [number,string,number][]).map(([t,n,y])=>[t,POSES[n],y]));
  const FLIP_UP=timeline([[0,POSES.coil],[.17,POSES.coil],[.32,POSES.leap],[.5,POSES.tuck],[.68,POSES.tuck],[.9,POSES.bat],[1,POSES.bat]]);
  /* head down at his ease: slow change of legs, now and then a wave */
  const hello=(p:any,amount:number)=>{const q=time%8.5,w=ss(2.2,2.9,q)*(1-ss(4.9,5.6,q))*amount;if(w<=0)return;const wag=Math.sin(time*8.5);
    p.lh=p.lh.map((v,j)=>v+([.62+wag*.1,1.44,.34][j]-v)*w);p.le=p.le.map((v,j)=>v+([.7,.7,-.2][j]-v)*w);p.hd[2]-=7*w;p.ch[2]+=wag*1.5*w;p.claspL*=1-w;p.webL*=1-w};
  const lazy:any={};const hanging=()=>{const q=time%13,k=ss(6,7.4,q)*(1-ss(11,12.4,q));mix(POSES.bat,POSES.batB,k,lazy);alive(BAT,lazy,1);hello(lazy,bored);return lazy};
  const FLIPPING=timeline([[0,POSES.leap],[.24,POSES.tuck],[.62,POSES.tuck],[.86,POSES.drop],[1,POSES.touch]]);
  let workYaw=0,wasPlanted=true;
  /* how far he is turned upside down, 0 to 1; spider-sense and lens mood; the last web phase that was drawn */
  let over=0,sense=0,senseFor=0,senseRest=0,mood=0,webPhase='',spoken=-1;const headW=V();
  const feel=(e:PointerEvent)=>{
    if(reduced||!settled()||!onPage(e)||senseRest>0||play.busy())return;
    const [x,y]=toScreen(headW),d=Math.hypot(e.clientX-x,e.clientY-y);
    if(d<height*(e.pointerType==='touch'?.17:.12)){senseFor=1.1;senseRest=4}};
  addEventListener('pointermove',feel,{passive:true,signal});addEventListener('pointerdown',feel,{passive:true,signal});
  /* full sprint, body upright against whatever he runs on. One turn of `a` is two steps */
  const RUNNER:any={};
  const sprint=(a:number)=>{const o=mix(POSES.trail,POSES.trail,0,RUNNER) as any,s_=Math.sin(a),c_=Math.cos(a);
    o.hips=[0,.93+.05*Math.cos(a*2),.02];o.hr=[14,-10*c_,0];o.sp=[10,8*c_,0];o.ch=[4,12*c_,0];o.hd=[-16,-8*c_,0];
    for(const [f,k,p,n,q] of [['lf','lk','lfp',1,1],['rf','rk','rfp',-1,-1]] as const){const z=c_*q,up=Math.max(0,-s_*q);o[f]=[n*.1,.1+.46*up+.1*Math.max(0,-z),.5*z];o[k]=[n*.15,.2,1];o[p]=[z<0?-z*46+20*up:-z*14,n*5]}
    for(const [h,e_,n,q] of [['lh','le',1,-1],['rh','re',-1,1]] as const){const z=c_*q;o[h]=[n*(.34-.1*Math.max(0,z)),1.14+.24*z,.06+.42*z];o[e_]=[n*.6,-.1,-1]}
    return o};
  const joints=springs(),soles=footing(SC),glance=glances(),midQ=new THREE.Quaternion(),oldQ=new THREE.Quaternion(),oldAt=V(),vel=V(),oldVel=V(),load=V(),spinV=V(),blend:any={};
  /* second resting pose at each stop */
  let taut=0;const axisOf={L:V(0,1,0),R:V(0,1,0)};const REST=['string','sitB','hangReachB','lookoutB',null,'batB','ledgeB','perchB'];
  const plus=(v,x=0,y=0,z=0)=>{v[0]+=x;v[1]+=y;v[2]+=z};
  /* never quite still: breath, weight moving from foot to foot, a look around */
  const alive=(i,p,amount)=>{
    if(!amount)return;const a=drift(time,1),b=drift(time,2),c=drift(time,3),hang=HANG[i],br=Math.sin(time*1.9)*amount;
    const x=a*(hang?.01:i===1?.012:.034)*amount,y=(-Math.abs(a)*.012+br*.006)*amount,z=b*.02*amount;
    plus(p.hips,x,y,z);plus(p.hr,b*1.8*amount,c*2.4*amount,-a*2.2*amount);plus(p.sp,0,-c*1.4*amount,a*1.6*amount);plus(p.ch,b*1.4*amount,a*2.6*amount,a*1.2*amount);
    /* free hands ride along with the chest; hands on the ground stay */
    for(const [k,q] of [['lh',4],['rh',5]] as const)if(p[k][1]>.2||i===1&&k==='rh'&&p[k][1]>.3)plus(p[k],x*1.2+drift(time,q)*.014*amount,y*1.6+br*.007,z*1.4+drift(time,q+3)*.018*amount);
    if(!hang&&i!==4){const [gy,gp]=glance(time),m=amount*(1-Math.min(.7,Math.hypot(sx,sy)*.5));p.hd[1]+=gy*m*.8;p.hd[0]+=gp*m;p.ch[1]+=gy*m*.16}
    /* legs that hang swing on their own */
    if(i===1){const s_=Math.sin(time*1.7);p.lf[2]+=s_*.075*amount;p.lf[0]+=c*.02;p.lfp[0]+=Math.cos(time*1.7)*9*amount}
    if(i===BAT)p.hd[2]+=drift(time,6)*5*amount;
    else if(hang){const s_=Math.sin(time*1.15),q=Math.sin(time*1.15-.9);plus(p.lf,c*.02,q*.03,s_*.06);plus(p.rf,c*.02,-s_*.03,-q*.06);p.lfp[0]+=q*8;p.rfp[0]-=s_*8;p.hd[1]+=glance(time)[0]*.35}
  };
  const stationPose=(i,out)=>{
    const p=mix(POSES[ST[i].pose],POSES[ST[i].pose],0,out) as any,rest=REST[i];
    if(reduced)return p;
    /* on the cover he soon stands up and pulls a thread tight between his fists */
    if(rest){const q=i===0?since%13:Math.max(0,since-(i===7?4.5:0))%10.5,k=i===0?ss(2,3,q)*(1-ss(10.6,11.6,q)):ss(3.4,4.5,q)*(1-ss(8,9.2,q));if(i===0)taut=k;if(k>0)mix(POSES[ST[i].pose],POSES[rest],k,p)}
    if(i===4)workYaw=TASK(heroW.haul%S.WORK.length,p);
    if(i===7){const w=ss(2,2.6,since)*(1-ss(4.4,5.1,since)),wag=Math.sin(time*9);p.rh=p.rh.map((v,j)=>v+([-.6+wag*.11,1.3-Math.abs(wag)*.03,.12][j]-v)*w);p.re=p.re.map((v,j)=>v+([-1,-.4,-.2][j]-v)*w);p.ch[2]+=(4+wag*1.5)*w;p.hd[2]+=6*w}
    alive(i,p,i===4?(heroW.hauling?.35:.8):ss(.7,1.8,since));
    return p};
  const setLean=(yaw,pitch,roll,out)=>{out.setFromAxisAngle(UP,yaw);out.multiply(qA.setFromAxisAngle(tmp2.set(0,0,1),-roll));return out.multiply(qA.setFromAxisAngle(tmp2.set(1,0,0),pitch))};
  const camAng=v=>[Math.atan2(v.x,v.z),Math.asin(clamp(v.y/v.length(),-1,1)),v.length()];
  const stYaw=i=>rad(ST[i].az+ST[i].yaw);

  function frame(now:number,forced?:number){
    const raw=now-last,dt=(forced||clamp(raw/1000,.001,.04))*(intro!==null&&hurry?2.4:1);last=now;
    if(!reduced)time+=dt;
    /* the page picks a goal, the flight itself runs on its own clock */
    u=station();
    const ask=wanted();
    if(ask!==null)goal=ask;
    else if(u>lastU+1e-4)goal=Math.max(goal,Math.min(7,Math.floor(u-.3)+1));
    else if(u<lastU-1e-4)goal=Math.min(goal,Math.max(0,Math.ceil(u+.3)-1));
    lastU=u;
    if(reduced){goal=at=Math.round(u);since=9}
    since+=dt;
    if(at!==null&&intro===null&&goal!==at){
      const ready=since>.55;
      if(ready){charge=Math.min(1,charge+dt/(at===BAT?.42:HANG[at]?.18:.3));
        if(charge>=1&&chill===0){dir=Math.sign(goal-at);leg=dir>0?at:at-1;tau=dir>0?0:legs[leg].T;rate=dir;at=null;charge=0}}
    }else if(at!==null)charge=Math.max(0,charge-dt*4);
    if(intro!==null){intro+=dt;goal=0}
    idle+=dt;
    {const calm=at!==null&&goal===at&&intro===null&&!reduced,want=calm&&idle>IDLE;
      bored+=((want?1:0)-bored)*(1-Math.exp(-dt*3));restless=!want;
      if(at===null||at===BAT)chill=0;
      /* he finishes what he is doing first: the arrival, a web, a flip, the card in his hands */
      else if(want&&(chill>0||(since>3&&trick===0&&!play.busy()&&(at!==4||heroW.haul%S.WORK.length<.2||heroW.haul%S.WORK.length>3.2)))){if(!chill)A_.zip();chill=Math.min(1,chill+dt/1.9)}
      else if(chill>0){chill=Math.max(0,chill-dt/(goal===at?1.15:.6));if(chill===0&&!HANG[at])since=0}}
    if(at===null){
      const position=leg+tau/legs[leg].T,want=goal>position?1:-1,behind=Math.abs(goal-position);
      rate+=(want*(PERIOD+Math.min(1,Math.max(0,behind-1))*.35)-rate)*(1-Math.exp(-dt*7));
      /* time stretches at the top of a flip and rushes through the bottom of a swing */
      const beat=legs[leg].at(tau,tmp);
      tau+=rate*dt*(1-.3*beat.wall)*(beat.seg===2?1-.45*Math.sin(Math.PI*beat.p):beat.seg%2?1+.12*Math.sin(Math.PI*beat.p):1);dir=rate<0?-1:1;
      /* far away? the spider pulls the view off like a sheet, and he is already on the last leg underneath */
      const lastLeg=want>0?goal-1:goal,phase=dir>0?tau/legs[leg].T:1-tau/legs[leg].T;
      const farOff=leg!==lastLeg&&dir===want&&(want>0?lastLeg>leg:lastLeg<leg);
      if(farOff&&phase>.2&&!pull&&!wipe){keep();A_.zip();pull=1e-4;postMat.uniforms.uSide.value=want;const f=tau/legs[leg].T;leg=lastLeg;tau=f*legs[leg].T;rate=dir*PERIOD;snap=true}
      if(tau>=legs[leg].T&&rate>0){at=leg+1;since=0;charge=0}
      else if(tau<=0&&rate<0){at=leg;since=0;charge=0}
    }
    if(wipe>0)wipe=Math.max(0,wipe-dt/.62);
    if(pull>0){pull+=dt/PULL;if(pull>=1)pull=0}
    sx+=(px-sx)*(1-Math.exp(-dt*4));sy+=(py-sy)*(1-Math.exp(-dt*4));

    let shown,planted=false,w=0,speed=0,yaw=0,pitch=0,roll=0;for(const h of [held.L,held.R]){h.w=0;h.reach=undefined;h.real=false;h.sign=0}lines.forEach(l=>l.use=null);
    if(at!==null&&goal!==at)play.cancel();
    const aim=trick===0?play.aim():null;
    heroW.hauling=at===4&&!aim&&since>1.5&&trick===0&&charge===0&&chill===0&&!reduced;if(heroW.hauling)heroW.haul+=dt;
    /* interrupted halfway: an unfinished pull starts over, a card already in his hand counts as delivered */
    else{const s=heroW.haul%S.WORK.length;if(s>0)heroW.haul=Math.floor(heroW.haul/S.WORK.length)*S.WORK.length+(s>S.WORK.tear?S.WORK.length:0)}
    over=0;taut=0;let sprinting=0,hug=0;
    if(at!==null){
      const i=at,s=ST[i];shown=i;center.set(s.p[0],s.p[1]+HIP,s.p[2]);yaw=stYaw(i)+(aim?aim.turn:0);const jumpTurn=!!aim&&(i===1||Math.abs(aim.span)>1.5);planted=!HANG[i]&&i!==1&&!reduced&&trick===0&&chill<.2&&!(jumpTurn&&aim!.hop>.02);
      stationPose(i,target);
      /* at the board his right arm points at the very card he moves; pulling bends the elbow, the line stays straight */
      if(i===4&&!reduced&&!aim)yaw+=rad(workYaw);
      if(heroW.hauling){const s=heroW.haul%S.WORK.length;
        held.R.w=ss(.26,.46,s)*(1-ss(1.06,1.3,s));held.R.to=heroW.card;held.R.real=true;held.R.sign=ss(.36,.46,s)*(1-ss(.62,.74,s));held.R.reach=.61-.12*ss(.64,.96,s)-.27*ss(.97,1.1,s);
        held.L.w=ss(2.1,2.2,s)*(1-ss(2.36,2.8,s));held.L.to=heroW.goal;held.L.real=true}
      const g=goal===at?dir:Math.sign(goal-at),lg=legs[g>0?Math.min(6,i):Math.max(0,i-1)];
      const c=ss(0,1,charge);
      if(c>0)yaw=lerpAng(yaw,Math.atan2(lg.F.x*g,lg.F.z*g),c*.75);
      if(HANG[i]){
        /* swing out what is left of the arrival, then idle */
        const L=15;anchor.set(center.x,center.y+L,center.z);
        const sway=(since<8?Math.sin(since*2.4)*Math.exp(-since*.75)*.23:0)+Math.sin(time*.9)*.018,f=legs[Math.max(0,i-(dir>0?1:0))].F;
        center.x+=f.x*dir*L*Math.sin(sway);center.z+=f.z*dir*L*Math.sin(sway);center.y+=L*(1-Math.cos(sway));
        over=i===BAT?ss(.8,1.75,since)*(1-ss(0,.85,charge)):ss(.25,.8,chill);held.R.w=ss(0,.15,since)*(1-ss(.05,.5,over));held.R.to=anchor;
        if(over>0){yaw+=Math.sin(time*.55)*.2*over*(aim?0:1);const curl=Math.sin(Math.PI*over);mix(target,target,0,blend);mix(blend,POSES.tuck,curl*.55,target);target.rh=target.rh.map((v,k)=>v+(POSES.bat.rh[k]-v)*ss(.3,.8,over))}
        if(i===BAT)hello(target,bored*over);else if(over>0){mix(target,target,0,blend);mix(blend,hanging(),ss(.3,.9,over),target);yaw=lerpAng(yaw,rad(s.az)+.3+Math.sin(time*.5)*.22,over)}
        if(over<=0&&i===BAT)mix(POSES.hangOpen,POSES.hangOpen,0,target);lines[0].use={hand:'R',end:a0.copy(anchor),f:1};
        [pitch,roll]=lean(center,anchor,F.set(Math.sin(yaw),0,Math.cos(yaw)));pitch*=1-2*over;roll+=Math.PI*over;
      }else{
        /* soak up the fall, stay low for a beat, then rise into the stop's own pose */
        if(since<1.5&&!reduced){mix(target,target,0,blend);mix(i%2?POSES.landB:POSES.land,blend,ss(.5,1.45,since),target);
          /* he looks up first, the rest of him follows */
          const q=ss(.3,.75,since)-ss(.5,1.45,since);for(let k=0;k<3;k++)target.hd[k]+=(blend.hd[k]-target.hd[k])*q*.6}
        if(chill>0){
          mix(target,target,0,blend);FLIP_UP(chill,shotPose);mix(blend,shotPose,ss(0,.15,chill),target);
          const k=ss(.84,1,chill);if(k>0){mix(target,target,0,blend);mix(blend,hanging(),k,target)}
          /* up on the pull, then down to where the page has room for him */
          const L=15,rest_=clamp((s.cy??TALL*.5)-1.2,.1,.5),off=ss(.17,.4,chill);anchor.set(center.x,center.y+L,center.z);
          center.y+=.85*ss(.17,.5,chill)+(rest_-.85)*ss(.58,1,chill);
          const sway=Math.sin(time*1.05)*.022*k;center.x+=Math.cos(rad(s.az))*L*sway;center.z-=Math.sin(rad(s.az))*L*sway;
          over=ss(.4,.86,chill);yaw=lerpAng(yaw,rad(s.az)+.3+Math.sin(time*.5)*.22*k,ss(.1,.7,chill));
          const letting=restless&&chill<.45;
          if(letting){if(chill>.02)lines[0].use={hand:null,end:a0.copy(anchor),f:1,fall:(.45-chill)*2}}
          else{held.R.w=ss(0,.1,chill)*(1-ss(.05,.5,over));held.R.to=anchor;held.R.sign=1-ss(.17,.24,chill);if(chill>.1)lines[0].use={hand:'R',end:a0.copy(anchor),f:clamp((chill-.1)/.08),slack:1-ss(.14,.22,chill)}}
          [pitch,roll]=lean(center,anchor,F.set(Math.sin(yaw),0,Math.cos(yaw)));pitch*=off*(1-2*over);roll=roll*off+Math.PI*over;
        }
        if(c>0){mix(target,target,0,blend);mix(blend,POSES.coil,c*(1-over),target)}
      }
    }else{
      const l=legs[leg],o=l.at(tau,center),back=dir<0,p=back?1-o.p:o.p,seg=back?4-o.seg:o.seg;
      shown=leg+clamp(tau/l.T,.001,.999);F.copy(l.F).multiplyScalar(dir);
      const head=Math.atan2(F.x,F.z),nth=n=>back?1-n:n,sideOf=n=>l.sides[nth(n)]*dir,flying=(leg+(back?1:0))%2;
      const boundary=(n,end)=>{const t=l.ends[nth(n)*2+((end?1:0)^(back?1:0)?1:0)];l.at(t,tmp2);return lean(tmp2.clone(),l.anchors[nth(n)],F)};
      yaw=head;
      if(seg%2){
        [pitch,roll]=lean(center,l.anchors[nth((seg-1)/2)],F);
      }else{
        const n=seg/2,from=n?boundary(n-1,true):[0,0],to=n<2?boundary(n,false):[0,0];
        const spin=(n===1&&!flying)||(n===2&&flying)?-Math.PI*2:0,q=ss(0,spin?.8:1,p)*.6+clamp(p/(spin?.8:1))*.4;
        pitch=from[0]+(to[0]+spin-from[0])*q;roll=from[1]+(to[1]-from[1])*ss(0,1,p);
        if(n===1&&!spin)yaw+=Math.PI*2*ss(.08,.74,p);
        if(n===0)yaw=lerpAng(stYaw(back?leg+1:leg),head,.75+.25*ss(0,.3,p));
        if(n===2)yaw=lerpAng(head,stYaw(back?leg:leg+1),ss(.35,1,p));
      }
      /* two threads: shot before the catch, taut through the swing, falling away after release */
      const clock=back?l.T-tau:tau;flight(leg,back)(clock,target);
      const mark=k=>back?l.T-l.ends[3-k]:l.ends[k];
      for(const n of [0,1]){
        const t0=mark(n*2),t1=mark(n*2+1),hand=sideOf(n)>0?'L':'R',an=l.anchors[nth(n)];
        if(clock>t0-.34&&clock<t1+.5&&!(l.wall&&nth(n)===0)){
          if(clock<=t1+.1){held[hand].w=Math.max(held[hand].w,ss(t0-.36,t0-.16,clock)*(1-ss(t1,t1+.1,clock)));held[hand].to=an;held[hand].sign=1-ss(t0-.05,t0+.07,clock)}
          if(clock<=t1){if(clock>t0-.24)lines[n].use={hand,end:an,f:clamp((clock-t0+.24)/.18),slack:1-ss(t0-.08,t0+.05,clock)}}
          else lines[n].use={hand:null,end:an,f:1,fall:(clock-t1)/.5};
        }
      }
      if(HANG[back?leg:leg+1]){const e=ss(l.T-.25,l.T,clock);if(e>0){held.R.w=Math.max(held.R.w,e);const z=ST[back?leg:leg+1].p;held.R.to=anchor.set(z[0],z[1]+HIP+15,z[2]);
        if(!lines[0].use||lines[0].use.fall)lines[0].use={hand:'R',end:a0.copy(anchor),f:e}}}
      hug=o.near;
      if(o.wall>0){sprinting=o.wall;
        /* body stands out from the wall, feet on it; two and a half strides along it */
        roll+=(LEAN*l.wall!.side*Math.sign(F.z)-roll)*sprinting;pitch=(Math.abs(pitch)>Math.PI?pitch+Math.PI*2:pitch);pitch+=(-.04-pitch)*sprinting;yaw=lerpAng(yaw,head,sprinting);
        mix(target,target,0,blend);mix(blend,sprint((back?RUN[1]-tau:tau-RUN[0])*Math.PI*2*2.5),sprinting,target)}
      w=ss(0,1,tau)*ss(0,1.15,l.T-tau);
      l.at(tau+.02,tmp);speed=tmp.distanceTo(center)/.02;
    }

    /* web shot: he turns his whole body to the target, then the arm on that side points straight at it */
    if(aim&&at!==null){
      const left=aim.arm==='L',lift=Math.atan2(aim.to.y-heroW.chest.y,Math.hypot(aim.to.x-heroW.chest.x,aim.to.z-heroW.chest.z))*180/Math.PI;
      const from=HANG[at]?target:(left?POSES:LM)[at===1?'shootNarrow':'shoot'],bend=clamp(lift,-50,60)*(1-2*over);
      mix(from,from,0,shotPose);
      /* chest and head tip with the height of the target; the pull winds the chest back */
      const wind=(left?-1:1)*aim.tug;
      shotPose.sp[0]-=bend*.18;shotPose.ch[0]-=bend*.24;shotPose.hd[0]-=bend*.34;
      shotPose.ch[1]+=wind*14;shotPose.hd[1]-=wind*10;if(HANG[at])shotPose.hd[1]+=22;else shotPose.hips[1]-=.07*aim.tug;
      mix(target,target,0,blend);mix(blend,shotPose,aim.body,target);
      if(!planted&&!HANG[at])center.y+=.34*aim.hop;
      const arm=held[aim.arm];arm.w=Math.max(arm.w,aim.reach);arm.to=aim.to;arm.real=true;arm.sign=aim.reach*(1-aim.tug);arm.reach=.61-.06*aim.tug;
    }

    /* click trick: a standing backflip */
    if(trick>0){
      if(at===null||HANG[at]||goal!==at||intro!==null)trick=0;
      else{trick+=dt/.95;const q=clamp((trick-.18)/.82);
        if(trick<.18){mix(target,target,0,blend);mix(blend,POSES.coil,ss(0,.16,trick),target)}
        else{center.y+=(at===0?5:7)*q*(1-q);pitch=-Math.PI*2*ss(.06,.86,q);FLIPPING(q,target)}
        if(trick>=1){trick=0;since=0}}
    }
    /* entrance: tracking shot, then a beat on the landing, then the camera settles into the page */
    const landed=intro!==null&&at!==null,settle=landed?ss(1.15,1.95,since):0,iw=intro===null?0:1-settle;
    if(intro!==null)document.documentElement.classList.toggle('named',landed&&since>.1&&since<1.2);

    const airborne=at===null||!!HANG[at]||chill>.17,stiff=snap||reduced;
    setLean(yaw,pitch,roll,wantQ);
    /* two soft steps in a row: turns ease in as well as out. On the ground head and chest lead, the hips come after */
    const quickTurn=at!==null&&!heroW.hauling&&trick===0?17:46;
    if(stiff){rootQ.copy(wantQ);midQ.copy(wantQ)}else{const k=1-Math.exp(-dt*quickTurn);midQ.slerp(wantQ,k);rootQ.slerp(midQ,k)}
    const facing=tmp.set(0,0,1).applyQuaternion(rootQ),now_=Math.atan2(facing.x,facing.z);
    if(at!==null&&trick===0&&!stiff){const ahead=clamp(Math.atan2(Math.sin(yaw-now_),Math.cos(yaw-now_))*180/Math.PI,-70,70)*(1-2*over);target.sp[1]+=ahead*.14;target.ch[1]+=ahead*.24;target.hd[1]+=ahead*.45}
    /* weight: limbs drag behind every change of speed and every spin */
    iq.copy(rootQ).invert();
    if(stiff){vel.set(0,0,0);load.set(0,0,0);oldAt.copy(center)}
    else{
      tmp.subVectors(center,oldAt).divideScalar(dt);oldAt.copy(center);oldVel.copy(vel);vel.lerp(tmp,1-Math.exp(-dt*28));
      tmp.subVectors(vel,oldVel).divideScalar(dt);if(at===null)tmp.y+=34*rate*rate;
      if(!airborne)tmp.set(0,0,0);
      tmp.multiplyScalar(-.00085).addScaledVector(vel,airborne?-.0026:0).clampLength(0,.2*(1-.8*sprinting)).applyQuaternion(iq);load.lerp(tmp,1-Math.exp(-dt*14));
      /* turning speed, seen from his own body */
      qA.copy(oldQ).invert().multiply(rootQ);if(qA.w<0)qA.set(-qA.x,-qA.y,-qA.z,-qA.w);spinV.set(qA.x,qA.y,qA.z).multiplyScalar(2/dt).clampLength(0,14);
      if(airborne||trick>.2){
        for(const [k,g] of [['lh',.8],['rh',.8],['lf',1],['rf',1.15]] as const){const q=target[k];tmp2.set(q[0],q[1]-1.04,q[2]);tmp.crossVectors(spinV,tmp2).multiplyScalar(-.011).clampLength(0,.16).add(load);plus(q,tmp.x*g,tmp.y*g,tmp.z*g)}
        target.ch[0]-=load.z*40;target.hd[0]-=load.z*30;
      }
    }
    oldQ.copy(rootQ);
    /* in the air his eyes stay on where he is going, however the body turns, and on the landing spot at the end */
    if(at===null&&!stiff){
      tmp.copy(F);tmp.y=clamp(vel.y/Math.max(10,Math.hypot(vel.x,vel.z)),-.7,.5);
      const to=ST[dir>0?leg+1:leg],left_=(dir>0?legs[leg].T-tau:tau);tmp2.set(to.p[0],to.p[1]+(HANG[dir>0?leg+1:leg]?1:-.6),to.p[2]).sub(center);if(tmp2.lengthSq()>1)tmp.lerp(tmp2.normalize(),ss(1.1,.4,left_)*(1-ss(.3,.05,left_)));
      tmp.normalize().applyQuaternion(iq);
      const see=ss(-.1,.55,tmp.z)*.7*(1-.7*sprinting),gy=Math.atan2(tmp.x,tmp.z)*180/Math.PI-target.hr[1]-target.sp[1]-target.ch[1],gp=-Math.asin(clamp(tmp.y,-1,1))*180/Math.PI-target.hr[0]-target.sp[0]-target.ch[0];
      target.hd[1]+=(clamp(gy,-60,60)-target.hd[1])*see;target.hd[0]+=(clamp(gp,-58,40)-target.hd[0])*see;
    }
    /* every joint is on its own spring, so parts start, overshoot and settle at different times */
    if(stiff){mix(target,target,0,pose);joints.reset(target)}
    else{
      if(planted&&!wasPlanted&&since<.1){joints.kick('hips',1,-3.4);joints.kick('ch',0,190);joints.kick('hd',0,150);joints.kick('lh',1,-2.4);joints.kick('rh',1,-3)}
      wasPlanted=planted;
      joints.update(target,dt,heroW.hauling?1.6:sprinting>.2?3.2:at!==null&&since<.3?1.7:aim?1.35:1,planted,pose);
    }
    hero.root.quaternion.copy(rootQ);
    hero.root.position.set(0,-HIP,0).applyQuaternion(rootQ).add(center);
    if(planted&&!stiff)soles.update(target,pose,hero.root.position,rootQ,now_,dt);else soles.release();
    if(at!==null&&!HANG[at]&&chill<.17)for(const k of ['lh','rh'])if(at!==1)pose[k][1]=Math.max(.1,pose[k][1]);
    iq.copy(rootQ).invert();
    for(const [k,sgn] of [['L',1],['R',-1]] as const){const h=held[k];if(h.w>0){
      if(h.real)hero.arms[k].up.getWorldPosition(shoulder);
      else shoulder.set(sgn*.215,1.52,0).multiplyScalar(SC).applyQuaternion(rootQ).add(hero.root.position);
      h.dir.subVectors(h.to!,shoulder).normalize().applyQuaternion(iq)}}
    const gaze=reduced||w>.3||intro!==null?0:1-(aim?aim.body:0);
    /* spider-sense: a jolt, lenses wide, head snaps round to whatever came near */
    senseFor=Math.max(0,senseFor-dt);senseRest=Math.max(0,senseRest-dt);if(!settled()||aim)senseFor=0;
    sense+=((senseFor>0?1:0)-sense)*(1-Math.exp(-dt*(senseFor>0?22:7)));
    {const flips=at===null&&Math.abs(pitch)>1.4,blink=(time%4.7)<.11?-.75:0;
      const wants=reduced?0:senseFor>0?1:aim?(aim.phase==='back'?0:-.85):at===null?(flips?.8:sprinting>.3?-.6:0):heroW.hauling?-.5*ss(.3,.6,heroW.haul%S.WORK.length)*(1-ss(2.5,3,heroW.haul%S.WORK.length)):!HANG[at]&&since<.8?-.8:charge>.2?-.6:blink;
      mood+=(wants-mood)*(1-Math.exp(-dt*(wants===blink&&blink?40:18)));hero.mood(snap?wants:mood)}
    const facing_=(1-2*over)*(1+sense*.9);
    hero.pose(pose,time,{x:sx*gaze*facing_,y:sy*gaze*facing_},held,reduced?0:1,stiff?0:dt);
    /* hair trails the head */
    if(stiff)hero.hair.rotation.set(0,0,0);else{const k=1-Math.exp(-dt*9),x=clamp(-spinV.x*.05+load.z*2.2-load.y*.8,-.45,.35)+Math.sin(time*1.6)*.015,z=clamp(-spinV.y*.035-load.x*2,-.35,.35);
      hero.hair.rotation.x+=(x-hero.hair.rotation.x)*k;hero.hair.rotation.z+=(z-hero.hair.rotation.z)*k}
    hero.root.updateMatrixWorld(true);
    /* threads leave from the shooter on the inside of the wrist, just past the cuff, and run over the palm.
       Head down he holds the thread in his fist instead */
    for(const k of ['L','R'] as const){hero.arms[k].hand.localToWorld(heroW['palm'+k].set(0,-.07,.02));hero.arms[k].hand.localToWorld(heroW['hand'+k].set(0,.012,.028))}
    if(over>0)heroW.handR.lerp(hero.arms.R.hand.localToWorld(tmp.set(0,-.078,.034)),aim?.arm==='R'?0:ss(.3,.7,over));
    hero.chest.getWorldPosition(heroW.chest);hero.head.localToWorld(headW.set(0,.1,0));
    /* the web may leave only once the posed arm lies on the line to the target */
    aligned=false;
    if(aim){hero.arms[aim.arm].up.getWorldPosition(shoulder);armDir.subVectors(aim.arm==='L'?heroW.handL:heroW.handR,shoulder).normalize();
      aligned=armDir.dot(tmp.subVectors(aim.to,shoulder).normalize())>.992}

    /* camera: framed at a stop, trailing the line of travel in flight */
    const near=at!==null?at:leg,far=at!==null?at:leg+1,m=at!==null?0:ss(0,1,tau/legs[leg].T),A=ST[near],B=ST[far],a=views[near],b=views[far];
    const ca=camAng(a.off),cb=camAng(b.off);
    let az=lerpAng(ca[0],cb[0],m),el=ca[1]+(cb[1]-ca[1])*m,dist=ca[2]+(cb[2]-ca[2])*m;
    look.set(A.p[0]+(B.p[0]-A.p[0])*m,0,A.p[2]+(B.p[2]-A.p[2])*m);
    const feet=at!==null&&!HANG[at]?A.p[1]:center.y-HIP;
    const lh=feet+(A.cy??TALL*.5)+((B.cy??TALL*.5)-(A.cy??TALL*.5))*m;
    look.y=lh+(trick>0?(center.y-HIP-A.p[1])*.6:0);
    if(at===null){
      const l=legs[leg];l.rail(tau,tmp);
      tmp2.copy(center).lerp(tmp,.38*w*(1-hug));look.set(tmp2.x,lh+(tmp2.y-lh)*w,tmp2.z);
      /* beside a wall the camera keeps to the open side and sees along it */
      let bias=Math.sin(tau/l.T*Math.PI*2)*.42;if(l.wall)bias+=(l.wall.side*Math.sign(l.left.x)*.5-bias)*hug;
      tmp.copy(l.F).negate().addScaledVector(l.left,bias);
      az=lerpAng(az,Math.atan2(tmp.x,tmp.z),w);el+=(rad(1.5)-el)*w;dist+=((narrow?12.5:8.8)-dist)*w;
      look.addScaledVector(l.F,2.2*w*dir);if(l.wall)look.x+=l.wall.side*1.1*hug*w;
    }
    if(snap)lookS.copy(look);else lookS.lerp(look,1-Math.exp(-dt*(w>0?12+16*hug:9)));
    /* in a deep dive or a high throw he stays inside the frame */
    if(at===null&&w>0){const room=dist*.3,y=clamp(lookS.y,center.y-room,center.y+room);lookS.y+=(y-lookS.y)*w}
    camDir.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el));
    camera.position.copy(lookS).addScaledVector(camDir,dist);
    if(!reduced&&!narrow&&iw===0){camera.position.x+=Math.cos(az)*sx*.55;camera.position.z-=Math.sin(az)*sx*.55;camera.position.y+=sy*.3}camera.position.y=Math.max(camera.position.y,2);
    camera.up.set(0,1,0);camera.lookAt(lookS);
    const hit=!reduced&&at!==null&&!HANG[at]&&since<.6?Math.exp(-since*9):0;
    if(hit){camera.position.y-=Math.sin(since*46)*.2*hit;camera.rotateZ(Math.sin(since*38)*.012*hit)}
    {const g=at!==null?at:(tau>legs[leg].T/2?leg+1:leg),s=ST[g];shade.update(g!==1&&(s.ground||g===0)?center:null,s.p,HIP)}
    /* sound cues */
    A_.setWind(speed);
    const solid=at!==null&&!HANG[at];if(solid&&since<lastSince)A_.thump();lastSince=since;
    lines.forEach((l,i)=>{const live=!!l.use&&l.use.fall===undefined;if(live&&!wasLive[i]&&at===null)A_.zip();wasLive[i]=live});
    dust.update(at!==null&&!HANG[at]&&at!==1&&!reduced?since:9,center,HIP);
    if(!reduced&&at===null)camera.rotateZ(-roll*.22*w*dir);
    camera.fov=fov+w*(9+clamp((speed-20)/12)*7);
    if(iw>0){
      const v=views[0],p=ST[0].p,q=1-ss(0,1,settle);
      tmp.set(p[0],p[1]+ST[0].cy!,p[2]);tmp2.copy(tmp).add(v.off);
      /* close, low spot for the landing beat */
      camAt.copy(v.off).multiplyScalar(narrow?.8:.66);camAt.y=-.35;camAt.add(tmp);
      camera.position.lerpVectors(tmp2,camAt,q);
      track.copy(center);if(landed)track.set(p[0],p[1]+(narrow?.5:.75),p[2]);
      if(intro!<.05)aimS.copy(track);else aimS.lerp(track,1-Math.exp(-dt*(landed?9:16)));
      camera.position.y+=Math.sin(since*46)*-.22*hit;
      camera.up.set(0,1,0);camera.lookAt(tmp2.copy(aimS).lerp(tmp,1-q));
      camera.rotateZ(Math.sin(since*38)*.018*hit+(landed?0:-roll*.12));
      /* long lens while he is far, opening up as he arrives */
      const away=camera.position.distanceTo(center),lens=clamp(2*Math.atan(TALL/(2*(narrow?.3:.46)*away))*180/Math.PI,8,fov+10);
      zoom=intro!<.05?lens:zoom+(lens-zoom)*(1-Math.exp(-dt*8));camera.fov=zoom+(fov-zoom)*(1-q);
    }
    const free=(1-w)*(1-iw),ox=(a.ox+(b.ox-a.ox)*m)*free,oy=(a.oy+(b.oy-a.oy)*m)*free;
    camera.setViewOffset(width,height,-ox*width/2,oy*height/2,width,height);
    camera.updateMatrixWorld();
    if(!reduced&&intro===null){
      const big=narrow?0.072:0.083,out=at!==null?ST[at].side:1;
      if(aim&&aim.phase==='fly'&&webPhase!=='fly'){const h=aim.arm==='L'?heroW.handL:heroW.handR,[hx_,hy_]=toScreen(h),[tx,ty]=toScreen(aim.to),n=Math.hypot(tx-hx_,ty-hy_)||1;words.say('thwip',h,camera,(tx-hx_)/n*1.4-(ty-hy_)/n*.95,-(ty-hy_)/n*.8+.8,big)}
      if(at===null&&spoken!==leg&&lines.some(l=>l.use&&l.use.fall===undefined)){spoken=leg;words.say('thwip',heroW.chest,camera,1.2*(dir>0?1:-1),1.25,big*.95)}
      if(at!==null){if(!HANG[at]&&since<.1&&spoken!==-1)words.say(at===1?'klang':'thoom',center,camera,out*1.25,narrow?1.35:1.15,big*1.2);spoken=-1}
    }
    webPhase=aim?aim.phase:'';
    words.update(dt,camera);tingle(sense,headW,over>.5?Math.PI:0,time,camera);
    inkK.value=2*2*Math.tan(rad(camera.fov/2))/height;

    zoomed.value=Math.tan(rad(camera.fov/2))/Math.tan(rad(20));
    let tailOn=false;
    lines.forEach((l,n)=>{const g=l.use;if(!g){l.hide();return}
      if(g.fall!==undefined){
        handW.copy(letGo[n]);
        const f=g.fall,len=g.end.distanceTo(handW);tmp2.set(g.end.x,g.end.y-len*.92,g.end.z);
        handW.lerp(tmp2,ss(0,1.15,f));l.set(handW,g.end,camera.position,{sag:-len*.1*Math.sin(f*Math.PI),wave:.35*f,phase:f*14,width:.05*(1-f*.8)});
      }else{
        handW.copy(g.hand==='L'?heroW.handL:heroW.handR);letGo[n].copy(handW);
        tmp2.copy(g.end);
        /* head down the thread runs straight along his body, so it stays between his soles */
        const down=n===0&&g.hand==='R'?ss(.5,.95,over):0;if(down>0)tmp2.lerp(tmp.set(0,-1,0).applyQuaternion(rootQ).multiplyScalar(handW.distanceTo(g.end)).add(handW),down);
        if(down>.5){tail.set(handW,tmp.set(0,-.36*SC*down,0).add(handW).addScaledVector(lft.set(1,0,0).applyQuaternion(rootQ),Math.sin(time*1.3)*.05),camera.position,{wave:.035,phase:time*2.4,width:.04,edging:.99});tailOn=true}
        tmp2.lerpVectors(handW,tmp2,g.f);const s=g.slack||0;
        const short=Math.min(1,handW.distanceTo(tmp2)/9);l.set(handW,tmp2,camera.position,{sag:s*1.1*short,wave:s*.3*short,phase:time*30,edging:down>.5?.99:1});
      }});
    if(!tailOn)tail.hide();
    /* bangles: on his wrists as long as he flies. Thrown out on a shot, where the web bends round them,
       and spinning on the web pulled tight between his fists, its waist resting on the thread */
    {const h=play.head(),tight=taut>.97&&!aim&&chill===0&&charge===0&&trick===0&&goal===at;
      for(const k of ['L','R'] as const){
        const b=bangles[k],hand=heroW['hand'+k];
        hero.bones['fore'+k].localToWorld(tmp.set(0,-.228,0));hero.bones['tw'+k].getWorldQuaternion(qA);
        if(tight&&k==='R'){
          /* lower drum tipped forward, so one looks into it */
          tmp2.set(.12,1,-.42).applyQuaternion(rootQ);
          b.update(dt,tmp,qA,heroW.palmR,heroW.palmL,heroW.palmR.distanceTo(heroW.palmL)*(.56+.06*Math.sin(time*1.1)),2.6,tmp2,.05+.008*Math.sin(time*7),snap);
        }else{
          if(h&&h.arm===k)b.update(dt,tmp,qA,hand,h.to,h.to.distanceTo(hand)*h.f,400,axisOf[k].copy(h.axis));
          else b.update(dt,tmp,qA,hand,null,0,20,axisOf[k],0,snap||reduced);
        }}
      if(tight){const w={width:.03,edging:.22,wave:.006,phase:time*9};
        string[0].set(heroW.palmR,bangles.R.root.position,camera.position,w);string[1].set(bangles.R.root.position,heroW.palmL,camera.position,w)}
      else string.forEach(l=>l.hide())}
    play.update(dt,at,aim?.arm==='R'?heroW.handR:heroW.handL,aligned,camera,aim?{at:bangles[aim.arm].root.position,out:bangles[aim.arm].out}:null);

    if(intro!==null&&landed&&since>1.95)endIntro();

    key.position.copy(lookS).add(tmp.set(-.5,.75,.65).applyQuaternion(camera.quaternion).multiplyScalar(20));key.target.position.copy(lookS);
    W.U.uHero.value.copy(center).sub(camera.position).normalize();
    W.U.uTime.value=time;
    setLight(shown,hemi,key,fog);
    /* in a dark sky the light follows him a little */
    {const lift=w*W.U.uNight.value;hemi.intensity*=1+.75*lift;key.intensity*=1+.25*lift;W.U.uRimUp.value*=1+1.6*lift}
    rain(W.U.uRain.value*(reduced?0:1),time,camera,vel);beacon(shown,reduced?0:time);A_.setRain(W.U.uRain.value);
    W.U.uPower.value=clamp(1-Math.abs(shown-1)*1.6);

    groups.forEach((gr,i)=>gr.visible=Math.abs(i-shown)<.985);
    cranes.forEach((c,i)=>c.forEach(g=>g.visible=Math.abs(i+.5-shown)<1.6));
    fx.forEach((f,i)=>{if(f&&groups[i].visible)f(time,heroW,reduced,at===i&&since>.15)});
    if(!reduced)city.traffic(time);
    const i_=Math.round(u),live=intro===null&&Math.abs(u-i_)<.3&&(reduced||at===i_||(at===null&&goal===i_&&(dir>0?leg+1===i_&&legs[leg].T-tau<.8:leg===i_&&tau<.8)));
    if(store.get().shown!==(live?i_:null))store.set({shown:live?i_:null});

    const [hx,hy]=toScreen(heroW.chest),p_=postMat.uniforms;
    p_.uTime.value=reduced?0:time;p_.uWipe.value=wipe;p_.uPull.value=pull;p_.uSplit.value=reduced?0:(hit?9*Math.exp(-since*6):0)+sense*(senseFor>0?1.6:0);p_.uSpeed.value=reduced?0:w*clamp((speed-20)/14)*.5;p_.uFocus.value.set(hx/width,1-hy/height);
    if(level<2||wipe>0||pull>0){renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(postScene,postCam)}
    else renderer.render(scene,camera);
    /* too slow twice in a row: fewer pixels. Fast again for a good while: sharpness comes back, but only once, so it never flickers between the two */
    if(!forced&&!snap&&!pull&&raw<120){slow+=raw;frames++;
      if(frames>=80){const mean=slow/frames;slow=frames=0;
        if(mean>27){calm=0;if(++heavy>=2&&level<3){level++;heavy=0;ratio=Math.max(.7,ratio*(level===1?.75:.85));layout()}}
        else{heavy=0;if(mean<18.5&&level>0&&!raised&&++calm>=8){raised=true;level=0;ratio=sharp;layout()}}}}
    snap=false;
  }

  let raf=0,running=false;
  const loop=now=>{frame(now);raf=requestAnimationFrame(loop)};
  const start=()=>{if(!running){running=true;last=performance.now();raf=requestAnimationFrame(loop)}};
  const stop=()=>{running=false;cancelAnimationFrame(raf)};
  /* the city rests while the tab is hidden or somebody is busy at the cover desk */
  const rest=()=>document.hidden||store.get().cover?stop():start(),quiet=store.subscribe(rest);
  document.addEventListener('visibilitychange',rest,{signal});
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();stop();canvas.hidden=true;document.documentElement.classList.remove('gl')},{signal});
  canvas.addEventListener('webglcontextrestored',()=>location.reload(),{signal});
  addEventListener('resize',()=>{if(narrow||canvas.clientWidth!==width||canvas.clientHeight!==height){layout();snap=true;if(!running)frame(performance.now())}},{signal});

  /* test hook: jump to any moment, then step the clock by hand */
  if(location.hash==='#test')(window as any).__test={stop,start,hero,
    leg(i,f=0,d=1){endIntro();leg=i;dir=d;tau=legs[i].T*(d>0?f:1-f);rate=d*PERIOD;at=null;goal=d>0?i+1:i;snap=true;frame(performance.now(),1/60)},
    at(i){endIntro();at=goal=i;since=9;charge=0;snap=true;frame(performance.now(),1/60)},
    intro(){enter();wipe=1;frame(performance.now(),1/60)},
    step(n=1){for(let i=0;i<n;i++)frame(performance.now(),1/60)},
    web:()=>play.head(),boxes:[...city.boxes,...HOUSE?[houseBox(ST[7].p)]:[]],joints:()=>[...joints.values()],hands:()=>[toScreen(heroW.handL),toScreen(heroW.handR)],head:()=>toScreen(headW),body:()=>toScreen(tmp.copy(heroW.chest).setY(heroW.chest.y-.7)),trick(){trick=.001},idle(n=IDLE){idle=n},chill:()=>chill,cam:()=>camera.position.toArray(),camera,shot:(f)=>{f(camera);camera.updateProjectionMatrix();camera.updateMatrixWorld();renderer.setRenderTarget(rt);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(postScene,postCam)},ray:(x,y)=>V(x,y,.5).unproject(camera).sub(camera.position).normalize().toArray(),info:()=>({aligned,aim:play.aim(),at,leg,tau,goal,intro,level,y:center.y,x:center.x,z:center.z,T:legs[leg].T,calls:renderer.info.render.calls}),legs};
  if(intro!==null)enter();
  if(!reduced)wipe=1;
  frame(performance.now(),1/60);
  start();
  return ()=>{stop();quiet();life.abort();document.body.style.cursor='';rt.dispose();old.dispose();renderer.dispose()};
}

/* waits for the hero's body and for the fonts drawn into signs, then starts the city; returns a cleanup */
export function startScene(canvas:HTMLCanvasElement,scroll:Scroll){
  const root=document.documentElement;let stop=()=>{},gone=false,started=false;
  const fail=(err:unknown)=>{console.warn('3D scene unavailable:',err);root.classList.remove('gl')};
  const go=(kit:Kit)=>{if(started||gone)return;started=true;
    try{stop=init(canvas,scroll,kit)}catch(err){fail(err)}
    root.classList.add('ready')};
  let cap=0;const fonts=Promise.race([Promise.allSettled([document.fonts.load('40px Bangers'),document.fonts.load('700 30px "Barlow Condensed"')]),new Promise(r=>{cap=window.setTimeout(r,1500)})]);
  Promise.all([loadKit(),fonts]).then(([kit])=>go(kit),err=>{if(gone)return;fail(err);root.classList.add('ready')});
  return ()=>{gone=true;clearTimeout(cap);stop()};
}
