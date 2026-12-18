layout(location=0)in vec4 aG;layout(location=1)in float aI;uniform float uLst; // aI: slot id from the candidate list (uLst on)
layout(location=2)in vec4 aArc; // local rachis integral, pinna length and half-width factors
uniform ivec2 uCh;uniform vec4 uN,uPl; // uN: count, _, mesh (0 cards, 1 fern geometry, 2 cards without ferns)
out vec3 vP,vN;out vec4 vC;flat out vec2 vK; // uPl: fern up, bronze, broadleaf up, _
uniform float uDbg;
void main(){if(uDbg>.5){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vC=vec4(0);vK=vec2(0);return;}int iid=uLst>.5?int(aI+.5):gl_InstanceID;uint s=hs(uint(iid)+4111u+hs(uint(uCh.x+4096)+hs(uint(uCh.y+4096))));vec2 x=(vec2(uCh)+vec2(RN,RN))*4.;float r3=RN,r4=RN,r5=RN,r6=RN;
 if(uPap>.5&&fract(r3*17.3)>.3){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vC=vec4(0);vK=vec2(0);return;}/* cut paper: a few ferns, each distinct */
 vec4 m=textureLod(uM,x/160.+.5,0.),g2=textureLod(uG2,x/160.+.5,0.);vec4 hh=hmap(x);float can=textureLod(uCan,x/160.+.5,0.).r;
 float shade=clamp(can*1.2+g2.a*0.,0.,1.);float pf=clamp(shade*1.1+smoothstep(.6,.95,g2.r)*.34-.12,0.,1.)*(1.-m.a)*step(WY+.05,hh.r);float pb=smoothstep(.35,.8,g2.r*.7+g2.b*.5)*.5*m.x;
 float ty=-1.;if(r3<pf*.85)ty=0.;else if(r3>1.-pb*.5)ty=r4<.6?1.:2.;float up=ty<.5?uPl.x:uPl.z;float fr=aG.x;
 if(ty<-.5||up<.04||max(abs(x.x),abs(x.y))>79.){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vC=vec4(0);vK=vec2(0);return;}
 float md=uN.z;bool geo=md>.5&&md<1.5;float n=ty<.5?9.:7.;if(fr>=n||(md>1.5&&md<2.5&&ty<.5)||((geo||md>2.5)&&ty>.5)){gl_Position=vec4(2,2,2,1);return;}float a=r5*6.283+fr*2.39996+sin(fr*9.+r6*30.)*.3;float S=(ty<.5?.42+.50*r6:ty<1.5?.18+.22*r6:.30+.35*r6)*(.35+.65*up);S*=clamp((uN.x-float(iid))/(uN.x*.25),0.,1.);
 float t=aG.z,w=aG.y;vec2 d=vec2(cos(a),sin(a));vec3 sd=vec3(-d.y,0,d.x);float el=ty<.5?mix(1.5,1.02,fract(fr*.37)):ty<1.5?.55+.4*fract(fr*.61):1.15;el*=mix(.35,1.,up);el+=.1*(1.-t);
 float cv=ty<.5?1.5:1.1;float an=el-cv*t*t*.75;vec2 q=vec2(0);
 if(geo){
   vec2 rot=vec2(cos(el),sin(el));
   q=rot*aArc.x+vec2(-rot.y,rot.x)*aArc.y;
 }else{float st=t/5.;for(int i=0;i<5;i++){float tt=st*(float(i)+.5);float e=el-cv*tt*tt*.95;q+=vec2(cos(e),sin(e))*st;}}
 float gu=textureLod(uTx,vec3(x*.02-uWd*uT*.035,5.),2.).a;vec3 p=vec3(x.x,hh.r-.01,x.y)+vec3(d.x*q.x,q.y,d.y*q.x)*S+sd*w*S*(ty<.5?.17:ty<1.5?.20:.13)*(ty<.5?1.:1.);p.y-=abs(w)*S*.03*(ty<.5?1.:-1.2);p.xz+=uWd*uWind*(.2+smoothstep(.35,.7,gu))*(.8+.3*sin(uT*2.6+r3*30.+fr))*S*.16*t;
 vec3 tn=vec3(d.x*cos(an),sin(an),d.y*cos(an));vN=normalize(cross(sd,tn)+vec3(0,.35,0));if(vN.y<0.)vN=-vN;float ao=(1.-.5*can)*(.35+.65*t);vC=vec4(t,w,r4,ao);vK=vec2(ty,uPl.y);
 if(geo){ // real rachis and pinnae: the frond's own plane is spanned by its tangent T and the side axis sd
  vec3 B=vec3(x.x,hh.r-.01,x.y)+vec3(d.x*q.x,q.y,d.y*q.x)*S;float e=el-cv*t*t*.95;vec3 T=vec3(d.x*cos(e),sin(e),d.y*cos(e)),N=normalize(cross(sd,T));if(N.y<0.)N=-N;float wt=t;
  if(aG.w==0.){p=B+sd*w*S*.008;vN=normalize(N+sd*w*.6);vC=vec4(-1.,w,r4,ao);}
  else{float u=abs(aG.w)-1.,sg=sign(aG.w);float pr=aArc.z,Lp=pr*S*.19;
   vec3 dir=normalize(sd*sg+T*.42+N*.12);vec3 X=normalize(cross(N,dir));float hw=Lp*aArc.w;
   p=B+dir*u*Lp+N*(.05*u-.2*u*u)*Lp+X*w*hw;vN=normalize(N+X*w*.3*sg-dir*u*.25);vC=vec4(u,w,r4,ao*(.85+.15*u));wt=t+u*pr*.12;}
  p.xz+=uWd*uWind*(.2+smoothstep(.35,.7,gu))*(.8+.3*sin(uT*2.6+r3*30.+fr))*S*.16*wt;vK=vec2(3.,uPl.y);}
 vP=p;/* snow buries plants (the raised snow surface hides them); it never lifts them */gl_Position=uVP*vec4(p,1);}
