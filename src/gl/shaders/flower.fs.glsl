in vec3 vP,vN;in vec4 vC;in float vA;layout(location=0)out vec4 o;
void main(){vec3 alb;float al=1.;
 if(vC.z>8.5)alb=vC.z>9.5?mix(uGr*.9,vec3(.17,.115,.065),vC.w):uGr*.9;else{float r=length(vC.xy),t=atan(vC.y,vC.x),e;float fw=fwidth(r)+.02;
  if(vC.z<.5){e=.82+.16*cos(t*17.)-r;alb=r<.30?vec3(.62,.36,.02):vec3(.74,.74,.70)*(.75+.3*r);}
  else if(vC.z<1.5){e=.74+.2*abs(cos(t*2.5))-r;alb=r<.2?vec3(.45,.32,.02):vec3(.76,.54,.02);}
  else if(vC.z<2.5){e=.80+.14*cos(t*4.+.5)+.03*cos(t*21.)-r;alb=r<.22?vec3(.02,.02,.03):vec3(.62,.045,.02)*(.65+.5*r);}
  else if(vC.z>7.5){vec2 q=vC.xy;float w=.62*sin(PI*pow(clamp(q.y*.5+.5,0.,1.),.7))+.08;e=w-abs(q.x);float p3=smoothstep(.1,0.,abs(abs(q.x)-.28*w));alb=mix(vC.w<.34?vec3(.36,.14,.60):vC.w<.67?vec3(.80,.48,.03):vec3(.74,.70,.76),vec3(.9,.85,.9),.25*p3)*(.65+.35*q.y);}
  else if(vC.z>6.5){vec2 q=vC.xy;e=.50*pow(clamp(.5-q.y*.5,0.,1.),.5)*(1.+.12*cos(q.x*9.))-abs(q.x)+.05;e=min(e,q.y+.95);alb=mix(vec3(.80,.82,.80),vec3(.25,.45,.14),smoothstep(-.62,-.75,q.y)*.7+smoothstep(.7,.9,q.y));}
  else if(vC.z>5.5){vec2 q=vC.xy;e=-1.;for(int i=0;i<5;i++){float f=float(i);vec2 c=vec2((mod(f,2.)*2.-1.)*.42*(1.-f*.12)+.15,.7-f*.36);vec2 d=(q-c)*vec2(1.,1.15);e=max(e,.30*(1.+.35*clamp(-d.y*3.,-1.,1.))-length(d));}alb=mix(vec3(.12,.12,.50),vec3(.24,.20,.66),.5+.5*q.y)*(.85+.3*vC.w);}
  else if(vC.z>4.5){vec2 q=vC.xy;float k=(q.y*.5+.5);float taper=mix(.98,.10,pow(k,1.5));vec2 g=vec2(q.x*1.9+sin(floor(q.y*9.)*2.4+vC.w*30.)*.35,q.y*9.);vec2 id=floor(g);vec2 jt=vec2(h3(ivec3(id,int(vC.w*99.))),h3(ivec3(id,int(vC.w*77.)+5)))-.5;vec2 d=fract(g)-.5-jt*.4;d.y+=abs(d.x)*.35;e=min(.40+.12*jt.x-length(d*vec2(.95,1.15)),(taper*(.85+.3*jt.y)-abs(q.x))*1.6);e=max(e,(.07-abs(q.x))*2.);vec3 pk=vC.w<.45?vec3(.38,.10,.42):vC.w<.75?vec3(.16,.12,.52):vec3(.66,.42,.55);alb=mix(pk*(.55+.9*abs(jt.x)*2.*.6+.25*jt.y),pk*1.5+.05,smoothstep(.15,.0,length(d-vec2(0,.12))))*(.75+.4*k);alb=mix(alb,vec3(.10,.17,.04),smoothstep(.82,1.,k));}
  else if(vC.z>3.5){/* umbel: umbellets (jittered cells) each a tight dome of tiny florets, lacy gaps between them */vec2 Q=vC.xy*2.1;vec2 gi=floor(Q);vec2 G=fract(Q)-.5+(vec2(h3(ivec3(gi,1)),h3(ivec3(gi,2)))-.5)*.3;float ul=length(G);vec2 q=vC.xy*11.;vec2 g=fract(q)-.5+(vec2(h3(ivec3(floor(q),5)),h3(ivec3(floor(q),6)))-.5)*.5;e=min(min(mix(.40,.30,vC.w)-ul,(mix(.56,.32,vC.w)-length(g))*.6),(.97-r)*2.);fw*=1.6;alb=mix(vec3(.60,.62,.55)*(.8+.25*h3(ivec3(floor(q),3)))*(1.-.25*smoothstep(.15,.4,ul)),vec3(.20,.135,.075),vC.w);if(uSnow>.1)alb=mix(alb,SNW,.6*uSnow);}
  else{e=.62+.3*abs(cos(t*5.))+.06*cos(t*31.)-r;alb=r<.25?vec3(.12,.08,.30):vec3(.14,.20,.62);}
  al=clamp(.5+e/fw,0.,1.);if(vC.z>3.5)al*=mix(1.,.55,smoothstep(.15,.6,fw));if(al<coverageLimit(gl_FragCoord.xy,.1))discard;}
 vec3 n=normalize(vN),v=normalize(uCam-vP);float sh=shadow(vP,vec3(0,1,0),gl_FragCoord.xy)*cloudSh(vP.xz)*mix(.35,1.,vA);float d=dot(n,uL);float bk=pow(max(dot(-v,uL),0.),3.);
 /* petal surfaces by species: buttercup glossy (white glint), poppy velvet (broad sheen), the rest matte; thin-sheet transmission by species, poppy strongest */
 float ty=vC.z,stem=step(8.5,ty),tr=ty<.5?.6:ty<1.5?.4:ty<2.5?1.:ty<3.5?.5:ty<4.5?.2:.5;tr*=1.-stem;
 float sp=ty>.5&&ty<1.5?ggx(n,v,uL,.15,.04)*1.:0.,vel=ty>1.5&&ty<2.5?pow(1.-max(dot(n,v),0.),3.)*.5:0.;
 vec3 c=alb*(uLE*(clamp(d*.75+.25,0.,1.)*sh/PI)+ambP(vP,n)*vA*(1.+vel))+alb*tr*uLE*(bk*.9+max(-d,0.)*.4)*sh/PI+uLE*sp*sh+vel*alb*uLE*sh/PI;o=vec4(fogq(c,alb,sh,vP,vC.z*.37+vC.w),al);}
