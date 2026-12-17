// style pass 2: interpretation layers over the physical render (docs/design README §F). Every control at 0 is the
// physical image; presets are points in the control space. uS0 = abstraction, value massing, edges, palette;
// uS1 = medium, stroke, pixel scale (height/1080), frame. uS3 = woodblock, charcoal, rain, snow; uS4.x = time.
uniform sampler2D uA,uB,uC,uPl;uniform vec2 uRes;uniform vec4 uS0,uS1,uS2,uS3,uS4;out vec4 o;
// piecewise-linear value noise: displacements made of straight runs, like scissor snips
float ln2(vec2 p,int s){vec2 i=floor(p),f=p-i;ivec2 j=ivec2(i);return mix(mix(h3(ivec3(j,s)),h3(ivec3(j+ivec2(1,0),s)),f.x),mix(h3(ivec3(j+ivec2(0,1),s)),h3(ivec3(j+ivec2(1),s)),f.x),f.y);}
float fbm(vec2 p){return ns(vec3(p,1.))*.5+ns(vec3(p*2.03,2.))*.3+ns(vec3(p*4.1,3.))*.2;}
// a contour line where the depth steps (the largest relative step to the four neighbours w pixels away)
float dLine(vec2 u,vec2 px,float w){float d=textureLod(uDp,u,0.).r,z=d>.99999?1e4:zl(d),m=0.;
 for(int k=0;k<4;k++){vec2 o=vec2(k==0?1.:k==1?-1.:0.,k==2?1.:k==3?-1.:0.)*w*px;float d2=textureLod(uDp,u+o,0.).r;m=max(m,abs((d2>.99999?1e4:zl(d2))-z)/min(z,1e3));}
 return smoothstep(.05,.2,m);}
// woodblock inks: the paper and a small set of muted, earthy pigments, as cut for one print
vec3 wk(int i){if(i<5)return i==0?vec3(.93,.89,.80):i==1?vec3(.13,.24,.42):i==2?vec3(.55,.68,.78):i==3?vec3(.10,.13,.22):vec3(.12,.11,.10);
 if(i<10)return i==5?vec3(.45,.44,.42):i==6?vec3(.18,.30,.20):i==7?vec3(.36,.50,.30):i==8?vec3(.62,.66,.38):vec3(.78,.62,.34);
 return i==10?vec3(.45,.30,.18):i==11?vec3(.80,.28,.16):i==12?vec3(.88,.62,.58):vec3(.86,.78,.60);}
