in vec3 vP;uniform sampler2D uRf;uniform vec2 uRes;uniform float uIce,uRain;uniform vec4 uRings[8];layout(location=0)out vec4 o;
float wv(vec2 x){float sb=smoothstep(5.2,7.5,length(x-vec2(6.3,4.9)));float h=0.;float W=.25+uWind;h+=sb*(.0016*ns(vec3(x*3.1+vec2(uT*.35,uT*.9),uT*.6))+.0007*ns(vec3(x*8.+vec2(uT*.6,uT*1.7),uT)));h+=.0030*W*ns(vec3(x*1.7+uWd*uT*.5,uT*.35));h+=.0011*W*ns(vec3(x*4.7+uWd*uT*.9,uT*.7));
 for(int i=0;i<8;i++){vec4 r=uRings[i];float a=uT-r.z;if(r.w>.5&&a>0.&&a<7.){float d=length(x-r.xy),w=d-a*.75;h+=.022*exp(-w*w*9.)*exp(-a*.5)/(1.+d*.6)*sin(w*19.);}}
 if(uRain>.02)for(int k=0;k<3;k++){vec2 q=x*(3.1+float(k)*.7)+float(k)*7.3;ivec2 c=ivec2(floor(q));float tt=uT*1.3+h3(ivec3(c,k));float f=fract(tt);int e=int(floor(tt));vec2 ce=vec2(h3(ivec3(c,e+k*31)),h3(ivec3(c.yx,e+77)))*.6+.2;float on=step(h3(ivec3(c,e+9)),uRain);float d=length(fract(q)-ce),w=d-f*.34;h+=on*.0016*(1.-f)*exp(-w*w*900.)*sin(w*60.);}
 return h;}
void main(){float gd=hmap(vP.xz).r;float dep=WY-gd;if(dep<-.02)discard;const float e=.014;float h=wv(vP.xz);vec3 n=normalize(vec3(h-wv(vP.xz+vec2(e,0)),e,h-wv(vP.xz+vec2(0,e))));
 vec3 v=normalize(uCam-vP);float dist=length(uCam-vP);
 {vec2 r1=texture(uNm,vec3(vP.xz*.34+uWd*uT*.035,5.)).xy*2.-1.,r2=texture(uNm,vec3(vP.zx*.83-uWd.yx*uT*.05,5.)).xy*2.-1.;float k=(.05+.16*uWind);n=normalize(n+vec3(r1.x+r2.y*.7,0,r1.y+r2.x*.7)*k);}
 vec4 tx=texture(uTx,vec3(vP.xz*.23,5.));float sb=smoothstep(5.2,7.5,length(vP.xz-vec2(6.3,4.9)));float ice=smoothstep(0.,.42,uIce*1.35-tx.a*.45-sb*smoothstep(.0,.34,dep+(texture(uTx,vec3(vP.xz*.13+.6,5.)).a-.5)*.62+(tx.r-.2)*.35)*1.5);n=normalize(mix(n,vec3((tx.a-.5)*.03,1,(tx.r-.2)*.03),ice));
 float c=max(dot(n,v),0.);float F=.02+.98*pow(1.-c,5.);vec2 uv=gl_FragCoord.xy/uRes+n.xz*vec2(.9,-.55)*(1.-ice*.7);
 vec3 rf=mix(textureLod(uRf,clamp(uv,.002,.998),0.).rgb,textureLod(uRf,clamp(uv,.002,.998),4.).rgb,ice*.75);
 vec3 H=normalize(v+uL);float sh=shadow(vP,vec3(0,1,0),gl_FragCoord.xy)*cloudSh(vP.xz);
 vec3 rv=refract(-v,n,.7519);float t=dep/max(-rv.y,.25);vec2 q=vP.xz;for(int i=0;i<4;i++){q=vP.xz+rv.xz*t;t=mix(t,max(WY-hmap(q).r,.0)/max(-rv.y,.25),.8);}
 float bd=max(WY-hmap(q).r,0.);vec4 pb=texture(uTx,vec3(q*.62,6.)),pn=texture(uNm,vec3(q*.62,6.)),sl=texture(uTx,vec3(q*.21,5.));vec3 bn=normalize(vec3((pn.xy*2.-1.)*1.4,1.).xzy);float silt=smoothstep(.25,.75,bd*.75+sl.a*.5);vec3 ba=mix(pb.rgb*.62,vec3(.070,.066,.036)*(.6+.8*sl.a),silt*.85);ba=mix(ba,ba*vec3(.78,.88,.55),.45);
 float c1=texture(uTx,vec3(q*.55+uT*.012,5.)).a,c2=texture(uTx,vec3(q.yx*.63-uT*.014,5.)).a;float cs=pow(clamp(1.-abs(c1-c2)*6.,0.,1.),4.)*smoothstep(.03,.3,bd);vec3 Lw=normalize(vec3(uL.x*.75,max(uL.y,.35),uL.z*.75));
 vec3 bl=ba*(uLE*max(dot(bn,Lw),0.)*sh*(.65+1.15*cs)/PI+amb(vec3(0,1,0))*(.35+.65*pn.a));float pth=t+bd*1.1;vec3 T3=exp(-pth*vec3(1.02,.66,.86));vec3 body=vec3(.014,.020,.013)*(amb(vec3(0,1,0))*2.2+uLE*max(uL.y,0.)*sh*.3);
 vec3 col=rf*F+uLE*ggx(n,v,uL,.085+.05*uWind,.02)*sh*(1.-ice)+(bl*T3+body*(1.-T3))*(1.-F);float a=smoothstep(.0,.05,dep);
 if(ice>0.){float sc=smoothstep(.15,.55,uSnow*1.15-texture(uTx,vec3(vP.xz*vec2(.05,.11)+.2,5.)).a*.95+.1*tx.a);vec3 al=mix(vec3(.30,.38,.42)*(.6+.6*tx.a),vec3(.8,.85,.93),sc);vec3 ic=al*(uLE*max(uL.y,0.)*sh/PI+amb(vec3(0,1,0)))+rf*F*(1.-sc);col=mix(col,ic,ice);a=mix(a,.96,ice);}
 {float q=ns(vec3(vP.xz*9.+vec2(uT*1.2,uT*1.9),uT*1.4))*ns(vec3(vP.xz*23.-uT*1.6,uT));float fm=sb*smoothstep(.16,.03,dep)*smoothstep(.30,.52,q)*(1.-ice);col=mix(col,vec3(.75)*(uLE*max(uL.y,.1)*sh/PI+amb(vec3(0,1,0))),fm*.7);a=mix(a,1.,fm*.7);}
 float edg=smoothstep(-.02,.02,dep);vec3 f=fogc(col,vP);o=vec4(f,a*edg);}
