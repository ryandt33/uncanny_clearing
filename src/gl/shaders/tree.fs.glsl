in vec3 vP,vN;in vec2 vU;in float vR;in vec3 vO;uniform float uBk,uBarkPx;uniform vec3 uBc;layout(location=0)out vec4 o;
#ifdef BAKE
layout(location=1)out vec4 o1;uniform vec3 uBr,uBf;
#endif
void main(){
#ifdef CLIP
if(vP.y<uClip)discard;
#endif

#ifdef BAKE
 vec3 n=normalize(vN);vec4 t=texture(uTx,vec3(vU,uBk));o=vec4(0,clamp(lum(t.rgb)*3.2,0.,1.),.85,1);o1=vec4(dot(n,uBr)*.5+.5,n.y*.5+.5,0,1);
#elif !defined(SHADOW)
 vec3 N=normalize(vN),v=normalize(uCam-vP);float dc=length(uCam-vP);mat3 M=cotan(N,vP,vU);vec2 uv=vU,dx=dFdx(vU),dy=dFdy(vU);float big=smoothstep(.035,.11,vR),ps=1.;
 vec4 base=textureGrad(uTx,vec3(vU,uBk),dx,dy);
 float h0=base.a;
 // A width floor keeps subpixel stems visible. It should never make their
 // material as expensive as that of a trunk with visible bark fissures.
 float footprint=uBarkPx>0.?dc/uBarkPx:0.;
 float thin=smoothstep(.003,.009,footprint)*(1.-smoothstep(.7,2.,vR/max(footprint,1e-5)));
 big*=1.-thin;
 // parallax with self-shadow through the bark relief: deep fissures for oak and pine, shallow on the smooth barks
 if(vR>.04&&big>0.){float k=big;float dp=(uBk<.5?.029:uBk<1.5?.010:uBk<2.5?.016:.034)*k;vec3 V=v*M;
#ifndef SHELL
 // Use the projected ray footprint to choose the step count. A subpixel
 // shift only needs the original height. Keep the binary refinement for relief.
 vec2 ray=V.xy/max(V.z,.22)*dp*smoothstep(.06,.42,V.z);
 float span=length(ray)/max(max(length(dx),length(dy)),1e-6);
 float steps=mix(40.,16.,clamp(V.z,0.,1.));
 if(uBarkPx>0.&&span<.6)uv-=ray*(1.-h0);
 else uv=pom(vU,uBk,V,dp,dx,dy,uBarkPx>0.?min(steps,ceil(4.+span*1.7)):steps,h0);
#endif
ps=mix(1.,pomSh(uv,uBk,uL*M,h0,dp,dx,dy),k);}
 vec4 t=base;
#ifndef SHELL
 if(vR>.04&&big>0.)t=textureGrad(uTx,vec3(uv,uBk),dx,dy);
#endif
 vec4 m=textureGrad(uNm,vec3(uv,uBk),dx,dy);vec3 tn=vec3(m.xy*2.-1.,0.);tn.xy*=mix(.46,1.,big);
 float pu=uBk>2.5&&uBk<3.5?smoothstep(5.,9.,vO.y)*big:0.;tn.xy*=1.-.5*pu; // pine: thin papery orange flakes up the stem
 // grit: a fine grain/fibre layer at six times the bark's scale keeps close views gritty instead of smeared
 float gk=1.-smoothstep(.0025,.0065,footprint);vec4 gm=vec4(.5,.5,.9,.5),gt=vec4(.5);if(gk>.01){vec2 gu=uv*6.3+vec2(.37,.11)*uBk;gm=textureGrad(uNm,vec3(gu,10.),dx*6.3,dy*6.3);gt=textureGrad(uTx,vec3(gu,10.),dx*6.3,dy*6.3);tn.xy+=(gm.xy*2.-1.)*.42*gk*mix(.4,1.,big);}
 tn.z=sqrt(max(1.-dot(tn.xy,tn.xy),.06));vec3 n=normalize(M*tn);
 vec3 alb=mix(uBc*(.75+.6*t.a),t.rgb,smoothstep(.003,.020,vR));alb*=mix(1.,.82+.36*gt.r,gk*.85);
 alb=mix(alb,vec3(.40,.19,.085)*(.72+.5*t.a)*(.8+.4*gt.r),pu*.8);
 float cav=mix(1.,m.a*1.25,.75+.2*big);float ro=mix(.96,m.b,big);
 {float sp=texture(uTx,vec3(vU*5.3,5.)).a;alb*=.84+.32*sp; // slow mottling
  if(big>0.){float st=smoothstep(.55,.82,textureGrad(uTx,vec3(vU.x*2.3,vU.y*.11+.3,5.),dx*vec2(2.3,.11),dy*vec2(2.3,.11)).a);alb*=1.-.28*st*big;} // rain tracks run down the stem
  if(vR>.02&&vO.y<5.){float al=smoothstep(.15,.75,dot(N.xz,vec2(.25,-.97))+.5*(textureGrad(uTx,vec3(vU*1.7+.3,5.),dx*1.7,dy*1.7).a-.5))*(1.-smoothstep(1.,5.,vO.y))*smoothstep(.02,.06,vR); // green algae dust on the shaded north side
  alb=mix(alb,mix(alb,vec3(.075,.10,.045),.6)*(.8+.4*t.a),al*.20);}}
 // moss creeps in from the crevices on the shaded, upward side
 float ms=0.;
 vec2 moss=vP.xz*.35+vP.y*.4,mdx=dFdx(moss),mdy=dFdy(moss);
 if(vR>.02){
 float mk=textureGrad(uTx,vec3(moss,5.),mdx,mdy).a;ms=smoothstep(.0,.22,(mk-.66)+.30*N.y-.045*vO.y+.10*uWet-.28*(t.a-.5)+.04)*smoothstep(.02,.08,vR);if(ms>.01){vec4 mt=textureGrad(uTx,vec3(vU*2.3,9.),dx*2.3,dy*2.3),mn=textureGrad(uNm,vec3(vU*2.3,9.),dx*2.3,dy*2.3);vec3 q=vec3((mn.xy*2.-1.)*1.3,1.);alb=mix(alb,mt.rgb,ms);n=normalize(mix(n,normalize(M*q),ms*.8));cav=mix(cav,.5+.6*mn.a,ms);ro=mix(ro,.97,ms);}}
 alb*=1.-.38*uWet;ro=mix(ro,.52,uWet*.7*(1.-ms*.5));
 // snow catches on ledges in clumps, never as a continuous stripe
 float cl=uSnow>0.?texture(uTx,vec3(vP.xz*1.7+vP.y*1.1,5.)).a:.5;float sn=uSnow*smoothstep(.0,.16,N.y-.50+(cl-.5)*1.1+(t.a-.5)*.35+.2*(uSnow-.6));alb=mix(alb,SNW,sn);ro=mix(ro,.85,sn);cav=mix(cav,1.,sn);
 // Bark crevices are buried beneath a cap of smooth snow.
 if(sn>0.){n=normalize(mix(n,N,.84*sn));ps=mix(ps,1.,sn);}
 // crevices: light reaching the floor of a fissure is mostly blocked by its walls
 float cr=mix(1.,mix(.32,1.,smoothstep(.08,.55,h0))*mix(.75,1.,gm.a),big*(1.-sn));
 float ao=cav*cr*mix(.5,1.,smoothstep(0.,.5,vO.y))*(uSVon>.5?1.:1.-.45*smoothstep(1.5,4.,vO.y));float sh=shadow(vP,N,gl_FragCoord.xy)*cloudSh(vP.xz)*ps*smoothstep(-.05,.12,dot(N,uL));
 float nl=onD(n,v,uL,mix(.25,.55,big)*(1.-.6*uWet))*mix(1.,cr,.6);
 vec4 skyData=visibilityAt(vP);
 vec3 Am=ambientFrom(skyData,n);Am=mix(Am,vec3(lum(Am))*vec3(.97,1.,1.05),.55);vec3 c=alb*(uLE*nl*sh/PI+Am*ao)+uLE*sh*ggx(n,v,uL,ro,.03)*cav*cav*cr*(.12+.88*uWet)*(1.-sn)+envFrom(skyData,n,v,ro,.03)*ao*cav*(.012+.5*uWet)*(1.-sn);o=vec4(fogq(c,uBc,sh,vP,.37)/* paper: one flat bark colour, not its texture */,1);
#endif
}
