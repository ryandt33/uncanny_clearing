in vec2 vU;in vec4 vC;in vec3 vP;uniform float uTy;uniform vec3 uLc;layout(location=0)out vec4 o;
uniform sampler2D uDp;void main(){if(gl_FragCoord.z>texelFetch(uDp,ivec2(gl_FragCoord.xy),0).r)discard;float r=length(vU);
 /* cut paper: opaque paper cut-outs in display colour (final.fs passes this mode through): rain as pale blue slivers,
    snow as white flakes with a tiny shadow tone, pollen and seeds as small light pieces */
 if(uPap>.5){if(uTy<.5){if(abs(vU.x)>.8)discard;o=vec4(mix(pp(1),vec3(.88,.93,.98),step(0.,vU.x)),.9*vC.w);return;}
  if(r>.85)discard;float e=1.-.12*step(.6,r)*step(0.,vU.y);
  o=vec4((uTy<1.5?pp(2):uTy<2.5?pp(pmatch(uLc)):vec3(.95,.94,.9))*e,vC.w);return;}vec3 a=amb(vec3(0,1,0));if(uTy<.5){o=vec4(a*.9+uLE*.04,vC.w*.30*(1.-abs(vU.x))*(1.-abs(vU.y)));return;}
 if(uTy<1.5){o=vec4(a*1.25+uLE*.26*cloudSh(vP.xz),vC.w*exp(-r*r*(2.6+2.*vC.x))*smoothstep(1.,.8,r)*(.55+.45*vC.y));return;}
 if(uTy<2.5||(uTy>4.5&&uTy<5.5)){/* a leaf's outline: pointed at the tip, rounded at the stalk, a darker midrib; petals stay round */
  if(uLc.r>.6){if(r>1.)discard;}else{float y=vU.y,wl=.95*pow(max(1.-y*y,0.),.75)*(1.+.25*y);if(abs(vU.x)>wl)discard;}
  o=vec4(uLc*(.5+.6*vC.x)*(1.-.25*smoothstep(.12,0.,abs(vU.x)))*(a+uLE*.12),vC.w);return;}
 if(uTy>3.5&&uTy<4.5){o=vec4(vec3(.9)*(a*1.1+uLE*.2),vC.w*.2*(1.-vU.x*vU.x)*(1.-vU.y*vU.y));return;}
 if(uTy>5.5){o=vec4(vec3(.92)*(a*1.2+uLE*.22*cloudSh(vP.xz)),vC.w*.75*exp(-r*r*2.2)*smoothstep(1.,.7,r));return;}
 float rs=max(1.-r,0.);float ry=.35+.65*pow(abs(cos(atan(vU.y,vU.x)*4.5+vC.x*9.)),3.);o=vec4(vec3(.85)*(a+uLE*(.10+.45*pow(max(dot(normalize(vP-uCam),uL),0.),6.))),vC.w*pow(rs,1.2)*ry*.9);}
