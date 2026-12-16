in vec2 vU;in vec4 vC;in vec3 vP;uniform float uTy;uniform vec3 uLc;layout(location=0)out vec4 o;
uniform sampler2D uDp;void main(){if(gl_FragCoord.z>texelFetch(uDp,ivec2(gl_FragCoord.xy),0).r)discard;float r=length(vU);vec3 a=amb(vec3(0,1,0));if(uTy<.5){o=vec4(a*.9+uLE*.04,vC.w*.30*(1.-abs(vU.x))*(1.-abs(vU.y)));return;}
 if(uTy<1.5){o=vec4(a*1.25+uLE*.26*cloudSh(vP.xz),vC.w*exp(-r*r*(2.6+2.*vC.x))*smoothstep(1.,.8,r)*(.55+.45*vC.y));return;}
 if(uTy<2.5){if(r>1.)discard;o=vec4(uLc*(.5+.6*vC.x)*(a+uLE*.12),vC.w);return;}
 float rs=max(1.-r,0.);float ry=.35+.65*pow(abs(cos(atan(vU.y,vU.x)*4.5+vC.x*9.)),3.);o=vec4(vec3(.85)*(a+uLE*(.10+.45*pow(max(dot(normalize(vP-uCam),uL),0.),6.))),vC.w*pow(rs,1.2)*ry*.9);}
