/* Nool, the thread-runner: our own hero. This file is his skeleton and how poses drive it; the body he wears is in suit.ts */
import * as THREE from 'three';
import {flat,mesh,PAL} from './toon';
import {dress,type Kit} from './suit';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),D=Math.PI/180;
const L={ua:.33,fa:.31,th:.49,sh:.48};
/* half the distance between the hip joints */
const HX=.105;
/* how much the lens magnifies, so far threads keep their drawn width in close-ups */
export const lens={value:1};

/* view-facing ribbon with an ink edge, used for thread lines */
export function makeLine(scene,color=0xfff6dc){
  const N=24,mk=(c:number,o:number)=>{const g=new THREE.BufferGeometry(),p=new Float32Array((N+1)*6),ix:any[]=[];
    for(let i=0;i<N;i++){const a=i*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}
    g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setIndex(ix);
    const m=mesh(g,flat(c,{side:THREE.DoubleSide}),0,0,0,scene);m.frustumCulled=false;m.visible=false;m.renderOrder=o;return {g,p,m}};
  const edge=mk(PAL.ink,1),core=mk(color,2),pts=Array.from({length:N+1},()=>V()),t=V(),s=V(),e=V();
  return {hide(){edge.m.visible=core.m.visible=false},
    set(a,b,cam,{sag=0,wave=0,width=.05,phase=0,fade=1,edging=1}={}){
      edge.m.visible=core.m.visible=true;
      s.subVectors(b,a).cross(V(0,1,0));if(s.lengthSq()<1e-4)s.set(1,0,0);s.normalize();
      pts.forEach((p,i)=>{const f=i/N,bow=Math.sin(f*Math.PI);p.lerpVectors(a,b,f);p.y-=sag*bow;
        if(wave)p.addScaledVector(s,Math.sin(f*19-phase)*wave*bow)});
      for(let i=0;i<=N;i++){
        t.subVectors(pts[Math.min(N,i+1)],pts[Math.max(0,i-1)]);e.subVectors(cam,pts[i]);const d=e.length();e.divideScalar(d);
        const x=V().crossVectors(t,e).normalize(),thin=i||edging<1?1:.35,w=Math.max(width*.5,d*.0012*lens.value*fade)*thin;
        const q=pts[i];
        for(const [r,k,z] of [[edge,w+d*.0022*lens.value*fade*thin*edging,-.03],[core,w,0]] as const){
          r.p.set([q.x+x.x*k+e.x*z,q.y+x.y*k+e.y*z,q.z+x.z*k+e.z*z,q.x-x.x*k+e.x*z,q.y-x.y*k+e.y*z,q.z-x.z*k+e.z*z],i*6)}
      }
      edge.g.attributes.position.needsUpdate=core.g.attributes.position.needsUpdate=true;
    }};
}

