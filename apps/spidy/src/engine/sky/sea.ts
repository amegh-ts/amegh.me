import * as THREE from 'three';
import {mesh} from '@/engine/lib/shapes';
import {FOG, NOISE} from '@/engine/shaders';
import {U} from '@/engine/sky/uniforms';
import {WATER} from '@/engine/sky/water';
import {SEA_GLSL} from '@/engine/sky/waves';

export const SHORE = -62;
const f = (n: number) => n.toFixed(1);

/* drawn in flat steps: depth sets the colour, long slow swells shade it, the sun or moon lays one road of light, and
 * the few things standing in the water are mirrored by following the reflected ray to them */
const SEA_FRAG = `uniform float uSeaTime,uNight,uShine,uChop,uRain,uCover;uniform vec3 uSea[3],uSun,uGlow,uHor,uMid;
uniform vec4 uShoal,uPosts[4],uHull,uHullUp,uBeacon,uWake;varying vec3 vW;${FOG}${NOISE}
float swell(vec2 p){float t=uSeaTime;vec2 q=vec2(p.x*.21,p.y*.085)+n2(p*.045)*1.7;
  return n2(q+vec2(t*.13,t*.035))*.72+n2(q*2.7+vec2(-t*.21,t*.11))*.28;}
/* how far to the nearest shore or landing: the city's edge and its inlet, and the shoal */
float offshore(vec2 p){float d=p.x<${f(SHORE)}?${f(SHORE)}-p.x:0.;
  if(p.x>=${f(SHORE)}&&p.y>-320.&&p.y<-238.)d=max(0.,min(min(p.y+320.,-238.-p.y),-14.-p.x));
  if(uShoal.z>0.)d=min(d,max(0.,length(p-uShoal.xy)-uShoal.z));
  return d;}
float step1(float a,float x){return smoothstep(a-.012,a+.012,x);}
void main(){vec2 p=vW.xz;float t=uSeaTime,far=clamp(vD/230.,0.,1.),e=.5+vD*.014,lit=1.-uNight*.74;
  float s=swell(p),sx=swell(p+vec2(e,0.))-s,sz=swell(p+vec2(0.,e))-s;
  vec3 n=normalize(vec3(-sx/e*1.7,1.,-sz/e*1.7)),eye=vW-cameraPosition,v=-normalize(eye);
  /* 0 at his feet, 1 further out: close to, every mark is large, so the near water is kept calm */
  float away=smoothstep(14.,48.,vD),dark=0.;

  /* depth, in steps of colour */
  float d=offshore(p)+(n2(p*.13)-.5)*7.+n.x*5.;
  vec3 deep=uSea[0]*vec3(.82,.95,1.05),mid=uSea[1],pale=mix(uSea[1],vec3(.30,.68,.70)*lit,.55);
  vec3 c=pale;
  c=mix(c,mix(pale,mid,.55),smoothstep(6.,7.,d));
  c=mix(c,mid,smoothstep(14.,15.5,d));
  c=mix(c,mix(mid,deep,.55),smoothstep(27.,30.,d));
  c=mix(c,deep,smoothstep(48.,54.,d));

  /* the bed seen through the shallows, bent by the surface, and the net of light on it */
  /* a low warm sun turns sand and light under the water into soft warm stains: they fade out then */
  float shallow=(1.-smoothstep(3.,14.,d))*(1.-.85*clamp((uGlow.r-uGlow.b-.25)*2.,0.,1.));
  if(shallow>.01){vec2 q=p+n.xz*5.;
    c=mix(c,vec3(.62,.57,.42)*lit,step1(.60,n2(q*.23))*shallow*mix(.18,.45,away));
    c=mix(c,c*.66,step1(.68,n2(q*.55+19.))*shallow*mix(.3,.55,away));
    vec2 w=q*1.05+vec2(n2(q*.6+t*.21),n2(q*.6-t*.17+5.))*1.9;
    float net=smoothstep(.05,.0,abs(n2(w)-.5));
    c+=vec3(.08,.34,.40)*net*shallow*mix(.2,.45,away)*(1.-uNight)*(1.-uRain*.8)*(1.-uCover*.6);}

  /* the swell: a lit face and a shaded one, and a short bright stroke along some crests */
  float near=1.-far*.75;
  c*=1.+(step1(.60,s)*.13-(1.-step1(.40,s))*.15)*near;
  float stroke=smoothstep(.016,.004,abs(s-.66))*step1(.55,n2(p*vec2(.16,.07)+vec2(t*.05,0.)));
  c=mix(c,uSea[2]*mix(1.,.45,uNight),stroke*.42*away*(1.-far));

  /* the sky it mirrors: only a part of it, so the water keeps its own colour under a warm evening */
  float glance=pow(1.-max(dot(n,v),0.),3.);
  vec3 r=reflect(-v,n),sky=mix(uHor,uMid,smoothstep(.02,.42,abs(r.y)));
  sky=mix(sky,vec3(dot(sky,vec3(.3,.55,.15))),.34);
  c=mix(c,sky*.86,min(.02+glance*.2+smoothstep(.4,1.,far)*.24,.44));

  /* one road of light toward the sun or moon, narrowing to the horizon */
  vec2 to=normalize(uSun.xz+vec2(1e-4)),at=normalize(p-cameraPosition.xz),side=vec2(-to.y,to.x);
  float off=dot(at,side),wide=mix(.24,.055,smoothstep(8.,190.,vD));
  float road=exp(-off*off/(wide*wide))*step(0.,dot(at,to))*(1.-.45*smoothstep(.45,.85,uSun.y))*(1.-uCover*.8);
  if(road>.01){float fine=mix(4.,1.,smoothstep(12.,60.,vD));
    float gl=n2(vec2(dot(p,side)*.62,dot(p,to)*1.9)*fine+vec2(t*.5,-t*1.1)+n.xz*2.);
    float dash=step1(.87-road*.17,gl);
    float power=(.3+uShine*.8)*mix(.45,1.,away);
    c+=uGlow*road*(.025+dash*.55)*power;}

  /* what stands in the water, mirrored: follow the reflected ray and see what it meets */
  vec3 m=reflect(-v,normalize(vec3(n.x*.3,1.,n.z*.3)));
  float wob=(n2(p*vec2(.55,1.6)+vec2(0.,t*.9))-.5),len=max(dot(m.xz,m.xz),1e-5);
  vec2 across=vec2(-m.z,m.x)/sqrt(len);
  vec2 o=p+across*wob*.5;
  if(uBeacon.z>0.){float k=dot(uBeacon.xy-o,m.xz)/len,h=vW.y+m.y*k;
    if(k>0.&&h<uBeacon.w&&length(o+m.xz*k-uBeacon.xy)<uBeacon.z*1.5){
      vec3 band=mod(floor(h/1.32),2.)<.5?vec3(.95,.9,.82):vec3(.8,.14,.18);
      c=mix(c,band*(1.-uNight*.55),.32);}}
  if(uHull.z>0.){
    vec2 ax=vec2(uHullUp.x,-uHullUp.y),bx=vec2(uHullUp.y,uHullUp.x);
    vec2 lo=vec2(dot(o-uHull.xy,ax),dot(o-uHull.xy,bx)),ld=vec2(dot(m.xz,ax),dot(m.xz,bx));
    ld+=vec2(ld.x<0.?-1e-4:1e-4,ld.y<0.?-1e-4:1e-4);
    vec2 a=(-uHull.zw-lo)/ld,b=(uHull.zw-lo)/ld,lows=min(a,b),highs=max(a,b);
    float enter=max(lows.x,lows.y),leave=min(highs.x,highs.y);
    /* drawn longer than a mirror would, as moving water draws it, so that her white and her windows are read */
    if(leave>max(enter,0.)){float h=vW.y+m.y*max(enter,0.)*.55+wob*.7;
      vec2 bent=p+vec2(n2(p*vec2(.19,.43)+t*.13),n2(p*.31-t*.09))*4.;
      float ragged=n2(bent*vec2(.34,.11)+vec2(t*.22,-t*.08))*.62+n2(bent*vec2(1.15,.34)-vec2(t*.35,0.))*.38;
      float torn=step1(.46,n2(bent*vec2(.62,.17)+vec2(t*.4,-t*.12)));
      if(h<uHullUp.z){float whole=step1(.22+.38*clamp(h/uHullUp.z,0.,1.),ragged);
        c=mix(c,vec3(.04,.11,.17),.92*(.3+.7*whole));dark=(.3+.25*whole)*(1.-uNight*.8);}
      else if(h<uHullUp.w){/* after dark, a few broken columns of lamp light, no two alike */
        float lamp=step1(.58,n2(vec2((lo.x+ld.x*enter)*.55,3.)))*step1(.4,n2(p*vec2(1.3,.5)+vec2(t*.7,0.)));
        c=mix(c,mix(vec3(.93,.93,.86),mix(vec3(.2,.22,.3),vec3(1.,.72,.32),lamp),uNight),mix(.58*torn,.3+.3*lamp,uNight));}}
    /* the dark line where it sits, and the white round it */
    vec2 q=abs(vec2(dot(p-uHull.xy,ax),dot(p-uHull.xy,bx)))-uHull.zw*vec2(.93,.9);
    float rim=length(max(q,0.))+min(max(q.x,q.y),0.)+wob*.6;
    c=mix(c,deep*.45,(1.-smoothstep(.45,.75,rim))*.75);
    float ring=smoothstep(.75,.9,rim)*(1.-smoothstep(1.25,1.45,rim))+.6*(1.-smoothstep(.0,.16,abs(rim-2.3-.3*sin(t*1.1))));
    c=mix(c,vec3(.93,.97,.96)*lit,ring*step1(.42,n2(p*1.3+vec2(t*.5,-t*.3)))*.75);}
  for(int i=0;i<4;i++){vec4 post=uPosts[i];if(post.z<=0.)continue;
    float k=dot(post.xy-o,m.xz)/len,h=vW.y+m.y*k+wob*.5;
    if(k>0.&&h<post.w&&length(o+m.xz*k-post.xy)<post.z*1.25){
      c=mix(c,vec3(.19,.11,.07)*(1.-uNight*.5),.72);
      c=mix(c,vec3(1.,.72,.32),uNight*step(post.w-.55,h)*.85);}
    float gap=length(p-post.xy)-post.z+wob*.12;
    c=mix(c,deep*.45,(1.-smoothstep(.04,.14,gap))*.8);
    c=mix(c,vec3(.93,.97,.96)*lit,(1.-smoothstep(.03,.07,abs(gap-.26-.05*sin(t*1.7+float(i)*2.))))*.85);
    c=mix(c,vec3(.93,.97,.96)*lit,(1.-smoothstep(.02,.05,abs(gap-.62-.1*sin(t*1.2+float(i)))))*step1(.5,n2(p*2.+t*.4))*.55);}

  /* a wake spreading behind whatever is under way */
  if(dot(uWake.zw,uWake.zw)>0.){vec2 b=p-uWake.xy;float back=-dot(b,uWake.zw),lat=abs(dot(b,vec2(-uWake.w,uWake.z)));
    if(back>0.&&back<34.){float fade=1.-back/34.,torn=step1(.4,n2(p*.9-uWake.zw*t*2.));
      float arm=1.-smoothstep(.25,.6,abs(lat-1.3-back*.27));
      float churn=(1.-smoothstep(.5,1.6,lat))*step1(.55,n2(p*1.6+t));
      c=mix(c,vec3(.92,.96,.95)*lit,max(arm*torn,churn)*fade*.8);}}

  /* rain rings */
  if(uRain>.02&&vD<80.){vec2 g=p*.75,cell=floor(g);float k=h(cell),age=fract(t*(1.1+k*.5)+k*7.);
    float rad=length(fract(g)-.5-(vec2(h(cell+3.1),h(cell+8.7))-.5)*.4);
    c=mix(c,vec3(.82,.9,.92)*(1.-uNight*.5),(1.-smoothstep(.015,.045,abs(rad-age*.36)))*(1.-age)*min(1.,uRain*1.4)*.7);}

  /* a rough monsoon sea breaks white all over */
  float cap=smoothstep(.66,.72,swell(p*1.9+vec2(t*.6,0.)))*uChop*(1.-far*.6);c=mix(c,vec3(.84,.88,.85)*(1.-uNight*.6),cap);
  float foam=smoothstep(6.,0.,${f(SHORE)}-3.-p.x)*step(p.x,${f(SHORE)});
  c=mix(c,vec3(.95,.98,1.),foam*smoothstep(.6,.64,sin(p.x*1.5+t*2.+sin(p.y*.2)*3.))*.8*(1.-uNight*.7));
  gl_FragColor=vec4(mix(fogged(c),vec3(.07,.17,.24),dark*(1.-uRain*.6)),1.);}`;

export function makeSea(scene: THREE.Scene, mobile: boolean) {
  const g = new THREE.PlaneGeometry(1600, 1900, mobile ? 110 : 220, mobile ? 130 : 260);
  g.rotateX(-Math.PI / 2);
  g.translate(0, 0, -450);
  const m = new THREE.ShaderMaterial({
    uniforms: {...U, ...WATER},
    vertexShader: `uniform float uSeaTime,uSwell;varying vec3 vW;varying float vD;
    void main(){vec3 p=(modelMatrix*vec4(position,1.)).xyz;
      p.y+=${SEA_GLSL.replaceAll('uTime', 'uSeaTime')};
      vW=p;vec4 mv=viewMatrix*vec4(p,1.);vD=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: SEA_FRAG,
  });
  const s = mesh(g, m, 0, 0, 0, scene);
  s.frustumCulled = false;
  return s;
}
