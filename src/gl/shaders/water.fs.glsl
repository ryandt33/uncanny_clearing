in vec3 vP;uniform sampler2D uRf;uniform vec2 uRes;uniform float uIce,uRain;uniform vec4 uRings[8];uniform sampler2D uFl,uScn,uDp;uniform vec3 uFw;uniform vec2 uZAB;
float lzf(float d){return uZAB.y/(uZAB.x+d*2.-1.);}/* view depth from the depth buffer */layout(location=0)out vec4 o;
// gusts: cat's-paw patches drifting downwind. They roughen the surface (ripple and roughness, never colour); between
// them the pond lies calm enough to mirror the banks (docs/design/materials/water)
float gust(vec2 x){vec2 p=x*.11-uWd*uT*.5;float n=ns(vec3(p,uT*.06))*.62+ns(vec3(p*2.4+7.,uT*.1))*.38;return smoothstep(.40,.70,n+uWind*.3-.08);}
// the current (world/flow.js): velocity in m/s, roughness (narrows and bends), 1 in moving water
vec4 flw(vec2 x){vec4 f=textureLod(uFl,x/160.+.5,0.);return vec4((f.rg*2.-1.)*.8,f.b,f.a);}
float wv(vec2 x){float sb=smoothstep(5.2,7.5,length(x-vec2(6.3,4.9)));float h=0.;float W=(.25+uWind)*mix(.1,1.,gust(x))*(1.-.65*flw(x).a);h+=sb*(.0016*ns(vec3(x*3.1+vec2(uT*.35,uT*.9),uT*.6))+.0007*ns(vec3(x*8.+vec2(uT*.6,uT*1.7),uT)));h+=.0030*W*ns(vec3(x*1.7+uWd*uT*.5,uT*.35));h+=.0011*W*ns(vec3(x*4.7+uWd*uT*.9,uT*.7));
 for(int i=0;i<8;i++){vec4 r=uRings[i];float a=uT-r.z;if(r.w>.5&&a>0.&&a<7.){float d=length(x-r.xy),w=d-a*.75;h+=.022*exp(-w*w*9.)*exp(-a*.5)/(1.+d*.6)*sin(w*19.);}}
 if(uRain>.02)for(int k=0;k<3;k++){vec2 q=x*(3.1+float(k)*.7)+float(k)*7.3;ivec2 c=ivec2(floor(q));float tt=uT*1.3+h3(ivec3(c,k));float f=fract(tt);int e=int(floor(tt));vec2 ce=vec2(h3(ivec3(c,e+k*31)),h3(ivec3(c.yx,e+77)))*.6+.2;float on=step(h3(ivec3(c,e+9)),uRain);float d=length(fract(q)-ce),w=d-f*.34;h+=on*.0016*(1.-f)*exp(-w*w*900.)*sin(w*60.);}
 return h;}
