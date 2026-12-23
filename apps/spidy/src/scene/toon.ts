import * as THREE from 'three';
export const PAL={ink:0x0d0b1a,red:0xe8690f,redD:0x8f3a06,blue:0x4a2a66,blueD:0x2c1840,yellow:0xffd23f,paper:0xfff5e1,web:0xf7f9ff,sense:0x38d8ff};
export const rnd=(()=>{let s=11;return (a=1,b?:number)=>{s=(s*16807)%2147483647;const r=(s-1)/2147483646;return b===undefined?r*a:a+r*(b-a)}})();
const ramp=new THREE.DataTexture(new Uint8Array([92,92,92,255, 150,150,150,255, 214,214,214,255, 255,255,255,255]),4,1);
ramp.minFilter=ramp.magFilter=THREE.NearestFilter;ramp.needsUpdate=true;

/* outlines of light get stronger after dark, so shapes stay readable */
export const NIGHT_RIM={value:0};
export function toon(color:THREE.ColorRepresentation,o:Record<string,any>={}){
  const {rim=0,rimColor=0x9fdfff,...rest}=o;
  const m=new THREE.MeshToonMaterial({color,gradientMap:ramp,...rest});
  if(rim){
    m.userData.rim={uRimUp:NIGHT_RIM,uRim:{value:rim},uRimC:{value:new THREE.Color(rimColor)}};
    m.onBeforeCompile=s=>{Object.assign(s.uniforms,m.userData.rim);
      s.fragmentShader='uniform float uRim,uRimUp;uniform vec3 uRimC;\n'+s.fragmentShader.replace('#include <opaque_fragment>',
      `{vec3 V=normalize(vViewPosition);float f=1.-clamp(abs(dot(normal,V)),0.,1.);
        float side=smoothstep(-.15,.35,normal.x+normal.y*.6);
        float r=smoothstep(.56,.64,f);
        outgoingLight=mix(outgoingLight,mix(vec3(1.,.24,.5),uRimC,side),r*min(1.,uRim*(1.+uRimUp*1.3))*(.45+.55*side+uRimUp*.25));}
      #include <opaque_fragment>`)};
    m.customProgramCacheKey=()=>'rim';
  }
  return m;
}
export const flat=(color,o={})=>new THREE.MeshBasicMaterial({color,...o});

export const inkK={value:.0025};
const inks=new Map();
export function inkMat(width=1,color=PAL.ink){
  const key=width+'_'+color;
  if(!inks.has(key))inks.set(key,new THREE.ShaderMaterial({side:THREE.BackSide,uniforms:{uK:inkK,uW:{value:width},uC:{value:new THREE.Color(color)}},
    vertexShader:`uniform float uK,uW;
    #include <skinning_pars_vertex>
    void main(){vec4 p=vec4(position,1.);vec3 n=normal;
      #ifdef USE_SKINNING
      vec3 objectNormal=normal,transformed=position;
      #include <skinbase_vertex>
      #include <skinnormal_vertex>
      #include <skinning_vertex>
      p.xyz=transformed;n=objectNormal;
      #endif
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;n=mat3(instanceMatrix)*n;
      #endif
      vec4 mv=modelViewMatrix*p;vec3 vn=normalize(normalMatrix*n);
      mv.xyz+=vn*uW*uK*min(-mv.z,60.);gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform vec3 uC;void main(){gl_FragColor=vec4(uC,1.);}`}));
  return inks.get(key);
}
export function mesh(geo:THREE.BufferGeometry,mat:THREE.Material,x=0,y=0,z=0,parent?:THREE.Object3D){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);parent&&parent.add(m);return m}
export function ink(m:THREE.Mesh,width=1){const o=new THREE.Mesh(m.geometry,inkMat(width));o.name='ink';o.frustumCulled=m.frustumCulled;m.add(o);return m}
export const im=(geo:THREE.BufferGeometry,mat:THREE.Material,x:number,y:number,z:number,parent:THREE.Object3D,w=1)=>ink(mesh(geo,mat,x,y,z,parent),w);

