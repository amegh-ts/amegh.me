uniform float uPower,uNight;uniform vec3 uDark,uLit;varying vec2 vUv,vSz;varying float vTop,vShade,vY;varying vec3 vI,vP;varying float vN;
  float box(vec2 f,vec2 a,vec2 b,vec2 e){vec2 s=smoothstep(a-e,a+e,f)*(1.-smoothstep(b-e,b+e,f));return s.x*s.y;}
  void main(){float seed=vI.x,type=vI.y,ground=vI.z;float k=h(vec2(floor(seed*61.),3.));
    vec3 base,trim;vec2 cell;vec2 lo,hi;
    if(type<.5){base=k<.35?vec3(.62,.27,.21):k<.6?vec3(.50,.25,.23):k<.8?vec3(.70,.40,.27):vec3(.45,.31,.31);trim=vec3(.88,.78,.64);cell=vec2(2.,3.1);lo=vec2(.26,.2);hi=vec2(.74,.78);}
    else if(type<1.5){base=k<.5?vec3(.80,.71,.57):vec3(.70,.65,.60);trim=vec3(.93,.87,.74);cell=vec2(1.75,3.3);lo=vec2(.27,.1);hi=vec2(.73,.86);}
    else if(type<2.5){base=k<.5?vec3(.20,.36,.50):vec3(.17,.40,.45);trim=vec3(.62,.78,.86);cell=vec2(1.55,3.);lo=vec2(.06,.05);hi=vec2(.94,.95);}
    else{base=k<.5?vec3(.36,.37,.46):vec3(.55,.50,.52);trim=vec3(.75,.74,.78);cell=vec2(5.,3.2);lo=vec2(.03,.32);hi=vec2(.97,.82);}
    float n=max(1.,floor(vSz.x/cell.x));cell.x=vSz.x/n;
    vec2 g=vUv/cell,id=floor(g),f=fract(g),e=fwidth(g)*.7+.001;float far=smoothstep(.35,.9,max(e.x,e.y));
    vec3 c,lamp=vec3(0.);float on=0.;
    if(vTop>.5){c=mix(vec3(.42,.40,.44),vec3(.52,.46,.42),k);float b=min(min(vUv.x,vSz.x-vUv.x),min(vUv.y,vSz.y-vUv.y));c=mix(trim*.9,c,step(.55,b));c*=1.-.35*step(.55,b)*step(b,.75);}
    else{
      float w=box(f,lo,hi,e)*step(vUv.y,floor((vSz.y-1.4)/cell.y)*cell.y);
      float r=h(id+floor(seed*97.));float lit=step(.80-uPower*.3-uNight*.27,r);
      float sky=clamp(vUv.y/max(vSz.y,1.),0.,1.);
      vec3 pane=mix(vec3(.12,.18,.30),vec3(.36,.58,.78),sky*.65+.12*step(.5,fract((vUv.x+vUv.y)*.055+seed*3.)));
      if(type>1.5&&type<2.5)pane=mix(pane,vec3(.60,.82,.93),.35*sky+.16*step(.62,fract((vUv.x*.7+vUv.y)*.035+seed)));
      pane=mix(pane,mix(vec3(1.,.80,.42),vec3(1.,.93,.70),r),lit*.9);
      lamp=mix(vec3(1.,.66,.26),vec3(1.,.90,.62),fract(r*7.));if(fract(r*23.)<.16)lamp=vec3(1.,.24,.24);lamp*=.72+.28*smoothstep(lo.y,hi.y,f.y);
      vec3 wall=base;
      if(type<.5)wall*=1.-.10*step(.5,fract(vUv.y*2.2))*(1.-smoothstep(.1,.5,fwidth(vUv.y)*2.2));
      if(type>.5&&type<1.5)wall=mix(wall,trim,step(f.x,.13)+step(.87,f.x));
      float sill=box(f,vec2(lo.x-.06,lo.y-.07),vec2(hi.x+.06,lo.y),e);if(type<1.5)wall=mix(wall,trim,sill);
      float area=(hi.x-lo.x)*(hi.y-lo.y);
      c=mix(mix(wall,pane,w),mix(wall,pane,area*.8),far);
      on=mix(w*lit,area*.8*(.2+uPower*.3+uNight*.27),far);
      float cor=vSz.y-vUv.y;on*=step(1.35,cor);c=mix(c,trim,step(cor,1.));c*=1.-.45*step(1.,cor)*step(cor,1.35);
      if(ground>.5&&vUv.y<4.4){float sw=vSz.x/max(1.,floor(vSz.x/4.7)),si=floor(vUv.x/sw),sf=fract(vUv.x/sw),sh=h(vec2(si,floor(seed*41.)));
        vec3 aw=sh<.25?vec3(.80,.20,.16):sh<.5?vec3(.14,.42,.38):sh<.75?vec3(.93,.64,.16):vec3(.22,.24,.44);
        c=mix(base*.6,mix(vec3(1.,.84,.52),vec3(.20,.30,.40),step(.55,sh)),step(.07,sf)*step(sf,.93)*step(.5,vUv.y)*step(vUv.y,2.9));
        c=mix(c,mix(aw,vec3(.96,.92,.84),step(.5,fract(vUv.x*1.1))*step(.5,fract(sh*7.))),step(2.9,vUv.y)*step(vUv.y,3.8));
        on=step(.07,sf)*step(sf,.93)*step(.5,vUv.y)*step(vUv.y,2.9);lamp=mix(vec3(1.,.74,.38),vec3(1.,.28,.26),step(.7,sh));}
    }
    c*=vShade;c*=mix(vec3(.56,.55,.74),vec3(1.),smoothstep(-6.,34.,vY));
    /* sunlight rakes across the avenue; the opposite skyline throws a stepped shadow */
    {float zz=vP.z+vP.y*.45,hh=mix(16.,50.,h(vec2(floor(zz/14.),7.)));float lit=smoothstep(-.3,.3,vP.y-hh);
     float sunny=vN>.5?lit:0.;c*=mix(vec3(1.),vec3(1.13,1.06,.98),sunny);if(vN>.5)c*=mix(vec3(.74,.76,.94),vec3(1.),lit);}
    c*=mix(uDark,uLit,smoothstep(.62,1.08,vShade));
    /* lit windows keep their own colour after dark, and roof edges catch the red glow of the sky */
    c=mix(c,lamp,clamp(on,0.,1.)*smoothstep(.1,.8,uNight)*.95);
    float b=min(vUv.x,vSz.x-vUv.x);b=min(b,vSz.y-vUv.y);float lw=max(.05,vD*.0011);
    c=mix(vec3(.05,.04,.10),c,smoothstep(lw*.6,lw*1.4,b));
    gl_FragColor=vec4(fogged(c),1.);}
