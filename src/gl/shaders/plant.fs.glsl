in vec3 vP,vN;in vec4 vC;flat in vec2 vK;layout(location=0)out vec4 o;
void main(){float t=vC.x,w=abs(vC.y),e,fw;vec3 alb;
 if(vK.x<.5){ // bracken: bipinnate. pinnae across the frond, notched into pinnules, each with a pale midrib and a fold
  float pr=sin(PI*pow(clamp(t,0.,1.),.62))*.98+.02;float k=(t-w*.16)*17.,fk=fract(k);float c=abs(fk-.5)*2.;float lw=pr*(.96-.06*sin(k*6.283));
  float near=1.;float lob=abs(fract(w*24.+.5)-.5)*2.;
  float pin=.80-.55*w/max(pr,.05)-.26*lob*lob*smoothstep(.06,.2,w)*near+.06*cos(w*60.)*(1.-near);
  e=min((lw-w)*2.,(pin-c)*.8);e=max(e,(.045-w)*3.);
  alb=mix(vec3(.036,.086,.018),vec3(.070,.130,.026),vC.z);
  float rib=smoothstep(.12,.0,c)*step(.05,w),mg=smoothstep(-.3,0.,c-pin);
  alb*=mix(1.,(.8+.36*fk)*(1.+.45*rib)*(1.-.3*mg)*(.92+.16*smoothstep(.4,0.,lob)),.4+.6*near);
  alb=mix(alb,vec3(.25,.125,.035)*(.7+.6*vC.z),vK.y);}
 else if(vK.x<1.5){float pr=pow(sin(PI*pow(clamp(t,0.,1.),.75)),.7)*(.95+.05*sin(t*38.));e=pr-w;alb=mix(vec3(.055,.12,.022),vec3(.085,.15,.030),vC.z)*(1.+.35*smoothstep(.06,0.,w)+.12*cos((t*9.-w*2.)*6.283));alb=mix(alb,vec3(.22,.12,.04),vK.y*.8);}
 else if(vK.x<2.5){float pr=pow(sin(PI*pow(clamp(t,0.,1.),.6)),.9)*(.82+.18*abs(sin(t*26.)));e=pr-w;alb=mix(vec3(.06,.11,.045),vec3(.09,.15,.05),vC.z)*(1.+.3*smoothstep(.07,0.,w));alb=mix(alb,vec3(.24,.15,.06),vK.y*.8);}
 else{ // geometric bracken: t<0 rachis, else a pinna (t along it, w across) lobed into pinnules
  alb=mix(vec3(.036,.086,.018),vec3(.070,.130,.026),vC.z);
  if(t<0.){e=1.;alb=mix(alb*1.15,vec3(.09,.075,.035),.35);}
  else{float lob=abs(fract(t*8.5+.25)-.5)*2.;e=(1.-.45*lob*lob*smoothstep(.04,.18,t)*(1.-smoothstep(.78,.98,t))-w)*.9;
   float rib=smoothstep(.16,0.,w);alb*=(1.+.45*rib)*(.88+.24*t)*(1.-.28*smoothstep(.5,1.,w))*(.9+.2*smoothstep(.3,0.,lob));}
  alb=mix(alb,vec3(.25,.125,.035)*(.7+.6*vC.z),vK.y);}
 fw=max(fwidth(e),.01);float al=clamp(.5+e/fw,0.,1.);if(fw>.5)al=max(al,.6*step(w,.75));if(al<coverageLimit(gl_FragCoord.xy,.1))discard;
 vec3 n=normalize(vN),v=normalize(uCam-vP);float sn=max(uSnow*.7,uFrost*.6)*smoothstep(.4,.9,n.y+vC.z*.2);alb=mix(alb,SNW,sn);
 float sh=shadow(vP,vec3(0,1,0),gl_FragCoord.xy)*cloudSh(vP.xz);float d=dot(n,uL);float bk=pow(max(dot(-v,uL),0.),4.);float ro=mix(.5,.25,uWet*(1.-sn));
 // fronds: light through the blade only when the sun is behind it; dead dry fronds (vK.y) pass little (no glow floor, no yellow boost: docs/design/materials/ferns-plants), and the cuticle's sheen
 vec4 skyData=visibilityAt(vP);
 vec3 c=alb*uLE*clamp(d*.85+.15,0.,1.)*sh/PI+alb*vec3(1.,1.,.7)*uLE*(max(-d,0.)+bk*.5)*sh/PI*(1.-sn)*(1.-.75*vK.y)+(uLE*sh*ggx(n,v,uL,ro,.04)*.8+envFrom(skyData,n,v,ro,.04)*vC.w*.7)*(1.-sn)+alb*ambientFrom(skyData,n)*vC.w*1.1;o=vec4(fogq(c,alb,sh,vP,vK.x*.7+vK.y),al);}
