in vec3 vP,vN;in vec2 vU;in vec4 vC;flat in float vTy;in float vLy;uniform sampler2DArray uLfT;uniform vec3 uCg,uCa,uCb;uniform vec4 uLf;layout(location=0)out vec4 o;
#ifdef BAKE
layout(location=1)out vec4 o1;uniform vec3 uBr,uBf;
#endif
void main(){
#ifdef PRE
o=vec4(1);
#endif
#ifdef CLIP
if(vP.y<uClip)discard;
#endif

 if(vTy>9.5){ // geometric needle: a thin waxy cylinder, darker at the base, slightly translucent
#ifdef BAKE
  o=vec4(dot(normalize(vN),uBr)*.5+.5,vN.y*.5+.5,vC.y,1);o1=vec4(1,.3+.4*vC.x,vC.z,1);
#elif !defined(SHADOW)
  vec3 n=normalize(vN),v=normalize(uCam-vP);vec3 alb=uCg*(.72+.5*vC.x)*(.8+.35*vU.x)*vec3(1.+.12*(vC.z-.5),1.,1.-.2*(vC.z-.5));
  float sn=uSnow*smoothstep(.35,.8,n.y+.3*vC.x)*.9;alb=mix(alb,SNW,sn);
  float ao=vC.y;float sh=shadow(vP,n,gl_FragCoord.xy)*cloudSh(vP.xz);
  float d=dot(n,uL),nl=clamp(d*.8+.2,0.,1.),vl=pow(max(dot(-v,uL),0.),5.);float ro=mix(.45,.26,uWet);
  vec3 c=alb*uLE*nl*sh/PI+alb*.35*uLE*vl*sh/PI*(1.-sn)+uLE*sh*ggx(n,v,uL,ro,.04)*.35+alb*ambP(vP,n)*ao*ao+envSP(vP,n,v,ro,.04)*ao*ao*ao*.06;
  o=vec4(fogq(c,alb,sh,vP,vC.z),1);
#endif
  return;}
#ifndef NDL
 if(vTy>8.){
#ifdef BAKE
  o=vec4(dot(normalize(vN),uBr)*.5+.5,vN.y*.5+.5,.8,1);o1=vec4(0,.30+.2*vC.x,0,1);
#elif !defined(SHADOW)
  vec3 n=normalize(vN);vec3 alb=uCb*(1.+.2*vC.x)*(.9+.2*sin(vU.x*60.+vC.z*9.))*vec3(1.04,1.,.95);/* young shoots: only ~1.2x lighter and a touch warmer than old bark (docs/design/materials/twigs) */float ao=.5+.5*vC.x;/* inner, older twigs sit deep in the crown */float sn=uSnow*smoothstep(.35,.8,n.y+.3*sin(vU.x*23.+vC.x*40.));alb=mix(alb,SNW,sn);float sh=shadow(vP,n,gl_FragCoord.xy)*cloudSh(vP.xz);vec3 Am=ambP(vP,n);o=vec4(fogq(alb*(uLE*max(dot(n,uL),0.)*sh/PI+Am*ao*ao),alb,sh,vP,vC.z),1);
#endif
  return;}bool fl=vC.w>.5,nd=vTy>3.5&&!fl;vec2 uv=vec2(vU.x*.96+.02,(vU.y/1.04)*.5+.5);float L=fl?5.:floor(vTy+.5);vec4 t=texture(uLfT,vec3(uv,L));float fw=fwidth(t.a),px=max(length(dFdx(uv)),length(dFdy(uv)));float far=smoothstep(.02,.11,px);
 float al=clamp((t.a*(1.+far*(nd?.5:.3))-.5)/max(fw,.02)+.5,0.,1.);
#ifdef BAKE
 if(al<.5)discard;vec3 n=normalize(vN);o=vec4(dot(n,uBr)*.5+.5,n.y*.5+.5,vC.y*(nd?.55+.45*t.g:1.),1);o1=vec4(1,clamp(vC.x*.7+.3*t.r,0.,1.),vC.z,1);
#elif defined(PRE)
 if(al<.06)discard;o=vec4(0,0,0,al);
#elif defined(SHADOW)
 if(al<.5)discard;
#else
 if(al<.06)discard;
 vec3 n=normalize(vN),v=normalize(uCam-vP);float near=1.-smoothstep(.006,.035,px);float cav=1.;
 if(near>.01){float e=1./512.;float gx=texture(uLfT,vec3(uv+vec2(e*1.5,0),L)).g-t.g,gy=texture(uLfT,vec3(uv+vec2(0,e*1.5),L)).g-t.g;mat3 M=cotan(n,vP,uv);float s=dot(cross(dFdx(vP),dFdy(vP)),v)>0.?1.:1.;n=normalize(n-(M[0]*gx+M[1]*gy)*near*(nd?1.6:1.0)*s);cav=mix(1.,.8+.3*t.g,near);}
 if(nd)n=normalize(n+cross(normalize(dFdx(vP)*dFdy(uv).y-dFdy(vP)*dFdx(uv).y+1e-9),n)*vU.y*-.5);
 float au=smoothstep(vC.x*.55,vC.x*.55+.45,uLf.w+(t.r-.5)*.35);vec3 g=uCg*(.86+.14*vC.x+.24*t.r)*vec3(1.+.08*(vC.z-.5),1.,1.-.14*(vC.z-.5))/*per-leaf shift, small: leaves of one tree differ by ~10% (docs/design/materials/leaves)*/;vec3 ac=mix(uCa,uCb,clamp(vC.z+(t.r-.5)*.5,0.,1.))*(.62+.45*vC.x+.35*t.r);
 if(uPap>.5)au=step(.5,au);/* cut paper: a leaf is green or turned, never the muddy olive between */vec3 alb=mix(g,ac,au);vec3 tr=mix(g*vec3(1.,1.,.7),ac*vec3(1.,.9,.7),au)*mix(.95,.4,t.b);float ro=.5,f0=.04;/* transmittance ~ reflectance in green; cuticle n~1.5 */
 if(vLy>0.){alb=mix(alb,mix(vec3(.15,.095,.05),vec3(.07,.05,.032),smoothstep(.5,1.,vLy))*(.8+.4*t.r),smoothstep(0.,.5,vLy));tr*=1.-.8*vLy;}/* a fallen leaf browns and darkens with the ledger's litter under it */
 if(fl){alb=mix(vec3(.62,.30,.36),mix(vec3(.80,.60,.64),vec3(.84,.78,.78),vC.x),t.r);tr=alb*.5*(1.-.6*t.b);ro=.7;}
 else if(nd){vec3 tip=mix(vec3(1),vec3(1.5,1.45,1.05),smoothstep(.55,1.,vU.x)*smoothstep(.3,.9,uSeason*5.)*step(uSeason,.45)*.7);alb=t.r<.02&&t.g>.8?vec3(.11,.07,.042):g*tip*(.80+1.0*t.g);tr=alb*.40;ro=.55;}
 float sn=uSnow*smoothstep(.30,.70,n.y+vC.x*.25+(t.g-.5)*.3)*(nd?.92:.5);alb=mix(alb,SNW,sn);tr*=1.-sn;ro=mix(ro,.85,sn);
 float ao=vC.y*cav;float sh=shadow(vP,n,gl_FragCoord.xy)*cloudSh(vP.xz);float d=dot(n,uL);float nl=clamp(d*.88+.12,0.,1.),bk=max(-d,0.)/* light through the leaf only when the sun is behind it: no glow floor */;float vl=pow(max(dot(-v,uL),0.),5.);
 ro=mix(ro,.26,uWet*.7);ro=mix(ro,.9,far*(1.-uWet*.5));/* specular AA: a leaf a few pixels across averages many facets, its glint goes broad and faint */vec3 c=alb*uLE*nl*sh/PI+tr*uLE*(bk+vl*.6)*sh/PI*mix(.6,1.,ao)+uLE*sh*ggx(n,v,uL,ro,f0)*cav*(nd?.4:.7)*(1.-.6*far)+(alb+tr*.3)*ambP(vP,n)*ao*ao+envSP(vP,n,v,ro,f0)*ao*(nd?.3:.5); // the cuticle's sheen, near physical: it greys sunlit and sky-lit foliage
 o=vec4(fogq(c,alb,sh,vP,vC.z),al);
#endif
#endif
}