type G2=CanvasRenderingContext2D;
const RED='#d81f30',BLACK='#1f1c25',WHITE='#f3eff2',INK='#16060c';
/* his own mark: an A standing on thread legs */
function mark(g:G2,x:number,y:number,k:number){
  g.save();g.translate(x,y);g.scale(k,k);g.lineJoin=g.lineCap='round';
  const draw=()=>{g.beginPath();g.moveTo(-26,40);g.lineTo(0,-42);g.lineTo(26,40);g.moveTo(-15,12);g.lineTo(15,12);
    for(const s of [-1,1])for(const [ax,ay,bx,by,cx,cy] of [[8,-16,34,-34,44,-14],[17,12,46,0,56,26]]){g.moveTo(s*ax,ay);g.lineTo(s*bx,by);g.lineTo(s*cx,cy)}g.stroke()};
  g.strokeStyle=INK;g.lineWidth=20;draw();g.strokeStyle=WHITE;g.lineWidth=9.5;draw();g.restore();
}
export function makeRunner(kit:Kit){
  const root=new THREE.Group(),body=new THREE.Group();root.add(body);
  const bones:Record<string,THREE.Object3D>={},rest=kit.rest;
  /* a joint placed where the fitted body has it */
  const G=(name:string,parent:THREE.Object3D,from?:string)=>{const g=new THREE.Group(),a=rest[name],b=from?rest[from]:[0,0,0];g.position.set(a[0]-b[0],a[1]-b[1],a[2]-b[2]);parent.add(g);g.name=name;bones[name]=g;return g};
  const hips=G('hips',body),spine=G('spine',hips,'hips'),chest=G('chest',spine,'spine'),neck=G('neck',chest,'chest'),head=G('head',neck,'neck'),hair=G('hair',head,'head');
  const arm=(s:number)=>{
    const e=s>0?'L':'R',up=G('up'+e,chest,'chest'),delt=G('delt'+e,chest,'chest'),upS=G('upS'+e,chest,'chest'),fore=G('fore'+e,up,'up'+e),tw=G('tw'+e,fore,'fore'+e),hand=G('hand'+e,fore,'fore'+e);
    const fingers=[0,1,2,3].map(i=>{const a=G(`f${i}0${e}`,hand,'hand'+e),b=G(`f${i}1${e}`,a,`f${i}0${e}`),c=G(`f${i}2${e}`,b,`f${i}1${e}`);return [a,b,c]});
    const th=G('t1'+e,hand,'hand'+e),th2=G('t2'+e,th,'t1'+e),th3=G('t3'+e,th2,'t2'+e);
    /* which way the thumb points when loose, and the hinge that folds it over the palm */
    const loose=th2.position.clone().normalize(),fist=V(-s*.35,-.72,.6).normalize(),out=V(s*.86,-.46,.2).normalize(),hinge=V().crossVectors(loose,V(-s,-.1,.45)).normalize();
    return {up,delt,upS,fore,tw,hand,fingers,th,th2,th3,loose,fist,out,hinge,s,ground:0,grip:.24,bend:{turn:0,twist:0,limit:1.75,side:V(s,0,0),front:-1,to:V(0,-1,0),fold:.4,end:new THREE.Quaternion()}};
  };
  /* c: 0 open to 1 fist. sign: first and last finger out, the web-shooting hand. fan: fingers spread on the ground */
  const aim=V();
  const curl=(A:ReturnType<typeof arm>,c:number,sign=0,fan=0)=>{A.fingers.forEach(([a,b,d],i)=>{
      const out=i===0||i===3,k=sign>.01?(out?c*(1-sign):c+(1-c)*sign):Math.min(1,c*(1+(i-1)*.13));
      a.rotation.set(-.06-1.4*k+fan*.12,0,A.s*(1.35-i)*(.05+.13*fan+.12*sign*(out?1:0))*(1-k*.8));b.rotation.x=-.12-1.6*k-fan*.12;d.rotation.x=-.08-1.0*k-fan*.18});
    /* thumb: lies beside the palm, folds over a fist, sticks out for the sign */
    const k=c*(1-sign);aim.copy(A.loose).lerp(A.fist,Math.min(1,k*1.1)).lerp(A.out,sign*.9).normalize();A.th.quaternion.setFromUnitVectors(A.loose,aim);
    A.th2.quaternion.setFromAxisAngle(A.hinge,.12+.55*k);A.th3.quaternion.setFromAxisAngle(A.hinge,.1+.75*k)};
  const armL=arm(1),armR=arm(-1);
  const leg=(s:number)=>{const e=s>0?'L':'R',th=G('th'+e,hips,'hips'),butt=G('butt'+e,hips,'hips'),shin=G('shin'+e,th,'th'+e),foot=G('foot'+e,shin,'shin'+e);return {th,butt,shin,foot,bend:{turn:0,twist:0,limit:1.05,side:null as THREE.Vector3|null,front:1,to:V(0,-1,0),fold:.4,end:new THREE.Quaternion()}}};
  const legL=leg(1),legR=leg(-1);
  const {mood}=dress(kit,bones,body),still=new THREE.Quaternion();

  /* pose with two-bone IK */
  const q=()=>new THREE.Quaternion(),e=new THREE.Euler(),eq=(a,out)=>out.setFromEuler(e.set(a[0]*D,a[1]*D,a[2]*D,'YXZ'));
  const hQ=q(),sQ=q(),cQ=q(),tq=q(),tmpQ=q(),uQ=q(),lQ=q(),hP=V(),sP=V(),cP=V(),S0=V(),T=V(),E=V(),dir=V(),perp=V(),pole=V(),X=V(),Y=V(),Z=V(),BM=new THREE.Matrix4();
  const off=(base,bq,x,y,z,out)=>out.set(x,y,z).applyQuaternion(bq).add(base);
  const basis=(from,to,front,out)=>{Y.subVectors(from,to).normalize();Z.copy(front).addScaledVector(Y,-front.dot(Y)).normalize();X.crossVectors(Y,Z);return out.setFromRotationMatrix(BM.makeBasis(X,Y,Z))};
  const joint={handL:V(),handR:V()},endF=V();
  /* A limb swings freely but turns about its own length only as far as a real joint does. `side` is the direction a limb
     swings from without a twist: straight out for an arm, straight down for a leg */
  const DOWN=V(0,-1,0),UP=V(0,1,0),sw=q(),sw2=q(),local=V(),flat0=V(),want=V(),cr=V();
  const swing=(d:THREE.Vector3,side:THREE.Vector3|null,out:THREE.Quaternion)=>side?out.setFromUnitVectors(side,d).multiply(sw2.setFromUnitVectors(DOWN,side)):out.setFromUnitVectors(DOWN,d);
  const wrap=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a));
  type Bend={turn:number;twist:number;limit:number;side:THREE.Vector3|null;front:number;to:THREE.Vector3;fold:number;end:THREE.Quaternion};
  /* where the elbow or knee points: toward the pose's wish, inside the joint's range, never jumping */
  function settle(B:Bend,parentQ:THREE.Quaternion,poleDir:THREE.Vector3,dt:number){
    sw2.copy(parentQ).invert();local.copy(dir).applyQuaternion(sw2);want.copy(poleDir).applyQuaternion(sw2).normalize().addScaledVector(local,-want.dot(local));
    flat0.set(0,0,B.front).applyQuaternion(swing(local,B.side,sw));
    const sure=want.length();let goal=B.turn;
    if(sure>.12){const a=Math.atan2(cr.crossVectors(flat0,want).dot(local),flat0.dot(want));goal=Math.abs(a)>2.4&&dt>0&&Math.abs(B.turn)>.2?Math.sign(B.turn)*B.limit:Math.max(-B.limit,Math.min(B.limit,a))}
    if(dt>0){const step=(goal-B.turn)*(1-Math.exp(-dt*14*Math.min(1,sure*1.6)));B.turn+=Math.max(-9*dt,Math.min(9*dt,step))}else B.turn=goal;
    perp.copy(flat0).applyAxisAngle(local,B.turn).applyQuaternion(parentQ).normalize();
  }
  /* How far an arm goes behind the chest, as a share of its length: a little overhead, more when it hangs down.
     v is a unit direction seen from the chest; what lies further back is squeezed in softly, so nothing stops dead */
  function reachable(v:THREE.Vector3,s:number){
    if(v.z>=0)return v;
    const most=v.y>0?.3-.14*v.y:.3-.17*v.y,z=-most*(1-Math.exp(v.z/most));let flat=Math.hypot(v.x,v.y);
    if(flat<.25){v.x+=s*.2;v.y-=.2;flat=Math.hypot(v.x,v.y)}
    const k=Math.sqrt(1-z*z)/flat;return v.set(v.x*k,v.y*k,z);
  }
  function limb(start,parentQ,target,poleDir,a,b,upper,lower,sign,end,B:Bend,dt){
    dir.subVectors(target,start);let d=dir.length();dir.normalize();d=Math.max(.2,Math.min(d,(a+b)*.99));
    /* as fast as a quick body, never faster: the limb turns to its new direction and folds at a limited speed */
    local.copy(dir).applyQuaternion(sw2.copy(parentQ).invert());if(B.front<0)reachable(local,B.side!.x);let fold=Math.PI-Math.acos(Math.max(-1,Math.min(1,(a*a+b*b-d*d)/(2*a*b))));
    if(dt>0){const far=B.to.angleTo(local),most=15*dt;if(far>most){
        /* the long way round goes past the side of the body, not through it */
        cr.crossVectors(B.to,local);if(cr.lengthSq()<1e-3)cr.set(0,0,1);B.to.applyAxisAngle(cr.normalize(),most).normalize();if(B.front<0&&B.to.z<-.45)reachable(B.to,B.side!.x)}else B.to.copy(local);
      fold=B.fold+Math.max(-14*dt,Math.min(14*dt,fold-B.fold));dir.copy(B.to).applyQuaternion(parentQ);d=Math.sqrt(a*a+b*b+2*a*b*Math.cos(fold))}
    else{B.to.copy(local);dir.copy(local).applyQuaternion(parentQ)}
    B.fold=fold;
    settle(B,parentQ,poleDir,dt);
    const ca=(a*a+d*d-b*b)/(2*a*d),sa=Math.sqrt(Math.max(0,1-ca*ca));
    E.copy(start).addScaledVector(dir,a*ca).addScaledVector(perp,a*sa);end.copy(start).addScaledVector(dir,d);
    pole.copy(perp).multiplyScalar(sign);basis(start,E,pole,uQ);basis(E,end,pole,lQ);
    upper.quaternion.copy(tmpQ.copy(parentQ).invert().multiply(uQ));lower.quaternion.copy(tmpQ.copy(uQ).invert().multiply(lQ));
  }
  /* hold: {L:{w,dir},R:{w,dir}} pulls a hand along a thread, dir in hero space */
  const wrists=[{at:V(),v:V(),x:0,z:0},{at:V(),v:V(),x:0,z:0}],raise=V();
  const half=q(),spin=q(),lim=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v));
  function pose(P,t,look,hold,breathe=1,dt=0){
    /* in quicker than out */
    const br=Math.sin(t*1.9+.45*Math.sin(t*1.9))*breathe;
    hP.set(P.hips[0],P.hips[1]+br*.005,P.hips[2]);eq(P.hr,hQ);hips.position.copy(hP);hips.quaternion.copy(hQ);
    spine.quaternion.copy(eq(P.sp,tq));sQ.copy(hQ).multiply(tq);off(hP,hQ,0,.09,0,sP);
    chest.quaternion.copy(eq([P.ch[0]-br*1.4,P.ch[1],P.ch[2]],tq));cQ.copy(sQ).multiply(tq);off(sP,sQ,0,.17,0,cP);
    const nod=lim(P.hd[0],-62,45),face=lim(P.hd[1],-72,72);
    neck.quaternion.copy(eq([nod*.35-look.y*5,face*.35+look.x*8,P.hd[2]*.35],tq));
    head.quaternion.copy(eq([nod*.65-look.y*8,face*.65+look.x*14,P.hd[2]*.65],tq));
    for(const [A,s,h,pl,H,en] of [[armL,1,P.lh,P.le,hold.L,joint.handL],[armR,-1,P.rh,P.re,hold.R,joint.handR]]){
      T.set(h[0],h[1]+br*.008,h[2]);
      /* the shoulder rides up with a raised arm and forward with a reach */
      off(cP,cQ,s*.215,.215,0,S0);if(H.w>0)raise.copy(H.dir).lerp(E.subVectors(T,S0).normalize(),1-H.w);else raise.subVectors(T,S0).normalize();
      raise.applyQuaternion(tmpQ.copy(cQ).invert());A.up.position.set(s*(.215-.022*Math.max(0,raise.y)),.215+.045*Math.max(0,raise.y)+.006*br,.035*raise.z);
      off(cP,cQ,A.up.position.x,A.up.position.y,A.up.position.z,S0);
      if(H.w>0)T.lerp(E.copy(S0).addScaledVector(H.dir,H.reach??.61),H.w);
      dir.set(pl[0],pl[1],pl[2]);limb(S0,cQ,T,E.copy(dir),L.ua,L.fa,A.up,A.fore,-1,en,A.bend,dt);
      const flat_=H.w<.5&&h[1]<.2?1:0;const grip=H.sign>.5?H.w:Math.max(.17,H.w*.9,(s>0?P.webL:P.webR)*.9);A.ground+=(flat_-A.ground)*(dt>0?1-Math.exp(-dt*16):1);A.grip+=(grip-A.grip)*(dt>0?1-Math.exp(-dt*18):1);
      curl(A,A.grip*(1-A.ground)+.02,H.sign||0,A.ground);
      /* loose wrist: the hand drags behind the forearm */
      const wr=wrists[s>0?0:1];
      if(dt>0){E.subVectors(en,wr.at).divideScalar(dt).clampLength(0,5).applyQuaternion(tmpQ.copy(lQ).invert());const k=1-Math.exp(-dt*13),loose=(1-H.w)*(1-flat_);
        wr.x+=(lim(E.z*.12,-.28,.28)*loose-wr.x)*k;wr.z+=(lim(-E.x*.1,-.24,.24)*loose-wr.z)*k}
      wr.at.copy(en);
      /* at rest the palm turns in to the body, thumb forward; on a line or a shot it faces along the arm */
      A.hand.rotation.set((H.w>.5?0:-.16)+wr.x,-s*1.15*(1-H.w),wr.z,'YXZ');
      /* on a thread the hand points along it, whatever the elbow does. Shooting, it tips back so the web clears the fingers */
      if(H.w>0){E.copy(H.dir).applyQuaternion(tmpQ.copy(lQ).invert());uQ.setFromUnitVectors(DOWN,E).multiply(sw2.setFromAxisAngle(X.set(1,0,0),.2*(H.sign||0)));A.hand.quaternion.slerp(uQ,H.w)}
      /* on the ground: heel up, fingers forward and spread, palm down */
      if(A.ground>.01)A.hand.quaternion.slerp(tmpQ.copy(lQ).invert().multiply(eq([-52,s*14,0],tq)).multiply(uQ.setFromAxisAngle(E.set(0,1,0),Math.PI)),A.ground);
      /* a fist round an upright thread: the thread runs in at the little finger and out at the thumb */
      const clasp=(s>0?P.claspL:P.clasp)*(1-H.w);
      if(clasp>.01){Y.copy(DOWN).applyQuaternion(lQ).setY(0);if(Y.lengthSq()<.01)Y.set(-s*.5,0,.85);Y.normalize().negate();X.set(0,s,0);Z.crossVectors(X,Y);
        A.hand.quaternion.slerp(tmpQ.copy(lQ).invert().multiply(uQ.setFromRotationMatrix(BM.makeBasis(X,Y,Z))),clasp)}
      /* the wrist folds no further than a wrist can */
      E.copy(DOWN).applyQuaternion(A.hand.quaternion);{const a=E.angleTo(DOWN);const most=.72+.63*A.ground+.2*clasp;if(a>most)A.hand.quaternion.premultiply(tmpQ.setFromUnitVectors(E,DOWN).slerp(still,most/a))}
      /* shoulder: the cap swings half way and never twists, the upper arm takes up the twist bit by bit down to the elbow */
      const side=A.bend.side!;E.copy(DOWN).applyQuaternion(A.up.quaternion);
      A.delt.quaternion.slerpQuaternions(still,half.setFromUnitVectors(side,E),.5).multiply(tmpQ.slerpQuaternions(still,half.setFromUnitVectors(DOWN,side),.5));
      swing(E,side,sw);tmpQ.copy(sw).invert().multiply(A.up.quaternion);const tw_=2*Math.atan2(tmpQ.y,tmpQ.w);
      A.bend.twist=dt>0?A.bend.twist+wrap(tw_-A.bend.twist):wrap(tw_);A.upS.quaternion.copy(sw).multiply(spin.setFromAxisAngle(UP,A.bend.twist*.5));
      A.delt.position.copy(A.up.position);A.upS.position.copy(A.up.position);
      if(dt>0)A.bend.end.rotateTowards(A.hand.quaternion,16*dt);else A.bend.end.copy(A.hand.quaternion);A.hand.quaternion.copy(A.bend.end);
      const hq=A.hand.quaternion;let turn=2*Math.atan2(hq.y,hq.w);if(turn>Math.PI)turn-=2*Math.PI;if(turn<-Math.PI)turn+=2*Math.PI;A.tw.rotation.y=turn*.5;
      dir.subVectors(en,S0).normalize();en.addScaledVector(dir,.09);
    }
    for(const [A,s,f,pl,pt] of [[legL,1,P.lf,P.lk,P.lfp],[legR,-1,P.rf,P.rk,P.rfp]]){
      off(hP,hQ,s*HX,-.03,0,S0);T.set(f[0],f[1],f[2]);limb(S0,hQ,T,V(pl[0],pl[1],pl[2]),L.th,L.sh,A.th,A.shin,1,endF,A.bend,dt);
      A.butt.quaternion.slerpQuaternions(still,half.setFromUnitVectors(DOWN,E.copy(DOWN).applyQuaternion(A.th.quaternion)),.5);
      /* the ankle keeps to its own range. On a thread the soles press on it from both sides */
      eq([pt[0],pt[1],0],tq);if(P.clasp>.01){Y.set(s,0,0);Z.set(0,-.55,.83);X.crossVectors(Y,Z);tq.slerp(uQ.setFromRotationMatrix(BM.makeBasis(X,Y,Z)),Math.min(1,P.clasp))}
      A.foot.quaternion.copy(lQ).invert().multiply(tq);e.setFromQuaternion(A.foot.quaternion,'YXZ');
      A.foot.quaternion.setFromEuler(e.set(lim(e.x,-.95,1.05),lim(e.y,-.65,.65),lim(e.z,-.4,.4),'YXZ'));
      if(dt>0)A.bend.end.rotateTowards(A.foot.quaternion,16*dt);else A.bend.end.copy(A.foot.quaternion);A.foot.quaternion.copy(A.bend.end);
    }
  }
  return {root,body,bones,chest,head,hair,mood,pose,arms:{L:armL,R:armR}};
}
