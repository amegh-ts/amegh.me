/* Swing trajectories. Each leg is leap, swing, air, swing, landing: ballistic arcs joined to
   constant-length pendulum arcs, so speed and direction match at every catch and release. */
import * as THREE from 'three';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z);
const G=34, TH=Math.PI/4, CLEAR=7;
export const HIP=1.04*1.7;
/* how far he leans out from a wall he runs on */
export const LEAN=66*Math.PI/180;
/* wall: runs along a facade instead of the first swing. x is the facade, y the height, side which way it faces */
export interface Wall {x:number;y:number;side:number}
const ease=(a,b,v)=>{const q=Math.max(0,Math.min(1,(v-a)/(b-a)));return q*q*(3-2*q)};
/* flight seconds: reaches the wall, leaves the wall */
export const RUN=[1,2];
export function makeLeg(a,b,index,wall?:Wall){
  const A=V(...a),B=V(...b),flat=V(B.x-A.x,0,B.z-A.z),D=flat.length(),F=flat.normalize(),left=V(F.z,0,-F.x);
  const chord=D*.29,R=(D-2*chord)/3,L=chord/(2*Math.sin(TH)),v0=Math.sqrt(R*G),vx=v0*Math.cos(TH),vy=v0*Math.sin(TH),airT=2*vy/G;
  /* integrate the pendulum by energy: fastest at the bottom */
  const phi=[-TH],h=1/600;let q=-TH;
  while(q<TH){const drop=L*(Math.cos(q)-Math.cos(TH));q+=Math.sqrt(v0*v0+2*G*drop)/L*h;phi.push(Math.min(q,TH))}
  const swT=(phi.length-1)*h,ends=[airT,airT+swT,2*airT+swT,2*(airT+swT),3*airT+2*swT],T=ends[4];
  const sides=index%2?[1,-1]:[-1,1];
  const local=t=>{
    t=Math.max(0,Math.min(T,t));let seg=0;while(seg<4&&t>ends[seg])seg++;
    const t0=seg?ends[seg-1]:0,n=seg>>1,base=n*(R+chord),q=t-t0,p=q/(ends[seg]-t0);
    if(seg%2===0)return {seg,p,s:base+vx*q,y:vy*q-G*q*q/2,lat:0};
    const x=Math.min(phi.length-1.001,p*(phi.length-1)),i=x|0,an=phi[i]+(phi[i+1]-phi[i])*(x-i);
    return {seg,p,s:base+R+chord/2+L*Math.sin(an),y:-L*(Math.cos(an)-Math.cos(TH)),lat:-sides[n]*2.4*Math.sin(Math.PI*p)**2};
  };
  let lift=0;
  const place=(s,y,lat,out)=>out.copy(A).addScaledVector(F,s).addScaledVector(left,lat).setY(A.y+HIP+(B.y-A.y)*s/D+y+lift*Math.sin(Math.PI*Math.max(0,Math.min(1,s/D))));
  const at=(t,out)=>{const o=local(t);place(o.s,o.y,o.lat,out);
    if(wall&&lifted){const w=ease(.05,RUN[0],t)*(1-ease(RUN[1],3,t)),q=(t-RUN[0])/(RUN[1]-RUN[0]);
      out.x+=(wall.x+wall.side*HIP*Math.sin(LEAN)-out.x)*w;out.y+=(wall.y+2.4*Math.sin(Math.PI*Math.max(-.2,Math.min(1.2,q)))-out.y)*w;
      return {...o,wall:ease(RUN[0]-.28,RUN[0],t)*(1-ease(RUN[1],RUN[1]+.25,t)),near:w}}
    return {...o,wall:0,near:0}};
  let lifted=false;
  const tmp=V(),low=()=>{let m=99;for(let i=8;i<=92;i++){at(T*i/100,tmp);const s=local(T*i/100).seg;if(s%2)m=Math.min(m,tmp.y)}return m};
  while(low()<CLEAR&&lift<20)lift+=.5;
  lifted=true;
  const anchors=[0,1].map(n=>place(R+chord/2+n*(R+chord),L*Math.cos(TH),sides[n]*5.5,V()));
  const rail=(t,out)=>{const o=local(t);return place(o.s,0,0,out)};
  return {wall,A,B,F,left,D,T,L,ends,sides,anchors,at,rail};
}
