uniform sampler2D tD,tOld;uniform vec2 uRes;uniform vec3 uGradeLow,uGradeHigh,uGrade;uniform float uWipe,uPull,uPortal,uSide,uSplit,uR,uSpeed,uTime;uniform vec2 uFocus;uniform float uTilt;uniform vec3 uShaft,uShaftC;varying vec2 vUv;
/* three builds of this pass. LITE, for weak machines: the finish alone, one read of the picture. CINE, the top tier:
   the same pass with the picture's depth, for shading in corners, air over the
   far city and longer shafts of light */
#ifdef CINE
#define SHAFT 20
#define SHAFT_GAIN 1.45
uniform sampler2D tDepth;uniform vec2 uClip;uniform vec3 uHead;uniform float uProj;uniform vec3 uAir;
/* distance from the camera. The sky writes no depth and reads as the far plane */
float Z(vec2 u){return uClip.x*uClip.y/(uClip.y-texture2D(tDepth,u).x*(uClip.y-uClip.x));}
/* corners and feet: pairs of reads across the point, at fixed angles (turned by chance they left grain on walls). On a
   flat face, however slanted, a pair averages to the point itself; in a corner it comes out nearer. `size`: how far
   out it looks, in units; `deep`: how much nearer counts as a full corner */
float creases(float zc,float size,float most,float deep){
  float reach=clamp(size*uProj/zc,3.,most*uR),occ=0.;
  for(int i=0;i<6;i++){float a=(float(i)+.5)*.5236;vec2 o=vec2(cos(a),sin(a))*reach*(mod(float(i),2.)>.5?.55:1.)/uRes;
    float z1=Z(vUv+o),z2=Z(vUv-o);
    /* something far in front is not a corner: it shades nothing behind it */
    if(zc-z1>size*3.||zc-z2>size*3.)continue;
    float dz=zc-2./(1./min(z1,zc+size*3.)+1./min(z2,zc+size*3.));
    occ+=smoothstep(.02+zc*.002,deep+zc*.004,dz);}
  return occ/6.;}
/* two clean steps of cool shade in creases, under eaves and ledges and where a thing meets what it stands on. A wider
   second look was tried: it smeared copies of outlines over walls and roofs, so it is not taken */
float corners(float zc){
  if(zc>110.)return 0.;
  float occ=creases(zc,.3,13.,.16);
  return (smoothstep(.14,.4,occ)+smoothstep(.4,.75,occ))*.5*(1.-smoothstep(55.,105.,zc));}
#endif
#ifndef CINE
#define SHAFT 8
#define SHAFT_GAIN 1.
#endif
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
/* every other long jump: a hole to the next place opens in the picture, its edge torn by glitches */
vec3 portal(vec3 c){float t=uPull,tick=floor(uTime*12.),band=floor(vUv.y*34.),n=h(vec2(band,tick)),big=max(uRes.x,uRes.y);
  vec2 p=(vUv-.5)*uRes/big;float a=atan(p.y,p.x)+uTime*.5;
  float r=length(p)*(1.+.09*sin(a*6.)+.05*sin(a*11.-uTime*4.))+(n-.5)*.035*step(.45,h(vec2(band,tick+7.)));
  float open=.15*smoothstep(0.,.22,t)+.01*sin(uTime*20.)*(1.-t)+1.05*pow(clamp((t-.3)/.7,0.,1.),2.1),e=r-open;
  if(e>0.){float near=exp(-e*9.);vec2 u=vUv+vec2((n-.5)*.16*near,0.);float s=.012*near+.002;
    c=vec3(texture2D(tOld,u+vec2(s,0.)).r,texture2D(tOld,u).g,texture2D(tOld,u-vec2(s,0.)).b);
    float ring=floor(e*70.);if(ring<4.){c=ring<1.?vec3(1.,.97,.9):ring<2.?vec3(1.,.2,.32):ring<3.?vec3(.12,.85,.95):vec3(.05,.03,.06);}
    c=mix(c,h(vec2(floor(vUv.x*22.),band+tick))<.5?vec3(1.,.2,.32):vec3(.12,.85,.95),step(.965,h(vec2(floor(vUv.x*22.),band-tick)))*near);}
  return c;}