void main(){float gd=hmap(vP.xz).r;float dep=WY-gd;if(dep<-.02)discard;const float e=.014;float h=wv(vP.xz);vec3 n=normalize(vec3(h-wv(vP.xz+vec2(e,0)),e,h-wv(vP.xz+vec2(0,e))));
 vec3 v=normalize(uCam-vP);float dist=length(uCam-vP);
 float g=gust(vP.xz);
 // flow-mapped ripples (two phases advected along the current and cross-faded): the surface travels downstream
 vec4 fw=flw(vP.xz);float spd=length(fw.xy),p0=fract(uT*.35),p1=fract(uT*.35+.5),bw=abs(1.-2.*p0);vec2 a0=vP.xz-fw.xy*p0*2.857,a1=vP.xz-fw.xy*p1*2.857+.37;
 // in the current's own frame (along, across): ripples stretch downstream into streaks and riffle lines
 vec2 ft=spd>.004?fw.xy/spd:vec2(1,0),fp=vec2(-ft.y,ft.x);mat2 FR=mat2(ft.x,fp.x,ft.y,fp.y);vec2 k0=FR*a0*vec2(.55,2.4),k1=FR*a1*vec2(.55,2.4);
 {vec2 f0=texture(uNm,vec3(k0,5.)).xy*2.-1.,f1=texture(uNm,vec3(k1+.37,5.)).xy*2.-1.,f2=texture(uNm,vec3(k0*2.3+.2,5.)).xy*2.-1.,f3=texture(uNm,vec3(k1*2.3+.6,5.)).xy*2.-1.;
  vec2 fr=mix(f0,f1,bw)+.5*mix(f2,f3,bw);fr=ft*fr.x*.45+fp*fr.y;float kf=fw.a*(.02+spd*.32+fw.b*.08*spd/.3);n=normalize(n+vec3(fr.x,0,fr.y)*kf);}
 {vec2 r1=texture(uNm,vec3(vP.xz*.34+uWd*uT*.035,5.)).xy*2.-1.,r2=texture(uNm,vec3(vP.zx*.83-uWd.yx*uT*.05,5.)).xy*2.-1.;float k=(.05+.16*uWind)*mix(.12,1.,g)*(1.-.6*fw.a);n=normalize(n+vec3(r1.x+r2.y*.7,0,r1.y+r2.x*.7)*k);}
 vec4 tx=texture(uTx,vec3(vP.xz*.23,5.));float sb=smoothstep(5.2,7.5,length(vP.xz-vec2(6.3,4.9)));float ice=smoothstep(0.,.42,uIce*1.35-tx.a*.45-sb*smoothstep(.0,.34,dep+(texture(uTx,vec3(vP.xz*.13+.6,5.)).a-.5)*.62+(tx.r-.2)*.35)*1.5);ice=max(ice,smoothstep(.0,.03,fld(vP.xz).r)*step(.001,uIce))/* ice stays under the snow lying on it */;n=normalize(mix(n,vec3((tx.a-.5)*.03,1,(tx.r-.2)*.03),ice));
 float c=max(dot(n,v),0.);float F=.02+.98*pow(1.-c,5.);vec2 uv=gl_FragCoord.xy/uRes+n.xz*vec2(.9,-.55)*(1.-ice*.7)*(1.-.45*fw.a);
 vec3 rf=mix(textureLod(uRf,clamp(uv,.002,.998),0.).rgb,textureLod(uRf,clamp(uv,.002,.998),4.).rgb,ice*.75);
 vec3 H=normalize(v+uL);float sh=shadow(vP,vec3(0,1,0),gl_FragCoord.xy)*cloudSh(vP.xz);
 // the scene beneath, refracted in screen space: the real bed, stones and stems, absorbed over the real path under water
 vec2 su=gl_FragCoord.xy/uRes;float zs=dot(vP-uCam,uFw);vec2 ru=su+n.xz*vec2(.6,-.4)*clamp(dep,0.,.6)*(4./max(zs,1.));
 float zb=lzf(textureLod(uDp,ru,0.).r);if(zb<zs-.02){ru=su;zb=lzf(textureLod(uDp,su,0.).r);} /* something in front of the surface (a stem): don't pull it in */
 vec3 bl=textureLod(uScn,ru,0.).rgb;vec3 rd=normalize(vP-uCam);float cf=max(dot(rd,uFw),.2);
 float pl=min(max(zb-zs,0.)/cf,6.),bd=clamp(WY-(uCam.y+rd.y*zb/cf),0.,3.);
 float pth=pl+bd;/* a green pond, lightly algal (a muted Suzhou-canal jade): red absorbed hardest, green least, blue between (Kd ~1.7/1.15/1.4 per m); the bed shows only at the margin; light reaching it went down through the water too */vec3 T3=exp(-pth*vec3(1.7,1.15,1.4));
 vec3 body=vec3(.02,.033,.027)*(ambP(vP,vec3(0,1,0))+uLE*max(uL.y,0.)*sh*.35/PI);/* teal-green in-scatter from the algae, lit by the shared sky and sun */
 vec3 col=rf*F+uLE*ggx(n,v,uL,mix(.03,.11+.04*uWind,max(g*(1.-.6*fw.a),clamp(spd*1.5+fw.b*.4,0.,1.)*fw.a)),.02)*sh*(1.-ice)+(bl*T3+body*(1.-T3))*(1.-F);float a=1.;
 if(ice>0.){float sc=smoothstep(.15,.55,min(fld(vP.xz).r*9.,1.15)/* the ledger's snow on the ice */-texture(uTx,vec3(vP.xz*vec2(.05,.11)+.2,5.)).a*.95+.1*tx.a);vec3 al=mix(vec3(.30,.38,.42)*(.6+.6*tx.a),SNW,sc);vec3 ic=al*(uLE*max(uL.y,0.)*sh/PI+ambP(vP,vec3(0,1,0)))+rf*F*(1.-sc);col=mix(col,ic,ice);a=mix(a,.96,ice);}
 /* floating leaves (the ledger's litter on the water, carried to the shore by fldl.fs): matte, wet-dark, lying in the film; frozen into clear ice, hidden under snow */
 {vec4 FW=fld(vP.xz);if(FW.b>.01){float cv=min(1.,1.6*(1.-exp(-FW.b))),la=0.,ds=length(uCam-vP);vec3 lc=vec3(0);
  for(int l=0;l<3;l++){vec2 p=vP.xz/.1+float(l)*vec2(.37,.61);ivec2 id=ivec2(floor(p));vec2 c=fract(p)-.5;float h0=h3(ivec3(id,l)),h1=h3(ivec3(id,l+7)),h2=h3(ivec3(id,l+13));
   if(h0<cv){float an=h1*6.283;vec2 r=mat2(cos(an),sin(an),-sin(an),cos(an))*(c-(vec2(h2,h1)-.5)*.12);float w=.24*(1.-r.x*r.x*4.94);float m=step(abs(r.x),.45)*smoothstep(w,w*.75,abs(r.y));
    if(m>la){la=m;float fa=clamp(FW.a+(h2-.5)*.3,0.,1.);lc=mix(vec3(.07,.05,.032),mix(vec3(.15,.095,.05),vec3(.2,.108,.042)*(.8+.5*h2),smoothstep(.45,.9,fa)),smoothstep(.08,.4,fa))*.9;}}}
  float k=smoothstep(12.,30.,ds);la=mix(la,1.-pow(1.-.3*cv,3.),k);lc=mix(lc,mix(vec3(.07,.05,.032),vec3(.15,.095,.05),smoothstep(.08,.6,FW.a))*.8,k);
  float sn=ice*smoothstep(.15,.55,FW.r*9.);col=mix(col,lc*(uLE*max(uL.y,0.)*sh/PI+ambP(vP,vec3(0,1,0)))+rf*F*.25*(1.-ice),la*(1.-sn)*(1.-.35*ice));}}

 float edg=smoothstep(-.02,.02,dep);if(uAlA.x>.5)col=hrot(col,uAlE.y,1.5);/* alien: the liquid is its own colour */vec3 f=fogc(uIr>.5?mix(vec3(.10,.16,.34)*lum(col)*1.2,col,ice):col,vP);/* infrared: open water absorbs it and goes dark; ice and snow reflect it and stay pale */o=vec4(f,a*edg);
 /* cut paper: the pond is interleaved strips of blue paper, wavy and overlapping, flowing steadily, with no water effects */
 if(uPap>.5){float w=vP.z*2.6+.35*sin(vP.x*1.7+1.3)+.2*sin(vP.x*4.1+vP.z*.7)-uT*.25;/* the strips keep their shape and flow steadily across */float k=floor(w);int pi=int(h3(ivec3(int(k),11,3))*4.);
  vec3 P=pi==0?pp(0):pi==1?pp(15):pi==2?pp(20):vec3(.30,.50,.72);o=vec4(P*(1.-.18*smoothstep(.8,1.,fract(w))),step(.5,edg));}}
