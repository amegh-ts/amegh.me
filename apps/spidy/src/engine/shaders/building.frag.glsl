uniform float uPower,uNight,uDust,uMoss,uMist,uDeck,uShade,uLow,uRake,uAwnMix,uDarkness,uSoak,uVeil,uCover,uTime;uniform vec3 uDark,uLit,uAwn,uCloud,uHor;varying vec2 vUv,vSz;varying float vTop,vShade,vY;varying vec3 vI,vP;varying float vN,vNz;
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
      float r=h(id+floor(seed*97.));float lit=step(.80-uPower*.3-uNight*.27+uDarkness*.1,r);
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
      on=mix(w*lit,area*.8*(.2+uPower*.3+uNight*.27-uDarkness*.1),far);
      float cor=vSz.y-vUv.y;on*=step(1.35,cor);c=mix(c,trim,step(cor,1.));c*=1.-.45*step(1.,cor)*step(cor,1.35);
      if(ground>.5&&vUv.y<4.4){float sw=vSz.x/max(1.,floor(vSz.x/4.7)),si=floor(vUv.x/sw),sf=fract(vUv.x/sw),sh=h(vec2(si,floor(seed*41.)));
        vec3 aw=sh<.25?vec3(.80,.20,.16):sh<.5?vec3(.14,.42,.38):sh<.75?vec3(.93,.64,.16):vec3(.22,.24,.44);
        aw=mix(aw,uAwn*(.85+.3*sh),uAwnMix);
        c=mix(base*.6,mix(vec3(1.,.84,.52),vec3(.20,.30,.40),step(.55,sh)),step(.07,sf)*step(sf,.93)*step(.5,vUv.y)*step(vUv.y,2.9));
        c=mix(c,mix(aw,vec3(.96,.92,.84),step(.5,fract(vUv.x*1.1))*step(.5,fract(sh*7.))),step(2.9,vUv.y)*step(vUv.y,3.8));
        on=step(.07,sf)*step(sf,.93)*step(.5,vUv.y)*step(vUv.y,2.9);lamp=mix(vec3(1.,.74,.38),vec3(1.,.28,.26),step(.7,sh));}
    }
    /* monsoon: damp walls, moss in streaks under the roof edge and thick at the foot */
    if(uMoss>0.){float near_=1.-far*.6;
      if(vTop<.5){float col=floor(vUv.x*1.5),drop=1.5+9.*h(vec2(col,floor(seed*53.)));
        float streak=step(.62,h(vec2(col,floor(seed*19.))))*smoothstep(drop,0.,vSz.y-vUv.y-1.);
        float patch_=step(.45,h(floor(vUv*vec2(1.7,2.6))+seed))*smoothstep(11.,0.,vY);
        float foot=smoothstep(5.,.5,vY)*.6;
        c*=1.-.2*uMoss;c=mix(c,vec3(.12,.23,.08),uMoss*near_*clamp(streak*.85+patch_*.7+foot,0.,.85)*(1.-on));
      }else{float b=min(min(vUv.x,vSz.x-vUv.x),min(vUv.y,vSz.y-vUv.y));
        c*=1.-.24*uMoss;c=mix(c,vec3(.14,.25,.09),uMoss*.6*smoothstep(2.2,.3,b)*step(.35,h(floor(vUv*1.6))));}}
    /* rain that has soaked in: darker walls with water running down them, standing water on the roofs */
    if(uSoak>0.){float near_=1.-far*.7;
      if(vTop<.5){float col=floor(vUv.x*2.3),run=step(.6,h(vec2(col,floor(seed*29.))))*smoothstep(3.+12.*h(vec2(col,7.)),0.,vSz.y-vUv.y-1.);
        c*=1.-uSoak*(.2+.24*run*near_)*(1.-on);}
      else{float pool=smoothstep(.52,.62,n2(vUv*.33+seed*17.));
        c*=1.-.28*uSoak;c=mix(c,uHor*(.8+.25*step(.62,pool)),uSoak*pool*.75*step(.55,min(min(vUv.x,vSz.x-vUv.x),min(vUv.y,vSz.y-vUv.y))));}}
    /* summer: sun-bleached walls, dust on roofs and along the foot */
    c=mix(c,vec3(.90,.76,.55),uDust*(1.-uSoak)*(.11+.22*max(vTop,smoothstep(16.,0.,vY))));
    c*=vShade;c*=mix(vec3(.56,.55,.74),vec3(1.),smoothstep(-6.,34.,vY));
    /* sunlight rakes across the avenue; the opposite skyline throws a stepped shadow, long and soft when the sun is low */
    float cast_=0.;
    {float zz=vP.z+vP.y*(.45+1.5*uLow),hh=mix(16.,50.,h(vec2(floor(zz/14.),7.)))+8.*uLow;float soft_=.3+2.4*uLow,lit=smoothstep(-soft_,soft_,vP.y-hh);
     float sunny=vN>.5?lit:0.;c*=mix(vec3(1.),vec3(1.13,1.06,.98),sunny*uShade);if(vN>.5)c*=mix(vec3(1.),mix(vec3(.74,.76,.94),vec3(1.),lit),uShade);if(vN>.5)cast_=(1.-lit)*uShade;}
    c*=mix(uDark,uLit,smoothstep(.62,1.08,vShade));
    /* the long side light of a low sun: warm on the walls that face it, in violet shadow on those that do not */
    if(uRake!=0.){float facing=vN*sign(uRake);float up=.35+.65*smoothstep(2.,30.,vY+10.*h(vec2(floor(vP.z/9.),5.)));
      c*=mix(vec3(1.),facing>.5?mix(vec3(.9,.82,.92),vec3(1.5,1.06,.62),up):facing<-.5?vec3(.66,.64,.9):vec3(1.04,.94,.86),abs(uRake)*(1.-.6*on));}
    /* painted grounding: a stepped darker foot and slightly darker corners, gentler where the skyline's shadow already
       lies. Lit windows are left alone */
    if(vTop<.5){float ey=fwidth(vUv.y)*.7+.001,ex=fwidth(vUv.x)*.7+.001,edge=min(vUv.x,vSz.x-vUv.x);
      float shade_=max(.55*tone(vUv.y,1.,ey)+.45*tone(vUv.y,2.6,ey),.5*tone(edge,.8,ex)*(1.-far));
      c*=mix(vec3(1.),vec3(.54,.53,.76),shade_*grounding(uNight,uDarkness,uMist,uCover,uVeil)*(1.-.5*cast_)*(1.-clamp(on,0.,1.)));}
    /* lit windows keep their own colour after dark, and roof edges catch the red glow of the sky */
    c=mix(c,lamp*(1.-.06*uDarkness),clamp(on,0.,1.)*smoothstep(.1,.8,uNight)*.95);
    /* the street lamps throw gold up the walls that face them, in three flat bands. Lit windows are left alone */
    if(uDarkness>0.&&vTop<.5){float glow=0.,se=length(fwidth(vP))*.7+.02;
      for(int i=0;i<LAMPS;i++){vec4 L=uLamp[i];vec3 to=L.xyz-vP;float d=length(to);
        float band=.45*tone(d,uLampR*.55,se)+.3*tone(d,uLampR*.75,se)+.25*tone(d,uLampR,se);
        glow=max(glow,L.w*band*step(0.,dot(vec2(vN,vNz),to.xz)));}
      /* on a wet night the whole avenue carries it: a stepped arch of gold over every lamp on the walls facing the
         street, so it reads from a roof where only the far lamps are seen */
      if(uSoak>0.&&abs(vP.x)<17.&&vP.x*vN<-.5){float d=length(vec2((fract((84.-vP.z)/13.7+.5)-.5)*19.,(vP.y-6.)*.45));
        glow=max(glow,uSoak*uDarkness*.85*(.45*tone(d,6.,se)+.3*tone(d,8.5,se)+.25*tone(d,11.,se)));}
      c+=(c*1.1+vec3(.1,.066,.04))*uLampColor*glow*(1.-clamp(on,0.,1.));}
    /* the street's light climbs the fronts in three flat steps, and runs along the roof edges that face it or the
       camera: this is what is seen from a roof, with the street itself far below */
    if(uDarkness>0.&&vTop<.5){float face=vP.x*vN<-.5?1.:vNz>.5?.7:.25,ey=fwidth(vY)*.7+.01;
      float rise=.45*tone(vY,15.,ey)+.33*tone(vY,25.,ey)+.22*tone(vY,35.,ey);
      c+=(c*1.5+vec3(.26,.13,.045))*vec3(1.,.68,.36)*rise*face*uDarkness*(1.-clamp(on,0.,1.));
      float er=fwidth(vUv.y)*.7+.001,rim=tone(vSz.y-vUv.y,max(.28,fwidth(vUv.y)*1.8),er);
      c=mix(c,vec3(1.,.64,.3),rim*step(.5,face)*face*uDarkness*.8*(1.-far*.5));}
    float b=min(vUv.x,vSz.x-vUv.x);b=min(b,vSz.y-vUv.y);float lw=max(.05,vD*.0011);
    c=mix(vec3(.05,.04,.10),c,smoothstep(lw*.6,lw*1.4,b));
    /* winter and monsoon: mist low between the buildings. The monsoon's cloud sits on the tower tops */
    c=mix(fogged(c),mix(uFog,vec3(1.,.96,.92),.45*(1.-uDarkness)),uMist*smoothstep(26.,-4.,vY)*smoothstep(12.+60.*max(uMist-.42,0.),90.+160.*max(uMist-.42,0.),vD)*(1.-uNight*.6));
    if(uDeck>0.){float roll=n2(vec2((vP.x+vP.z)*.06+uTime*.05,vP.y*.09));
      float deck=smoothstep(30.,58.,vY+22.*(roll-.5))*smoothstep(12.,55.,vD);
      c=mix(c,mix(uFog,uCloud,.35+.5*roll),deck*uDeck*.96*(1.-on*.5*uDarkness));}
    /* heavy rain: a grey veil over what is far */
    c=mix(c,uFog,uVeil*.6*smoothstep(25.,150.,vD)*(1.-on*.6));
    gl_FragColor=vec4(c,1.);}
