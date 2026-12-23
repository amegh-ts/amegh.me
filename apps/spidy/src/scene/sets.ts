/* set pieces in each station's frame: +z toward camera, +x screen right, origin at hero feet */
import * as THREE from 'three';
import {store} from '../store';
import {rnd,toon,flat,mesh,ink,im,inkMat,loft,tube,glow,canvasTex,makeBolt,PAL} from './toon';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const NARROW=matchMedia('(max-width:820px)').matches;
const box=(w,h,d,c,x,y,z,p,width=1.4)=>ink(mesh(new THREE.BoxGeometry(w,h,d),typeof c==='number'?toon(c):c,x,y,z,p),width);
const cyl=(r0,r1,h,c,x,y,z,p,n=16)=>ink(mesh(new THREE.CylinderGeometry(r0,r1,h,n),typeof c==='number'?toon(c):c,x,y,z,p),1.4);
/* taut thread between two points, with a light natural sag */
const strand=(g,c=0xfff5e1,n=18,w=.03)=>{const m=makeBolt(g,c,n,w),set=m.set;m.set=(a,b)=>set(a,b,0,1);return m};
function card(w,h,draw,px=256){
  const t=canvasTex(px,Math.round(px*h/w),draw);
  return new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide}));
}
const label=(text,w,bg='#fff5e1',fg='#0d0b1a')=>card(w,w*.3,(g,W,H)=>{g.fillStyle=bg;g.fillRect(0,0,W,H);g.strokeStyle='#0d0b1a';g.lineWidth=16;g.strokeRect(0,0,W,H);
  g.fillStyle=fg;g.font=`${H*.66}px Bangers, Impact, sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(text,W/2,H*.55,W*.9)},512);

export function waterTower(g,py){
  cyl(1.55,1.55,.22,0x2c2730,0,-.11,0,g,28);
  mesh(new THREE.CircleGeometry(1.3,28),toon(0x3d3640),0,.004,0,g).rotation.x=-Math.PI/2;
  for(const [r,c] of [[1.42,0xc8202c],[.62,0x8a8088]])mesh(new THREE.RingGeometry(r-.06,r,40),flat(c),0,.008,0,g).rotation.x=-Math.PI/2;
  cyl(.3,.3,.1,0x0d0b1a,-.85,.05,-.55,g,14);
  cyl(1.45,1.4,2.3,0x9a6240,0,-1.37,0,g,28);
  for(const y of [-.55,-1.4,-2.25])ink(mesh(new THREE.TorusGeometry(1.46,.07,6,40),toon(0x3a3140),0,y,0,g)).rotation.x=Math.PI/2;
  for(const x of [-.22,.22])box(.05,3,.05,0xfff5e1,x,-1.4,1.52,g,.8);
  for(let y=-2.8;y<0;y+=.34)box(.48,.04,.04,0xfff5e1,0,y,1.52,g,.6);
  cyl(1.65,1.65,.22,0x0d0b1a,0,-2.63,0,g,28);
  for(let i=0;i<4;i++){const a=i*Math.PI/2+.6,x=Math.cos(a)*1.15,z=Math.sin(a)*1.15;box(.2,2.9,.2,0x0d0b1a,x,-4.15,z,g,1)}
}

/* small floating dock packed for a trip: luggage, signpost, life ring */
export function dock(g,py){
  box(5,.3,4,0xe9b27a,0,-.17,-.3,g);
  for(let i=1;i<8;i++)mesh(new THREE.BoxGeometry(4.98,.02,.05),flat(0x8a5a3c),0,-.008,-2.3+i*.5,g);
  for(const z of [-2.3,1.7])box(5.2,.36,.16,0xfff5e1,0,-.17,z,g);for(const x of [-2.55,2.55])box(.16,.36,4.1,0xfff5e1,x,-.17,-.3,g);
  /* gangway toward the viewer */
  box(1.7,.2,9,0xd99c66,-1.5,-.2,6.2,g);for(let i=0;i<14;i++)mesh(new THREE.BoxGeometry(1.68,.02,.05),flat(0x8a5a3c),-1.5,-.09,2.1+i*.6,g);
  for(const [x,z] of [[-2.35,-2.1],[2.35,-2.1],[2.35,1.5],[-2.35,1.5]]){cyl(.17,.2,py+2,0xfff5e1,x,-(py+2)/2+.62,z,g,12);cyl(.21,.21,.24,0xc8202c,x,.5,z,g,12)}
  /* signpost */
  const post=new THREE.Group();post.position.set(NARROW?1.55:1.75,0,-1.5);g.add(post);cyl(.06,.07,3.1,0x1b1820,0,1.55,0,post,10);ink(mesh(new THREE.SphereGeometry(.12,14,10),toon(0xc8202c),0,3.15,0,post));
  ([['BEACH',2.7,-.12,'#c8202c','#fff5e1'],['HILLS',2.18,.14,'#fff5e1','#0d0b1a'],['CITY',1.66,-.08,'#1b1820','#fff5e1']] as [string,number,number,string,string][]).forEach(([t,y,r,bg,fg],k)=>{const l=label(t,1.35,bg,fg);l.position.set(k%2?.28:-.28,y,.1);l.rotation.z=r;post.add(l)});
  /* luggage */
  const bag=(w,h,d,c,x,y,z,r)=>{const b=new THREE.Group();b.position.set(x,y,z);b.rotation.y=r;g.add(b);box(w,h,d,c,0,h/2,0,b);
    for(const s of [-1,1])box(.07,h+.03,d+.03,0xfff5e1,s*w*.28,h/2,0,b,.5);
    ink(mesh(new THREE.TorusGeometry(.12,.025,6,14,Math.PI),toon(0x1b1820),0,h,0,b),.7)};
  bag(1.15,.62,.42,0xc8202c,-1.65,0,-1.35,.25);bag(.95,.5,.38,0x1b1820,-1.6,.63,-1.35,.05);bag(.55,.8,.34,0xff5c52,-2.05,0,-.45,.5);
}

/* 1: a steel beam slung over the avenue, with a sign under it */
export function beam(g,yaw){
  const b=new THREE.Group();b.rotation.y=yaw;g.add(b);const steel=0xc8202c,X=3.6,SX=NARROW?.7:1.9;
  box(8.4,.12,1.05,steel,0,-.06,0,b,1.4);box(8.4,.42,.2,steel,0,-.33,0,b,1);box(8.4,.12,1.05,steel,0,-.6,0,b,1.4);
  for(const x of [-3.9,-2.6,-1.3,0,1.3,2.6,3.9])box(.08,.42,.9,0x8c1420,x,-.33,0,b,.6);
  const rope=(p,q,r)=>{const m=ink(mesh(new THREE.CylinderGeometry(r,r,p.distanceTo(q),7),toon(0x4a4a58),0,0,0,b),.8);m.position.copy(p).add(q).multiplyScalar(.5);m.quaternion.setFromUnitVectors(V(0,1,0),q.clone().sub(p).normalize())};
  const top=V(0,9.5,-.35);for(const s of [-1,1]){rope(V(s*X,0,-.35),top,.045);box(.3,.34,1.2,0x4a4a58,s*X,-.33,0,b,.8)}
  rope(top,V(0,46,-.35),.07);ink(mesh(new THREE.TorusGeometry(.26,.08,8,18),toon(0xfff5e1),0,9.6,-.35,b),1);
  for(const s of [-1,1])rope(V(SX+s*1.1,-.66,0),V(SX+s*1.1,-1.35,0),.03);
  const l=label('BOOK A SESSION',3,'#1b1820','#fff5e1');l.position.set(SX,-1.8,.06);b.add(l);
  return null;
}

/* 2: messages drop into the ledger and become rows, clear of the hero */
export function ledger(g){
  const wall=new THREE.Group();wall.position.set(NARROW?-2.5:-3.9,1.7,-4.4);wall.rotation.y=.24;wall.scale.setScalar(.84);g.add(wall);
  box(4.6,5,.2,0xfff5e1,0,0,-.14,wall,2);
  box(4.6,.7,.24,0xc8202c,0,2.15,-.12,wall);
  for(const x of [-2,2])cyl(.05,.05,40,0x0d0b1a,x,22.4,-.14,wall,6);
  const head=label('THE LEDGER',2.6,'#1b1820','#fff5e1');head.position.set(0,2.15,.04);wall.add(head);
  const cols=[0xc8202c,0x1b1820,0xff5c52,0x8a8088];
  const slot=i=>V(0,1.4-i*.55,.06);
  for(let i=0;i<7;i++){const p=slot(i);mesh(new THREE.BoxGeometry(4.1,.03,.02),flat(0xb9a98a),0,p.y-.27,0,wall)}
  const bubble=c=>{const s=new THREE.Shape(),w=.62,h=.36,r=.16;
    s.moveTo(-w+r,h);s.lineTo(w-r,h);s.quadraticCurveTo(w,h,w,h-r);s.lineTo(w,-h+r);s.quadraticCurveTo(w,-h,w-r,-h);s.lineTo(-w*.25,-h);s.lineTo(-w*.62,-h-.24);s.lineTo(-w*.55,-h);s.lineTo(-w+r,-h);s.quadraticCurveTo(-w,-h,-w,-h+r);s.lineTo(-w,h-r);s.quadraticCurveTo(-w,h,-w+r,h);
    const geo=new THREE.ExtrudeGeometry(s,{depth:.12,bevelEnabled:false,curveSegments:5});geo.translate(0,0,-.06);
    const m=ink(mesh(geo,toon(0xfff5e1),0,0,0,g),1.6);
    for(let k=0;k<2;k++)mesh(new THREE.BoxGeometry(k?.5:.82,.085,.02),flat(k?c:0x1b1820),k?-.16:0,.11-k*.22,.075,m);return m};
  const row=c=>{const r=new THREE.Group();mesh(new THREE.CircleGeometry(.17,16),flat(c),-1.7,0,.02,r);
    mesh(new THREE.PlaneGeometry(1.7,.11),flat(0x1b1820),-.45,.08,.02,r);mesh(new THREE.PlaneGeometry(1.1,.08),flat(0x9a8fb8),-.75,-.11,.02,r);
    mesh(new THREE.PlaneGeometry(.7,.2),flat(c),1.45,0,.02,r);wall.add(r);return r};
  const items=Array.from({length:7},(_,i)=>({b:bubble(cols[i%4]),r:row(cols[i%4]),x:rnd(-1.3,1.3),s:rnd(-.2,.2)}));
  items.forEach(it=>{g.remove(it.b);it.b.userData.airy=true;wall.add(it.b)});
  return (t,hero,calm,near)=>{
    items.forEach((it,i)=>{
      const q=calm?(i<5?1:0):(t*.12+i/7)%1,p=slot(i),done=q>.42;
      it.r.position.copy(p);it.r.visible=done&&q<.985;it.b.visible=near&&q<.45&&!calm;
      if(done){const k=Math.min(1,(q-.42)*16);it.r.scale.setScalar(1+Math.sin(k*Math.PI)*.12)}
      const k=Math.min(1,q/.42),e=k*k*(3-2*k),out=Math.max(0,(q-.42)/.03);
      /* down past the side of the board, then in under the title */
      {const z=1-e;it.b.position.set((NARROW?-1:1)*(z*z*(3+it.x*.3)+2*z*e*3.1)-.2*e*e,z*z*8+2*z*e*(p.y+.2)+p.y*e*e,.55-.2*e)}
      it.b.rotation.set(0,0,it.s*(1-e)+Math.sin(t*2.4+i)*.06*(1-e));it.b.scale.setScalar(Math.max(.001,(.95-.3*e)*(1-out)));
    });
  };
}

/* 3: a bay full of trips. A seaplane flies from pin to pin and draws the route behind it */
export function travel(g,py){
  const SEA=-py;
  const isle=(x,z,r,ground)=>{const o=new THREE.Group();o.position.set(x,SEA,z);g.add(o);
    /* shallow water, foam, then land */
    mesh(new THREE.CylinderGeometry(r*1.55,r*1.55,.1,40),flat(0x4fc3d9),0,.18,0,o);mesh(new THREE.CylinderGeometry(r*1.22,r*1.22,.1,40),flat(0xe8fbff),0,.24,0,o);
    cyl(r*.94,r*1.1,.75,0xf4d9a0,0,.45,0,o,28);if(ground)cyl(r*.66,r*.82,.4,ground,0,.95,0,o,24);return o};
  const palm=(o,x,z,h,tilt)=>{const t=new THREE.Group();t.position.set(x,.8,z);t.rotation.z=tilt;o.add(t);cyl(.09,.15,h,0x9a6240,0,h/2,0,t,8);
    for(let i=0;i<7;i++){const a=i/7*Math.PI*2,leaf=new THREE.Group();leaf.position.y=h;leaf.rotation.order='YXZ';leaf.rotation.set(.5,a,0);t.add(leaf);const m=ink(mesh(new THREE.ConeGeometry(.24,1.35,5),toon(i%2?0x2f9e5b:0x46b86a),0,0,.62,leaf),1);m.rotation.x=Math.PI/2;m.scale.z=.3}};
  /* beach */
  const A=isle(-6.2,-15,2.7,0);palm(A,-1,-.5,2.6,.22);palm(A,.2,-1.1,3.3,-.1);palm(A,1.3,-.2,2.1,-.3);
  {const u=new THREE.Group();u.position.set(.2,.8,1.1);u.rotation.z=-.2;A.add(u);cyl(.04,.04,1.3,0xfff5e1,0,.65,0,u,6);for(let i=0;i<8;i++)mesh(new THREE.ConeGeometry(.95,.45,3,1,true,i*Math.PI/4,Math.PI/4),toon(i%2?0xfff5e1:0xc8202c,{side:THREE.DoubleSide}),0,1.4,0,u)}
  /* hills */
  const B=isle(5.2,-25,3.9,0x5fae5a);
  for(const [x,z,r,h] of [[-.9,-.4,2,4.6],[1.3,-.9,1.7,3.5],[.5,.9,1.3,2.1]]){ink(mesh(new THREE.ConeGeometry(r,h,7),toon(0x6d6a86),x,.9+h/2,z,B),1.6);if(h>3)ink(mesh(new THREE.ConeGeometry(r*.36,h*.34,7),toon(0xffffff),x,.92+h*.835,z,B),1)}
  for(const [x,z] of [[-2.1,1.1],[-1.4,1.8],[2.2,1],[1.7,1.8]])ink(mesh(new THREE.ConeGeometry(.42,1.2,7),toon(0x2f8f55),x,1.7,z,B),1);
  /* old town */
  const T=isle(NARROW?8.6:10,-19,2.8,0xd8c4a8);
  for(const [x,z,w,h,c,dome] of [[-1.2,.2,1.1,1.9,0xfff5e1,0],[0,-.5,1.3,3.1,0xfff5e1,1],[1.2,.1,1,2.2,0xffd9c4,0],[.3,1,1.2,1.3,0xfff5e1,0],[-.7,-1,.7,4,0xfff5e1,1]]){box(w,h,w,c,x,1+h/2,z,T,1.2);
    if(dome)ink(mesh(new THREE.SphereGeometry(w*.52,18,10,0,Math.PI*2,0,Math.PI/2),toon(0xc8202c),x,1+h,z,T),1.2);else box(w+.14,.14,w+.14,0xc8202c,x,1+h,z,T,1);
    for(let k=0;k<Math.floor(h/.8);k++)mesh(new THREE.PlaneGeometry(w*.26,.36),flat(0x3d3640),x,1.55+k*.8,z+w/2+.01,T)}
  /* map pins */
  const tops=[[A,3,NARROW?4.8:5.4],[B,.1,6.3],[T,0,NARROW?5.6:6.1]].map(([o,,h]:any)=>V(o.position.x,SEA+h,o.position.z));
  const pins=tops.map(p=>{const o=new THREE.Group();o.position.copy(p);g.add(o);
    ink(mesh(new THREE.SphereGeometry(.62,22,16),toon(0xc8202c,{rim:.5,rimColor:0xffc2c8}),0,.95,0,o),1.6);const c=ink(mesh(new THREE.ConeGeometry(.5,1.05,18),toon(0xc8202c),0,.26,0,o),1.6);c.rotation.x=Math.PI;
    mesh(new THREE.CircleGeometry(.27,20),flat(0xfff5e1),0,.97,.63,o);return o});
  /* loop through the pins and back past the dock */
  const way=new THREE.CatmullRomCurve3([tops[0].clone().add(V(0,2.2,.6)),V(-1.4,5.4,-20),tops[1].clone().add(V(0,2.2,.6)),V(8,6.4,-23),tops[2].clone().add(V(0,2.2,.6)),V(NARROW?7:10,4.2,-12),V(3,4.7,-9.5),V(-4,4.6,-10)],true,'centripetal');
  const stops=tops.map(p=>{let best=0,d=1e9;for(let i=0;i<200;i++){const q=way.getPointAt(i/200).distanceTo(p);if(q<d){d=q;best=i/200}}return best});
  const N=96,dots=new THREE.InstancedMesh(new THREE.SphereGeometry(.085,8,6),flat(0xffffff),N),M=new THREE.Matrix4(),spots=Array.from({length:N},(_,i)=>way.getPointAt(i/N));dots.frustumCulled=false;g.add(dots);
  /* seaplane, nose along +z */
  const plane=new THREE.Group(),tilt=new THREE.Group();g.add(plane);plane.add(tilt);tilt.scale.setScalar(.72);
  const hull=loft([[-1.7,.1,.14],[-1.2,.2,.26],[0,.36,.42],[.9,.38,.42],[1.45,.27,.3],[1.62,.14,.16]],{n:20});hull.rotateX(Math.PI/2);im(hull,toon(0xfff5e1),0,0,0,tilt);
  box(4.6,.09,.8,0xc8202c,0,.5,.35,tilt);box(1.5,.07,.42,0xc8202c,0,.12,-1.5,tilt);box(.07,.75,.5,0xc8202c,0,.42,-1.5,tilt);
  box(.5,.26,.5,0x1b1820,0,.36,.85,tilt,1);
  for(const s of [-1,1]){const f=loft([[-.9,.05,.05],[-.6,.13,.12],[.6,.15,.13],[1,.05,.05]],{n:12});f.rotateX(Math.PI/2);im(f,toon(0x1b1820),s*.55,-.72,.3,tilt);for(const z of [-.1,.7])box(.06,.5,.06,0x1b1820,s*.45,-.45,z,tilt,.6)}
  const prop=box(1.3,.12,.04,0x1b1820,0,0,1.7,tilt,.6);mesh(new THREE.SphereGeometry(.11,10,8),flat(0xc8202c),0,0,1.72,tilt);
  /* hot-air balloons */
  const balloons=[[-10.3,5.6,-25,1,0],[NARROW?-1.4:-2.4,NARROW?5.2:7.2,-34,1,2],[NARROW?5:5.6,NARROW?6.6:8.4,-42,1.15,4]].map(([x,y,z,k,f])=>{const o=new THREE.Group();o.position.set(x,y,z);o.scale.setScalar(k);g.add(o);
    const tex=canvasTex(256,16,(c,W,H)=>{for(let i=0;i<12;i++){c.fillStyle=['#c8202c','#fff5e1','#c8202c','#1b1820'][(i+f)%4];c.fillRect(i*W/12,0,W/12+1,H)}});
    im(loft([[-1.75,.32,.32],[-1.2,.85,.85],[-.5,1.4,1.4],[.2,1.62,1.62],[.9,1.4,1.4],[1.35,.9,.9],[1.55,.4,.4]],{n:36}),toon(0xffffff,{map:tex}),0,0,0,o,1.6);
    box(.55,.4,.55,0x9a6240,0,-2.75,0,o,1.2);for(const a of [-1,1])for(const b of [-1,1])mesh(new THREE.CylinderGeometry(.015,.015,.95,4),flat(0x1b1820),a*.25,-2.15,b*.25,o);
    return {o,y,f}});
  const p=V(),q=V();
  return (t,hero,calm)=>{
    const k=calm?.3:(t*.045)%1;
    way.getPointAt(k,p);way.getTangentAt(k,q);plane.position.copy(p);plane.rotation.set(0,Math.atan2(q.x,q.z),0);
    const next=way.getTangentAt((k+.02)%1),turn=Math.atan2(q.x*next.z-q.z*next.x,q.x*next.x+q.z*next.z);
    tilt.rotation.set(-Math.asin(Math.max(-1,Math.min(1,q.y))),0,Math.max(-.6,Math.min(.6,turn*3))+(calm?0:Math.sin(t*1.7)*.03));prop.rotation.z=calm?.4:t*31;
    /* route: a dotted line that fades out behind the plane */
    for(let i=0;i<N;i++){const age=((k-i/N)%1+1)%1,z=age<.012?0:Math.max(0,1-age/.62);M.makeScale(z,z,z).setPosition(spots[i]);dots.setMatrixAt(i,M)}dots.instanceMatrix.needsUpdate=true;
    pins.forEach((o,i)=>{const since=((k-stops[i])%1+1)%1/.045,hop=calm||since>1.6?0:Math.abs(Math.sin(since*Math.PI*1.9))*Math.exp(-since*1.8);o.position.y=tops[i].y+hop*1.1+(calm?0:Math.sin(t*1.5+i*2)*.08);o.scale.setScalar(1+hop*.3)});
    balloons.forEach(({o,y,f})=>{o.position.y=y+(calm?0:Math.sin(t*.5+f)*.35);o.rotation.y=t*.08+f});
  };
}

/* 4: he works the task board by hand: web a card, rip it off, catch it, throw it onto the next column */
/* the board stands to his right at an angle, DONE closest to him */
export const BOARD={x:NARROW?-2.45:-3.9,z:NARROW?-2.7:-2,turn:.45,size:NARROW?.76:.85,half:NARROW?2.35:2.95};
/* one move, in seconds. The hero and the card read the same clock */
export const WORK={shoot:.5,hit:.6,tear:1,grab:1.42,toss:2.2,land:2.5,length:3.9};
/* [card, from column, from row, to column, to row] */
const MOVES=[[2,1,0,2,0],[0,0,0,1,0],[3,1,1,2,1],[1,0,1,1,1],[0,1,0,2,2],[1,1,1,2,3]];
const HOME=[[0,0],[0,1],[1,0],[1,1]];
export function board(parent){
  const g=new THREE.Group();g.position.set(BOARD.x,0,BOARD.z);g.rotation.y=BOARD.turn;g.scale.setScalar(BOARD.size);parent.add(g);
  const heads:[string,number][]=[['TO DO',0xc8202c],['DOING',0x8c1420],['DONE',0x3d3640]],X=NARROW?[-1.55,0,1.55]:[-1.95,0,1.95],W=NARROW?.72:.9;
  const cols=heads.map(([name,c]:[string,number],i)=>{const col=new THREE.Group();col.position.set(X[i],0,0);col.scale.x=W;g.add(col);
    box(2.05,4.2,.16,0x1b1820,0,1.9,-.12,col,1.6);box(2.15,.62,.2,c,0,3.85,-.08,col);
    const l=label(name,1.5,'#fff5e1');l.position.set(0,3.85,.06);col.add(l);
    for(const x of [-.8,.8])box(.12,.5,.12,0x0d0b1a,x,-.3,-.12,col,.8);return col});
  const tags=['#c8202c','#1b1820','#8c1420','#8a8088'];
  const make=n=>{const m=card(1.75,.72,(q,w,h)=>{q.fillStyle='#fff5e1';q.fillRect(0,0,w,h);q.strokeStyle='#0d0b1a';q.lineWidth=12;q.strokeRect(0,0,w,h);
    q.fillStyle=tags[n%4];q.fillRect(18,18,62,16);q.fillStyle='#1b1820';q.fillRect(18,48,w*.72,12);q.fillStyle='#9a8fb8';q.fillRect(18,70,w*.45,9)});g.add(m);return m};
  const slot=(c,r,out)=>out.set(X[c],3.05-r*.86,.0);
  const cards=[0,1,2,3].map(make);
  /* the backlog that waits its turn */
  const backlog=[[0,2,6],[0,3,7],[1,2,4],[1,3,5]].map(([c,r,n])=>{const m=make(n);slot(c,r,m.position);m.scale.x=W;return {c,m}});
  const line=strand(g,0xffffff,20,.042),blob=mesh(new THREE.SphereGeometry(.1,10,8),flat(0xffffff),0,0,0,g);
  const pop=mesh(new THREE.RingGeometry(.86,1,28),flat(0xffffff,{transparent:true,depthWrite:false}),0,0,.12,g);
  const from=V(),to=V(),palm=V(),fist=V(),grip=V(),p=V(),left=V(),half=.875*W;
  /* where each card was drawn last; a cut-short move glides on from there */
  const seen=cards.map(()=>({p:V(),r:new THREE.Euler(),s:V(1,1,1),t:-9})),home=V(),size=V();let before=0;
  const cl=(v)=>Math.max(0,Math.min(1,v)),es=(a,b,v)=>{const q=cl((v-a)/(b-a));return q*q*(3-2*q)},K=WORK;
  return (t,hero,calm,near)=>{
    const clock=calm?0:hero.haul,n=Math.floor(clock/K.length),s=clock-n*K.length,round=n%MOVES.length,[who,c0,r0,c1,r1]=MOVES[round];
    g.updateWorldMatrix(true,false);
    if(hero.hauling){g.worldToLocal(palm.copy(hero.palmL));g.worldToLocal(fist.copy(hero.handR))}
    const since=s-K.land,shake=since>0?Math.exp(-since*7)*Math.sin(since*38):0,strain=es(K.hit+.06,K.tear,s)*(s<K.tear?1:Math.exp(-(s-K.tear)*9)*Math.cos((s-K.tear)*30));
    /* a column leans with the pull and rocks when hit; its cards lean with it */
    const tilt=i=>(i===c1?-.035*shake:0)+(i===c0?.03*strain:0);
    cols.forEach((c,i)=>{c.rotation.x=tilt(i)});backlog.forEach(({c,m})=>{const a=tilt(c);m.position.z=.02+m.position.y*Math.sin(a);m.rotation.x=a});
    const cut=Math.abs(clock-before)>.2;before=clock;
    if(cut)cards.forEach((m,k)=>{const q=seen[k];q.p.copy(m.position);q.r.copy(m.rotation);q.s.copy(m.scale);q.t=t});
    cards.forEach((m,k)=>{
      /* where this card rests before the current move */
      let [c,r]=HOME[k];for(let i=0;i<round;i++)if(MOVES[i][0]===k)[c,r]=[MOVES[i][3],MOVES[i][4]];
      slot(c,r,m.position);m.rotation.set(0,0,0);m.scale.set(W,1,1);
      if(round===0&&n>0&&s<.55){
        /* finished round: done cards drop off, fresh ones are pinned up */
        const last=MOVES.filter(q=>q[0]===k).pop()!;
        if(s<.36){slot(last[3],last[4],m.position);const f=Math.max(0,s-k*.03);m.position.y-=f*f*22;m.position.z+=f*1.2;m.rotation.set(f*3,0,(k%2?1:-1)*f*2)}
        else{const z=Math.max(.001,es(.36,.5,s));m.scale.set(W*z,z,1)}
        return}
      if(k!==who){const a=tilt(c);m.rotation.x=a;m.position.z=.02+m.position.y*Math.sin(a);return}
      slot(c0,r0,from);slot(c1,r1,to);
      if(s<K.tear){
        /* the web tugs one edge loose while the far edge still sticks */
        const jolt=s>K.hit?Math.exp(-(s-K.hit)*16)*Math.sin((s-K.hit)*60)*.05:0,a=.62*es(K.hit+.06,K.tear,s)**2+jolt;
        m.rotation.y=-a;m.position.x+=half*(Math.cos(a)-1);m.position.z+=half*Math.sin(a)+m.position.y*Math.sin(tilt(c0));left.copy(m.position)
      }else if(s<K.grab){
        /* ripped off: tumbles along an arc into the open hand */
        const q=(s-K.tear)/(K.grab-K.tear),e=q*(.55+.45*q);p.copy(palm);p.x-=.5;p.y+=.02;
        m.position.lerpVectors(left,p,e);m.position.y+=Math.sin(q*Math.PI)*.75;m.position.z+=Math.sin(q*Math.PI)*.5;
        m.rotation.set(-.55*Math.sin(q*Math.PI)-.2*q,-.62*(1-q)+.35*q,.95*Math.sin(q*Math.PI)*(1-q)-.4*Math.sin(q*Math.PI)*q+.1*q);const z=1-.22*q;m.scale.set(W*z,z,1)
      }else if(s<K.toss){
        const hold=1-es(1.62,1.86,s),dip=Math.exp(-(s-K.grab)*12);
        /* held by its near edge, clear of his face */
        m.position.copy(palm);m.position.x-=.5*hold;m.position.y+=.02*hold+.08*(1-hold);m.rotation.set(-.2-.75*(1-hold)-.3*dip,.35,.1-.35*(1-hold));m.scale.set(W*.78,.78,1);left.copy(m.position)
      }else if(s<K.land){
        /* thrown flat and spinning, straightens as it hits */
        const q=(s-K.toss)/(K.land-K.toss);m.position.lerpVectors(left,to,q);m.position.y+=Math.sin(q*Math.PI)*.22;
        m.rotation.set(-.95*(1-q*q),.35*(1-q),-.25*(1-q)-Math.PI*2*(1-q));m.rotation.z+=Math.PI*2;const z=.78+.22*q;m.scale.set(W*z,z,1)
      }else{
        const w=Math.exp(-since*6);m.position.copy(to);m.rotation.z=.13*w*Math.sin(since*24);const z=1+.16*Math.exp(-since*14);m.scale.set(W*z,2-z,1)
      }
      m.position.z+=.02;
    });
    if(!calm)cards.forEach((m,k)=>{const q=seen[k],f=(t-q.t)/.45;if(f<0||f>=1)return;const e=es(0,1,f);
      home.copy(m.position);size.copy(m.scale);m.position.lerpVectors(q.p,home,e);m.position.z+=Math.sin(e*Math.PI)*.35*Math.min(1,q.p.distanceTo(home));m.scale.lerpVectors(q.s,size,e);
      m.rotation.set(q.r.x+(m.rotation.x-q.r.x)*e,q.r.y+(m.rotation.y-q.r.y)*e,q.r.z+(m.rotation.z-q.r.z)*e)});
    /* web: loose edge of the card to his fist */
    const m=cards[who];grip.set(.8,0,.04).applyEuler(m.rotation);grip.x*=m.scale.x;grip.add(m.position);
    if(s<K.toss-.25&&s<K.grab)g.localToWorld(hero.card.copy(grip));
    slot(c1,r1,to);g.localToWorld(hero.goal.copy(to));
    line.visible=near&&!calm&&hero.hauling&&s>K.shoot&&s<K.grab-.12;blob.visible=line.visible&&s>K.hit;blob.position.copy(grip);
    if(line.visible){if(s<K.hit)grip.lerpVectors(fist,grip,(s-K.shoot)/(K.hit-K.shoot));line.set(fist,grip)}
    pop.visible=near&&since>0&&since<.28;if(pop.visible){const q=since/.28;pop.position.set(to.x,to.y,.14);pop.scale.set(.6+q*1.1,.35+q*.8,1);(pop.material as THREE.MeshBasicMaterial).opacity=1-q}
  };
}

/* 5: powers as charged orbs on a tilted web orbit */
export function orbs(g){
  const list:[string,number][]=[['FRONTEND',0xc8202c],['BACKEND',0xfff5e1],['MOBILE',0xff5c52],['DATA',0x1b1820],['CLOUD',0xfff5e1],['PAYMENTS',0xff5c52],['QUALITY',0x8c1420]];
  const items=list.map(([name,c]:[string,number])=>{const o=new THREE.Group();g.add(o);
    ink(mesh(new THREE.SphereGeometry(.34,20,14),toon(c,{emissive:c,emissiveIntensity:.3,rim:.9,rimColor:0xffffff}),0,0,0,o),1.6);
    glow(c,1.5,.5,o);
    const ring=mesh(new THREE.TorusGeometry(.52,.025,5,32),flat(0xfff5e1),0,0,0,o);
    const l=label(name,NARROW?(Math.min(innerWidth,innerHeight*.6)<350?1.6:1.3):1.15);l.position.set(0,-.62,.1);o.add(l);
    const b=strand(g,c,12,.012);return {o,ring,b}});
  const chest=V();
  return {items:items.map(it=>it.o),update:(t,hero,calm,near)=>{
    g.updateMatrixWorld();g.worldToLocal(chest.copy(hero.chest));
    items.forEach((it,i)=>{const sway=calm?0:Math.sin(t*.45)*.07+Math.sin(t*.7+i*2)*.015,q=[-128,-90,-52,40,77,113,147][i]*Math.PI/180+sway;
      it.o.position.set(Math.sin(q)*(NARROW?1.95:2.75),1.85+Math.cos(q)*1.9+(calm?0:Math.sin(t*1.4+i)*.07),Math.sin(q*3)*.35-.5+(it.o.scale.x-1)*2);
      const k=it.o.scale.x+((store.get().power===i?1.4:1)-it.o.scale.x)*.2;it.o.scale.setScalar(k);
      it.ring.rotation.set(t*1.3+i,t*.9,0);
      it.b.visible=near;it.b.set(chest,it.o.position,.02,Math.floor(t*10)+i);
    });
  }};
}

/* cranes that carry the swing anchors, so every thread is tied to something */
export function crane(scene,leg,n){
  const g=new THREE.Group(),an=leg.anchors[n],s=leg.sides[n];scene.add(g);
  g.position.set(an.x,0,an.z);g.rotation.y=Math.atan2(-leg.left.z*s,leg.left.x*s);
  const steel=toon(0xb8202c),X=9,H=an.y+.9;
  for(const x of [-.5,.5])for(const z of [-.5,.5])box(.16,H+3,.16,steel,X+x,H/2-1,z,g,1);
  for(let y=1.5;y<H;y+=2.2){box(1.1,.1,.1,steel,X,y,.5,g,.7);const d=box(.08,2.3,.08,steel,X,y+1.1,.5,g,.7);d.rotation.z=(y/2.2|0)%2?.45:-.45}
  box(X+5,.18,.18,steel,X/2+1.5,H,-.35,g,1);box(X+5,.18,.18,steel,X/2+1.5,H,.35,g,1);box(X+3,.14,.14,steel,X/2+1,H+1.1,0,g,1);
  for(let x=0;x<X+3;x+=1.5){const d=box(.07,1.5,.07,steel,x,H+.55,0,g,.6);d.rotation.z=(x/1.5)%2?.75:-.75}
  box(1.5,1.3,1.3,0x1b1820,X,H-.8,0,g);box(1.4,1.2,1.2,0x56607c,X+3.8,H-.5,0,g);
  box(.5,.6,.9,0x1b1820,0,H-.45,0,g);ink(mesh(new THREE.TorusGeometry(.24,.07,8,18),toon(0xc8202c),0,H-.9,0,g));
  return g;
}
/* ring of dust kicked up by a landing */
export function makeDust(scene){
  const geo=new THREE.IcosahedronGeometry(1,1),m=toon(0xe9c9b8),p=Array.from({length:14},(_,i)=>{const o=ink(mesh(geo,m,0,0,0,scene),1);o.visible=false;return {o,a:i/14*6.283+rnd(.3),r:rnd(.8,1.3)}});
  return {update(s,c,hip){p.forEach(({o,a,r})=>{const f=s/.6;o.visible=f<1;if(f>=1)return;const e=1-(1-f)**3,d=.6+1.5*e*r;
    o.position.set(c.x+Math.cos(a)*d,c.y-hip+.12+.35*e*r,c.z+Math.sin(a)*d);{const k=.13*r*Math.sin(Math.PI*Math.min(1,.18+f*.82));o.scale.set(k*1.5,k*.62,k*1.5)}})}};
}
/* soft contact shadow on the roof below him */
export function makeShade(scene){
  const t=canvasTex(128,128,g=>{const r=g.createRadialGradient(64,64,4,64,64,62);r.addColorStop(0,'rgba(20,10,34,.6)');r.addColorStop(.55,'rgba(20,10,34,.26)');r.addColorStop(1,'rgba(20,10,34,0)');g.fillStyle=r;g.fillRect(0,0,128,128)});
  const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));m.rotation.x=-Math.PI/2;scene.add(m);
  return {update(c,p,hip){const h=c?c.y-hip-p[1]:99,far=c?Math.hypot(c.x-p[0],c.z-p[2]):99;m.visible=h<9&&h>-1&&far<1.2;if(!m.visible)return;
    m.position.set(c.x,p[1]+.025,c.z);const k=Math.max(0,1-h/9);m.scale.setScalar(2.5*(.55+.45*k));m.material.opacity=k}};
}
