in vec3 vP,vN;in vec4 vC;layout(location=0)out vec4 o;
// vC: x type (0 fly agaric, 1 fairy-ring champignon, 2 brown mottlegill), y part and profile (stem -1-t, cap t, gills 2+t, ring 4+t), z angle, w per-cap random
// Caps are matte and slightly velvety: no gloss unless wet. Colours from field references, in linear albedo.
// fly agaric warts: irregular flakes of the universal veil, scattered in a jittered cell pattern over the cap
vec3 wart(vec2 p,float rv){vec2 c=floor(p),f=fract(p);float m=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y);ivec3 h=ivec3(ivec2(c+g)+1000,int(rv*977.));
  vec2 q=g+.5+(vec2(h3(h),h3(h+ivec3(0,0,7)))-.5)*.75-f;float s=.17+.15*h3(h+ivec3(0,0,13));float an=atan(q.y,q.x),r0=h3(h+ivec3(0,0,31))*6.28,r1=h3(h+ivec3(0,0,37))*6.28;
  float e=length(q*vec2(1.,.75+.5*h3(h+ivec3(0,0,41))))/s*(1.+.13*sin(an*2.+r0)+.09*sin(an*3.+r1)+.05*sin(an*7.+r0*2.));
  if(h3(h+ivec3(0,0,21))>.78)e=9.;if(e<m){m=e;id=h3(h+ivec3(0,0,3));}}
 return vec3(smoothstep(1.,.85,m),smoothstep(1.45,1.,m)-smoothstep(1.,.85,m),id);} // body, rim around it, id
void main(){vec3 n=normalize(vN),v=normalize(uCam-vP);float rv=vC.w,ao=1.,sheen=0.,gl=0.,tl=.25,y=vC.y,ty=vC.x;vec3 alb;bool am=ty<.5;
 if(y<0.){float t=-1.-y; // stem
  if(am){alb=vec3(.60,.56,.45)*(.92+.12*rv)*(.95+.05*sin(vC.z*23.+t*40.*rv));float sc=smoothstep(.22,.05,t)*smoothstep(.0,.04,t);float rg=step(.55,fract(t*34.+.3*sin(vC.z*3.)));alb*=1.-sc*(.25*rg+.1); // scaly rings on the bulb
   alb=mix(alb,vec3(.36,.30,.20),smoothstep(.07,0.,t)*.7);ao=mix(.55,1.,smoothstep(.0,.35,t));}
  else{alb=vec3(.30,.26,.19)*(.85+.25*rv)*(.9+.1*sin(vC.z*40.));ao=.6;}
  ao*=mix(.55,1.,smoothstep(.98,.8,t));}
 else if(y<1.5){float t=y; // cap top
  if(am){vec2 cp=vec2(cos(vC.z),sin(vC.z))*t*7.;cp+=.18*vec2(sin(cp.y*2.3+rv*9.),cos(cp.x*2.1+rv*5.));vec3 w=wart(cp+rv*31.,rv);float wl=w.x*(1.-smoothstep(.82,.98,t))*(1.-.55*step(.6,rv)*step(.5,w.z)); // older caps lose warts to rain
   alb=mix(vec3(.36,.028,.016),vec3(.55,.13,.035),clamp(smoothstep(.15,.95,t)+.2*(rv-.5),0.,1.));alb*=1.-.2*smoothstep(.86,1.,t)*(.5+.5*sin(vC.z*140.)); // striate margin
   alb=mix(alb*(1.-.35*w.y*(1.-.6*t)),vec3(.64,.60,.50)*(.85+.25*w.z),wl);ao=1.-.25*w.y;sheen=.05;gl=1.-wl;tl=.35*(1.-wl)*smoothstep(.6,1.,t);}
  else if(ty<1.5){alb=mix(vec3(.17,.11,.06),vec3(.27,.20,.12),smoothstep(.15,.9,t))*(.8+.35*rv);sheen=.03;} // tan, dark boss, pale rim
  else{alb=mix(vec3(.17,.12,.075),vec3(.27,.20,.13),smoothstep(.1,.95,t))*(.85+.25*rv)*(.92+.08*cos(vC.z*24.)*t);sheen=.02;}
  if(!am)alb*=vec3(1.+.08*(rv-.5),1.,1.-.12*(rv-.5))*(.9+.1*sin(vC.z*70.+rv*9.)*t); // radial fibrils
 }
 else if(y<3.5){float t=y-2.; // gills: crowded radial plates, seen in the cap's own shadow
  float gp=abs(fract(vC.z*(t>.45?38.:19.)/PI)-.5)*2.;float gk=.72+.28*smoothstep(.0,.5,gp);
  alb=(am?vec3(.60,.57,.48):ty<1.5?vec3(.30,.24,.16):vec3(.14,.10,.065))*gk;ao=mix(.35,.75,t);tl=.9;n=normalize(n+vec3(-sin(vC.z),0,cos(vC.z))*(gp-.5)*.6);}
 else{float t=y-4.; // the ring: thin pale membrane, striate on top
  alb=vec3(.62,.60,.52)*(.9+.1*sin(vC.z*90.))*(1.-.15*t);ao=mix(.6,.9,t);if(dot(n,v)<0.)n=-n;}
 alb=mix(alb,alb*alb/max(lum(alb),.02)*.85,uWet*.35); /* wet flesh: deeper, more saturated */
 float sh=shadow(vP,n,gl_FragCoord.xy)*cloudSh(vP.xz);float d=dot(n,uL),nl=clamp(d*.85+.15,0.,1.);
 float bl=tl*(max(-d,0.)*.6+pow(max(dot(-v,uL),0.),4.)*.8); /* back-light through thin flesh: gills glow, cap margins glow */
 float nv=max(dot(n,v),0.),rim=pow(1.-nv,4.)*sheen; // velvet: faint brightening at grazing angles
 float r=mix(mix(.8,.28,gl),mix(.3,.12,gl),uWet),sp=ggx(n,v,uL,r,.04)*(.15+.85*max(gl,uWet)); /* fly agaric cuticle is glossy; others only when wet */
 vec4 skyData=visibilityAt(vP);
 vec3 c=alb*(uLE*nl*sh/PI+ambientFrom(skyData,n)*ao*.9)+alb*sqrt(alb)*uLE*bl*sh/PI+(uLE*sh/PI+ambientFrom(skyData,n))*rim+uLE*sp*sh+envFrom(skyData,n,v,r,.04)*ao*(.1+.9*max(gl,uWet));o=vec4(fogq(c,alb,sh,vP,vC.x*.29+.1),1);}
