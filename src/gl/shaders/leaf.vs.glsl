#if defined(WGPU) && defined(SHADOW) && !defined(PRE) && !defined(TWIG)
#define CAST_LEAF
#endif
layout(location=0)in vec4 aL;layout(location=1)in vec4 aP0;layout(location=2)in vec4 aD0;layout(location=3)in vec2 aE0;
// four clusters per instance (copy index in aL.w): a lone 12–100 vertex leaf or twig mesh leaves most of the GPU's
// vertex batch idle, so instancing them one by one cost about twice their real work
layout(location=4)in vec4 aP1;layout(location=5)in vec4 aD1;layout(location=6)in vec2 aE1;
layout(location=7)in vec4 aP2;layout(location=8)in vec4 aD2;layout(location=9)in vec2 aE2;
layout(location=10)in vec4 aP3;layout(location=11)in vec4 aD3;layout(location=12)in vec2 aE3;uniform vec2 uMC;
uniform vec4 uTr,uTg,uLf,uSp;uniform vec2 uBl;uniform vec4 uFal;uniform float uTwig;uniform float uLife,uH,uKS,uDrp,uNd,uKn;uniform vec3 uTh; // uTh: thinning kc, first cluster, stride // uLf: len,width,amount,autumn ; uSp: count,twig,size,type
out vec3 vP,vN;out vec2 vU;out vec4 vC;flat out float vTy;out float vLy;
// keep a rank-rk element at thinning k (1 = keep all): fades out over a band that opens from zero width as k leaves 1
float thin(float rk,float k){float e=1./max(k,1.),w=.2*e*min((k-1.)*4.,1.)+1e-5;return 1.-smoothstep(e-w,e,rk);}
// A power-of-two stride keeps exactly the low ranks.
float clusterFade(float ci){
 if(uTh.x<=1.)return 1.;
 uint id=uint(uTh.y+ci*uTh.z+.5);
 id=((id&0x5555u)<<1)|((id>>1)&0x5555u);
 id=((id&0x3333u)<<2)|((id>>2)&0x3333u);
 id=((id&0x0f0fu)<<4)|((id>>4)&0x0f0fu);
 id=((id&0xffu)<<8)|((id>>8)&0xffu);
 return thin(float(id)/65536.,uTh.x);
}
uniform float uDbg;
#if !defined(TWIG) && !defined(NDL) && !defined(OUTLINE)
uniform vec4 uGales; // two (start, advance) pairs for the autumn in sim/climate.js
uniform float uGaleLen;
// Invert the same gust that strips the tree. Each gust advances the release
// date of a cohort, but never accelerates leaves that are already in flight.
float releaseDate(float target,vec2 gust){
 float x=target-gust.x;
 if(x<=0.)return target;
 if(x>=uGaleLen+gust.y)return target-gust.y;
 float t=x/(uGaleLen+gust.y);
 for(int i=0;i<3;i++){
  float error=t*uGaleLen+gust.y*t*t*(3.-2.*t)-x;
  t-=error/(uGaleLen+6.*gust.y*t*(1.-t));
 }
 return gust.x+uGaleLen*t;
}
#endif
#ifdef TWIG
// A quadratic bow through the base, middle and end. As detail drops, the
// middle follows the two-segment polyline and eventually the straight chord.
vec3 twigBend(float h,vec3 side,float t){
 float detail=uTg.w;
 float bow=mix(1.-abs(2.*t-1.),4.*t*(1.-t),clamp(detail-1.,0.,1.))*min(detail,1.);
 float end=sin(5.+6.*h);
 return side*(t*end+bow*(sin(2.5+6.*h)-.5*end))-vec3(0,.9*uDrp*(t-.25*bow),0);
}
#endif
// Tilt the whole terminal shoot about its attachment. The same packed
// seed drives both the woody twig and its leaves, needles or distant spray.
vec3 shootPose(vec3 point,vec3 root,float word,float seed,out vec3 spin){
 float pulse=sin(uT*(4.1+1.4*seed)+seed*37.);
 vec3 tip=vec3(uBend.w,0.,-uBend.z)*.85
         +vec3(.007,.003,.004)*(uWind*pulse);
 vec3 l=alW((root+turned(point-root,tip))*uTg.y,uTr);
 vec3 delta=sway(l,root.y*uTg.y,word,uTg.y,spin);
 spin+=tip;
 return l+delta;
}
void main(){if(uDbg>.5){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vU=vec2(0);vC=vec4(0);vTy=0.;vLy=0.;return;}
 int cp=int(aL.w+.5);vec4 aP=aP0,aD=aD0;vec2 record=aE0;if(cp==1){aP=aP1;aD=aD1;record=aE1;}else if(cp==2){aP=aP2;aD=aD2;record=aE2;}else if(cp==3){aP=aP3;aD=aD3;record=aE3;}
 float aE=record.x;vec3 spin;
 float ci=float(gl_InstanceID)*uMC.x+aL.w;if(ci>=uMC.y){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vU=vec2(0);vC=vec4(0);vTy=0.;vLy=0.;return;}
 float g=uTg.x,rn=aD.w*.5+.5;float a=g-aP.w;
#ifdef TWIG
 float s=smoothstep(0.,.03,a)*(1.-smoothstep(uLife-.12,uLife-.04,a))*(1.-smoothstep(aE-.05,aE,g));
 if(s<.02||fract(rn*77.7)>mix(.46,.14,uPap)){
  gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vU=vec2(0);vC=vec4(0);vTy=0.;vLy=0.;return;
 }
 vec3 d=normalize(aD.xyz),x=normalize(cross(d,abs(d.y)<.9?vec3(0,1,0):vec3(1,0,0))),z=cross(d,x);
 float j=aL.z,h=fract(rn*57.3+j*.37),az=j*2.4+rn*31.,len=uSp.y*1.15*s*uKS,t=aL.x;
 vec3 side=x*cos(az)+z*sin(az),b=aP.xyz,ax=d;
 if(j>.5){
  float u=.12+.21*j;
  vec3 parent=x*cos(rn*31.)+z*sin(rn*31.);
  b+=(d*u+.07*twigBend(fract(rn*57.3),parent,u))*len;
  ax=normalize(d*.72+side*(.55+.3*h)+vec3(0,.12-uDrp*.3,0));
  len*=.62-.10*j+.2*h;
 }
 vec3 q=b+len*(ax*t+.07*twigBend(h,side,t));
 vec3 l=shootPose(q,aP.xyz,record.y,rn,spin);
 float cs=cos(uTr.w),sn=sin(uTr.w);
 vP=vec3(cs*l.x+sn*l.z,l.y,-sn*l.x+cs*l.z)+uTr.xyz;
 ax=turned(ax,spin);vec3 wa=vec3(cs*ax.x+sn*ax.z,ax.y,-sn*ax.x+cs*ax.z);
 vec3 tc=uCam-vP;
 float ds=length(tc);
 tc/=ds;
 vec3 w=normalize(cross(wa,tc)+1e-5);
 // Preserve the mean area of a subpixel twig while tapering towards its growing tip.
 float r=max((j<.5?.0019:.0013)*(1.15-.85*t)*uTg.y,ds*.00023*(1.38-.76*t));
 r*=1.-.86*smoothstep(.72,1.,t)*clamp(uTg.w-1.,0.,1.);
 vP+=w*aL.y*r;
 vN=normalize(w*aL.y*.9+tc*.6);vU=vec2(t,aL.y);vC=vec4(h,.85,rn,0.);vLy=0.;vTy=9.;
 gl_Position=uVP*vec4(vP,1);
#else
 float s=smoothstep(0.,.02,a)*(1.-smoothstep(uLife-.06,uLife,a))*(1.-smoothstep(aE-.05,aE,g));
#ifndef OUTLINE
#ifndef NDL
 if(uTwig>.5){s=smoothstep(0.,.03,a)*(1.-smoothstep(uLife-.12,uLife-.04,a))*(1.-smoothstep(aE-.05,aE,g));if(s<.02||fract(rn*77.7)>mix(.46,.14,uPap)){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vU=vec2(0);vC=vec4(0);vTy=0.;vLy=0.;return;}
  vec3 d=normalize(aD.xyz);vec3 x=normalize(cross(d,abs(d.y)<.9?vec3(0,1,0):vec3(1,0,0))),z=cross(d,x);float j=aL.z,K=s*uKS,h=fract(rn*57.3+j*.37),az=j*2.4+rn*31.;vec3 sd=x*cos(az)+z*sin(az);vec3 b=aP.xyz,ax=d;float Ln=uSp.y*1.15*K;
  if(j>.5){b+=d*Ln*(.12+.21*j);ax=normalize(d*.72+sd*(.55+.3*h)+vec3(0,.12-uDrp*.3,0));Ln*=.62-.10*j+.2*h;}float t=aL.x;vec3 q=b+ax*t*Ln+(sd*sin(t*5.+h*6.)+vec3(0,-uDrp*t*t*.9,0))*Ln*.07;vec3 l=shootPose(q,aP.xyz,record.y,rn,spin);float cs=cos(uTr.w),sn=sin(uTr.w);vP=vec3(cs*l.x+sn*l.z,l.y,-sn*l.x+cs*l.z)+uTr.xyz;ax=turned(ax,spin);vec3 wa=vec3(cs*ax.x+sn*ax.z,ax.y,-sn*ax.x+cs*ax.z);vec3 tc=uCam-vP;float ds=length(tc);tc/=ds;vec3 w=normalize(cross(wa,tc)+1e-5);float r=max((j<.5?.0019:.0013)*(1.15-.85*t)*uTg.y,ds*.00023);vP+=w*aL.y*r;vN=normalize(w*aL.y*.9+tc*.6);vU=vec2(t,aL.y);vC=vec4(h,.85,rn,0.);vLy=0.;vTy=9.;gl_Position=uVP*vec4(vP,1);return;}
#endif
#ifndef CAST_LEAF
#ifndef NDL
 if(uNd>.5){
#else
 {
#endif
  // conifer needles: each spray is a shoot with uNd needles set in a spiral, drawn as thin camera-facing strips
  // needles live in a 56-needle spiral; the 28 and 14 meshes hold every 2nd / 4th of them. A needle survives thinning (uKn >= 1)
  // while its bit-reversed rank is under 1/uKn, so the sparser meshes hold exactly the survivors and the switch is invisible
  // A near conifer also draws the stem under the needles. Its encoded
  // spiral index and anchor are shared with the needles it supports.
  bool stem=aL.z>=1024.,parent=aL.z>=2048.;
  float code=stem?(parent?0.:aL.z-1024.):aL.z;
  float j=floor(code/64.+.001),m=(code-j*64.)*56./uNd,ri=fract(rn*91.7+j*2.*.618);
#ifdef NDL
  // Both representations make the same stable per-spray choice during the transition.
  float rank=fract(rn*73.27+j*.618);
#ifdef SPRAY
  if(rank>=uTg.w)s=0.;
  s*=clusterFade(ci);
#else
  if(rank<uTg.w)s=0.;
#endif
#endif
#ifndef SPRAY
  int mi=int(m+.5);float rk=float(((mi&1)<<5)|((mi&2)<<3)|((mi&4)<<1)|((mi&8)>>1)|((mi&16)>>3)|((mi&32)>>5))/64.,nk=thin(rk,uKn);s*=step(.01,nk);
#endif
  if(s<.01||j>=ceil(uSp.x*.5)){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vU=vec2(0);vC=vec4(0);vTy=0.;vLy=0.;return;}
  vec3 d=normalize(aD.xyz),hs=normalize(cross(d,vec3(0,1,0))+1e-4);float side=mod(j,2.)<.5?1.:-1.,q2=fract(ri*5.3),fr=j<.5?.35:.02+.23*j;
  vec3 ax=j<.5?d:normalize(d*(.62+.25*q2)+hs*side*(.62+.2*q2)+vec3(0,.10-.22*q2,0));float K=uSp.z*s*uKS,Ls=uLf.x*(j<.5?1.1:.72+.4*q2);
#ifdef SPRAY
  float t=aL.x,hm=fract(ri*7.31+t*.38+aL.y*.21);
  vec3 nd=normalize(ax-vec3(0,.16,0));
  vec3 c=aP.xyz+d*fr*uSp.y*K+(ax*t-vec3(0,t*t*.16,0))*Ls*K;
#else
  float t=aL.x,f,hm;
  vec3 nd,c;
  if(stem){
   hm=ri;
   nd=parent?d:normalize(ax-vec3(0,.32*t,0));
   c=aP.xyz+(parent ? d*t*uSp.y : d*fr*uSp.y+(ax*t-vec3(0,t*t*.16,0))*Ls)*K;
  }else{
  vec3 w0=normalize(cross(ax,vec3(0,1,0))+1e-4),w1=cross(w0,ax);f=pow((m+.5)/56.,.6);hm=fract(m*.618+ri*7.31);
  float ph=m*2.39996+ri*20.;vec3 rd=w0*cos(ph)+w1*sin(ph);nd=normalize(ax*(.62+.35*f)+rd*(.78-.25*f)+vec3(0,.10,0)+(fract(vec3(hm*3.1,hm*7.7,hm*13.3))-.5)*.25);
  float nl=uLf.y*1.65*(1.-.45*f*f)*(.8+.4*hm)*smoothstep(0.,.08,f+.04);
  vec3 b=aP.xyz+d*fr*uSp.y*K+(ax*f*Ls-vec3(0,1,0)*f*f*Ls*.16)*K;c=b+(nd*t-vec3(0,1,0)*t*t*.08)*nl*K;
  }
#endif
  vec3 q=aP.xyz-vec3(0,uH*g*.6,0),no=normalize(q+vec3(0,.12*uH*g,0));
  vec3 l=shootPose(c,aP.xyz,record.y,rn,spin);
  float cs=cos(uTr.w),sn=sin(uTr.w);vP=vec3(cs*l.x+sn*l.z,l.y,-sn*l.x+cs*l.z)+uTr.xyz;nd=turned(nd,spin);vec3 wa=normalize(vec3(cs*nd.x+sn*nd.z,nd.y,-sn*nd.x+cs*nd.z)),wn=vec3(cs*no.x+sn*no.z,no.y,-sn*no.x+cs*no.z);
  vec3 tc=uCam-vP;float ds=length(tc);tc/=ds;vec3 w=normalize(cross(wa,tc)+1e-5);
#ifdef SPRAY
  // Fit projected union area to the original spiral over distance and viewing angle.
  // The end-on term keeps a round tuft even when the shoot points straight at the eye.
  float r=ds*.00026*uKn*smoothstep(.01,.7,s),W=uLf.y*K*uTg.y;
  float e=min(length(cross(wa,tc)),1.),cap=1.-e;
  float extra=e*(1.2*W+.82*r)+cap*cap*sqrt(cap)*(2.*W+1.76*r);
  // The filtered needle mask covers about three quarters of the tapered ribbon.
  float width=1.33*(.89*W+max(1.04-1.72*r,.35)*r);
  vP+=cross(tc,w)*(t-.34)*extra+w*aL.y*width*(.33+1.36*t*(1.-t))*(.9+.2*hm);
#else
  float R=.00125*uTg.y,rmin=ds*.00026;
  float r=max(R*(1.-.5*t),rmin)*uKn*nk;
  if(stem)r=(parent?.00235:.00165)*uTg.y*(1.-.65*t)*(1.-smoothstep(4.,7.,ds));
  else if(t>.6&&t<.7){
   // Match the integrated strip area of the old two quads. A single
   // triangular point replaces the flat end without thinning the tuft.
   r=max(.75*R,rmin)+.5*max(.5*R,rmin)-.14*max(R,rmin);
  }
  // Subpixel widening rises with thinning. A pointed strip overlaps its
  // neighbours less once the spiral is sparse, so lower the width gradually.
  if(abs(aL.y)>1.5)r*=1.-.19*smoothstep(2.5,6.,uKn);
  vP+=w*aL.y*r;
#endif
  vec3 tq=normalize(tc-wa*dot(tc,wa)+1e-5);vN=normalize(w*sign(aL.y)*.9+tq*.45+wn*.35);
  // Keep side-normal interpolation proportional to the shrinking width.
  // The fragment shader renormalizes the vector. A full-strength tip
  // normal would flatten the cross section and remove the upper snow line.
  if(t>1.)vN*=.005;
  float rf=length(q/vec3(.34,.4,.34))/(uH*g);vU=vec2(min(t,1.),sign(aL.y));vC=vec4(hm,smoothstep(.15,1.05,rf)*.62+.38,rn,stem?1.:0.);vTy=10.;gl_Position=uVP*vec4(vP,1);return;}
#endif
#endif
#ifndef NDL
 float i=aL.z,ri=fract(rn*91.7+i*.618);
 float keep=uLf.z*1.15,fl=step(ri,uBl.x),bud=ri*1.1-.03;
 float aut=smoothstep(.2,.5,uLf.w),rank=bud,group=ri;
 // Neighbouring shoots release in short fans. A minority let go singly.
 // Use tree-local, undeformed positions so sway, camera distance and mesh
 // detail never reassign a leaf. The wrapped rank stays uniformly distributed.
 if(aut>0.&&keep<uBl.y&&bud<uBl.y){
  ivec3 cell=ivec3(floor(aP.xyz*1.25+uTg.z*vec3(17.,31.,57.)));
  group=h3(cell);
  float single=step(.81,fract(ri*43.7+rn*19.3));
  group=mix(group,fract(group*7.61+ri*5.43),single);
  rank=uBl.y*max(.0001,fract(group+.009*(rn-.5)+.005*(ri-.5)));
 }
 float att=step(rank,keep),lg=step(.001,uFal.y)*aut*(1.-fl)*(1.-step(uBl.y,bud));
 // Shrink a stable subset of detached leaves at the edge of the flight
 // radius. Their attached shape and their date of release are unchanged.
 if(att<.5&&uFal.y<1.&&lg>.5){
  float weight=smoothstep(0.,.18,1.18*uFal.y-fract(ri*47.7+rn*21.3));
  if(weight<=.001)lg=0.;else s*=weight;
 }
 // Only leaves the tree actually grew can detach. Preserve the spring bud
 // and blossom sequence independently of how groups leave in autumn.
 s*=max(mix(smoothstep(ri*1.1-.1,ri*1.1+.04,keep),max(att,lg),aut),fl);
#ifndef CAST_LEAF
 s*=clusterFade(ci);
#endif
 s*=mix(1.,smoothstep(.10,.38,aP.y/max(uH*g,.05)+.25*ri),1.-smoothstep(.3,.65,g)); // a young tree's lower stem is bare
 if(s<.01){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vU=vec2(0);vC=vec4(0);vTy=0.;vLy=0.;return;}
 vec3 d=normalize(aD.xyz);vec3 x=normalize(cross(d,abs(d.y)<.9?vec3(0,1,0):vec3(1,0,0))),z=cross(d,x);
 float ty=uSp.w;vec3 ctr=vec3(0,uH*g*.6,0);vec3 q=aP.xyz-ctr;vec3 no=normalize(q+vec3(0,.12*uH*g,0));
 float az=i*2.39996+rn*40.;vec3 sd=x*cos(az)+z*sin(az);float u=aL.x,v=aL.y;vec3 c;vec3 n;vec3 cb=aP.xyz;
 vec3 axis0=vec3(1,0,0),width0=vec3(0,0,1),blade=vec3(0);
 float K=uSp.z*s*uKS,detached=0.;
#ifdef OUTLINE
 const bool outline=true;
#else
#ifdef CAST_LEAF
 // The shadow renderer always uses the three-card template with kc=1.
 const bool outline=false;
#else
 bool outline=fract(rn*73.27+i*.618)<uTg.w;
#endif
 if(ty>3.5){float j=floor(i*.5),cr=mod(i,2.);vec3 hs=normalize(cross(d,vec3(0,1,0))+1e-4);float side=mod(j,2.)<.5?1.:-1.;float q2=fract(ri*5.3);float fr=j<.5?.35:.02+.23*j;vec3 ax=j<.5?d:normalize(d*(.62+.25*q2)+hs*side*(.62+.2*q2)+vec3(0,.10-.22*q2,0));vec3 w0=normalize(cross(ax,vec3(0,1,0))+1e-4),w1=cross(w0,ax);float rt=(q2-.5)*.7+cr*1.45;vec3 w=w0*cos(rt)+w1*sin(rt);float Ls=uLf.x*(j<.5?1.1:.72+.4*q2);cb=aP.xyz+d*fr*uSp.y*K;c=aP.xyz+d*fr*uSp.y*K+(ax*u*Ls+w*v*uLf.y-vec3(0,1,0)*u*u*Ls*.16)*K;n=normalize(cross(ax,w));if(dot(n,no)<0.)n=-n;n=normalize(n*.45+no*.75+vec3(0,.15,0));}
 else
#endif
 {vec3 ax=normalize(d*(.35+.5*i/uSp.x)+sd*.9-vec3(0,uDrp+.12*sin(ri*9.),0));vec3 up=normalize(vec3(0,.8,0)+no*.7+(fract(vec3(ri*7.1,ri*13.7,ri*31.3))-.5)*1.5);vec3 w=normalize(cross(ax,up));n=normalize(cross(w,ax));
  float L=uLf.x*(.75+.5*fract(ri*5.3)),W=uLf.y*L;if(fl>.5){L*=.5;W=L*.5;}
  if(outline){
   // Turn the same four corners into two pointed ends and two shoulders.
   // Shoulder positions follow each species' outline. Width matches the
   // alpha-tested area of the source mip chain at 6–12 pixels.
   bool shoulder=(u>.5)!=(v>0.);
   if(shoulder){
    u=fl>.5?.5:ty<.5?.58:ty<1.5?.33:ty<2.5?.36:.46;
    W*=fl>.5?1.22:ty<.5?1.18:ty<1.5?1.25:ty<2.5?1.48:1.43;
   }else v=0.;
  }
  // Rotate the blade about its petiole. Translating just the tip used
  // to stretch the blade while leaving its lighting normal stationary.
  // Pick the lit side ONCE from the rest frame. Choosing it after
  // flutter would flip the normal every time a blade crossed the radial.
  float faceSign=dot(n,no)<0.?-1.:1.;
  vec3 flutter=min(uWind,1.)*(w*(.047*sin(uT*(4.3+1.4*ri)+ri*40.))
                    +ax*(.033*cos(uT*(5.1+2.3*ri)+ri*70.)));
  ax=turned(ax,flutter);w=turned(w,flutter);n=turned(n,flutter);
  axis0=ax;width0=w;
  blade=vec3((u+.12)*L,v*W,abs(v)*.22*W-u*u*.16*L)*K*uTg.y;
  cb=aP.xyz+d*(i+.6)/uSp.x*uSp.y*K; c=aP.xyz+d*(i+.6)/uSp.x*uSp.y*K+(ax*(u+.12)*L+w*v*W+n*(abs(v)*.22*W-u*u*.16*L))*K;n=normalize(n+w*v*.35)*faceSign;}
 vec3 l=shootPose(c,aP.xyz,record.y,rn,spin);
 float cs=cos(uTr.w),sn=sin(uTr.w);vP=vec3(cs*l.x+sn*l.z,l.y,-sn*l.x+cs*l.z)+uTr.xyz;
 n=turned(normalize(n*.62+no*.6),spin);vN=vec3(cs*n.x+sn*n.z,n.y,-sn*n.x+cs*n.z);
 vLy=outline?-1.:0.;
#ifndef OUTLINE
 if(lg>.5&&att<.5){
  float fraction=clamp(rank/max(uBl.y,1e-6),0.,1.);
  float date=uFal.x+.11*(.5-sin(asin(2.*fraction-1.)/3.));
  date=releaseDate(releaseDate(date,uGales.xy),uGales.zw);
  float tau=max(0.,(uSeason-date)*uFal.w);
  float q1=fract(ri*13.7+rn*4.1),q2=fract(ri*29.3);
  float punch=fract(group*29.81+.23),curl=fract(group*11.37)-.5;
  bool tum=q2<.24;
  float vs=(.72+.34*q1+.23*punch)*(tum?1.32:1.);
  float om=2.2+1.8*q2,ph=ri*50.;
  vec2 sdr=vec2(cos(ri*80.),sin(ri*80.));
  vec2 wind=normalize(vec2(.86,-.51)+vec2(.51,.86)*curl*.88);
  vec2 lateral=vec2(-wind.y,wind.x);
  // A shared initial impulse lifts the group and carries it downwind.
  // Drag damps the impulse and individual flutter then separates the leaves.
  float rise=.49+1.01*punch+.14*q1;
  float burst=1.10+2.08*punch;
  float glide=.12+.22*q1;
  vec3 lb=alW(cb*uTg.y,uTr),lw=shootPose(cb,aP.xyz,record.y,rn,spin);vec3 Pn=vec3(cs*lb.x+sn*lb.z,lb.y,-sn*lb.x+cs*lb.z)+uTr.xyz,Ps=vec3(cs*lw.x+sn*lw.z,lw.y,-sn*lw.x+cs*lw.z)+uTr.xyz;
  float fall0=max(Pn.y+rise-max(hmap(Pn.xz).r,WY),0.)/vs;
  vec2 landing=Pn.xz+wind*(burst*(1.-exp(-1.27*fall0))+glide*fall0);
  float yg=max(hmap(landing).r,WY);
  float Tf=max(Pn.y+rise-yg,.03)/vs,tt=min(tau,Tf),on=smoothstep(0.,.6,tt);
  bool lnd=tau>=Tf;
#ifdef CAST_LEAF
  if(lnd){gl_Position=vec4(2,2,2,1);vU=vec2(0);vTy=0.;return;}
#endif
  float wake=1.-exp(-1.27*tt),airborne=smoothstep(0.,.86,Tf-tt);
  vec3 C=mix(Ps,Pn,smoothstep(0.,.81,tt));
  C.xz+=wind*(burst*wake+glide*tt);
  C.xz+=lateral*(curl*1.25*sin(tt*2.08)+(.47-q1)*wake)*on;
  C.xz+=sdr*(tum?.18:.47)*sin(om*tt+ph)*on;
  C.y+=rise*(1.-exp(-2.9*tt))-vs*tt;
  // The current wind can bend the airborne path, but a later weather
  // change must not relocate a leaf lying in the grass.
  C.xz+=airborne*wake*(uWd*uWind*(.46+.31*punch)+lateral*.14*sin(uT*.95+group*36.));
  C.y+=airborne*on*(.11*cos(2.*om*tt+ph)+.24*uWind*sin(tt*2.48+group*26.));
  float gy=max(hmap(C.xz).r,WY-.009)+.012;
  C.y=mix(gy+vs*(Tf-tt),max(C.y,gy),smoothstep(0.,.65,Tf-tt));
  // One rigid frame for the curled blade. Using each corner's lighting
  // normal as a rotation axis used to fold the leaf through itself.
  float swing=om*tt+ph,free=smoothstep(0.,.53,tt);
  detached=free;
  float turn=free*((q1-.5)*1.65*tt+.58*sin(swing*.68));
  float pitch=tum?mix(2.*PI*floor(.5+(1.4*om*Tf+.45)/(2.*PI)),1.4*om*tt+.45,airborne):airborne*.82*cos(swing);
  float bank=airborne*.51*sin(swing*1.13);
  axis0=turned(axis0,spin);width0=turned(width0,spin);
  vec2 bearing=normalize(axis0.xz+vec2(1.e-6,0.));
  if(free<1.){
   vec3 y0=vec3(bearing.y,0,-bearing.x);
   pitch=mix(asin(clamp(axis0.y,-1.,1.)),pitch,free);
   bank=mix(atan(dot(width0,cross(axis0,y0)),dot(width0,y0)),bank,free);
  }
  // Preserve the random azimuth, then ease onto the surface at contact.
  float heading=turn-uTr.w;
  vec2 dir=mat2(cos(heading),sin(heading),-sin(heading),cos(heading))*bearing;
  vec3 X=vec3(dir.x*cos(pitch),sin(pitch),dir.y*cos(pitch));
  vec3 left=vec3(dir.y,0,-dir.x);
  vec3 Y=left*cos(bank)+cross(X,left)*sin(bank);
  vec3 Z=cross(X,Y);
  vP=C+mat3(X,Y,Z)*blade;
  vN=normalize(mix(vN,normalize(Z+Y*v*.23+X*u*.2),free)+1.e-6);
  if(lnd){vec4 F=fld(C.xz);vLy=1.-smoothstep(.1,.9,F.a);
   bool gone=F.r>.02||fract(ri*7.77)>uFal.z||F.b<.2+ri*.9;
#ifdef SHADOW
#ifndef PRE
   gone=true;/* lying leaves cast no shadow worth the cost; the depth prepass (SHADOW + PRE) must keep them */
#endif
#endif
   if(gone){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vU=vec2(0);vC=vec4(0);vTy=0.;vLy=0.;return;}}}
#endif
#ifdef CAST_LEAF
 vU=vec2(u,v);vTy=fl>.5?5.:ty;
#else
 float rf=length(q/vec3(.34,.4,.34))/(uH*g);vU=vec2(u,v);vC=vec4(ri,mix(smoothstep(.15,1.05,rf)*.62+.38,.94,detached),rn,fl);vTy=ty;
#endif
 gl_Position=uVP*vec4(vP,1);
#endif
#endif
}
