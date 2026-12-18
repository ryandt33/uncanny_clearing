in vec3 vP,vN;in vec2 vUv;flat in float vM;in float vK;layout(location=0)out vec4 o;uniform vec3 uLc;uniform sampler2D uPd;
#ifndef SHADOW
// Clamp an elongated terrain footprint smoothly with distance, leaving
// close-up samples and the sampler settings on every other material intact.
// uTerrainAF = anisotropy cap, near metres, far metres, major-axis scale.
uniform vec4 uTerrainAF;
vec4 terrainFootprint(vec4 d,float distance){
 float det=d.x*d.w-d.y*d.z,tr=dot(d,d);
 float major2=.5*(tr+sqrt(max(tr*tr-4.*det*det,0.)));
 float ratio=abs(det)/max(major2,1e-16);
 float widen=max(0.,1./uTerrainAF.x-ratio);
 // A signed cofactor exchanges the two singular values while retaining
 // the principal directions. This increases the minor axis to the cap.
 vec4 swap=d.wzyx*vec4(1.,-1.,-1.,1.)*(det<0.?-1.:1.);
 vec4 capped=d+(swap-ratio*d)*(widen/max(.001,1.-ratio*ratio));
 float k=smoothstep(uTerrainAF.y,uTerrainAF.z,distance);
 return mix(d,capped*mix(1.,uTerrainAF.w,min(1.,widen*uTerrainAF.x)),k);
}
// Texture coordinates come from world XZ. Carry the pixel footprint across
// layer masks so texture gradients stay defined through non-uniform branches.
float tk(vec2 u,vec4 dd){
 vec4 d=dd*.037;
 return textureGrad(uTx,vec3(u*.037,5.),d.xy,d.zw).a*9.;
}
vec4 txn(vec2 u,float layer,float k,vec4 dd){
 float f=fract(k),i=floor(k);
 vec2 a=sin(vec2(3.,7.)*i)*3.,b=sin(vec2(3.,7.)*(i+1.))*3.;
 vec2 dx=dd.xy*.7,dy=dd.zw*.7;
 // Outside the smoothstep interval just one shifted normal contributes.
 if(f<=.3)return textureGrad(uNm,vec3(u+a,layer),dx,dy);
 if(f>=.7)return textureGrad(uNm,vec3(u+b,layer),dx,dy);
 return mix(textureGrad(uNm,vec3(u+a,layer),dx,dy),textureGrad(uNm,vec3(u+b,layer),dx,dy),smoothstep(.3,.7,f));
}
// The packed normal map yields the shifted tangent normal, red and
// height in the same two samples. Cavity follows the height relative to
// its coarse neighbourhood as in the offline normal bake.
vec4 packedTerrain(vec2 u,float layer,float k,vec4 dd,out float cavity){
 float f=fract(k),side=step(.5,f),i=floor(k)+side;
 float blend=abs(f-side);
 vec3 a=vec3(u+sin(vec2(3.,7.)*i)*3.,layer);
 vec4 A=textureGrad(uNm,a,dd.xy*.70,dd.zw*.70);
 float size=float(textureSize(uNm,0).x);
 float lod=max(4.5,.5*log2(max(1.e-10,dot(dd,dd))*.45*size*size));
 cavity=clamp(.5+1.9*(A.a-textureLod(uNm,a,lod).a),0.,1.);
 // The second height cannot exceed one. Within the interval below
 // both blend weights are therefore exactly zero even for its highest texel.
 if(blend<=.25*A.a)return A;
 vec3 b=vec3(u+sin(vec2(3.,7.)*(i+1.-2.*side))*3.,layer);
 vec4 B=textureGrad(uNm,b,dd.xy*.70,dd.zw*.70);
 float norm=smoothstep(.3,.7,blend);
 if(blend>.30){
  float cv=clamp(.5+1.9*(B.a-textureLod(uNm,b,lod).a),0.,1.);
  cavity=mix(cavity,cv,norm);
 }
 float colour=smoothstep(.25,.75,blend-.25*(A.a-B.a));
 return vec4(mix(A.xy,B.xy,norm),mix(A.ba,B.ba,colour));
}
vec4 txg(vec2 u,float layer,float k,vec4 dd){
 float f=fract(k),i=floor(k);
 vec2 a=sin(vec2(3.,7.)*i)*3.,b=sin(vec2(3.,7.)*(i+1.))*3.;
 vec2 dx=dd.xy*.6,dy=dd.zw*.6;
 vec4 A=textureGrad(uTx,vec3(u+a,layer),dx,dy),B=textureGrad(uTx,vec3(u+b,layer),dx,dy);
 return mix(A,B,smoothstep(.25,.75,f-.25*(A.a-B.a)));
}
#endif
void main(){
#ifdef CLIP
if(vP.y<uClip)discard;
#endif

#ifndef SHADOW
 vec3 n=normalize(vN),alb;float ro=0.,ao=1.,snK=1.,bk=0.,cr=1.;float dc=length(vP-uCam);vec3 v=(uCam-vP)/dc;vec4 can=textureLod(uCan,vP.xz/160.+.5,0.);
 float gw=0.;vec3 sc=SNW;
 float sD=0.,snG=0.,pud=0.,rgh=.9,cavi=1.,pS=1.;
 vec4 dd=vec4(dFdx(vP.xz),dFdy(vP.xz));
 if(vM<.5){
  if(uTerrainAF.x>1.)dd=terrainFootprint(dd,dc);
  vec2 x=vP.xz,uv=x/160.+.5;
  float inb=step(max(abs(x.x),abs(x.y)),79.);
  vec4 H=hmap(x),FL=inb>.5?fld(x):vec4(0);
  sD=FL.r;
  // Past 3 cm every point is fully snow covered by construction (snowLift).
  // Test the local depth, since the meadow's mean misses drifts at the thaw.
  bool covered=sD>=.03;
  float curv=1.;
  if(inb>.5){
   const vec2 e=vec2(.17,0.);
   float hx=hmap(x+e.xy).r,hz=hmap(x+e.yx).r,lx=hmap(x-e.xy).r,lz=hmap(x-e.yx).r;
   if(sD>.012){
    // Blend the support surface along the same thin cap as the ice.
    // A hard switch at 3 cm exposed the buried channel walls in the snow.
    float cap=smoothstep(.012,.03,sD);
    vec4 bed=vec4(hx,hz,lx,lz);
    bed=mix(bed,max(bed,vec4(WY)),cap);
    hx=bed.x;hz=bed.y;lx=bed.z;lz=bed.w;
   }
   float sx=fld(x-e.xy).r-fld(x+e.xy).r,sz=fld(x-e.yx).r-fld(x+e.yx).r;
   n=normalize(vec3((lx-hx)+sx,2.*e.x,(lz-hz)+sz));
   if(!covered){
    const vec2 w=vec2(.75,0.);
    float cv=(hx+lx+hz+lz)*.25-H.r;
    float cw=(hmap(x+w.xy).r+hmap(x-w.xy).r+hmap(x+w.yx).r+hmap(x-w.yx).r+
              fld(x+w.xy).r+fld(x-w.xy).r+fld(x+w.yx).r+fld(x-w.yx).r)*.25-H.r-FL.r;
    curv=clamp(1.-cv*9.-cw*2.6,.5,1.18);
   }
  }
  const float far=.45;
  vec3 slope=n;
  vec2 u5=x*.085+.3;vec4 d5=dd*.085;
  float b=txg(u5,5.,tk(u5,d5),d5).a;
  if(covered){alb=SNW;snG=1.;}
  else{
   vec4 m=textureLod(uM,uv,0.),g2=textureLod(uG2,uv,0.);
   if(inb<.5){m=vec4(.12,.0,0,.3);g2=vec4(.6,.3,.6,.5);}
   vec2 u4=x*.55,u7=x*.95,u6=x*.62;
   vec4 d4=dd*.55,d7=dd*.95,d6=dd*.62;
   float k4=tk(u4,d4);
   float bare=m.a,lush=g2.r,dry=g2.g,sh=m.x,tl=m.y;
   float y=H.r-WY,wt=smoothstep(.15,.0,y)*inb;
   // Distant shore pebbles use the same coverage mask as their geometry.
   // The original density field occupies the first 512² texels.
   vec2 atlas=vec2(textureSize(uPd,0));
   float pebbles=textureLod(uPd,clamp(uv*512.,vec2(.5),vec2(511.5))/atlas,0.).r;
   float pk=max(pebbles*smoothstep(30.,55.,dc)*smoothstep(.2,.5,b+.15*smoothstep(0.,-.4,y)),
                bare*smoothstep(.52,.72,g2.a)*.75)*inb;
   float cv4,cv7=1.;
   vec4 N4=packedTerrain(u4,4.,k4,d4,cv4),N7=vec4(0.);
   if(sh>0.||uFrost>.01)N7=packedTerrain(u7,7.,tk(u7,d7),d7,cv7);
   vec2 gn=mix(N4.xy,N7.xy,clamp(sh*.8,0.,1.))*2.-1.;
   cavi=mix(cv4,cv7,sh*.7);rgh=.95;
   float k6=0.;
   if(pk>0.){
    k6=tk(u6,d6);vec4 N6=txn(u6,6.,k6,d6);
    gn=mix(gn,(N6.xy*2.-1.)*1.5,pk);cavi=mix(cavi,N6.a,pk);rgh=mix(.95,N6.b,pk);
   }
   vec4 a=vec4(N4.b,N4.b*.79-.003,N4.b*.472+.001,N4.a);
   // Keep the full-colour loam and mineral flecks in close views.
   if(dc<6.)a=mix(txg(u4,4.,k4,d4),a,smoothstep(2.5,6.,dc));
   vec3 soil=a.rgb*mix(vec3(1.,.95,.85),vec3(1.35,1.2,.98),dry*(1.-uWet))*mix(1.,.62,lush);
   vec3 ga=mix(uGr,uGr*vec3(.66,.88,.62),lush*.8),gb=mix(uGr2,uGr2*vec3(1.22,1.08,.95),dry);
   vec3 th=mix(ga*.5,gb*.55,b)*(.45+.9*a.a);
   float moss=smoothstep(.45,.8,g2.b*.7+a.a*.35+lush*.2)*(1.-bare*.7);
   th=mix(th,vec3(.062,.092,.022)*(.6+.9*a.a),moss*.55);
   alb=mix(soil,th,clamp(sh+moss*.3,0.,1.));
   float fo=smoothstep(33.,40.,length(x));
   vec4 st=vec4(N7.b,0.,0.,N7.a);
   if(sh>0.&&fo<1.){
    vec2 u=x*.31+.4;vec4 d=dd*.31;
    vec4 st2=txg(u,7.,tk(u,d),d);
    float bl=mix(st2.a,st.a,.6);
    vec3 tf=mix(ga*.95,gb*1.05,clamp(tl*.35+dry*.35+(st.r-.5)*.9+(b-.5)*.5-lush*.2+.12,0.,1.));
    alb=mix(alb,tf*(.30+1.15*bl),clamp(sh*1.1,0.,1.)*mix(.75,1.,far));
   }
   if(fo>0.)alb=mix(alb,mix(vec3(.075,.052,.032),vec3(.045,.062,.018),smoothstep(.4,.7,b))*(.5+.9*a.a),fo);
   alb=mix(alb,soil*(.75+.5*g2.a),bare*(1.-.35*far));
   alb=mix(alb,mix(vec3(.15,.12,.085)*(.5+.8*a.a),a.rgb,.38),wt);
   if(pk>.01)alb=mix(alb,txg(u6,6.,k6,d6).rgb*mix(1.,.55,smoothstep(.07,.0,y)),pk);
   if(y<0.)alb=mix(alb,vec3(.10,.105,.055),.35*smoothstep(0.,-.8,y)+.15);
   // Fallen leaves darken as the litter ages.
   float lt=(1.-exp(-1.7*FL.b))*smoothstep(.30,.62,a.a*.55+b*.6+.35*min(FL.b,1.)-.1);
   vec3 lc=mix(vec3(.07,.05,.032),mix(vec3(.15,.095,.05),uLc,smoothstep(.45,.9,FL.a)),smoothstep(.08,.4,FL.a));
   alb=mix(alb,lc*(.5+.9*a.a),lt*.88*step(0.,y));
   // Thin snow fills hollows first. Crests, banks and thatch poke through.
   float rough=.010+.030*a.a*(1.-.5*uSnow)+.022*g2.a*(1.-uSnow)+.02*sh*(1.-far)*(1.-uSnow);
   snG=y<.0?smoothstep(.012,.03,sD):max(smoothstep(.0,.012+rough*.35,sD-(b-.5)*min(sD,.02)-(a.a-.5)*min(sD,.012)),smoothstep(.018,.03,sD));
   if(inb<.5)snG=smoothstep(.03,.38,uSnow-(b-.5)*.5)*smoothstep(.0,.12,uSnow);
   alb=mix(alb,vec3(.62,.66,.72),(1.-snG)*smoothstep(.0,.01,sD)*smoothstep(.35,.75,a.a*.6+b*.5)*.55*step(0.,y));
   float poke=sh*(1.-smoothstep(.01,.03,sD))*far;
   snG*=1.-.42*poke*(.4+.9*b)*step(0.,y);
   // Standing water accumulates only on flat shelves. Sloping banks still
   // wick moisture, and the irregular boundary eases into the shoreline.
   float level=smoothstep(.975,.997,n.y)*smoothstep(.012,.080,y+(b-.5)*.030);
   float pd=smoothstep(.45,.95,uWet)*smoothstep(.49,.75,lush*.73+g2.a*.30+(1.-curv)*1.14+(b-.5)*.14)*(1.-snG)*level;
   pud=smoothstep(.20,.72,pd);alb*=1.-.28*pud;
   if(uFrost>.01){float fz=uFrost*smoothstep(.2,.7,a.a*.5+st.a*.7)*(1.-.7*can.r);alb=mix(alb,vec3(.66,.72,.80),fz*.6);}
   vec3 dn=-vec3(gn.x,0,gn.y)*1.6;
   n=normalize(normalize(n)-dn*(1.-.8*wt));
   ao*=curv*mix(1.,clamp(.30+cavi,0.,1.),(1.-snG)*(1.-.5*far));
   rgh=mix(rgh,.45,wt);rgh=mix(rgh,.82,snG);ro=wt*.5;gw=far*(1.-snG);
   n=normalize(mix(n,vec3(0,1,0),pud));
   // A finer layer of silt, angular grit and matted fragments. The wet front
   // follows the local deposit and wicks unevenly into the porous upper bank.
   float nearBed=(1.-smoothstep(2.8,8.,dc))*(1.-snG)*(1.-pud);
   float bank=nearBed*(1.-smoothstep(.17,.39,y))*smoothstep(-.77,-.50,y);
   if(bank>0.){
    vec2 uvB=x*3.64+vec2(b*.081,m.g*.073);
    vec4 dB=dd*3.64;
    vec4 stones=textureGrad(uTx,vec3(uvB,6.),dB.xy,dB.zw);
    vec4 grain=textureGrad(uNm,vec3(uvB,6.),dB.xy,dB.zw);
    vec4 fibre=textureGrad(uTx,vec3(x*.57+.2,7.),dd.xy*.57,dd.zw*.57);
    float high=smoothstep(.01,.14,y);
    float wick=1.-smoothstep(.018,.113+.045*lush,y+(b-.5)*.084+(stones.a-.4)*.025);
    float deposit=smoothstep(.47,.74,pebbles*.34+b*.35+fibre.g*.31);
    float grit=deposit*smoothstep(.16,.65,stones.a);
    float moss=smoothstep(.40,.79,g2.b*.5+lush*.49+b*.34)*(1.-smoothstep(.12,.3,y));
    // Damp organic matter stays darkest. Grit lightens the compacted silt.
    vec3 bed=alb*mix(vec3(.89,.83,.76),vec3(.60,.71,.45),moss*.72);
    bed=mix(bed,stones.rgb*vec3(.65,.59,.51),grit*.47);
    bed*=mix(.84,1.17,grain.a)*(1.-.28*wick*(1.-.75*uWet));
    float mat=smoothstep(.12,.54,fibre.a)*mix(.26,.75,high)*(1.-.7*grit);
    bed=mix(bed,vec3(.15,.098,.046)*(.43+.91*fibre.r)*(1.-.55*wick),mat);
    // Contact darkening under stones and reed clumps. Floating alien
    // stones leave their old footprints behind only in the density field.
    float cx=7.5-.53*clamp(x.y-1.,0.,65.);
    vec2 q=vec2((x.x-cx)/16.,x.y/(56.*(1.+.012*abs(x.y))));
    float atlasFade=1.-smoothstep(.45,.50,max(abs(q.x),abs(q.y)));
    q+=.5;q.y=mix(512./atlas.y,1.,q.y);
    float contact=textureLod(uPd,q,0.).r*atlasFade*(1.-clamp(max(uAlA.x,uXe.x),0.,1.));
    bed*=1.-.34*contact;
    alb=mix(alb,bed,bank);
    vec2 relief=(grain.xy*2.-1.)*bank*(.10+.26*grit);
    n=normalize(n+vec3(relief.x,0.,relief.y));
    ao*=1.-bank*((1.-grain.a)*.15+.54*contact);
    cavi*=1.-bank*((1.-high)*.31+.34*contact);
    rgh=mix(rgh,.76-.19*wick+.10*grit,bank);
    ro=mix(ro,.21*wick*smoothstep(-.035,.0,y),bank);
   }
  }
  // Smooth drift relief belongs to the snow surface. It does not inherit
  // the stone normals and hollows of the soil underneath a deep blanket.
  if(snG>0.){
   sc=snowAlbedo(FL);
   vec2 w=vec2(dot(x,vec2(.86,-.51)),dot(x,vec2(.51,.86)));
   float q=b*3.+w.y*.6;
   float rp=cos(w.x*13.+sin(w.y*2.1+q)*1.6+q*4.)*smoothstep(.35,.65,b)*.04;
   vec2 relief=vec2(-.86,.51)*rp;
   // Diffuse millimetre-scale grain. Use a filtered, world-fixed normal
   // layer at close range to keep the powder visible without sparkling.
   float grain=1.-smoothstep(.003,.012,length(abs(dd.xy)+abs(dd.zw)));
   if(grain>0.){
    float scale=570./float(textureSize(uNm,0).x);
    vec4 g=textureGrad(uNm,vec3(x*scale,5.),dd.xy*scale,dd.zw*scale)*2.-1.;
    relief+=(g.ba*.046+g.xy*.032)*grain;
    sc*=1.-.014*abs(g.b)*grain;
   }
   n=normalize(mix(n,slope+vec3(relief.x,0,relief.y),snG));
  }
 }else if(vM<1.5){vec3 bw=pow(abs(n),vec3(5.));bw/=bw.x+bw.y+bw.z;vec3 p=vP*.62;vec4 A=texture(uTx,vec3(p.zy,8.))*bw.x+texture(uTx,vec3(p.xz,8.))*bw.y+texture(uTx,vec3(p.xy,8.))*bw.z;vec4 nx=texture(uNm,vec3(p.zy,8.)),ny=texture(uNm,vec3(p.xz,8.)),nz=texture(uNm,vec3(p.xy,8.));vec3 N=n;vec2 tx=(nx.xy*2.-1.),ty=(ny.xy*2.-1.),tz=(nz.xy*2.-1.);n=normalize(N+vec3(0,tx.y,tx.x)*bw.x+vec3(ty.x,0,ty.y)*bw.y+vec3(tz.xy,0)*bw.z);float cv=dot(vec3(nx.a,ny.a,nz.a),bw);rgh=dot(vec3(nx.b,ny.b,nz.b),bw);alb=A.rgb;cavi=cv;
  float mk=texture(uTx,vec3(vP.xz*.33+vP.y*.2,5.)).a;float ms=smoothstep(0.,.20,(mk-.70)+.30*(N.y-.45)-.42*(A.a-.45)+.12*uWet);vec4 mt=texture(uTx,vec3(vP.xz*1.25,9.)),mn=texture(uNm,vec3(vP.xz*1.25,9.));mt.rgb=mix(vec3(lum(mt.rgb)),mt.rgb,.6)*vec3(.82,.8,.55);alb=mix(alb,mt.rgb,ms);/* rock moss: tops and damp hollows only, olive, desaturated */vec2 q=(mn.xy*2.-1.)*1.5;n=normalize(mix(n,normalize(N+vec3(q.x,0,q.y)),ms*.85));cavi=mix(cavi,mn.a*1.1,ms);rgh=mix(rgh,.97,ms);alb*=1.-.5*smoothstep(WY+.07,WY+.01,vP.y);ao=clamp(.35+cavi,0.,1.);
  if(vK>6.5){vec4 E=texture(uTx,vec3(vP.xz*1.7+vP.y*.9,5.));float fb=smoothstep(.55,.75,texture(uTx,vec3(vec2(dot(vP.xz,vec2(.7,.7))*9.,vP.y*2.),5.)).a);alb=mix(vec3(.05,.038,.028)*(.65+.7*E.a),vec3(.13,.09,.058)*(.8+.4*E.a),fb*.6);alb=mix(alb,mt.rgb,ms*.6);rgh=.97;n=normalize(mix(N,n,.3));ao=clamp(.25+cavi*.8,0.,1.);} // root plate: earth and torn fine roots
  // A fine mineral grain at the wet line breaks up the broad granite planes.
  vec2 uvR=(vP.xz+vP.y*vec2(.37,-.48))*2.35;
  vec2 ddX=dFdx(uvR),ddY=dFdy(uvR);
  float nearRock=(1.-smoothstep(3.5,11.,dc))*(1.-smoothstep(.16,.37,abs(vP.y-WY)));
  if(nearRock>0.&&vK<6.5){
   float grain=lum(textureGrad(uTx,vec3(uvR,8.),ddX,ddY).rgb);
   vec2 bump=textureGrad(uNm,vec3(uvR,8.),ddX,ddY).xy*2.-1.;
   n=normalize(n+.46*nearRock*vec3(bump.x,dot(bump,vec2(.37,-.48)),bump.y));
   alb*=mix(1.,mix(.50,1.23,smoothstep(.04,.23,grain)),nearRock);
   float wet=1.-smoothstep(.02,.12,vP.y-WY);
   rgh=mix(rgh,.48,wet*nearRock);
   alb*=1.-.17*wet*nearRock;
  }
 }else if(vM<2.5){
  // Sheath, midrib and curved margins. Filter the cross-section at a distance.
  float base=1.-smoothstep(.02,.23+.13*vK,vUv.y);
  float across=abs(vUv.x),resolved=1.-smoothstep(.11,.85,fwidth(vUv.x));
  float ridge=(1.-smoothstep(.03,.20,across))*resolved;
  float dry=fract(vK*7.3);
  alb=mix(uGr,uGr2,dry);
  alb=mix(alb,vec3(.102,.068,.029)*(.6+.9*dry),base*.75);
  alb*=1.+.24*ridge-.18*smoothstep(.5,1.,across)*resolved;
  alb*=.53+.47*smoothstep(-.025,.10,vP.y-WY);
  n=normalize(vec3(n.x,.4+n.y*.42,n.z)+vec3(-n.z,0,n.x)*vUv.x*.56*resolved);
  ao=mix(.34,1.,smoothstep(.0,.32,vUv.y));
  rgh=mix(.78,.50,base);snK=.35;
 }else if(vM<3.5){
  // A fan of triangles stores (radius, radius * angle), so undo the radial
  // interpolation. A direct angle lookup wound the veins and glints into spirals.
  float rd=vUv.x,turn=vUv.y/max(rd,.001),an=turn*6.2831853;
  float vein=abs(fract(turn*13.+vK)-.5)*rd;
  float rt=texture(uTx,vec3(vP.xz*1.4,5.)).a;
  float ve=(1.-smoothstep(.008,.04,vein))*smoothstep(.04,.18,rd);
  alb=mix(vec3(.026,.058,.016),vec3(.048,.088,.024),fract(vK*17.))*(.85+.3*rt)*(1.+.25*ve);
  alb=mix(alb,vec3(.16,.10,.035),smoothstep(.86,1.,rd+.17*(rt-.5))*.45);
  vec2 curl=vec2(cos(an),sin(an))*(.055*rd-.18*smoothstep(.75,1.,rd));
  vec2 grain=texture(uNm,vec3(vP.xz*2.8,5.)).xy*2.-1.;
  n=normalize(vec3(curl.x,1,curl.y)+vec3(grain.x,0.,grain.y)*.25);
  rgh=.24+.13*smoothstep(.01,.08,fwidth(rd))+.04*rt;ro=1.;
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
 float sn=snG;
 if(vM>=.5&&uSnow>=.01){
  float bs=texture(uTx,vec3(vP.xz*.31+vP.y*.2,5.)).a;
  vec4 cover=fld(vP.xz);
  vec3 support=normalize(vN);
  float ny=mix(n.y,support.y,.68);
  sn=vP.y<WY+.02?0.:smoothstep(.0,.04,cover.r)*smoothstep(.0,.3,ny-mix(1.15,.42,pow(uSnow+1e-4,.6))+(bs-.5)*.5);
  sn*=vM>1.5&&vM<2.5?.35:vM>3.5?smoothstep(.55,.9,ny):1.;
  sc=snowAlbedo(cover);
  n=normalize(mix(n,support,sn*.78));
  cr=mix(cr,1.,sn);pS=mix(pS,1.,sn);
 }
 alb=mix(alb,sc,sn);ao=mix(ao,1.,sn);
 if(uSVon<.5)ao*=1.-.38*can.r; // the sky volume (ambP) covers this
 float nl=bk>.5?onD(n,v,uL,.55*(1.-.6*uWet))*mix(1.,cr,.6):max(dot(n,uL),0.);float sh=shadow(vP,vec3(0,1,0)*.5+n*.5,gl_FragCoord.xy)*cloudSh(vP.xz)*pS;if(gw>.0)nl=mix(nl,mix(nl,.55*max(uL.y+.25,0.),.35),gw);
 if(vM<.5&&vP.y<WY){float dp=WY-vP.y;vec2 q=vP.xz*.8;float c1=texture(uTx,vec3(q+uT*.011,5.)).a,c2=texture(uTx,vec3(q.yx*1.13-uT*.013,5.)).a;float k=pow(clamp(1.-abs(c1-c2)*7.,0.,1.),3.);sh*=.9+.5*k*smoothstep(0.,.2,dp)*exp(-dp*4.);}/* soft caustics in the shallows only: murky water blurs them out */
 // The exposed fraction retains the wet or dry specular response. Snow
 // predominantly returns light diffusely and softens local contrast.
 vec4 skyData=visibilityAt(vP);
 vec3 Am=ambientFrom(skyData,n);
 if(sn>0.){
  // Close to the zenith, tiny changes of the grain normal can reverse
  // azimuth in the sky panorama. Diffuse snow sees the whole overhead sky.
  float zenith=sn*(1.-smoothstep(.012,.16,dot(n.xz,n.xz)));
  Am=mix(Am,ambientFrom(skyData,vec3(0,1,0)),zenith);
  Am=mix(Am,vec3(lum(Am))*vec3(.96,.99,1.045),sn*.46);
  // Low sun brightens the sun-facing slopes within a shaded drift.
  Am*=1.+.44*sn*clamp(dot(n.xz,uL.xz),-.5,.5);
  nl=mix(nl,mix(max(dot(n,uL),0.),max(0.,uL.y),.08),sn);
 }
 vec3 c=alb*(uLE*nl*sh/PI+Am*ao);
 if(sn<1.){
  rgh=mix(rgh,max(rgh*.5,.30),uWet*.8*(1.-sn));
  float sp=ggx(n,v,uL,clamp(rgh,.08,1.),.035)*clamp(cavi*1.2,.1,1.)*(bk>.5?(.12+.88*uWet)*cr:1.);
  vec3 env=envFrom(skyData,n,v,rgh,.035)*ao*(uSVon>.5?1.:1.-can.r*.6)*(bk>.5?.02+.5*uWet:.6);
  c+=(uLE*sp*sh+env)*(1.-sn);
 }
 // Rounded flecks at crystal scale, fading before a pixel spans a cell.
 // The cells stay in world space as the camera and sun move.
 float px=length(abs(dd.xy)+abs(dd.zw))*220.;
 if(sn>.3&&px<1.1){
  vec2 q=vP.xz*220.;ivec3 id=ivec3(floor(q),47);
  if(h3(id)>.94){
   vec3 r=vec3(h3(id+7),h3(id+19),h3(id+31))-.5;
   vec3 gn=normalize(r+n*.6),h=normalize(v+uL);
   float w=1.-smoothstep(.04,.34,length(fract(q)-.5-r.xz*.30));
   c+=uLE*sh*sn*w*pow(max(dot(gn,h),0.),45.)*.145*(1.-smoothstep(.25,1.1,px))*clamp(3.*nl,0.,1.);
  }
 }
 if(sn>.1)c+=sc*uLE*vec3(.75,.88,1.)*sh*sn*clamp(.35-dot(n,uL),0.,.35)*.06;
 if(vM<.5){float bk=pow(max(dot(-v,uL),0.),4.);c+=alb*uLE*bk*.22*gw*sh*(1.-sn);}
 if((ro>0.||pud>.01)&&sn<1.){
  float fr=pow(1.-max(dot(n,v),0.),5.);
  float rvs=uSVon>.5?skyVisFrom(skyData,normalize(reflect(-v,n)+vec3(0,.3,0))):1.-can.r*.6;
  if(ro>0.)c+=skyL(reflect(-v,n)+vec3(0,.05,0),4.).rgb*fr*(ro*.05)*rvs*(1.-bk*(1.-uWet))*(1.-sn);
  if(pud>.01)c=mix(c,c*.82+skyL(reflect(-v,n),2.).rgb*(.02+.98*fr)*rvs,pud);
 }
 o=vec4(fogq(c,alb,sh,vP,vM*.13+vK),1);
#endif
}