/* normals, evened out across a wrapped seam */
export function smooth(g:THREE.BufferGeometry,cols:number,rows:number){
  g.computeVertexNormals();if(!cols)return;const N=g.attributes.normal,a=new THREE.Vector3(),b=new THREE.Vector3();
  for(let i=0;i<rows;i++){const p=i*cols,q=p+cols-1;a.fromBufferAttribute(N,p).add(b.fromBufferAttribute(N,q)).normalize();N.setXYZ(p,a.x,a.y,a.z);N.setXYZ(q,a.x,a.y,a.z)}
}
export function loft(rings:number[][],o:{n?:number;caps?:boolean;from?:number;to?:number;pow?:number;ripple?:number;ripples?:number;/** its own column of points at the seam, so a wrapped picture meets itself cleanly */ wrap?:boolean}={}){
  const {n=28,caps=true,from=0,to=Math.PI*2,pow=2,ripple=0,ripples=8,wrap=false}=o;
  const R=rings.slice().sort((a,b)=>a[0]-b[0]),closed=to-from>=Math.PI*2-1e-4,cols=closed&&!wrap?n:n+1,pos:any[]=[],idx:any[]=[],uv:any[]=[];
  const sp=v=>Math.sign(v)*Math.pow(Math.abs(v),2/pow);
  for(let i=0;i<R.length;i++){const [y,rx,rz,cx=0,cz=0]=R[i],v=i/Math.max(1,R.length-1);
    for(let j=0;j<cols;j++){
      const t=from+(to-from)*j/n,k=1+ripple*Math.cos(t*ripples);
      pos.push(cx+sp(Math.sin(t))*rx*k,y,cz+sp(Math.cos(t))*rz*k);uv.push(j/n,v);
    }
  }
  for(let i=0;i<R.length-1;i++)for(let j=0;j<n;j++){
    const a=i*cols+j,b=i*cols+(j+1)%cols,c=a+cols,d=b+cols;idx.push(a,b,c,b,d,c);
  }
  if(caps&&closed)for(const [i,dir] of [[0,-1],[R.length-1,1]]){
    const [y,rx,rz,cx=0,cz=0]=R[i],c=pos.length/3;pos.push(cx,y+dir*Math.min(rx,rz)*.35,cz);uv.push(.5,dir>0?1:0);
    for(let j=0;j<n;j++){const a=i*cols+j,b=i*cols+(j+1)%cols;dir>0?idx.push(a,b,c):idx.push(b,a,c)}
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);smooth(g,wrap&&closed?cols:0,R.length);
  g.userData.at=(t,y,lift=0)=>{
    let i=0;while(i<R.length-2&&y>R[i+1][0])i++;
    const a=R[i],b=R[i+1],f=Math.max(0,Math.min(1,(y-a[0])/(b[0]-a[0]||1))),m=k=>(a[k]||0)+((b[k]||0)-(a[k]||0))*f;
    return new THREE.Vector3(m(3)+sp(Math.sin(t))*(m(1)+lift),y,m(4)+sp(Math.cos(t))*(m(2)+lift));
  };
  return g;
}
export function tube(points:THREE.Vector3[],r,seg=2,rad=5){
  const path=new THREE.CurvePath<THREE.Vector3>();
  for(let i=0;i<points.length-1;i++)path.add(new THREE.LineCurve3(points[i],points[i+1]));
  return new THREE.TubeGeometry(path,Math.max(1,(points.length-1)*seg),r,rad,false);
}
export function canvasTex(w:number,h:number,draw:(g:CanvasRenderingContext2D,w:number,h:number)=>void){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d')!,w,h);const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t}
let gt;
export function glow(color,size,opacity=1,parent,x=0,y=0,z=0){
  gt||(gt=canvasTex(128,128,g=>{const r=g.createRadialGradient(64,64,0,64,64,64);r.addColorStop(0,'rgba(255,255,255,1)');r.addColorStop(.3,'rgba(255,255,255,.4)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,128,128)}));
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:gt,color,opacity,blending:THREE.AdditiveBlending,depthWrite:false,transparent:true}));
  s.scale.setScalar(size);s.position.set(x,y,z);parent&&parent.add(s);return s;
}
export type Bolt=THREE.Mesh&{set(a:THREE.Vector3,b:THREE.Vector3,jag?:number,seed?:number,w?:number):void};
export function makeBolt(parent,color,n=18,width=.12){
  const g=new THREE.BufferGeometry(),pos=new Float32Array(n*2*3),idx:any[]=[];
  for(let i=0;i<n-1;i++){const a=i*2;idx.push(a,a+1,a+2,a+1,a+3,a+2)}
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setIndex(idx);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color,side:THREE.DoubleSide,transparent:true,depthWrite:false,fog:false})) as unknown as Bolt;
  m.frustumCulled=false;parent&&parent.add(m);
  const p=new THREE.Vector3(),d=new THREE.Vector3(),s=new THREE.Vector3(),pts=Array.from({length:n},()=>new THREE.Vector3());
  m.set=(a,b,jag=0,seed=1,w=width)=>{
    const h=k=>{const v=Math.sin(seed*91.7+k*47.3)*43758.5;return v-Math.floor(v)-.5};
    d.copy(b).sub(a);const len=d.length();
    for(let i=0;i<n;i++){const t=i/(n-1),e=Math.sin(t*Math.PI)*jag*len;
      pts[i].copy(a).addScaledVector(d,t);pts[i].x+=h(i)*e;pts[i].y+=h(i+40)*e;pts[i].z+=h(i+80)*e*.5}
    d.normalize();s.set(d.y,-d.x,0);if(s.lengthSq()<.01)s.set(1,0,0);s.normalize();
    for(let i=0;i<n;i++){const k=w*(.35+.65*Math.sin((i/(n-1))*Math.PI*.9+.25));
      p.copy(pts[i]).addScaledVector(s,k);p.toArray(pos,i*6);p.copy(pts[i]).addScaledVector(s,-k);p.toArray(pos,i*6+3)}
    g.attributes.position.needsUpdate=true;
  };
  return m;
}
