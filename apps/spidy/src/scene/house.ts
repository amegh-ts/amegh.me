/* Home at the end of the avenue: a small Kerala house with a tiled roof, on the last rooftop.
   To take it out again, set HOUSE to false. */
import * as THREE from 'three';
import {toon,flat,mesh,ink,glow,canvasTex} from './toon';

export const HOUSE=true;
/* where it stands from the hero's perch, in street axes: [along x, down to the roof, along z] */
const AT=[-3.2,-.5,-4.3],TURN=5*Math.PI/180;
/* what stops a web: [x, z, width, depth, bottom, top] */
export const houseBox=(p:number[])=>[p[0]+AT[0],p[2]+AT[2],5.4,3.7,p[1]+AT[1],p[1]+4.6];

const W=5.2,D=3.3,WALL=3.55,BASE=.32,EAVE=.5,RISE=1.9;

/* hipped roof, each slope with its own upright tile picture */
function hip(){
  const x=W/2+EAVE,z=D/2+EAVE,r=x-z*.95,A=[-x,0,z],B=[x,0,z],C=[x,0,-z],E=[-x,0,-z],P=[-r,RISE,0],Q=[r,RISE,0];
  const pos:number[]=[],uv:number[]=[],tri=(...v:number[][])=>v.forEach(p=>pos.push(...p)),u=(...v:number[])=>v.forEach(n=>uv.push(n));
  const long=2*x,side=2*z,a=(x-r)/2,b=(x+r)/2;
  tri(A,B,Q);u(0,0,long/2,0,b,1);tri(A,Q,P);u(0,0,b,1,a,1);
  tri(C,E,P);u(0,0,long/2,0,b,1);tri(C,P,Q);u(0,0,b,1,a,1);
  tri(B,C,Q);u(0,0,side/2,0,side/4,1);tri(E,A,P);u(0,0,side/2,0,side/4,1);
  tri(A,E,C);u(0,0,0,0,0,0);tri(A,C,B);u(0,0,0,0,0,0);
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.computeVertexNormals();return {g,x,z,r};
}
const tiles=()=>{const t=canvasTex(256,512,(g,w,h)=>{
  g.fillStyle='#b5402c';g.fillRect(0,0,w,h);const rows=8,cols=4;
  for(let j=rows-1;j>=0;j--)for(let i=-1;i<=cols;i++){const cw=w/cols,rh=h/rows,x=(i+(j%2)*.5)*cw,y=j*rh;
    g.fillStyle=['#b5402c','#c24a32','#a93a29'][(i+5+j*2)%3];g.beginPath();g.moveTo(x,y);g.lineTo(x,y+rh*.75);g.quadraticCurveTo(x+cw/2,y+rh*1.25,x+cw,y+rh*.75);g.lineTo(x+cw,y);g.closePath();g.fill();g.strokeStyle='#5f1a16';g.lineWidth=6;g.stroke()}
  });t.wrapS=t.wrapT=THREE.RepeatWrapping;return t};

