layout(location=0)in vec4 aL;layout(location=1)in vec4 aP0;layout(location=2)in vec4 aD0;layout(location=3)in float aE0;
// four clusters per instance (copy index in aL.w): a lone 12–100 vertex leaf or twig mesh leaves most of the GPU's
// vertex batch idle, so instancing them one by one cost about twice their real work
layout(location=4)in vec4 aP1;layout(location=5)in vec4 aD1;layout(location=6)in float aE1;
layout(location=7)in vec4 aP2;layout(location=8)in vec4 aD2;layout(location=9)in float aE2;
layout(location=10)in vec4 aP3;layout(location=11)in vec4 aD3;layout(location=12)in float aE3;uniform vec2 uMC;
uniform vec4 uTr,uTg,uLf,uSp;uniform vec2 uBl;uniform vec4 uFal;uniform float uTwig;uniform float uLife,uH,uKS,uDrp,uNd,uKn;uniform vec3 uTh; // uTh: thinning kc, first cluster, stride // uLf: len,width,amount,autumn ; uSp: count,twig,size,type
out vec3 vP,vN;out vec2 vU;out vec4 vC;flat out float vTy;out float vLy;
// keep a rank-rk element at thinning k (1 = keep all): fades out over a band that opens from zero width as k leaves 1
float thin(float rk,float k){float e=1./max(k,1.),w=.2*e*min((k-1.)*4.,1.)+1e-5;return 1.-smoothstep(e-w,e,rk);}
uniform float uDbg;
void main(){if(uDbg>.5){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vU=vec2(0);vC=vec4(0);vTy=0.;vLy=0.;return;}
 int cp=int(aL.w+.5);vec4 aP=aP0,aD=aD0;float aE=aE0;if(cp==1){aP=aP1;aD=aD1;aE=aE1;}else if(cp==2){aP=aP2;aD=aD2;aE=aE2;}else if(cp==3){aP=aP3;aD=aD3;aE=aE3;}
 float ci=float(gl_InstanceID)*uMC.x+aL.w;if(ci>=uMC.y){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vU=vec2(0);vC=vec4(0);vTy=0.;vLy=0.;return;}
 float g=uTg.x,rn=aD.w*.5+.5;float a=g-aP.w;
 float s=smoothstep(0.,.02,a)*(1.-smoothstep(uLife-.06,uLife,a))*(1.-smoothstep(aE-.05,aE,g));
 if(uTwig>.5){s=smoothstep(0.,.03,a)*(1.-smoothstep(uLife-.12,uLife-.04,a))*(1.-smoothstep(aE-.05,aE,g));if(s<.02||fract(rn*77.7)>mix(.46,.14,uPap)){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vU=vec2(0);vC=vec4(0);vTy=0.;vLy=0.;return;}
  vec3 d=normalize(aD.xyz);vec3 x=normalize(cross(d,abs(d.y)<.9?vec3(0,1,0):vec3(1,0,0))),z=cross(d,x);float j=aL.z,K=s*uKS,h=fract(rn*57.3+j*.37),az=j*2.4+rn*31.;vec3 sd=x*cos(az)+z*sin(az);vec3 b=aP.xyz,ax=d;float Ln=uSp.y*1.15*K;
  if(j>.5){b+=d*Ln*(.12+.21*j);ax=normalize(d*.72+sd*(.55+.3*h)+vec3(0,.12-uDrp*.3,0));Ln*=.62-.10*j+.2*h;}float t=aL.x;vec3 q=b+ax*t*Ln+(sd*sin(t*5.+h*6.)+vec3(0,-uDrp*t*t*.9,0))*Ln*.07;vec3 l=q*uTg.y;l=alW(l,uTr);l+=sway(l,uTg.z,uTr);float cs=cos(uTr.w),sn=sin(uTr.w);vP=vec3(cs*l.x+sn*l.z,l.y,-sn*l.x+cs*l.z)+uTr.xyz;vec3 wa=vec3(cs*ax.x+sn*ax.z,ax.y,-sn*ax.x+cs*ax.z);vec3 tc=uCam-vP;float ds=length(tc);tc/=ds;vec3 w=normalize(cross(wa,tc)+1e-5);float r=max((j<.5?.0019:.0013)*(1.15-.85*t)*uTg.y,ds*.00023);vP+=w*aL.y*r;vN=normalize(w*aL.y*.9+tc*.6);vU=vec2(t,aL.y);vC=vec4(h,.85,rn,0.);vLy=0.;vTy=9.;gl_Position=uVP*vec4(vP,1);return;}
 if(uNd>.5){ // conifer needles: each spray is a shoot with uNd needles set in a spiral, drawn as thin camera-facing strips
  // needles live in a 56-needle spiral; the 28 and 14 meshes hold every 2nd / 4th of them. A needle survives thinning (uKn >= 1)
  // while its bit-reversed rank is under 1/uKn, so the sparser meshes hold exactly the survivors and the switch is invisible
  float j=floor(aL.z/64.+.001),m=(aL.z-j*64.)*56./uNd,ri=fract(rn*91.7+j*2.*.618);
  int mi=int(m+.5);float rk=float(((mi&1)<<5)|((mi&2)<<3)|((mi&4)<<1)|((mi&8)>>1)|((mi&16)>>3)|((mi&32)>>5))/64.,nk=thin(rk,uKn);s*=step(.01,nk);
  if(s<.01||j>=ceil(uSp.x*.5)){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vU=vec2(0);vC=vec4(0);vTy=0.;vLy=0.;return;}
  vec3 d=normalize(aD.xyz),hs=normalize(cross(d,vec3(0,1,0))+1e-4);float side=mod(j,2.)<.5?1.:-1.,q2=fract(ri*5.3),fr=j<.5?.35:.02+.23*j;
  vec3 ax=j<.5?d:normalize(d*(.62+.25*q2)+hs*side*(.62+.2*q2)+vec3(0,.10-.22*q2,0));float K=uSp.z*s*uKS,Ls=uLf.x*(j<.5?1.1:.72+.4*q2);
  vec3 w0=normalize(cross(ax,vec3(0,1,0))+1e-4),w1=cross(w0,ax);float f=pow((m+.5)/56.,.6),hm=fract(m*.618+ri*7.31);
  float ph=m*2.39996+ri*20.;vec3 rd=w0*cos(ph)+w1*sin(ph);vec3 nd=normalize(ax*(.62+.35*f)+rd*(.78-.25*f)+vec3(0,.10,0)+(fract(vec3(hm*3.1,hm*7.7,hm*13.3))-.5)*.25);
  float nl=uLf.y*1.65*(1.-.45*f*f)*(.8+.4*hm)*smoothstep(0.,.08,f+.04);
  vec3 b=aP.xyz+d*fr*uSp.y*K+(ax*f*Ls-vec3(0,1,0)*f*f*Ls*.16)*K;float t=aL.x;vec3 c=b+(nd*t-vec3(0,1,0)*t*t*.08)*nl*K;
  vec3 q=aP.xyz-vec3(0,uH*g*.6,0),no=normalize(q+vec3(0,.12*uH*g,0));
  vec3 l=c*uTg.y;l=alW(l,uTr);l+=sway(l,uTg.z,uTr);l+=vec3(sin(uT*5.3+ri*40.),cos(uT*6.1+ri*70.),sin(uT*4.7+ri*20.))*f*uLf.x*uWind*.10;
  float cs=cos(uTr.w),sn=sin(uTr.w);vP=vec3(cs*l.x+sn*l.z,l.y,-sn*l.x+cs*l.z)+uTr.xyz;vec3 wa=normalize(vec3(cs*nd.x+sn*nd.z,nd.y,-sn*nd.x+cs*nd.z)),wn=vec3(cs*no.x+sn*no.z,no.y,-sn*no.x+cs*no.z);
  vec3 tc=uCam-vP;float ds=length(tc);tc/=ds;vec3 w=normalize(cross(wa,tc)+1e-5);float r=max(.00125*uTg.y*(1.-.5*t),ds*.00026)*uKn*nk;vP+=w*aL.y*r;
  vec3 tq=normalize(tc-wa*dot(tc,wa)+1e-5);vN=normalize(w*aL.y*.9+tq*.45+wn*.35);
  float rf=length(q/vec3(.34,.4,.34))/(uH*g);vU=vec2(t,aL.y);vC=vec4(hm,smoothstep(.15,1.05,rf)*.62+.38,rn,0.);vTy=10.;gl_Position=uVP*vec4(vP,1);return;}
 float i=aL.z,ri=fract(rn*91.7+i*.618);float keep=uLf.z*1.15;float fl=step(ri,uBl.x);
 float aut=smoothstep(.2,.5,uLf.w),att=step(ri*1.1-.03,keep),lg=step(.5,uFal.y)*aut*(1.-fl);
 s*=max(mix(smoothstep(ri*1.1-.1,ri*1.1+.04,keep),max(att,lg),aut),fl);/* spring: leaves unfold from the bud; autumn: each leaf stays whole until its turn, then (uFal.y) makes its own way down, below *//* spring: leaves unfold from the bud; autumn: each leaf stays whole until it lets go, then it is gone (it falls as a particle, part.vs, and lands in the ledger) */
 {uint c=uint(uTh.y+ci*uTh.z+.5);c=((c&0x5555u)<<1)|((c>>1)&0x5555u);c=((c&0x3333u)<<2)|((c>>2)&0x3333u);c=((c&0x0F0Fu)<<4)|((c>>4)&0x0F0Fu);c=((c&0x00FFu)<<8)|((c>>8)&0x00FFu);
  float rk=float(c&0xFFFFu)/65536.,kc=max(uTh.x,1.);s*=thin(rk,kc);} // distant clusters: bit-reversed rank matches the CPU stride
 s*=mix(1.,smoothstep(.10,.38,aP.y/max(uH*g,.05)+.25*ri),1.-smoothstep(.3,.65,g)); // a young tree's lower stem is bare
 if(s<.01){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vU=vec2(0);vC=vec4(0);vTy=0.;vLy=0.;return;}
 vec3 d=normalize(aD.xyz);vec3 x=normalize(cross(d,abs(d.y)<.9?vec3(0,1,0):vec3(1,0,0))),z=cross(d,x);
 float ty=uSp.w;vec3 ctr=vec3(0,uH*g*.6,0);vec3 q=aP.xyz-ctr;vec3 no=normalize(q+vec3(0,.12*uH*g,0));
 float az=i*2.39996+rn*40.;vec3 sd=x*cos(az)+z*sin(az);float u=aL.x,v=aL.y;vec3 c;vec3 n;vec3 cb=aP.xyz;
 float K=uSp.z*s*uKS;
 if(ty>3.5){float j=floor(i*.5),cr=mod(i,2.);vec3 hs=normalize(cross(d,vec3(0,1,0))+1e-4);float side=mod(j,2.)<.5?1.:-1.;float q2=fract(ri*5.3);float fr=j<.5?.35:.02+.23*j;vec3 ax=j<.5?d:normalize(d*(.62+.25*q2)+hs*side*(.62+.2*q2)+vec3(0,.10-.22*q2,0));vec3 w0=normalize(cross(ax,vec3(0,1,0))+1e-4),w1=cross(w0,ax);float rt=(q2-.5)*.7+cr*1.45;vec3 w=w0*cos(rt)+w1*sin(rt);float Ls=uLf.x*(j<.5?1.1:.72+.4*q2);cb=aP.xyz+d*fr*uSp.y*K;c=aP.xyz+d*fr*uSp.y*K+(ax*u*Ls+w*v*uLf.y-vec3(0,1,0)*u*u*Ls*.16)*K;n=normalize(cross(ax,w));if(dot(n,no)<0.)n=-n;n=normalize(n*.45+no*.75+vec3(0,.15,0));}
 else{vec3 ax=normalize(d*(.35+.5*i/uSp.x)+sd*.9-vec3(0,uDrp+.12*sin(ri*9.),0));vec3 up=normalize(vec3(0,.8,0)+no*.7+(fract(vec3(ri*7.1,ri*13.7,ri*31.3))-.5)*1.5);vec3 w=normalize(cross(ax,up));n=normalize(cross(w,ax));
  float L=uLf.x*(.75+.5*fract(ri*5.3)),W=uLf.y*L;if(fl>.5){L*=.5;W=L*.5;}
  cb=aP.xyz+d*(i+.6)/uSp.x*uSp.y*K; c=aP.xyz+d*(i+.6)/uSp.x*uSp.y*K+(ax*(u+.12)*L+w*v*W+n*(abs(v)*.22*W-u*u*.16*L))*K;n=normalize(n+w*v*.35);}
 vec3 l=c*uTg.y;l=alW(l,uTr);l+=sway(l,uTg.z,uTr);l+=vec3(sin(uT*5.3+ri*40.),cos(uT*6.1+ri*70.),sin(uT*4.7+ri*20.))*u*uLf.x*uWind*.10;
 float cs=cos(uTr.w),sn=sin(uTr.w);vP=vec3(cs*l.x+sn*l.z,l.y,-sn*l.x+cs*l.z)+uTr.xyz;
 n=dot(n,no)<0.?-n:n;n=normalize(n*.62+no*.6);vN=vec3(cs*n.x+sn*n.z,n.y,-sn*n.x+cs*n.z);
 vLy=0.;
 if(lg>.5&&att<.5){
  /* the leaf's journey (docs/design/research/leaves-and-snow.md §6.6): seconds since it let go, from when the
     tree's drop curve (keep = uBl.y*(1-smoothstep(d0,d0+.11,s))) passed its turn, inverted exactly. It eases off the swaying twig, falls at
     its own speed with the prevailing drift, fluttering (a swing that tilts it, gliding at each end) or tumbling,
     lands flat where that path meets the ground, browns with the ledger's litter there, and goes as the litter rots
     or the snow buries it. Path and landing depend only on the leaf, so nothing jumps between frames. */
  float u0=1.-clamp((ri*1.1-.03)/max(uBl.y,1e-6),0.,1.)/* the drop's smoothstep when this leaf let go */,tau=uFal.x-(.5-sin(asin(1.-2.*u0)/3.))*uFal.w,q1=fract(ri*13.7),q2=fract(ri*29.3);if(ri*1.1-.03>=uBl.y){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vU=vec2(0);vC=vec4(0);vTy=0.;vLy=0.;return;}/* a leaf a young tree never grew */bool tum=q2<.3;float vs=(.75+.6*q1)*(tum?1.35:1.),om=2.2+1.8*q2,ph=ri*50.;
  vec2 sdr=vec2(cos(ri*80.),sin(ri*80.)),wdr=vec2(.86,-.51)*(.08+.3*q1);
  vec3 lb=alW(cb*uTg.y,uTr),lw=lb+sway(lb,uTg.z,uTr);vec3 Pn=vec3(cs*lb.x+sn*lb.z,lb.y,-sn*lb.x+cs*lb.z)+uTr.xyz,Ps=vec3(cs*lw.x+sn*lw.z,lw.y,-sn*lw.x+cs*lw.z)+uTr.xyz;
  float yg=hmap(Pn.xz+wdr*max(Pn.y-hmap(Pn.xz).r,0.)/vs).r,Tf=max(Pn.y-yg,0.)/vs,tt=min(tau,Tf),on=smoothstep(0.,.6,tt);bool lnd=tau>=Tf;
  vec3 C=mix(Ps,Pn,smoothstep(0.,.8,tau))+vec3(wdr.x*tt,-vs*tt,wdr.y*tt)+vec3(sdr.x,0,sdr.y)*(tum?.15:.45)*sin(om*tt+ph)*on;
  if(!lnd)C.y+=.08*cos(2.*om*tt+ph)*on;float gy=max(hmap(C.xz).r,WY-.009)/* on the pond a leaf lands on the water and floats */;C.y=lnd?gy+.012:max(C.y,gy+.012);
  float a1=om*tt+ph;vec3 nt=lnd?normalize(vec3(sdr.x*.2,1.,sdr.y*.2)):tum?normalize(vec3(sdr.x*cos(1.4*a1),sin(1.4*a1),sdr.y*cos(1.4*a1))):normalize(vec3(sdr.x*.75*cos(a1),1.,sdr.y*.75*cos(a1)));
  vec3 n0=vN;if(dot(n0,nt)<0.)nt=-nt;nt=normalize(mix(n0,nt,smoothstep(0.,.5,tau)));
  vec3 o=c-cb;o=vec3(cs*o.x+sn*o.z,o.y,-sn*o.x+cs*o.z)*uTg.y;vec3 k=cross(n0,nt);float sk=length(k),ck=dot(n0,nt);if(sk>1e-4){k/=sk;o=o*ck+cross(k,o)*sk+k*dot(k,o)*(1.-ck);}
  vP=C+o;vN=nt;
  if(lnd){vec4 F=fld(C.xz);vLy=1.-smoothstep(.1,.9,F.a);
   bool gone=F.r>.02||fract(ri*7.77)>uFal.z||F.b<.2+ri*.9;
#ifdef SHADOW
#ifndef PRE
   gone=true;/* lying leaves cast no shadow worth the cost; the depth prepass (SHADOW + PRE) must keep them */
#endif
#endif
   if(gone){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vU=vec2(0);vC=vec4(0);vTy=0.;vLy=0.;return;}}}
 float rf=length(q/vec3(.34,.4,.34))/(uH*g);vU=vec2(u,v);vC=vec4(ri,smoothstep(.15,1.05,rf)*.62+.38,rn,fl);vTy=ty;
 gl_Position=uVP*vec4(vP,1);}
