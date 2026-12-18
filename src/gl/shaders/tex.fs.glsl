uniform float uK,uR;out vec4 o;
float tn(vec2 p,float per,float z){vec2 f=fract(p);ivec2 i=ivec2(floor(p));f=f*f*(3.-2.*f);int P=int(per);
#define W(a,b) h3(ivec3((i.x+a+P*8)%P,(i.y+b+P*8)%P,int(z)))
 return mix(mix(W(0,0),W(1,0),f.x),mix(W(0,1),W(1,1),f.x),f.y);}
float tf(vec2 u,float per,float z,int n){float a=.5,s=0.,t=0.;for(int i=0;i<n;i++){s+=a*tn(u*per,per,z+float(i)*3.);t+=a;per*=2.;a*=.5;}return s/t;}
float tq(vec2 u,vec2 per,float z){vec2 p=u*per;vec2 f=fract(p);ivec2 i=ivec2(floor(p)),P=ivec2(per);f=f*f*(3.-2.*f);
#define X(a,b) h3(ivec3((i.x+a+P.x*8)%P.x,(i.y+b+P.y*8)%P.y,int(z)))
 return mix(mix(X(0,0),X(1,0),f.x),mix(X(0,1),X(1,1),f.x),f.y);}
float vor(vec2 u,vec2 per,float z){vec2 p=u*per;ivec2 i=ivec2(floor(p));float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 c=i+ivec2(x,y);ivec2 w=(c+ivec2(per)*4)%ivec2(per);vec2 q=vec2(c)+vec2(h3(ivec3(w,int(z))),h3(ivec3(w,int(z)+9)));float d=length(q-p);if(d<a){b=a;a=d;}else b=min(b,d);}return b-a;}
// fracture-based bark (after Lefebvre & Neyret 2002): the old outer bark is torn by girth growth into lens-shaped,
// longitudinal fissures that taper at both ends, run slightly oblique and interlace rather than join. Cells are columns
// around the stem (x) by rows along it (y). Returns (signed distance to the nearest fissure edge in column units,
// <0 inside; that fissure's half-width there; its id).
// vertical fibres: 1D noise across the stem whose position wanders slowly along it (no cell grid)
float fib(vec2 u,float n,float z){return tn(vec2(u.x*n+(tf(u,3.,z+3.,3)-.5)*n*.12,.5),n,z);}
float smn(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
vec3 frac(vec2 u,vec2 N,float z,float W,float sk){vec2 p=u*N;ivec2 c=ivec2(floor(p));float best=9.,op=0.,fid=0.;
 for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){ivec2 q=c+ivec2(i,j),w=(q+ivec2(N)*8)%ivec2(N);
  float r1=h3(ivec3(w,int(z))),r2=h3(ivec3(w,int(z)+5)),r3=h3(ivec3(w,int(z)+11)),r4=h3(ivec3(w,int(z)+17));
  if(h3(ivec3(w,int(z)+23))<sk)continue;vec2 ce=vec2(q)+vec2(.2+.6*r1,r2);float L=.85+.65*r3,dy=(p.y-ce.y)/L;if(abs(dy)>=1.)continue;
  float cx=ce.x+(r4-.5)*1.6*(p.y-ce.y)/N.y*N.x*.22+.6*W*sin(dy*3.+r1*6.28);float wl=W*(.45+.85*r2)*pow(1.-dy*dy,.7)*(.8+.35*sin(dy*5.+r2*9.));float d=abs(p.x-cx)-wl;
  if(d<best){op=wl;fid=r3;}best=smn(best,d,.07);}
 return vec3(best,op,fid);}
// depth across a fissure: 0 at its lip, 1 on its floor (V-shaped walls, narrow flat floor)
float fdep(vec3 F){return clamp(-F.x/max(F.y,.02),0.,1.);}
// tiling anisotropic cells (two-pass exact borders, after Quilez): p = u*N, so cells are 1/N.x wide by 1/N.y tall.
// Returns (distance to the nearest cell border in cell-width units, cell id hash, second id hash, distance to the seed)
vec4 vcell(vec2 u,vec2 N,float z){vec2 p=u*N;ivec2 i=ivec2(floor(p));vec2 f=p-vec2(i);ivec2 P=ivec2(N);vec2 mr=vec2(0);ivec2 mi=i;float md=9.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 c=i+ivec2(x,y),w=(c+P*8)%P;vec2 r=vec2(x,y)+vec2(.15+.7*h3(ivec3(w,int(z))),.15+.7*h3(ivec3(w,int(z)+7)))-f;float d=dot(r,r);if(d<md){md=d;mr=r;mi=w;}}
 float e=9.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ivec2 c=i+ivec2(x,y),w=(c+P*8)%P;if(w==mi)continue;vec2 r=vec2(x,y)+vec2(.15+.7*h3(ivec3(w,int(z))),.15+.7*h3(ivec3(w,int(z)+7)))-f;
  if(dot(mr-r,mr-r)>1e-5)e=min(e,dot(.5*(mr+r),normalize(r-mr)));}
 return vec4(e,h3(ivec3(mi,int(z)+13)),h3(ivec3(mi,int(z)+19)),sqrt(md));}
