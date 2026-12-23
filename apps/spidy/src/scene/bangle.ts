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
  ribs||=paint((g,w,h)=>{g.fillStyle='#a3284a';g.fillRect(0,0,w,h);for(let i=0;i<44;i++){const x=(i+.5)*w/44;g.fillStyle=i%2?'#8d93c4':'#e08aa4';for(const e of [0,h]){g.beginPath();g.moveTo(x-7,e);g.lineTo(x+7,e);g.lineTo(x+1.5,h/2);g.lineTo(x-1.5,h/2);g.fill()}}});
  const root=new THREE.Group();root.scale.setScalar(size);scene.add(root);
  const gold=toon(0xf0ae35,{rim:.5,rimColor:0xfff0c0}),hollow=toon(0x7a5220,{side:THREE.BackSide});
  const turned=(p:number[][],m:THREE.Material,to:THREE.Object3D,line=.7)=>{const o=new THREE.Mesh(new THREE.LatheGeometry(p.map(([r,y])=>new THREE.Vector2(r,y)),56),m);to.add(o);if(line)ink(o,line);return o};
  /* two short gold drums with rolled rims, the ribbed waist between them, and a hole right through for the wrist */
  const drum=[[.050,.0235],[.0558,.026],[.0568,.029],[.0585,.066],[.061,.0675],[.062,.0705],[.061,.0742],[.0585,.075]];
  turned(drum,gold,root,.6);turned(drum.map(([r,y])=>[r,-y]).reverse(),gold,root,.6);
  turned([[.0558,-.0262],[.0505,-.0185],[.0445,-.0075],[.0425,0],[.0445,.0075],[.0505,.0185],[.0558,.0262]],toon(0xffffff,{map:ribs}),root,.5);
  turned([[.0585,-.075],[.052,-.05],[.0415,0],[.052,.05],[.0585,.075]],hollow,root,0);
  /* the loop of web round the waist */
  const loop=new THREE.Mesh(new THREE.TorusGeometry(.044,.0026,6,32).rotateX(Math.PI/2),flat(0xffffff));root.add(loop);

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