int wmatch(vec3 c){vec3 k=okl(c);int bi=0;float bd=1e9;for(int i=0;i<14;i++){vec3 e=k-okl(wk(i));e.yz*=1.4;float q=dot(e,e);if(q<bd){bd=q;bi=i;}}return bi;}
void main(){vec2 fc=gl_FragCoord.xy,u=fc/uRes,px=1./uRes;float ab=uS0.x,vm=uS0.y,ed=uS0.z,pal=uS0.w,med=uS1.x,stk=uS1.y,sc=uS1.z;
 vec2 sp=fc/sc;/* screen position in 1080p pixels: marks keep their size at any resolution */
 /* hand tremor: the drawing wobbles a little, as a wash does not follow a line exactly */
 vec2 uw=u+(vec2(fbm(sp*.012),fbm(sp*.012+7.))-.5)*med*2.5*sc*px;
 /* local structure: orientation along edges and anisotropy */
 vec3 t=textureLod(uB,u,0.).xyz;float E=t.x,F=t.y,G=t.z,rt=sqrt(max((E-G)*(E-G)+4.*F*F,0.)),l1=.5*(E+G+rt),l2=.5*(E+G-rt);
 vec2 tg=vec2(l1-E,-F);tg=dot(tg,tg)>1e-12?normalize(tg):vec2(0,1);float A=l1+l2>1e-7?(l1-l2)/(l1+l2):0.;
 /* stop motion: the pieces shift a little at every step, as if each frame were laid again by hand */
 if(uS2.w>.5)uw+=(vec2(ns(vec3(sp*.004,uS1.w)),ns(vec3(sp*.004+5.,uS1.w)))-.5)*1.6*sc*px;
 vec3 c=textureLod(uA,uw,0.).rgb;
 /* abstraction: the flat painted masses of kuw.fs (half res), faded in */
 if(ab>.005)c=mix(c,textureLod(uC,uw,0.).rgb,smoothstep(0.,.25,ab));
 /* cut paper: flat sheets of construction paper laid over one another. The sheet is the nearest paper to a smooth,
    edge-aware colour field (pl.fs, pm.fs), cut at full resolution; edges are scissor snips re-cut at every
    stop-motion step. Where the depth steps back, the front sheet shows a torn white rim and casts a small shadow
    down and to the right; a lighter piece on the same sheet casts a thin one; each sheet has its own fibre grain.
    uS2 = (amount, step seed) */
 if(uS2.x>.005){int sd=int(uS2.y);float fs=float(sd);vec2 ip=1./uRes;
  vec2 dd=(vec2(ln2(sp*.05,sd),ln2(sp*.05+vec2(17,5),sd+7))-.5)*6.*sc+(vec2(ns(vec3(sp*.3,fs)),ns(vec3(sp*.3,fs+9.)))-.5)*1.6*sc;
  /* papers are chosen relative to the scene, as an artist would: the field is scaled to a mid-grey mean first, so a
     dusk scene is not all black paper (16 taps of the field; every pixel reads the same texels) */
  float mL=0.;for(int i=0;i<16;i++)mL+=lum(textureLod(uPl,(vec2(i&3,i>>2)+.5)*.25,0.).rgb);float eg=clamp(pow(.42/max(mL/16.,.01),.7),.85,2.2);
  vec2 q=fc+dd;vec4 B=textureLod(uPl,q*ip,0.);int id=pmatch(B.rgb*eg);vec3 pc=pp(id);
  float rd=9.,rw=(1.6+2.4*ns(vec3(sp*.12,fs+2.)))*sc;
  for(int k=0;k<8;k++){float an=float(k)*.7854;for(int r=1;r<=4;r++){float rr=float(r)*1.25*sc;float z2=textureLod(uPl,(q+rr*vec2(cos(an),sin(an)))*ip,0.).a;
   rd=min(rd,mix(9.,rr,smoothstep(.18,.32,z2-B.a)));}}
  /* torn rim: a continuous white strip whose outer edge is fluffy with fibres */
  float rim=1.-smoothstep(rw-.9*sc,rw+.6*sc,rd+1.6*sc*(ns(vec3(sp*.45,fs+4.))-.5));
  float sh=0.;for(int k=1;k<=4;k++){float z2=textureLod(uPl,(q+vec2(-1,1)*float(k)*2.2*sc)*ip,0.).a;sh=max(sh,smoothstep(.18,.32,B.a-z2)*(1.-float(k-1)*.2));}
  {vec4 B2=textureLod(uPl,(q+vec2(-1,1)*1.8*sc)*ip,0.);int i2=pmatch(B2.rgb*eg);if(i2!=id&&abs(B2.a-B.a)<.22&&lum(pp(i2))>lum(pc))sh=max(sh,.45);}
  float sf=float(id)+floor(B.a*1.5)*32.,ang=h3(ivec3(int(sf),3,9))*3.14,fi=ns(vec3(mat2(cos(ang),sin(ang),-sin(ang),cos(ang))*sp*vec2(.45,.08),sf)),mo=ns(vec3(sp*.03,sf*.37)),gn=ns(vec3(sp*.35,sf+5.));
  vec3 P=pc*(1.+.04*(fi-.5)+.06*(gn-.5)+.07*(mo-.5));P=mix(P,vec3(.96,.95,.91)*(1.+.05*(fi-.5)),rim);P*=1.-.42*sh*(1.-rim);
  c=mix(c,P,uS2.x);}
 /* cut-paper pieces (scene.glsl fogp): a piece in front casts a small soft shadow down and to the right onto whatever
    lies behind it, a hair of depth (leaf over leaf) or a lot (a tree over the sky); and each paper has its grain */
 if(uS2.z>.005){float z=zl(textureLod(uDp,uw,0.).r),sh=0.;
  for(int k=1;k<=6;k++){float z2=zl(textureLod(uDp,uw+vec2(-1,1)*float(k)*1.8*sc*px,0.).r);sh=max(sh,smoothstep(.002,.015,(z-z2)/z)*(1.-float(k-1)*.14));}
  float sf=dot(floor(c*24.),vec3(1,31,961)),an=fract(sf*.618)*3.14,fi=ns(vec3(mat2(cos(an),sin(an),-sin(an),cos(an))*sp*vec2(.45,.08),sf*.01)),gn=ns(vec3(sp*.35,sf*.01+5.)),mo=ns(vec3(sp*.03,sf*.01+2.));
  vec3 P=c*(1.+.04*(fi-.5)+.06*(gn-.5)+.06*(mo-.5))*(1.-.45*sh);c=mix(c,P,uS2.z);}
 /* the scene's key, measured on the abstracted image (16 taps; every pixel reads the same texels): woodblock and
    charcoal choose their inks and tones relative to it, as an artist would, so dusk is not all black */
 float eg=1.;if(uS3.x+uS3.y>.005){float mL=0.;for(int i=0;i<16;i++)mL+=lum(textureLod(uC,(vec2(i&3,i>>2)+.5)*.25,0.).rgb);eg=clamp(pow(.4/max(mL/16.,.01),.6),.8,3.);}
 /* woodblock print: flat areas of a few inks on cream paper; the sky printed as a band of Prussian blue that fades
    into the paper (bokashi), clouds left as paper; carved key-block outlines where the depth steps; wood grain and the
    baren's uneven pressure in the flat areas; rain printed as long slanted lines and snow as round white dots */
 if(uS3.x>.005){float dr=textureLod(uDp,uw,0.).r;vec3 Pp=wk(0),k=wk(wmatch(c*eg));
  if(dr>.99999){vec3 ce=c*eg;float cl=smoothstep(.5,.75,lum(ce))*smoothstep(.22,.08,(max(ce.r,max(ce.g,ce.b))-min(ce.r,min(ce.g,ce.b)))/max(max(ce.r,max(ce.g,ce.b)),1e-3));/* cloud = bright and grey; blue sky is printed */k=mix(mix(Pp,mix(wk(1),wk(3),smoothstep(.15,.0,lum(c*eg))),smoothstep(.45,1.,u.y)),Pp,cl);}
  float gr=ns(vec3(sp.x*.012,sp.y*.5,3.))*.6+ns(vec3(sp.x*.035,sp.y*1.2,4.))*.4,bar=fbm(sp*.01);
  k=mix(k,Pp,(.12*gr+.10*bar)*(1.-lum(k)));
  float ln=dLine(uw,px,1.2*sc)*smoothstep(.2,.45,ns(vec3(sp*.03,6.))+.2);k=mix(k,wk(4),ln*.85);
  if(uS3.z>.01){vec2 rq=vec2(dot(sp,vec2(.96,.28)),dot(sp,vec2(-.28,.96)));float cx=floor(rq.x/3.);
   float h=h3(ivec3(int(cx),17,int(floor((rq.y+uS4.x*240.)/70.+h3(ivec3(int(cx),3,1))*9.))));
   k=mix(k,wk(5)*.85,step(1.-uS3.z*.30,h)*smoothstep(.5,.15,abs(fract(rq.x/3.)-.5))*.8);}
  if(uS3.w>.01){for(int j=0;j<2;j++){float sz=j==0?26.:15.;vec2 q=sp/sz+vec2(.3*sin(uS4.x*.7+float(j)),uS4.x*(j==0?2.2:1.4));vec2 ce=floor(q),f=fract(q)-.5-(vec2(h3(ivec3(ivec2(ce),j+20)),h3(ivec3(ivec2(ce),j+30)))-.5)*.6;
   k=mix(k,Pp*1.04,step(h3(ivec3(ivec2(ce),j+40)),uS3.w*.22)*smoothstep(.2,.14,length(f)));}}
  c=mix(c,k,uS3.x);}
 /* charcoal and white chalk on toned paper: the darks smudged in charcoal with the paper's tooth showing, mid-darks
    hatched along the local structure, the deepest cross-hatched; the lights picked out in chalk; contours where the
    depth steps. The mid tones are the paper itself */
 if(uS3.y>.005){float tn=clamp(lum(c*eg),0.,1.),D=1.-tn,tooth=ns(vec3(sp*.9,7.))*.55+ns(vec3(sp*1.7,8.))*.45;
  vec2 hd=normalize(mix(vec2(.71,.71),tg*(dot(tg,vec2(.71,.71))<0.?-1.:1.),A*.8));
  float s1=dot(sp,vec2(-hd.y,hd.x))/3.+.8*ns(vec3(sp*.02,1.)),s2=dot(sp,vec2(.71,-.71))/3.4+.6*ns(vec3(sp*.02,2.));
  float h1=smoothstep(.32,.1,abs(fract(s1)-.5)),h2=smoothstep(.32,.1,abs(fract(s2)-.5));
  float cov=smoothstep(.5,.95,D+.3*(tooth-.5));cov=max(cov,h1*smoothstep(.3,.52,D)*(.5+.5*tooth));cov=max(cov,h2*smoothstep(.58,.78,D)*(.5+.5*tooth));
  cov=max(cov,dLine(uw,px,1.3*sc)*.85*smoothstep(.15,.5,ns(vec3(sp*.04,9.))+.25));
  float Lc=smoothstep(.6,.88,tn+.3*(tooth-.5));
  vec3 k=mix(vec3(.70,.66,.58),vec3(.10,.095,.09),cov*.92);k=mix(k,vec3(.97,.96,.93),Lc*(1.-cov)*.9);k*=1.+.06*(tooth-.5);
  c=mix(c,k,uS3.y);}
 float l=lum(c);
 /* value massing: soft grouping into about four values (Carlson's planes), hue kept */
 if(vm>.005){float N=4.,f=l*N,qn=(floor(f)+smoothstep(.3,.7,fract(f)))/N,lm=mix(l,qn,vm*.85);c*=lm/max(l,1e-3);l=lm;}
 /* palette: warm light, cool shade, a limited and harmonised range */
 if(pal>.005){vec3 g=vec3(l);c=mix(c,g+(c-g)*.82,pal);c*=mix(vec3(1),vec3(.9,.95,1.12),pal*(1.-smoothstep(.15,.55,l)));c*=mix(vec3(1),vec3(1.06,1.,.9),pal*smoothstep(.45,.9,l));}
 /* edges: lost-and-found lines from depth discontinuities, broken by a noise; and pigment pooling at wash edges */
 if(ed>.005){float z=zl(textureLod(uDp,u,0.).r),wd=1.4*sc;float zm=0.;
  for(int k=0;k<4;k++){vec2 dd=vec2(k==0?1.:k==1?-1.:0.,k==2?1.:k==3?-1.:0.)*wd*px;zm=max(zm,abs(zl(textureLod(uDp,u+dd,0.).r)-z)/z);}
  float ln=smoothstep(.06,.25,zm)*smoothstep(.25,.6,fbm(sp*.02+3.))*smoothstep(1.,30.,z);
  float pool=smoothstep(.004,.05,sqrt(l1));c*=1.-ed*(.55*ln+.22*pool*(1.-med));/* with a medium, pooling is in the pigment density below */}
 /* medium: transparent pigment on paper (Bousseau et al. 2006): pigment density d darkens or lightens a colour within
    its own hue, C' = C - (C - C^2)(d - 1). Density varies with wash turbulence, granulation in the paper's tooth and
    pooling at wash edges; the lightest passages are the sheet itself, and the sheet's grain shows */
 if(med>.005){vec3 P=vec3(.95,.93,.875);float g1=fbm(sp*.55),gr=ns(vec3(sp*.9,5.)),wl=fbm(sp*.007+11.),wm=fbm(sp*.03+4.);
  c=P*(1.-(1.-c)*(1.-.22*med));
  float d=1.+med*(.36*(wl-.5)+.22*(wm-.5)+.30*(gr-.5)*(1.-l))+ed*med*.6*smoothstep(.004,.05,sqrt(l1));
  c=clamp(c-(c-c*c)*(d-1.),0.,1.);c=mix(c,P,med*.4*smoothstep(.75,.97,l));c*=1.+med*.08*(g1-.5);}
 /* stroke: brush streaks along the local structure (line-integral convolution of bristle noise), and per-stroke
    variation in load */
 if(stk>.005){float sN=0.;for(int k=-4;k<=4;k++){vec2 q=sp+vec2(tg.y,-tg.x)*float(k)*2.2;sN+=ns(vec3(q*.55,9.));}sN=sN/9.-.5;
  vec2 so=vec2(dot(sp,vec2(tg.y,-tg.x)),dot(sp,tg));float ld=ns(vec3(so*vec2(.04,.11),11.))-.5;
  c*=1.+stk*(.30*sN+.10*ld);}
 c+=(h3(ivec3(fc,int(uS1.w)))-.5)/255.;o=vec4(clamp(c,0.,1.),1);}
