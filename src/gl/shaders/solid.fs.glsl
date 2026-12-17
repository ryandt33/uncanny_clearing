in vec3 vP,vN;in vec2 vUv;flat in float vM;in float vK;layout(location=0)out vec4 o;uniform vec3 uLc;uniform sampler2D uPd;
#ifndef SHADOW
vec4 txn(vec2 u,float L,float k){float f=fract(k),i=floor(k);vec2 a=sin(vec2(3.,7.)*i)*3.,b=sin(vec2(3.,7.)*(i+1.))*3.,dx=dFdx(u)*.7,dy=dFdy(u)*.7;return mix(textureGrad(uNm,vec3(u+a,L),dx,dy),textureGrad(uNm,vec3(u+b,L),dx,dy),smoothstep(.3,.7,f));}
// breaks up texture repetition: two shifted copies chosen by a slow noise
float tk(vec2 u){return texture(uTx,vec3(u*.037,5.)).a*9.;}
vec4 txg(vec2 u,float L,float k){float f=fract(k),i=floor(k);vec2 a=sin(vec2(3.,7.)*i)*3.,b=sin(vec2(3.,7.)*(i+1.))*3.,dx=dFdx(u)*.6,dy=dFdy(u)*.6;vec4 A=textureGrad(uTx,vec3(u+a,L),dx,dy),B=textureGrad(uTx,vec3(u+b,L),dx,dy);return mix(A,B,smoothstep(.25,.75,f-.25*(A.a-B.a)));}
#endif
void main(){
#ifdef CLIP
if(vP.y<uClip)discard;
#endif

#ifndef SHADOW
 vec3 n=normalize(vN),alb;float ro=0.,ao=1.,snK=1.,bk=0.,cr=1.;float dc=length(vP-uCam);vec3 v=(uCam-vP)/dc;vec4 can=textureLod(uCan,vP.xz/160.+.5,0.);
 float gw=0.;
 float sD=0.,snG=0.,pud=0.,rgh=.9,cavi=1.,pS=1.;
 if(vM<.5){float inb=step(max(abs(vP.x),abs(vP.z)),79.);vec4 H=hmap(vP.xz),FL=inb>.5?fld(vP.xz):vec4(0);float far=.45;/* fixed: the ground reads the same near and far */float curv=1.;
  if(inb>.5){const float e=.17;vec4 hx=hmap(vP.xz+vec2(e,0)),hz=hmap(vP.xz+vec2(0,e)),lx=hmap(vP.xz-vec2(e,0)),lz=hmap(vP.xz-vec2(0,e));/* snow on the ice: its surface starts from the ice level, so the bed's slope under it does not show */if(FL.r>.03){float iy=WY;hx.r=max(hx.r,iy);hz.r=max(hz.r,iy);lx.r=max(lx.r,iy);lz.r=max(lz.r,iy);H.r=max(H.r,iy);}/* the snow's own surface from the ledger (gl/field.js) */float shx=fld(vP.xz+vec2(e,0)).r,shz=fld(vP.xz+vec2(0,e)).r,slx=fld(vP.xz-vec2(e,0)).r,slz=fld(vP.xz-vec2(0,e)).r;n=normalize(vec3((lx.r-hx.r)+(slx-shx),2.*e,(lz.r-hz.r)+(slz-shz)));vec4 wx=hmap(vP.xz+vec2(.75,0)),vx=hmap(vP.xz-vec2(.75,0)),wz=hmap(vP.xz+vec2(0,.75)),vz=hmap(vP.xz-vec2(0,.75));float cv=(hx.r+lx.r+hz.r+lz.r)*.25-H.r,cw=(wx.r+vx.r+wz.r+vz.r+fld(vP.xz+vec2(.75,0)).r+fld(vP.xz-vec2(.75,0)).r+fld(vP.xz+vec2(0,.75)).r+fld(vP.xz-vec2(0,.75)).r)*.25-H.r-FL.r;curv=clamp(1.-cv*9.-cw*2.6,.5,1.18);sD=FL.r;}
  vec4 m=textureLod(uM,vP.xz/160.+.5,0.),g2=textureLod(uG2,vP.xz/160.+.5,0.);if(inb<.5){m=vec4(.12,.0,0,.3);g2=vec4(.6,.3,.6,.5);}float fo=smoothstep(33.,40.,length(vP.xz));
  float k4=tk(vP.xz*.55),k7=tk(vP.xz*.95);vec4 a=txg(vP.xz*.55,4.,k4),b=txg(vP.xz*.085+.3,5.,tk(vP.xz*.085+.3)),b2=texture(uTx,vec3(vP.zx*.013,5.));float bare=m.a,lush=g2.r,dry=g2.g,sh=m.x,tl=m.y;
  vec3 soil=a.rgb*mix(vec3(1.,.95,.85),vec3(1.35,1.2,.98),dry*(1.-uWet));soil*=mix(1.,.62,lush);
  vec3 ga=mix(uGr,uGr*vec3(.66,.88,.62),lush*.8),gb=mix(uGr2,uGr2*vec3(1.22,1.08,.95),dry);vec3 th=mix(ga*.5,gb*.55,b.a)*(.45+.9*a.a);
  float moss=smoothstep(.45,.8,g2.b*.7+a.a*.35+lush*.2)*(1.-bare*.7);th=mix(th,vec3(.062,.092,.022)*(.6+.9*a.a),moss*.55);
  alb=mix(soil,th,clamp(sh+moss*.3,0.,1.));
  vec3 gf=mix(ga,gb,clamp(tl*.45+dry*.45+(b.a-.5)*.9+(b2.a-.5)*.7-lush*.25+.08,0.,1.))*(.66+.5*b.a);vec4 st=txg(vP.xz*.95,7.,k7),st2=txg(vP.xz*.31+.4,7.,tk(vP.xz*.31+.4));float bl=mix(st2.a,st.a,.6);vec3 tf1=mix(ga*.95,gb*1.05,clamp(tl*.35+dry*.35+(st.r-.5)*.9+(b.a-.5)*.5-lush*.2+.12,0.,1.));alb=mix(alb,tf1*(.30+1.15*bl),clamp(sh*1.1,0.,1.)*mix(.75,1.,far));
  if(fo>0.)alb=mix(alb,mix(vec3(.075,.052,.032),vec3(.045,.062,.018),smoothstep(.4,.7,b.a))*(.5+.9*a.a),fo);
  alb=mix(alb,soil*(.75+.5*g2.a),bare*(1.-.35*far));
  float y=H.r-WY;float wt=smoothstep(.15,.0,y)*inb;alb=mix(alb,vec3(.15,.12,.085)*(.5+.8*a.a),wt);
  float pk=max(textureLod(uPd,vP.xz/160.+.5,0.).r*smoothstep(30.,55.,dc)*smoothstep(.2,.5,b.a+.15*smoothstep(0.,-.4,y)),/* shore stones: real pebbles (pebble.fs) near, this texture only far, over the same cover map */bare*smoothstep(.52,.72,g2.a)*.75)*inb;vec3 pbN=vec3(0);if(pk>.01){vec4 g=txg(vP.xz*.62,6.,tk(vP.xz*.62));vec2 q=vec2(.003,0);float g0=texture(uTx,vec3(vP.xz*.62,6.)).a;pbN=vec3(texture(uTx,vec3((vP.xz+q.xy)*.62,6.)).a-g0,0,texture(uTx,vec3((vP.xz+q.yx)*.62,6.)).a-g0)*5.;alb=mix(alb,g.rgb*mix(1.,.55,smoothstep(.07,.0,y)),pk);}
  if(y<0.)alb=mix(alb,vec3(.10,.105,.055),.35*smoothstep(0.,-.8,y)+.15);
  /* leaf litter from the ledger: how much lies (layers) and how fresh; bright fallen leaves brown, then darken and rot */float lt=(1.-exp(-1.7*FL.b))*smoothstep(.30,.62,a.a*.55+b.a*.6+.35*min(FL.b,1.)-.1);vec3 lc=mix(vec3(.07,.05,.032),mix(vec3(.15,.095,.05),uLc,smoothstep(.45,.9,FL.a)),smoothstep(.08,.4,FL.a));alb=mix(alb,lc*(.5+.9*a.a),lt*.88*step(0.,y));
  vec2 e=vec2(.012,0);n=normalize(n);
  // snow lies only as deep as the drift map says, so crests, banks and grass break through
  float rough=.010+.030*a.a*(1.-.5*uSnow)+.022*g2.a*(1.-uSnow)+.02*sh*(1.-far)*(1.-uSnow);snG=y<.0&&sD<.03?0.:max(smoothstep(.0,.012+rough*.35,sD-(b.a-.5)*min(sD,.02)-(a.a-.5)*min(sD,.012)),smoothstep(.018,.03,sD));/* wherever the surface has started to rise (snowLift, past 3 cm) it is wholly snow *//* white from the first millimetres, patchy over the relief until ~3 cm fill it (snowLift) */if(inb<.5)snG=smoothstep(.03,.38,uSnow-(b.a-.5)*.5)*smoothstep(.0,.12,uSnow);
  alb=mix(alb,vec3(.62,.66,.72),(1.-snG)*smoothstep(.0,.01,sD)*smoothstep(.35,.75,a.a*.6+b.a*.5)*.55*step(0.,y));
  float poke=sh*(1.-smoothstep(.01,.03,sD))*far;snG*=1.-.42*poke*(.4+.9*b.a);
  vec4 N4=txn(vP.xz*.55,4.,k4),N7=txn(vP.xz*.95,7.,k7);vec2 gn=mix(N4.xy,N7.xy,clamp(sh*.8,0.,1.))*2.-1.;cavi=mix(N4.a,N7.a,sh*.7);rgh=.95;
  if(pk>0.){vec4 N6=txn(vP.xz*.62,6.,tk(vP.xz*.62));gn=mix(gn,(N6.xy*2.-1.)*1.5,pk);cavi=mix(cavi,N6.a,pk);rgh=mix(.95,N6.b,pk);}/* pebbles only where there are any */vec3 dn=-vec3(gn.x,0,gn.y)*1.6;if(snG>0.){float ax=texture(uTx,vec3(vP.xz*.55,4.)).a,hx=texture(uTx,vec3((vP.xz+e.xy)*.55,4.)).a-ax,hz=texture(uTx,vec3((vP.xz+e.yx)*.55,4.)).a-ax;vec2 w=vec2(dot(vP.xz,vec2(.86,-.51)),dot(vP.xz,vec2(.51,.86)));float q=b.a*3.+w.y*.6;float nr=1.;float rp=cos(w.x*13.+sin(w.y*2.1+q)*1.6+q*4.)*smoothstep(.35,.65,b.a)*.05*nr;dn=mix(dn,vec3(.86,0,-.51)*rp+vec3(hx,0,hz)*.22*nr,snG);}
  n=normalize(n-dn*(1.-.8*wt));/* wet mud at the water's edge is smooth: its relief is filled and glazed */ao*=curv*mix(1.,clamp(.30+cavi,0.,1.),(1.-snG)*(1.-.5*far));rgh=mix(rgh,.45,wt);rgh=mix(rgh,.82,snG);ro=wt*.5;gw=far*(1.-snG);
  {float pd=smoothstep(.45,.95,uWet)*smoothstep(.50,.74,lush*.75+g2.a*.30-sh*.0+(1.-curv)*1.2)*(1.-snG)*step(.02,y);pud=smoothstep(.35,.7,pd);n=normalize(mix(n,vec3(0,1,0),pud));alb*=1.-.6*pud;}
  if(uFrost>.01){float fz=uFrost*smoothstep(.2,.7,a.a*.5+st.a*.7)*(1.-.7*can.r);alb=mix(alb,vec3(.66,.72,.80),fz*.6);}
 }else if(vM<1.5){vec3 bw=pow(abs(n),vec3(5.));bw/=bw.x+bw.y+bw.z;vec3 p=vP*.62;vec4 A=texture(uTx,vec3(p.zy,8.))*bw.x+texture(uTx,vec3(p.xz,8.))*bw.y+texture(uTx,vec3(p.xy,8.))*bw.z;vec4 nx=texture(uNm,vec3(p.zy,8.)),ny=texture(uNm,vec3(p.xz,8.)),nz=texture(uNm,vec3(p.xy,8.));vec3 N=n;vec2 tx=(nx.xy*2.-1.),ty=(ny.xy*2.-1.),tz=(nz.xy*2.-1.);n=normalize(N+vec3(0,tx.y,tx.x)*bw.x+vec3(ty.x,0,ty.y)*bw.y+vec3(tz.xy,0)*bw.z);float cv=dot(vec3(nx.a,ny.a,nz.a),bw);rgh=dot(vec3(nx.b,ny.b,nz.b),bw);alb=A.rgb;cavi=cv;
  float mk=texture(uTx,vec3(vP.xz*.33+vP.y*.2,5.)).a;float ms=smoothstep(0.,.20,(mk-.70)+.30*(N.y-.45)-.42*(A.a-.45)+.12*uWet);vec4 mt=texture(uTx,vec3(vP.xz*1.25,9.)),mn=texture(uNm,vec3(vP.xz*1.25,9.));mt.rgb=mix(vec3(lum(mt.rgb)),mt.rgb,.6)*vec3(.82,.8,.55);alb=mix(alb,mt.rgb,ms);/* rock moss: tops and damp hollows only, olive, desaturated */vec2 q=(mn.xy*2.-1.)*1.5;n=normalize(mix(n,normalize(N+vec3(q.x,0,q.y)),ms*.85));cavi=mix(cavi,mn.a*1.1,ms);rgh=mix(rgh,.97,ms);alb*=1.-.5*smoothstep(WY+.07,WY+.01,vP.y);ao=clamp(.35+cavi,0.,1.);
  if(vK>6.5){vec4 E=texture(uTx,vec3(vP.xz*1.7+vP.y*.9,5.));float fb=smoothstep(.55,.75,texture(uTx,vec3(vec2(dot(vP.xz,vec2(.7,.7))*9.,vP.y*2.),5.)).a);alb=mix(vec3(.05,.038,.028)*(.65+.7*E.a),vec3(.13,.09,.058)*(.8+.4*E.a),fb*.6);alb=mix(alb,mt.rgb,ms*.6);rgh=.97;n=normalize(mix(N,n,.3));ao=clamp(.25+cavi*.8,0.,1.);} // root plate: earth and torn fine roots
 }else if(vM<2.5){alb=mix(uGr*1.0,uGr2,clamp(fract(vK*7.3),0.,1.));n=normalize(vec3(n.x,.6,n.z));ao=clamp(.3+(vP.y-WY),0.,1.);snK=.35;
 }else if(vM<3.5){float an=vUv.y*6.2831853,rd=vUv.x;float ve=smoothstep(.16,.02,abs(fract(vUv.y*13.)-.5)*rd*2.2)*step(.06,rd);float rt=texture(uTx,vec3(vP.xz*1.4,5.)).a;alb=mix(vec3(.026,.058,.016),vec3(.048,.088,.024),fract(vK*17.))*(.85+.3*rt)*(1.+.3*ve);/* Nymphaea pad: dark green, waxy (docs/design/materials/water) */alb=mix(alb,vec3(.16,.10,.035),smoothstep(.86,1.,rd+.25*(rt-.5))*.6);n=normalize(vec3((rt-.5)*.25,1,(texture(uTx,vec3(vP.xz*1.4,5.)).r-.2)*.3)+vec3(cos(an),0,sin(an))*(.10-.30*smoothstep(.7,1.,rd)));rgh=.2;ro=1.;
 }else{vec3 N=n;vec4 b=texture(uTx,vec3(vP.xz*.5+vP.y,5.));if(vM>4.5){float r=vUv.x,w=texture(uTx,vec3(vP.xz*.9,5.)).a;float g=r*23.+w*2.2+sin(vUv.y*12.566)*.5;float ring=.5+.5*cos(g*6.2831);float ck=smoothstep(.10,.0,abs(fract(vUv.y*7.+.15*w)-.5)*r*1.6)*smoothstep(.15,.5,r)*step(.45,fract(floor(vUv.y*7.+.15*w)*.37));alb=mix(vec3(.175,.115,.065),vec3(.36,.265,.165),ring*.7+.3*w)*(1.-.75*ck)*mix(.72,1.,smoothstep(.0,.25,r));alb=mix(alb,vec3(.06,.045,.032),smoothstep(.90,.97,r));alb=mix(alb,vec3(.20,.20,.17),.45*smoothstep(.45,.7,b.a));float ms=smoothstep(.72,.92,b.a+.35*r*r);alb=mix(alb,texture(uTx,vec3(vP.xz*1.6,9.)).rgb,ms*.75);
  if(vUv.x<.001&&vK>.45&&vK<.95){float z=vK*48.+w*3.;alb=mix(vec3(.085,.06,.04),vec3(.30,.24,.16),.5+.5*sin(z))*mix(.8,1.25,smoothstep(.82,.9,vK));ms=0.;}cavi=1.-.6*ck;ao=cavi;n=normalize(N+vec3(sin(g*6.2831)*.10,0,cos(g*5.)*.06)*(1.-ms));}
  else{ // bark of fallen timber: the same fractured oak bark as the standing trees, gritty, matte, dark in its fissures
   mat3 M=cotan(N,vP,vUv);vec2 q=vUv,dx=dFdx(vUv),dy=dFdy(vUv);float h0=textureGrad(uTx,vec3(q,0.),dx,dy).a;vec3 V=v*M;bk=1.;
   {q=pom(vUv,0.,V,.034,dx,dy,mix(40.,16.,clamp(V.z,0.,1.)),h0);pS=pomSh(q,0.,uL*M,h0,.034,dx,dy);}
   vec4 a=textureGrad(uTx,vec3(q,0.),dx,dy),m=textureGrad(uNm,vec3(q,0.),dx,dy);vec3 tn=vec3((m.xy*2.-1.)*1.5,0.);
   float gk=1.;vec4 gm=textureGrad(uNm,vec3(q*6.3,10.),dx*6.3,dy*6.3),gt=textureGrad(uTx,vec3(q*6.3,10.),dx*6.3,dy*6.3);tn.xy+=(gm.xy*2.-1.)*.7*gk;
   tn.z=sqrt(max(1.-dot(tn.xy,tn.xy),.06));n=normalize(M*tn);alb=a.rgb*mix(1.,.82+.36*gt.r,gk*.85);cavi=m.a*1.2;rgh=max(m.b,.9);
   cr=mix(1.,mix(.18,1.,smoothstep(.04,.62,h0))*mix(.75,1.,gm.a),1.);
   /* decay stage per log (docs/design/materials/deadwood): fresh bark greys a little; later it falls away in patches, baring wood that silvers
      (grain along the log, checks), and the oldest wood takes brown-rot patches */
   {float dk=clamp(texture(uTx,vec3(vP.xz*.025+.3,5.),2.).a*2.4-.5,0.,1.),bar=smoothstep(.3,1.,dk)*1.15,pn=texture(uTx,vec3(vUv*vec2(.45,.12)+vK*.13,5.)).a*.8+.2*texture(uTx,vec3(vUv*vec2(2.2,.6),5.)).a,bd=bar-pn,bw=smoothstep(0.,.03,bd);
    alb=mix(alb,vec3(lum(alb)),.2)*.9;
    float w1=texture(uTx,vec3(vUv.x*4.+sin(vUv.y*.7)*.3,vUv.y*.3,5.)).a,gr=texture(uTx,vec3(vUv.x*110.+w1*9.,vUv.y*1.6,5.)).a,g2=texture(uTx,vec3(vUv.x*38.+w1*5.,vUv.y*.7,5.)).a,ck=smoothstep(.66,.74,texture(uTx,vec3(vUv.x*26.+w1*4.,vUv.y*.5,5.)).a);
    gr=mix(gr,g2,.4);vec3 sw=mix(vec3(.075,.074,.072),vec3(.17,.165,.155),smoothstep(.3,.7,gr)*.75+w1*.25)*(1.-.8*ck);
    float rt=smoothstep(.58,.7,texture(uTx,vec3(vUv*vec2(.8,.22)+.5,5.)).a)*smoothstep(.55,1.,dk),cb=texture(uTx,vec3(vUv*vec2(9.,3.),5.)).a;
    sw=mix(sw,vec3(.085,.052,.03)*(.6+.8*cb),rt);
    alb=mix(alb,sw,bw)*(1.-.55*smoothstep(.0,.02,bd)*smoothstep(.07,.02,bd));
    n=normalize(mix(n,normalize(N+M*vec3((gr-.5)*.6+(cb-.5)*.6*rt-ck*.5,0.,0.)),bw*.85));cr=mix(cr,1.-.6*ck,bw);cavi=mix(cavi,(1.-.6*ck)*(1.-.4*rt*(1.-cb)),bw);rgh=mix(rgh,mix(.8,.97,rt),bw);}
   float ms=smoothstep(0.,.22,(b.a-.70)+.24*N.y-.30*(a.a-.5)+.1*uWet);vec4 mt=texture(uTx,vec3(vUv*2.2,9.)),mn=texture(uNm,vec3(vUv*2.2,9.));vec3 mc=mix(vec3(lum(mt.rgb)),mt.rgb,.6)*vec3(.82,.8,.55);alb=mix(alb,mc,ms); /* log moss: sparser, olive, desaturated */n=normalize(mix(n,normalize(M*vec3((mn.xy*2.-1.)*1.5,1.)),ms*.85));cavi=mix(cavi,mn.a*1.1,ms);cr=mix(cr,1.,ms);ao=clamp(.25+cavi,0.,1.)*cr;}}
 /* wet darkening by porosity (docs/design/materials/ground): soil and litter drink water (-45%), wood less, rock little, a lily pad not at all */
 float por=vM<.5?1.:vM<1.5?.35:vM<2.5?.9:vM<3.5?0.:.9;alb*=1.-.45*por*uWet;
 float bs=texture(uTx,vec3(vP.xz*.31+vP.y*.2,5.)).a;
 float sn=vM<.5?snG:vP.y<WY+.02?0.:smoothstep(.0,.04,fld(vP.xz).r)/* logs and rocks: capped where the ledger has snow around them */*smoothstep(.0,.3,n.y-mix(1.15,.42,pow(uSnow+1e-4,.6))+(bs-.5)*.5)*(vM>1.5&&vM<2.5?.35:vM>3.5?smoothstep(.55,.9,n.y):1.)*step(.01,uSnow);vec3 sc=mix(SNW*.89,SNW,smoothstep(.0,.25,sD+.1*bs));alb=mix(alb,sc,sn);ao=mix(ao,1.,sn);
 if(uSVon<.5)ao*=1.-.38*can.r; // the sky volume (ambP) covers this
 float nl=bk>.5?onD(n,v,uL,.55*(1.-.6*uWet))*mix(1.,cr,.6):max(dot(n,uL),0.);float sh=shadow(vP,vec3(0,1,0)*.5+n*.5,gl_FragCoord.xy)*cloudSh(vP.xz)*pS;if(gw>.0)nl=mix(nl,mix(nl,.55*max(uL.y+.25,0.),.35),gw);
 if(vM<.5&&vP.y<WY){float dp=WY-vP.y;vec2 q=vP.xz*.8;float c1=texture(uTx,vec3(q+uT*.011,5.)).a,c2=texture(uTx,vec3(q.yx*1.13-uT*.013,5.)).a;float k=pow(clamp(1.-abs(c1-c2)*7.,0.,1.),3.);sh*=.9+.5*k*smoothstep(0.,.2,dp)*exp(-dp*4.);}/* soft caustics in the shallows only: murky water blurs them out */
 vec3 h=normalize(v+uL);rgh=mix(rgh,max(rgh*.5,.30),uWet*.8*(1.-sn));float sp=ggx(n,v,uL,clamp(rgh,.08,1.),.035)*clamp(cavi*1.2,.1,1.)*(bk>.5?(.12+.88*uWet)*cr:1.);
 vec3 Am=ambP(vP,n);Am=mix(Am,vec3(lum(Am))*vec3(.94,.985,1.07),sn*.62)*(1.+sn*1.15*clamp(dot(n.xz,normalize(uL.xz+1e-4)),-.5,.5));vec3 c=alb*(uLE*nl*sh/PI+Am*ao)+uLE*sp*sh+envSP(vP,n,v,rgh,.035)*ao*(uSVon>.5?1.:1.-can.r*.6)*(bk>.5?.02+.5*uWet:.6);
 if(sn>.3){vec3 q=floor(vP*190.);float g=h3(ivec3(q));vec3 gn=normalize(vec3(h3(ivec3(q)+7),h3(ivec3(q)+19),h3(ivec3(q)+31))-.5+n*.6);c+=uLE*sh*sn*step(.965,g)*pow(max(dot(gn,h),0.),50.)*1.4*(1.-smoothstep(.6,2.5,length(fwidth(vP))*190.));} // glints fade only as they shrink below a pixel
 if(sn>.1)c+=sc*uLE*vec3(.75,.88,1.)*sh*sn*clamp(.35-dot(n,uL),0.,.35)*.06;
 if(vM<.5){float bk=pow(max(dot(-v,uL),0.),4.);c+=alb*uLE*bk*.22*gw*sh*(1.-sn);}
 float fr=pow(1.-max(dot(n,v),0.),5.);float rvs=uSVon>.5?skyVis(vP,normalize(reflect(-v,n)+vec3(0,.3,0))):1.-can.r*.6;if(ro>0.)c+=skyL(reflect(-v,n)+vec3(0,.05,0),4.).rgb*fr*(ro*.05)*rvs*(1.-bk*(1.-uWet));
 if(pud>.01)c=mix(c,c*.6+skyL(reflect(-v,n),2.).rgb*(.04+.96*fr)*rvs,pud);
 o=vec4(fogq(c,alb,sh,vP,vM*.13+vK),1);
#endif
}
