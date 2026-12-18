in vec3 vP,vN,vL;flat in float vK;layout(location=0)out vec4 o;
/* water-worn stones (docs/design/materials/pebbles): mixed rock, darker and glossy where wet (a band above the water
   line, everything below it), shaded into the ground where they sit, lit by the shared light like everything else */
void main(){vec3 n=normalize(vN),v=normalize(uCam-vP);float r=fract(vK*7.31),r2=fract(vK*13.7);
 vec3 alb;float sp=ns(vL*28.+vK*50.),gr=ns(vL*9.+vK*31.);
 if(vK<.42)alb=mix(vec3(.25,.24,.22),vec3(.33,.32,.30),gr)*(1.-.35*step(.72,sp))+vec3(.12)*step(.86,ns(vL*44.+3.)); /* grey granite: speckled */
 else if(vK<.66)alb=vec3(.11,.115,.125)*(.85+.3*gr); /* dark slate and basalt */
 else if(vK<.84)alb=mix(vec3(.27,.21,.15),vec3(.34,.27,.19),gr); /* sandstone */
 else if(vK<.93)alb=mix(vec3(.24,.15,.09),vec3(.30,.20,.12),gr); /* iron-stained */
 else alb=vec3(.52,.50,.46)*(.9+.15*gr); /* quartz */
 if(vK<.66&&r2>.8)alb=mix(alb,vec3(.5,.49,.46),smoothstep(.03,.0,abs(dot(vL,normalize(vec3(r-.5,.3,r2-.5)))-.1))); /* a quartz vein */
 alb*=.88+.24*r;
 // wet: under water, and in a band above it that soaks up from the line (wider after rain)
 float hw=vP.y-WY,wet=max(hw<0.?1.:1.-smoothstep(.015,.07+.12*uWet,hw),uWet*.8);alb*=mix(1.,.58,wet);alb=mix(alb,pow(alb,vec3(1.15)),wet);
 float ro=mix(.62,.14,wet),ao=mix(.45,1.,smoothstep(-.55,.35,vL.y)); /* contact: the underside and the embedded rim are shaded */
 // Once submerged, the stone-water boundary has much lower reflectance
 // than the air-water film over a wet stone. The water shader owns that film.
 float under=1.-smoothstep(-.035,0.,hw);
 float f0=mix(mix(.035,.02,wet),.004,under);
 ro=mix(ro,.34,under);
 // Physical-scale mineral grain on near stones. Keep the tint of the rock type.
 vec2 p=(vP.xz+vP.y*vec2(-.51,.37))*2.4;
 vec2 dx=dFdx(p),dy=dFdy(p);
 float nearK=1.-smoothstep(4.,12.,length(uCam-vP));
 if(nearK>0.){
  vec3 rock=textureGrad(uTx,vec3(p,8.),dx,dy).rgb;
  vec4 grain=textureGrad(uNm,vec3(p,8.),dx,dy);
  alb*=mix(1.,mix(.65,1.17,smoothstep(.045,.215,lum(rock))),nearK);
  vec2 q=(grain.xy*2.-1.)*(.37*nearK);
  n=normalize(n+vec3(q.x,dot(q,vec2(-.51,.37)),q.y));
  ao*=mix(1.,clamp(.59+grain.a,.65,1.),nearK);
  ro=clamp(ro+(grain.a-.5)*.16*nearK,.12,.8);
 }
 vec4 cover=fld(vP.xz);
 float sn=smoothstep(.0,.04,cover.r)*smoothstep(.25,.7,n.y)*step(0.,hw);
 if(sn>0.){
  alb=mix(alb,snowAlbedo(cover),sn);ro=mix(ro,.86,sn);
  n=normalize(mix(n,normalize(vN),sn*.80));
 }
 float sh=shadow(vP,n,gl_FragCoord.xy)*cloudSh(vP.xz);float nl=max(dot(n,uL),0.);
 vec4 skyData=visibilityAt(vP);
 vec3 c=alb*(uLE*nl*sh/PI+ambientFrom(skyData,n)*ao)+uLE*sh*ggx(n,v,uL,ro,f0)*(.4+.6*wet)*(1.-sn)+envFrom(skyData,n,v,ro,f0)*ao*mix(.25,1.,wet)*(1.-.8*under)*(1.-sn);
 o=vec4(fogq(c,alb,sh,vP,vK),1);}
