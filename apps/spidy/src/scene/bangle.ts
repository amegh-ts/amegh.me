/* His bangles: spool-shaped, two gold drums joined by a pinched, ribbed waist, hollow for the wrist.
   The one he wears is the very one he throws, same shape and same size. On a thread the web is looped across
   its waist, so it lies crosswise */
import * as THREE from 'three';
import {toon,flat,canvasTex,ink} from './toon';

const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),UP=V(0,1,0);
let ribs:THREE.Texture;
const paint=(draw:(g:CanvasRenderingContext2D,w:number,h:number)=>void)=>{const t=canvasTex(1024,128,draw);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.RepeatWrapping;return t};

/** size: the hero's scale */
export function makeBangle(scene:THREE.Object3D,size:number){
  /* ribs fan out from the pinch toward both drums, rose and slate in turn */
  ribs||=paint((g,w,h)=>{g.fillStyle='#9a5f14';g.fillRect(0,0,w,h);const n=30;for(let i=0;i<n;i++){const x=(i+.5)*w/n,b=w/n*.42;g.fillStyle='#d8952b';g.beginPath();g.ellipse(x,h/2,b,h*.36,0,0,7);g.fill();g.fillStyle='#ffd873';g.beginPath();g.ellipse(x-1.5,h/2,b*.62,h*.31,0,0,7);g.fill();g.fillStyle='#ffe9a6';g.fillRect(x-3.5,h*.3,2.6,h*.36)}g.fillStyle='#b3152a';g.fillRect(0,0,w,11);g.fillRect(0,h-11,w,11)});
  const root=new THREE.Group();root.scale.setScalar(size);scene.add(root);
  const gold=toon(0xf0ae35,{rim:.5,rimColor:0xfff0c0}),hollow=toon(0x7a5220,{side:THREE.BackSide});
  const turned=(p:number[][],m:THREE.Material,to:THREE.Object3D,line=.7)=>{const o=new THREE.Mesh(new THREE.LatheGeometry(p.map(([r,y])=>new THREE.Vector2(r,y)),56),m);to.add(o);if(line)ink(o,line);return o};
  /* two short gold drums with rolled rims, the ribbed waist between them, and a hole right through for the wrist */
  /* rolled rim, a carved band, a red inlay, a second roll by the waist */
  const drum=[[.0505,.0285],[.0548,.0290],[.0570,.0312],[.0570,.0338],[.0548,.0356],[.0552,.0372],[.0572,.0386],[.0588,.0560],[.0580,.0578],[.0596,.0594],[.0626,.0606],[.0642,.0645],[.0642,.0700],[.0622,.0742],[.0590,.0752]];
  turned(drum,gold,root,.6);turned(drum.map(([r,y])=>[r,-y]).reverse(),gold,root,.6);
  for(const e of [-1,1]){const p=[[.0581,.0412],[.0598,.0424],[.0608,.0522],[.0594,.0536]];turned(e>0?p:p.map(([r,y])=>[r,-y]).reverse(),toon(0xffffff,{map:ribs}),root,0)}
  turned([[.0520,-.0290],[.0498,-.0200],[.0478,-.0080],[.0474,0],[.0478,.0080],[.0498,.0200],[.0520,.0290]],toon(0xffffff,{map:ribs}),root,.5);
  turned([[.0585,-.075],[.052,-.05],[.0440,0],[.052,.05],[.0585,.075]],hollow,root,0);
  /* the loop of web round the waist */
  const loop=new THREE.Mesh(new THREE.TorusGeometry(.049,.0026,6,32).rotateX(Math.PI/2),flat(0xffffff));root.add(loop);

  const dir=V(0,1,0),axis=V(1,0,0),at=V(),q=new THREE.Quaternion(),turn=new THREE.Quaternion();let along=0,spin=0,speed=0;
  return {root,
    /** wrist: where it is worn. from/to: the thread, when there is one. want: how far out on it, in metres.
        cross: which way the spool should point, made square to the thread. dip: how far it weighs the thread down */
    update(dt:number,wrist:THREE.Vector3,wristQ:THREE.Quaternion,from:THREE.Vector3,to:THREE.Vector3|null,want:number,pace:number,cross:THREE.Vector3,dip=0,still=false){
      if(to&&to.distanceToSquared(from)>1e-4)dir.subVectors(to,from).normalize();else want=0;
      const step=pace*dt;along=still?0:along+Math.max(-step,Math.min(step,want-along));
      const out=Math.min(1,along/.2),open=out>.3;
      at.copy(from).addScaledVector(dir,along);at.y-=dip*out;root.position.lerpVectors(wrist,at,out);
      axis.copy(cross).addScaledVector(dir,-cross.dot(dir));if(axis.lengthSq()<1e-3)axis.set(1,0,0);q.setFromUnitVectors(UP,axis.normalize());
      speed+=((open?19:0)-speed)*(1-Math.exp(-dt*(open?8:14)));spin+=speed*dt;
      root.quaternion.copy(wristQ).slerp(q,out).multiply(turn.setFromAxisAngle(UP,open?spin:0));
      loop.visible=open;
    },
    get out(){return along}};
}
