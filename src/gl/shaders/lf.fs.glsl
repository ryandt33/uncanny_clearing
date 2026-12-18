// one painted leaf per species: tint, relief, thickness, outline
uniform float uK,uR;out vec4 o;
float hh(vec2 p,float z){return h3(ivec3(ivec2(floor(p)),int(z)));}
vec2 vv(vec2 p,float z){vec2 i=floor(p);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(x,y);vec2 q=c+vec2(hh(c,z),hh(c,z+7.))-p;float d=length(q);if(d<a){b=a;a=d;}else b=min(b,d);}return vec2(a,b-a);}
float ln(float d,float w){return smoothstep(w,w*.25,abs(d));}
// The principal teeth grow at vein ends. Smaller teeth split the space
// between them. Bake the same blade into the colour and shadow mip chain.
float tooth(float phase){
 float t=fract(phase+.20);
 return min(t/.70,(1.-t)/.30)-.5;
}
void birch(float u,float v,float wob,out float e,out float tint,out float hgt,out float tk){
 float x=clamp((u-.06)/.94,0.,1.);
 float y=v-x*(.032*sin(5.*x)+.061*x),a=abs(y);
 float side=clamp(9.*y,-1.,1.);
 float phase=8.15*(x-a*(.065+.12*x)-.07*a*a)+side*.13+.18*wob;
 // Round the shoulders into an asymmetric pointed blade. Keep both
 // margins inside the card and retain a slender petiole at the base.
 float width=sqrt(3.5*x)*pow(1.4*(1.-x),1.25);
 width*=.918+.113*tooth(phase)+.054*tooth(phase*3.+wob+.27*side)+.09*wob;
 e=width-a;
 if(u<.12)e=max(e,.027-a);
 float rib=1.-smoothstep(.010,.041*(1.35-x),a);
 float lane=abs(fract(phase)-.5);
 float veins=1.-smoothstep(.008,.066-.043*a,lane);
 float ridge=max(rib,.74*veins);
 vec2 cells=vv(vec2(u*37.,v*20.+wob),4.);
 vec2 pores=vv(vec2(u*89.,v*49.),14.);
 float web=.45*(1.-smoothstep(.02,.14,cells.y))+.2*(1.-smoothstep(.02,.15,pores.y));
 float fleck=smoothstep(.38,.48,cells.x)*(1.-smoothstep(.035,.12,pores.x));
 float edge=1.-smoothstep(.015,.15,e);
 hgt=.60+.10*smoothstep(0.,.5,cells.y)+.15*wob-.38*ridge-.10*web+.06*sin(phase*2.*PI)*a;
 tk=clamp(.32+.75*ridge+.22*web+.24*fleck-.08*wob,0.,1.);
 tint=.52+.89*wob+.18*ridge-.08*web-.19*edge-.38*fleck;
}
void main(){vec2 t=gl_FragCoord.xy/uR;float u=(t.x-.02)/.96,v=(t.y*2.-1.)*1.04,a=abs(v),e=-1.;float ve=0.,hgt=.5,tk=.5,tint=.5;vec2 P=vec2(u,v);
 float wob=fbm(vec3(u*7.,v*5.,uK*9.),3)-.45;
 if(uK<.5){float q=u-a*.07;float lb=.5+.5*cos(q*29.+.9);float w=pow(sin(PI*pow(clamp(u,0.,1.),1.25)),.70)*(.60+.34*pow(lb,.65))*(1.+.16*wob);if(u<.14)w=max(w*smoothstep(.02,.14,u)*.8,.045);e=(w-a)*.7;}
 else if(uK<1.5)birch(u,v,wob,e,tint,hgt,tk);
 else if(uK<2.5){vec2 p=vec2(u-.36,v*.52);float g=abs(atan(p.y,p.x));float k=.29+.34*pow(abs(cos(g*2.5)),1.5)+.055*abs(cos(g*9.5))-.15*smoothstep(2.1,3.14,g);e=(k-length(p))*1.6;if(u<.30)e=max(e,(.035-a)*1.5);}
 else if(uK<3.5){float w=pow(sin(PI*pow(clamp(u,0.,1.),.9)),.85)*(.97+.03*cos(u*150.));if(u<.10)w=max(w,.05);e=w-a;}
 else if(uK>4.5){vec2 p=vec2(u*2.-1.,v);float r=length(p),g=atan(p.y,p.x);float k=.60+.34*pow(abs(cos(g*2.5)),.7)-.05*pow(abs(cos(g*2.5)),14.);e=k-r;float ray=.5+.5*cos(g*50.);hgt=.5+.25*r+.1*ray;tint=mix(.2,1.,smoothstep(.1,.55,r))-.08*ray;tk=.3+.3*(1.-r);if(r<.13){hgt=.9;tint=0.;tk=1.;}float sm=1.;for(int i=0;i<9;i++){float b=float(i)*.698+.3;vec2 c=vec2(cos(b),sin(b))*(.24+.05*sin(b*7.));sm=min(sm,length(p-c));}if(sm<.035){tint=.1;hgt=1.;}}
 if(uK<.5||(uK>1.5&&uK<3.5)){float lat=0.;if(uK>1.5&&uK<2.5){vec2 b=vec2(u-.22,v*.52);for(int i=-2;i<=2;i++){float an=float(i)*.80;vec2 d=vec2(cos(an),sin(an));float s=dot(b,d),n=dot(b,vec2(-d.y,d.x));if(s>0.){ve=max(ve,ln(n,.014*(1.2-s)));float k=s*13.-abs(n)*9.;lat=max(lat,ln(fract(k)-.5,.10)*smoothstep(.26,.12,abs(n))*.7);}}}
  else{ve=ln(v,.055*(1.25-u));float N=uK<.5?8.:13.;float k=u*N-pow(a,1.15)*(uK<.5?2.6:3.2);lat=ln(fract(k)-.5,.11*(1.-.4*a));}
  vec2 r1=vv(vec2(u*34.,v*22.),uK+3.),r2=vv(vec2(u*80.,v*52.),uK+13.);float ret=smoothstep(.13,.02,r1.y)*.5+smoothstep(.16,.02,r2.y)*.25;float all=max(ve,lat*.8);
  hgt=.62+.16*smoothstep(0.,.5,r1.y)-.42*all-.14*ret+.14*wob;tk=clamp(.30+.75*all+.25*ret,0.,1.);tint=clamp(.50+.55*wob+.30*all-.10*ret-.22*smoothstep(.10,.0,e),0.,1.);}
 else if(uK>3.5&&uK<4.5){// needle spray
  e=-.4;hgt=.1;tint=.5;float tw=.055*(1.1-u);for(int L=0;L<2;L++){float f=float(L),sd=v<0.?3.:9.;float N=27.+f*5.;float sl=.30+.10*f;float k=(u-a*sl)*N+f*.37+(v<0.?.5:0.);float id=floor(k);float r=h3(ivec3(int(id)+50,int(sd),L)),r2=h3(ivec3(int(id)+50,int(sd),L+9));float len=(.62+.38*r)*pow(sin(PI*pow(clamp((id+.5)/N*.92+.07,0.,1.),.62)),.42);float d=abs(fract(k)-.5-(r2-.5)*.45)/N*3.1;float nw=.0205*(1.-pow(clamp(a/max(len,.05),0.,1.),3.)*.75);float q=min(nw-d,(len-a)*.35);if(id<0.||id>N-1.)q=-1.;if(q>e){e=q;hgt=clamp(.35+.2*f+q*14.,0.,1.);tint=.25+.6*r2;}}
  float q=tw-a;if(u<.93&&q*.6>e){e=q*.6;hgt=.9;tint=0.;}tk=.8;e*=5.;}
 if(t.x<.008||t.x>.992||t.y<.008||t.y>.992)e=-1.;o=vec4(clamp(tint,0.,1.),clamp(hgt,0.,1.),tk,clamp(.5+e*(uK>3.5&&uK<4.5?7.:4.),0.,1.));}