// a furrow's cross-section: flat narrow floor, sloped walls, rounded ridge top (no hard drawn edge: darkness comes from depth)
float ridge(float e,float w){float t=clamp(e/w,0.,1.);return t*t*(3.-2.*t)*(.75+.25*t);}
void main(){vec2 u=gl_FragCoord.xy/uR;vec3 c;float h;
 if(uK<.5){// oak: narrow interlacing ridges between deep V-furrows, about half and half (mature Quercus robur), ridges
  // broken across into blocks; weathered grey tops, brown walls, dark damp floors; colour follows the relief
  vec2 w=u+vec2(.028*(tf(u,4.,1.,4)-.5)+.012*(tf(u,16.,2.,3)-.5),.01*(tf(u,4.,3.,3)-.5));
  vec4 A=vcell(w,vec2(15.,2.),21.),B=vcell(w+vec2(.31,.17),vec2(34.,5.),31.);
  float r1=ridge(A.x,.30),r2=ridge(B.x,.16);float gr=tf(u,128.,61.,3),fb=fib(u,240.,71.),mo=tf(w,12.,7.,4);
  float cy=fract(w.y*7.+A.y*3.+.6*tq(w,vec2(15.,1.),51.)),cc=smoothstep(.07,.0,min(cy,1.-cy))*smoothstep(.35,.55,tq(w,vec2(30.,12.),53.))*smoothstep(.2,.5,r1);
  h=.05+.72*r1*(1.-.28*(1.-r2)*smoothstep(.3,.8,r1))+.10*(mo-.5)*r1+.04*(gr-.5)+.03*(fb-.5)*(1.-r1)-.25*cc;h=clamp(h,0.,1.);
  vec3 fl=vec3(.032,.023,.016),wl=vec3(.075,.056,.040)*(.85+.3*fb),tp=mix(vec3(.105,.092,.078),vec3(.135,.128,.112),mo)*(.9+.2*A.y);
  c=mix(fl,wl,smoothstep(.05,.35,h));c=mix(c,tp,smoothstep(.45,.8,h));c*=(.86+.28*gr)*(1.-.35*cc);
  float li=smoothstep(.62,.72,tf(w,5.,44.,5))*smoothstep(.6,.8,h);c=mix(c,vec3(.24,.25,.21)*(.75+.5*tf(u,160.,45.,2)),li*.45); // crustose lichen on the ridge tops
 }
 else if(uK<1.5){// silver birch: chalk-white papery bark with thin horizontal lenticel dashes, faint peel bands, and small
  // dark rough patches (fissured) where the bark has cracked; birch is the bright exception (albedo ~0.5)
  float mo=tf(u,10.,1.,4),gr=tf(u,128.,61.,3);c=mix(vec3(.50,.48,.44),vec3(.64,.62,.57),mo)*(.94+.12*gr);h=.55+.06*(mo-.5)+.03*(gr-.5);
  float pb=tq(vec2(u.x,u.y),vec2(3.,90.),77.);c*=mix(1.,.9,smoothstep(.6,.75,pb));c=mix(c,c*vec3(1.02,.94,.88),smoothstep(.55,.7,tq(u,vec2(5.,40.),79.))*.5); // peel bands, a little pink-cream
  vec2 N=vec2(11.,64.),p=u*N+vec2(.5*tq(u,vec2(6.,64.),81.),0.);ivec2 id=ivec2(floor(p));vec2 f=fract(p);ivec2 w=(id+ivec2(N)*8)%ivec2(N);
  float on=step(.38,h3(ivec3(w,83))),L=(.18+.5*h3(ivec3(w,84)))*.5,cx=.5+(h3(ivec3(w,85))-.5)*(.9-2.*L),dx=(f.x-cx)/L,t=(.10+.12*h3(ivec3(w,86)))*(1.-dx*dx);
  float le=on*smoothstep(.02,-.02,abs(f.y-.5)-t*.5)*step(abs(dx),1.);c=mix(c,vec3(.10,.085,.075),le*.92);h+=le*(-.18)+on*smoothstep(.2,.0,abs(abs(f.y-.5)-t*.5-.04))*step(abs(dx),1.)*.06;
  float pm=smoothstep(.70,.78,tf(u+.03*(tf(u,8.,91.,3)-.5),3.,93.,5)+.12*(tf(u,24.,95.,3)-.5));
  if(pm>0.){vec4 F=vcell(u,vec2(9.,5.),97.);float rr=ridge(F.x,.25);vec3 dk=mix(vec3(.035,.03,.028),vec3(.12,.11,.10),rr)*(.85+.3*gr);c=mix(c,dk,pm);h=mix(h,.15+.6*rr+.05*(gr-.5),pm);}
 }
 else if(uK<2.5){// smooth barks (cherry, maple, hazel, willow): satin grey-brown skin stretched across the stem, horizontal
  // lenticel bands (raised, paler), faint ring lines where the skin peels, fine vertical stretch fibres, grey weathering
  float mo=tf(u,8.,1.,4),gr=tf(u,128.,61.,3),fb=fib(u,160.,71.);c=mix(vec3(.17,.13,.11),vec3(.21,.165,.14),mo);c=mix(c,vec3(.24,.23,.21),smoothstep(.55,.75,tf(u,5.,3.,5))*.6);
  h=.5+.05*(mo-.5)+.03*(fb-.5)+.02*(gr-.5);c*=.92+.12*fb;
  vec2 N=vec2(9.,34.),p=u*N+vec2(.5*tq(u,vec2(5.,34.),61.),0.);ivec2 id=ivec2(floor(p));vec2 f=fract(p);ivec2 w=(id+ivec2(N)*8)%ivec2(N);
  float on=step(.45,h3(ivec3(w,63))),L=(.12+.3*h3(ivec3(w,64)))*.5,cx=.5+(h3(ivec3(w,65))-.5)*(.9-2.*L),dx=(f.x-cx)/L,t=(.16+.12*h3(ivec3(w,66)))*(1.-dx*dx);
  float le=on*smoothstep(.03,-.03,abs(f.y-.5)-t*.5)*step(abs(dx),1.);c=mix(c,vec3(.30,.22,.16)*(.85+.3*gr),le*.8);h+=le*.12*(1.-.4*abs(dx));
  float rl=fract(u.y*11.+.4*tq(u,vec2(4.,11.),67.));float ring=smoothstep(.012,.0,abs(rl-.5)-.004)*smoothstep(.5,.62,tq(u,vec2(9.,11.),69.));c*=1.-.3*ring;h-=.08*ring;
  vec4 F=vcell(u+.02*(tf(u,6.,5.,3)-.5),vec2(14.,3.),83.);float ck=(1.-ridge(F.x,.06))*smoothstep(.62,.75,tf(u,3.,7.,4));c*=1.-.45*ck;h-=.2*ck; // the odd shallow crack where the girth has split the skin
 }
 else if(uK<3.5){// Scots pine, lower stem: thick irregular plates of stacked scales between wide red-brown furrows; each plate
  // is terraced where scale layers flaked off, the newest layer showing orange-red at the terrace edges
  vec2 w=u+vec2(.05*(tf(u,4.,1.,4)-.5)+.02*(tf(u,12.,2.,3)-.5),.03*(tf(u,4.,41.,4)-.5));vec4 A=vcell(w+vec2(.06*(tf(u,vec2(2.,8.).x,3.,3)-.5),0.),vec2(6.,2.),91.),B=vcell(w+vec2(.21,.43),vec2(13.,5.),97.);
  float r1=ridge(A.x,.16+.14*A.z),r2=ridge(B.x,.07);r1*=mix(1.,.55+.45*r2,step(.45,A.y));/* plates 2-3x longer than wide, furrows uneven, some plates split */float gr=tf(u,128.,61.,3),fb=fib(u,220.,71.);
  float st=(tf(w,9.,5.,4)+.35*A.y)*4.,fl=fract(st),ter=(floor(st)+smoothstep(.0,.18,fl))*.07;
  h=.06+.55*r1*(.75+.25*r2)+ter*r1+.04*(gr-.5)+.03*(fb-.5)*(1.-r1);h=clamp(h,0.,1.);
  float fresh=smoothstep(.22,.0,fl)*r1*smoothstep(.4,.6,tf(w,6.,19.,4)+.2*A.z);
  vec3 tp=mix(vec3(.12,.10,.085),vec3(.17,.145,.125),tf(w,9.,8.,4))*(.9+.2*A.y),fu=vec3(.085,.040,.024)*(.8+.4*fb),fr=vec3(.30,.15,.075);
  c=mix(fu*mix(.5,1.,smoothstep(.0,.25,h)),tp,smoothstep(.15,.45,r1));c=mix(c,fr*(.85+.3*gr),fresh*.85);c*=(.88+.24*gr)*(1.-.25*smoothstep(.05,.0,fl)*r1);
 }
 else if(uK<4.5){float a=tf(u,8.,1.,6),v=vor(u,vec2(38.),3.),v2=vor(u+.01*a,vec2(80.),6.);h=clamp((tf(u,16.,12.,6)-.5)*1.1+.5*a+.25+.12*smoothstep(.0,.4,v)-.06,0.,1.);c=mix(vec3(.055,.040,.026),vec3(.175,.135,.085),h)*(.7+.5*v2);c=mix(c,vec3(.20,.165,.09),smoothstep(.62,.8,tn(vec2(u.x*60.+u.y*24.,u.y*60.),60.,4.))*.5);
  // Sand, loam and mineral flecks at a few millimetres. Bake the grain once
  // so distant views use the normal array's existing filtered mip chain.
  float g=tf(u,256.,73.,3),dark=tn(u*411.,411.,83.);
  c*=.68+.64*g;
  c*=1.-.31*smoothstep(.69,.88,dark);
  c+=vec3(.073,.061,.045)*smoothstep(.73,.90,g);
  h=clamp(h+.023*(g-.5)-.014*smoothstep(.69,.88,dark),0.,1.);
 }
 else if(uK<5.5){float a=tf(u,4.,21.,7);h=clamp((a-.5)*1.7+.5,0.,1.);c=vec3(tf(u,8.,31.,5),tf(u,8.,41.,5),tf(u,8.,51.,5))*.4;}
 else if(uK<6.5){vec2 w=u+.012*(tf(u,12.,1.,3)-.5);vec2 per=vec2(24.);vec2 p=w*per;ivec2 i=ivec2(floor(p));float A=9.,B=9.;ivec2 id=i;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=i+ivec2(x,y),g=(q+96)%ivec2(24);vec2 r=vec2(q)+vec2(h3(ivec3(g,2)),h3(ivec3(g,11)))-p;float d=length(r*(.8+.5*h3(ivec3(g,5))));if(d<A){B=A;A=d;id=g;}else B=min(B,d);}
  float e=smoothstep(.56,.12,A)*smoothstep(0.,.10,B-A),r=h3(ivec3(id,7)),r2=h3(ivec3(id,8));float dome=sqrt(e);h=dome*(.55+.4*r)+.05*tf(u,32.,3.,4);vec3 k=r<.4?vec3(.34,.31,.27):r<.7?vec3(.23,.225,.22):r<.88?vec3(.36,.27,.18):vec3(.52,.50,.46);c=k*(.6+.6*r2)*(.75+.5*tf(u,24.,13.,4));{float s=vor(u,vec2(64.),21.);vec3 gr=mix(vec3(.07,.06,.045),vec3(.24,.215,.175)*(.6+.8*tf(u,64.,5.,2)),smoothstep(.03,.3,s));c=mix(gr,c,smoothstep(.04,.22,e));h=max(h,.22*smoothstep(0.,.3,s));}}
 else if(uK<7.5){float b=0.;float tn2=.5;for(int L=0;L<4;L++){float per=L<2?22.:34.;vec2 p=u*per;ivec2 i=ivec2(floor(p));for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ivec2 q=i+ivec2(x,y),g=(q+int(per)*4)%ivec2(int(per));float a=h3(ivec3(g,L*7+1))*6.283,l=.7+1.0*h3(ivec3(g,L*7+2)),br=.35+.65*h3(ivec3(g,L*7+3));vec2 d=p-vec2(q)-vec2(h3(ivec3(g,L*7+4)),h3(ivec3(g,L*7+5)));vec2 k=vec2(cos(a),sin(a));float t=clamp(dot(d,k)/l,0.,1.);vec2 e=d-k*l*t+vec2(-k.y,k.x)*.22*t*t;float w=smoothstep(.12*(1.-.75*t)+.02,.0,length(e))*br*(.45+.55*t);if(w>b){b=w;tn2=h3(ivec3(g,L*7+6));}}}h=b;c=vec3(tn2,tf(u,9.,61.,4),b);}
 else if(uK<8.5){// weathered granite boulder: broad smooth form, a fine mineral grain (feldspar, grey quartz, dark mica),
  // a few real fractures rather than a crack network, small pits, and scattered lichen rosettes (mostly grey-green)
  vec2 w=u+.05*(vec2(tf(u,4.,1.,5),tf(u,4.,5.,5))-.5);float a=tf(u,4.,11.,6),g=tf(u,24.,17.,4);
  vec4 G=vcell(u,vec2(70.),23.);float gm=G.y;vec3 gc=gm<.55?mix(vec3(.40,.37,.33),vec3(.46,.38,.33),G.z):gm<.86?vec3(.27,.27,.27)*(.85+.3*G.z):vec3(.05,.05,.05);
  vec3 base=mix(vec3(.16,.155,.145),vec3(.24,.235,.22),a);c=mix(gc*.75,base,.35+.2*g);
  float stn=tf(u,8.,27.,4);c*=mix(.62,1.08,smoothstep(.3,.7,stn));c=mix(c,c*vec3(1.08,.98,.86),smoothstep(.6,.8,tf(u,5.,29.,4))*.6); /* weathering stains, some iron-warm */ /* weathering blurs the grain into the stone's tone */
  float fr=vor(w,vec2(3.),7.),fk=(1.-smoothstep(.0,.018,fr))*smoothstep(.55,.7,tf(w,6.,9.,3));
  float pt=smoothstep(.05,.0,vor(u,vec2(40.),13.)-.02)*smoothstep(.6,.8,tf(u,12.,15.,3));
  h=clamp(.5+.28*(a-.5)+.1*(g-.5)+.03*(G.x-.2)-.35*fk-.12*pt,0.,1.);c*=(1.-.5*fk)*(1.-.3*pt);
  vec2 q=u*7.;ivec2 id=ivec2(floor(q));for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 k=(id+ivec2(x,y)+21)%ivec2(7);vec2 o2=vec2(id+ivec2(x,y))+vec2(h3(ivec3(k,61)),h3(ivec3(k,62)))-q;float R=.08+.24*h3(ivec3(k,63)),d=length(o2)+.12*(tf(u,16.,64.,4)-.5)*2.;if(h3(ivec3(k,65))<.42){float m=smoothstep(R,R-.04,d)*(.6+.4*smoothstep(.0,R,d))*smoothstep(.30,.55,tf(u,48.,66.,3)+.12);float lk=h3(ivec3(k,64));vec3 lc=lk<.55?vec3(.40,.42,.36):lk<.9?vec3(.26,.29,.24):vec3(.42,.30,.10);c=mix(c,lc,m*.6);h+=m*.03;}}}
 else if(uK>9.5){// fine bark grit, tiled at several times the bark's own scale up close: grains, pits and fibres
  float g=tf(u,64.,81.,4),f=fib(u,180.,83.),p=smoothstep(.0,.25,vor(u,vec2(90.),85.));h=clamp(.5+.55*(g-.5)+.22*(f-.5)+.18*(p-.5),0.,1.);c=vec3(clamp(.5+.6*(g-.5)+.25*(p-.5)+.15*(f-.5),0.,1.));}
 else{// moss cushions
  float a=tf(u,8.,1.,5),b=tf(u,32.,3.,4);vec2 w=u+.035*(vec2(a,b)-.5);float v2=vor(w,vec2(48.),5.),v3=vor(w*1.7+.3,vec2(110.),8.);
  /* moss: irregular clumps of fine sprigs, no cell pattern */float d=smoothstep(0.,.5,v2)*.6+smoothstep(0.,.45,v3)*.4;h=clamp(.18+.32*a+.28*b+.3*d*(.35+a),0.,1.);
  c=mix(vec3(.018,.026,.008),mix(vec3(.040,.060,.015),vec3(.078,.092,.028),b),h)*(.75+.5*tf(u,128.,9.,2));}
 o=vec4(c,h);}
