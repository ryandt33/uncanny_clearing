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
void main(){vec2 u=gl_FragCoord.xy/uR;vec3 c;float h;
 if(uK<.5){// oak: thick weathered plates split by deep interlacing fissures at three scales, plates checked across into blocks
  vec2 w=u+vec2(.03*(tf(u,4.,1.,4)-.5),.02*(tf(u,4.,3.,4)-.5));
  vec3 F1=frac(w,vec2(8.,4.),21.,.14,.0),F2=frac(w+vec2(.013,.29),vec2(19.,9.),31.,.085,.45),F3=frac(w+vec2(.37,.61),vec2(46.,20.),41.,.06,.4);
  float d1=fdep(F1),e1=smoothstep(.0,.045,F1.x),e2=smoothstep(.0,.05,F2.x),e3=smoothstep(.0,.05,F3.x);
  float f=fract(w.y*15.+.7*tq(w,vec2(26.,1.),51.)),cc=smoothstep(.04,.0,min(f,1.-f)-.002)*smoothstep(.4,.5,tq(w,vec2(40.,15.),53.))*smoothstep(.05,.15,F1.x);
  float top=.68+.12*(tf(w,8.,7.,4)-.5)+.16*smoothstep(.0,.35,F1.x)+.07*(fib(w,70.,57.)-.5)-.05*smoothstep(.2,.0,vor(u,vec2(70.),59.));
  float gr=tf(u,128.,61.,3),fb=fib(u,260.,71.);
  h=top-.26*(1.-e2)-.10*(1.-e3)-.30*cc+.05*(gr-.5);h=mix(.03+.34*pow(1.-d1,3.)+.05*fb,h,e1);h=clamp(h,0.,1.);
  vec3 pc=mix(vec3(.088,.074,.060),vec3(.150,.132,.108),tf(w,6.,9.,4))*(.82+.36*gr)*(1.-.25*(1.-e3)); // weathered oak plates, albedo ~0.1
  vec3 fc=mix(vec3(.068,.044,.029)*(.8+.4*fb),vec3(.018,.013,.009),smoothstep(.15,.7,d1));
  c=mix(fc,pc,e1);c=mix(c,vec3(.07,.05,.035),(1.-e2)*e1*.7);c*=1.-.45*cc;
  float li=smoothstep(.66,.74,tf(w,5.,44.,5))*smoothstep(.55,.75,h);c=mix(c,vec3(.24,.25,.21)*(.75+.5*tf(u,160.,45.,2)),li*.5); // crustose lichen on the plate tops
 }
 else if(uK<1.5){float b=tf(vec2(u.x,u.y*1.),3.,1.,5);float l=smoothstep(.66,.74,tn(vec2(u.x*6.,u.y*44.),44.,3.)*.7+.3*tn(vec2(u.x*14.,u.y*44.),44.,5.));float k=smoothstep(.60,.68,tf(u,4.,11.,5));h=.7-.35*l-.4*k+.15*tf(u,32.,4.,3);c=mix(vec3(.58,.55,.49),vec3(.70,.68,.63),b);c=mix(c,vec3(.09,.075,.065),max(l*.85,k*.9));float gr=tf(u,128.,61.,3);float pl=smoothstep(.62,.70,tq(vec2(u.x*1.,u.y*1.),vec2(4.,70.),77.))*(1.-k);h+=.05*(gr-.5)+.06*pl;c*=.86+.26*gr;c=mix(c,c*vec3(.93,.88,.80),pl*.6);}
 else if(uK<2.5){float b=tn(vec2(u.x*3.,u.y*26.),26.,2.);float l=smoothstep(.62,.72,tn(vec2(u.x*5.,u.y*52.),52.,6.));float v=smoothstep(0.,.25,vor(u,vec2(7.,4.),8.));h=.45+.25*b-.2*l+.15*tf(u,32.,4.,3)+.12*v;c=mix(vec3(.10,.075,.065),vec3(.24,.185,.155),b*.6+.4*tf(u,8.,1.,4))*(1.+.5*l);vec3 F=frac(u+.02*(tf(u,4.,5.,3)-.5),vec2(18.,6.),83.,.07,.55);float e=smoothstep(.0,.08,F.x);float gr=tf(u,128.,61.,3);h=h*mix(.55,1.,e)+.04*(gr-.5);c*=mix(.55,1.,e)*(.85+.3*gr);}
 else if(uK<3.5){// Scots pine: thick grey-brown plates of stacked scales between wide red-brown fissures; fresh orange where scales flaked off
  vec2 w=u+vec2(.04*(tf(u,4.,1.,4)-.5),.03*(tf(u,4.,41.,4)-.5));vec3 F1=frac(w,vec2(6.,4.),91.,.15,.05),F2=frac(w+vec2(.21,.43),vec2(13.,8.),97.,.075,.35);
  float d1=fdep(F1),e1=smoothstep(.0,.045,F1.x),e2=smoothstep(.0,.045,F2.x);float st=tf(w,7.,5.,4)*4.+.6*tf(w,22.,13.,3),fl=fract(st),ter=(floor(st)+smoothstep(.0,.12,fl))*.12;
  float gr=tf(u,128.,61.,3),fb=fib(u,220.,71.);
  float pf=fract(w.y*9.+.8*tq(w,vec2(14.,1.),99.)),pk=smoothstep(.05,.0,min(pf,1.-pf))*smoothstep(.42,.52,tq(w,vec2(20.,9.),101.))*smoothstep(.04,.14,F1.x);
  h=.50+ter-.24*(1.-e2)-.32*pk+.05*(gr-.5);h=mix(.04+.3*pow(1.-d1,3.)+.05*fb,h,e1);h=clamp(h,0.,1.);
  float fresh=smoothstep(.6,.68,tf(w,6.,19.,4)+.25*smoothstep(.3,.0,fl))*e1*e2;vec3 pc=mix(vec3(.11,.085,.07),vec3(.19,.155,.13),tf(w,9.,8.,4))*(.8+.4*gr);pc=mix(pc,vec3(.25,.135,.08)*(.8+.4*gr),fresh*.8);
  vec3 fc=mix(vec3(.08,.04,.024)*(.8+.4*fb),vec3(.02,.012,.008),smoothstep(.15,.7,d1));c=mix(fc,pc,e1);c*=mix(.6,1.,e2)*(1.-.5*pk);c*=1.-.35*smoothstep(.06,.0,fl)*e1;}
 else if(uK<4.5){float a=tf(u,8.,1.,6),v=vor(u,vec2(38.),3.),v2=vor(u+.01*a,vec2(80.),6.);h=clamp((tf(u,16.,12.,6)-.5)*1.1+.5*a+.25+.12*smoothstep(.0,.4,v)-.06,0.,1.);c=mix(vec3(.055,.040,.026),vec3(.175,.135,.085),h)*(.7+.5*v2);c=mix(c,vec3(.20,.165,.09),smoothstep(.62,.8,tn(vec2(u.x*60.+u.y*24.,u.y*60.),60.,4.))*.5);}
 else if(uK<5.5){float a=tf(u,4.,21.,7);h=clamp((a-.5)*1.7+.5,0.,1.);c=vec3(tf(u,8.,31.,5),tf(u,8.,41.,5),tf(u,8.,51.,5))*.4;}
 else if(uK<6.5){vec2 w=u+.012*(tf(u,12.,1.,3)-.5);vec2 per=vec2(24.);vec2 p=w*per;ivec2 i=ivec2(floor(p));float A=9.,B=9.;ivec2 id=i;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 q=i+ivec2(x,y),g=(q+96)%ivec2(24);vec2 r=vec2(q)+vec2(h3(ivec3(g,2)),h3(ivec3(g,11)))-p;float d=length(r*(.8+.5*h3(ivec3(g,5))));if(d<A){B=A;A=d;id=g;}else B=min(B,d);}
  float e=smoothstep(.56,.12,A)*smoothstep(0.,.10,B-A),r=h3(ivec3(id,7)),r2=h3(ivec3(id,8));float dome=sqrt(e);h=dome*(.55+.4*r)+.05*tf(u,32.,3.,4);vec3 k=r<.4?vec3(.34,.31,.27):r<.7?vec3(.23,.225,.22):r<.88?vec3(.36,.27,.18):vec3(.52,.50,.46);c=k*(.6+.6*r2)*(.75+.5*tf(u,24.,13.,4));{float s=vor(u,vec2(64.),21.);vec3 gr=mix(vec3(.07,.06,.045),vec3(.24,.215,.175)*(.6+.8*tf(u,64.,5.,2)),smoothstep(.03,.3,s));c=mix(gr,c,smoothstep(.04,.22,e));h=max(h,.22*smoothstep(0.,.3,s));}}
 else if(uK<7.5){float b=0.;float tn2=.5;for(int L=0;L<4;L++){float per=L<2?22.:34.;vec2 p=u*per;ivec2 i=ivec2(floor(p));for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){ivec2 q=i+ivec2(x,y),g=(q+int(per)*4)%ivec2(int(per));float a=h3(ivec3(g,L*7+1))*6.283,l=.7+1.0*h3(ivec3(g,L*7+2)),br=.35+.65*h3(ivec3(g,L*7+3));vec2 d=p-vec2(q)-vec2(h3(ivec3(g,L*7+4)),h3(ivec3(g,L*7+5)));vec2 k=vec2(cos(a),sin(a));float t=clamp(dot(d,k)/l,0.,1.);vec2 e=d-k*l*t+vec2(-k.y,k.x)*.22*t*t;float w=smoothstep(.12*(1.-.75*t)+.02,.0,length(e))*br*(.45+.55*t);if(w>b){b=w;tn2=h3(ivec3(g,L*7+6));}}}h=b;c=vec3(tn2,tf(u,9.,61.,4),b);}
 else if(uK<8.5){// weathered stone: strata, pits, hairline cracks, lichen rosettes
  vec2 w=u+.06*(vec2(tf(u,4.,1.,5),tf(u,4.,5.,5))-.5);float a=tf(u,4.,11.,7),g=tf(u,32.,17.,5);float ck=min(smoothstep(0.,.035,vor(w,vec2(3.),7.)),mix(1.,smoothstep(0.,.05,vor(w,vec2(7.),9.)),.5));float pit=smoothstep(.16,.34,vor(u,vec2(46.),13.)+.25*g);float str=tq(w,vec2(3.,26.),19.);h=clamp((a-.5)*1.1+.42+.16*str+.16*g*pit,0.,1.)*(.35+.65*ck);
  c=mix(vec3(.155,.150,.142),vec3(.335,.320,.295),clamp(a*.8+g*.55-.2,0.,1.))*(.6+.4*ck)*(.85+.2*str);vec2 q=u*7.;ivec2 id=ivec2(floor(q));for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 k=(id+ivec2(x,y)+21)%ivec2(7);vec2 o2=vec2(id+ivec2(x,y))+vec2(h3(ivec3(k,61)),h3(ivec3(k,62)))-q;float R=.10+.30*h3(ivec3(k,63)),d=length(o2)+.12*(tf(u,16.,64.,4)-.5)*2.;if(h3(ivec3(k,65))<.75){float m=smoothstep(R,R-.05,d)*(.55+.45*smoothstep(.0,R,d))*smoothstep(.30,.55,tf(u,48.,66.,3)+.12);vec3 lc=h3(ivec3(k,64))<.5?vec3(.42,.44,.34):h3(ivec3(k,64))<.8?vec3(.30,.33,.27):vec3(.50,.33,.08);c=mix(c,lc,m*.75);h+=m*.05;}}}
 else if(uK>9.5){// fine bark grit, tiled at several times the bark's own scale up close: grains, pits and fibres
  float g=tf(u,64.,81.,4),f=fib(u,180.,83.),p=smoothstep(.0,.25,vor(u,vec2(90.),85.));h=clamp(.5+.55*(g-.5)+.22*(f-.5)+.18*(p-.5),0.,1.);c=vec3(clamp(.5+.6*(g-.5)+.25*(p-.5)+.15*(f-.5),0.,1.));}
 else{// moss cushions
  float a=tf(u,8.,1.,5),b=tf(u,32.,3.,4);vec2 w=u+.035*(vec2(a,b)-.5);float v2=vor(w,vec2(48.),5.),v3=vor(w*1.7+.3,vec2(110.),8.);
  /* moss: irregular clumps of fine sprigs, no cell pattern */float d=smoothstep(0.,.5,v2)*.6+smoothstep(0.,.45,v3)*.4;h=clamp(.18+.32*a+.28*b+.3*d*(.35+a),0.,1.);
  c=mix(vec3(.018,.026,.008),mix(vec3(.040,.060,.015),vec3(.078,.092,.028),b),h)*(.75+.5*tf(u,128.,9.,2));}
 o=vec4(c,h);}