void main(){vec3 c=texture2D(tD,vUv).rgb;
  vec2 px=gl_FragCoord.xy/uR;
#ifndef LITE
  /* badly aligned print: red and blue slip apart */
  if(uSplit>.05){vec2 o=vec2(uSplit,-uSplit*.45)*uR/uRes;c.r=texture2D(tD,vUv+o).r;c.b=texture2D(tD,vUv-o).b;}
#ifdef CINE
  float zc=Z(vUv);
  /* his face is left alone */
  float shade=corners(zc)*smoothstep(.7,1.4,length((vUv-uHead.xy)*vec2(uRes.x/uRes.y,1.))/max(uHead.z,.001));
  c*=mix(vec3(1.),vec3(.56,.52,.76),shade);
  /* air between the eye and the far city, so that it stands back from the near one. The sky is left as it is */
  c=mix(c,uAir,.3*smoothstep(45.,240.,zc)*step(zc,uClip.y*.9));
#endif
  vec3 gl=vec3(0.),near=vec3(0.);for(int i=0;i<12;i++){float a=float(i)*2.4,r=3.+float(i)*1.5;vec3 tap=texture2D(tD,vUv+vec2(cos(a),sin(a))*r*uR/uRes).rgb;gl+=max(tap-.80,0.);if(i<6)near+=tap;}
  /* tilt-shift: soft toward the top and foot of the screen, untouched in a band that follows his height. It reuses the six
     nearest taps of the glow, so it reads nothing more */
  float tilt=uTilt*smoothstep(.22,.5,abs(vUv.y-clamp(uFocus.y,.35,.65)));
  if(tilt>0.)c=mix(c,(c+near)/7.,tilt);
  c+=gl*vec3(1.,.9,.78)*.09;
  /* light through the air: walk toward the sun or the moon and count how much of the bright sky round it is in sight
     on the way, so that whatever stands before it cuts a shaft. uShaft: its place on screen, and the strength */
  if(uShaft.z>.01){vec2 wide=vec2(uRes.x/uRes.y,1.),way=uShaft.xy-vUv;float far_=length(way*wide),lit=0.;
    float reach=1.-smoothstep(.12,.9,far_);
    if(reach>0.){float jit=h(floor(gl_FragCoord.xy/(2.*uR)));
      for(int i=0;i<SHAFT;i++){vec2 at=vUv+way*(float(i)+jit)/float(SHAFT);vec3 tap=texture2D(tD,at).rgb;
        lit+=smoothstep(.7,.92,dot(tap,vec3(.45,.45,.1)))*(1.-smoothstep(.08,.34,length((at-uShaft.xy)*wide)));}
      lit=min(1.,lit/(float(SHAFT)*.4375))*reach;
      /* flat bands with soft joins, broken into rays */
      float ray=.6+.4*smoothstep(-.2,.6,sin(atan(way.y,way.x*wide.x)*17.+uTime*.13)+.5*sin(atan(way.y,way.x*wide.x)*7.));
      float v=lit*ray*4.;v=(floor(v)+smoothstep(.35,.65,fract(v)))/4.;
      /* dark and deep-coloured things keep their own: he is never washed out when the sun stands behind him */
      float own_=dot(c,vec3(.3,.56,.14));c+=uShaftC*v*uShaft.z*SHAFT_GAIN*smoothstep(.16,.5,own_)*(1.-.6*own_);}}
#endif
  float l=dot(c,vec3(.3,.56,.14));
  /* halftone screen in the shadows */
  vec2 q=mat2(.707,-.707,.707,.707)*px/5.2;float dist=length(fract(q)-.5);
  float sh=smoothstep(.36,.1,l);float dt=1.-smoothstep(sh*.46-.09,sh*.46+.09,dist);
  c=mix(c,c*.7,dt*step(.01,sh)*.55);c=mix(vec3(dot(c,vec3(.3,.56,.14))),c,1.12);
  float hi=smoothstep(.3,.45,l)*smoothstep(.7,.5,l);c+=(1.-smoothstep(.12,.22,length(fract(q*.999+.5)-.5)))*hi*.035;
#ifndef LITE
  if(uSpeed>.01){vec2 d=(vUv-uFocus)*vec2(uRes.x/uRes.y,1.);float a=atan(d.y,d.x),r=length(d);
    float id=floor(a*46.),n=h(vec2(id,floor(uTime*14.)));float line=step(.8,n)*smoothstep(.5,.1,abs(fract(a*46.)-.5));
    float m=line*smoothstep(.34+n*.2,.85,r)*uSpeed;c=mix(c,h(vec2(id,3.))<.5?vec3(1.,.95,.85):vec3(.05,.04,.1),m*.85);}
#endif
  c+=(h(px+fract(uTime)*7.)-.5)*.018;
  vec2 v=vUv-.5;c*=1.-dot(v,v)*.28;
  /* the season's tone over the whole drawing. Strong reds keep their strength: his suit is never washed out */
  { c=max((c-.42)*uGrade.y+.42+uGrade.z*(1.-c),0.);float g=dot(c,vec3(.3,.56,.14));
    float red=smoothstep(.12,.34,c.r-max(c.g,c.b));c=max(mix(vec3(g),c,mix(uGrade.x,max(uGrade.x,1.),red)),0.);
    c*=mix(mix(uGradeLow,uGradeHigh,smoothstep(.12,.72,g)),vec3(1.),red*.6); }
#ifndef LITE
  if(uPull>0.)c=uPortal>.5?portal(c):pull(c);
  if(uWipe>0.)c=web(c);
#endif
  gl_FragColor=vec4(c,1.);}