export function house(stop:THREE.Object3D){
  const home=new THREE.Group(),a=stop.rotation.y;
  home.position.set(AT[0]*Math.cos(a)-AT[2]*Math.sin(a),AT[1],AT[0]*Math.sin(a)+AT[2]*Math.cos(a));home.rotation.y=TURN-a;stop.add(home);
  const box=(w:number,h:number,d:number,c:number,x:number,y:number,z:number,o=1.1)=>ink(mesh(new THREE.BoxGeometry(w,h,d),toon(c),x,y,z,home),o);
  const wood=0x5a3324,lime=0xf6ead2,light=0xffd98a,F=D/2;

  /* red-oxide plinth and step, limewashed walls */
  box(W+.5,BASE,D+.5,0x8c2a20,0,BASE/2,0);box(1.7,.16,.5,0x8c2a20,.95,.08,F+.48);
  box(W,WALL-BASE,D,lime,0,(WALL+BASE)/2,0);box(W+.04,.34,D+.04,0xb5402c,0,BASE+.17,0,.7);

  /* double door, one leaf ajar with the lamp on inside */
  const dx=.95,dh=2.5,dy=BASE+dh/2;
  box(1.62,dh+.16,.12,wood,dx,dy+.06,F+.02);mesh(new THREE.PlaneGeometry(1.36,dh),flat(light),dx,dy,F+.09,home);
  box(.68,dh,.07,0x7a4630,dx-.34,dy,F+.12,.8);
  const leaf=new THREE.Group();leaf.position.set(dx+.68,dy,F+.1);leaf.rotation.y=1.05;home.add(leaf);ink(mesh(new THREE.BoxGeometry(.68,dh,.07),toon(0x7a4630),-.34,0,0,leaf),.8);
  for(const y of [-.62,.55])box(.42,.78,.03,0x5a3324,dx-.34,dy+y,F+.165,.5);

  /* barred windows with warm light, front and avenue side */
  const window_=(w:number,put:THREE.Group)=>{home.add(put);
    ink(mesh(new THREE.BoxGeometry(w+.22,1.42,.1),toon(wood),0,0,0,put),.9);mesh(new THREE.PlaneGeometry(w,1.2),flat(light),0,0,.056,put);
    for(let i=1;i<5;i++)mesh(new THREE.BoxGeometry(.045,1.2,.05),flat(0x3a2018),-w/2+i*w/5,0,.075,put);mesh(new THREE.BoxGeometry(w,.06,.05),flat(0x3a2018),0,.05,.08,put);
    ink(mesh(new THREE.BoxGeometry(w+.4,.09,.26),toon(0xb5402c),0,-.76,.08,put),.7)};
  const front=new THREE.Group();front.position.set(-1.25,2.02,F+.02);window_(1.3,front);
  const side=new THREE.Group();side.position.set(W/2+.02,2.02,0);side.rotation.y=Math.PI/2;window_(1.2,side);

  /* tiled roof with ridge and hip caps, wooden eaves */
  const {g,x,z,r}=hip();ink(mesh(g,toon(0xffffff,{map:tiles()}),0,WALL,0,home),1.4);
  box(2*x+.04,.13,2*z+.04,wood,0,WALL-.03,0);
  const cap=(p:THREE.Vector3,q:THREE.Vector3)=>{const m=ink(mesh(new THREE.CylinderGeometry(.1,.1,p.distanceTo(q),8),toon(0x8c2a20),0,0,0,home),.8);m.position.copy(p).add(q).multiplyScalar(.5);m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),q.clone().sub(p).normalize())};
  const top=(s:number)=>new THREE.Vector3(s*r,WALL+RISE,0);cap(top(-1),top(1));
  for(const s of [-1,1]){for(const k of [-1,1])cap(new THREE.Vector3(s*x,WALL+.02,k*z),top(s));ink(mesh(new THREE.ConeGeometry(.15,.5,8),toon(0x8c2a20),s*r,WALL+RISE+.26,0,home),.8)}

  /* his own web under the eave, with a small spider on a thread */
  const pts:number[]=[],c=[-W/2-.02,WALL-.1],ray=(i:number,d:number)=>{const t=-i/5*Math.PI/2;return [c[0]+Math.cos(t)*d,c[1]+Math.sin(t)*d,F+.05]};
  for(let i=0;i<=5;i++)pts.push(c[0],c[1],F+.05,...ray(i,1.05));for(const d of [.35,.6,.85])for(let i=0;i<5;i++)pts.push(...ray(i,d),...ray(i+1,d));
  const web=new THREE.BufferGeometry();web.setAttribute('position',new THREE.Float32BufferAttribute(pts,3));home.add(new THREE.LineSegments(web,new THREE.LineBasicMaterial({color:0x6a5a62})));
  const drop=new THREE.Group();drop.position.set(-.18,WALL-.1,F+.36);home.add(drop);
  const thread=mesh(new THREE.CylinderGeometry(.012,.012,1,4),flat(0xfff5e1),0,-.5,0,drop),bug=new THREE.Group();drop.add(bug);
  ink(mesh(new THREE.SphereGeometry(.12,12,9),toon(0xc8202c),0,-.1,0,bug),.7);ink(mesh(new THREE.SphereGeometry(.075,10,8),toon(0x1b1820),0,-.25,0,bug),.6);
  for(const s of [-1,1])for(let i=0;i<4;i++){const l=mesh(new THREE.BoxGeometry(.22,.022,.022),flat(0x1b1820),s*.17,-.1-i*.05,0,bug);l.rotation.z=s*(.7-i*.45)}

  /* lamp by the door */
  const lamp=new THREE.Group();lamp.position.set(2.05,WALL-.1,F+.32);home.add(lamp);
  mesh(new THREE.CylinderGeometry(.015,.015,.5,4),flat(0x1b1820),0,-.25,0,lamp);ink(mesh(new THREE.ConeGeometry(.17,.14,8),toon(0x1b1820),0,-.53,0,lamp),.6);
  ink(mesh(new THREE.CylinderGeometry(.11,.09,.24,8),flat(0xffe7a8),0,-.72,0,lamp),.6);const shine=glow(0xffb84d,1.7,.55,lamp,0,-.72,0);

  return (t:number,_hero:unknown,calm:boolean)=>{
    const s=calm?0:1,len=.75+s*Math.sin(t*.6)*.28;
    lamp.rotation.z=s*Math.sin(t*1.3)*.07;shine.material.opacity=.55+s*Math.sin(t*7)*Math.sin(t*2.3)*.06;
    drop.rotation.z=s*Math.sin(t*1.1)*.06;thread.scale.y=len;thread.position.y=-len/2;bug.position.y=-len;
  };
}
