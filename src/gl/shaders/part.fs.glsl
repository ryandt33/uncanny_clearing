in vec2 vU;
in vec4 vC;
in vec3 vP;
uniform float uTy;
uniform vec3 uLc;
uniform sampler2D uDp;
layout(location=0)out vec4 o;

// Thin diffuse particles inherit the light at their position, including
// the canopy, sun shadows, the colour of the sky and intervening air.
vec3 localLight(float transmission){
 vec3 up=vec3(0,1,0);
 float sun=cloudSh(vP.xz)*shadow(vP,up,gl_FragCoord.xy);
 float back=max(dot(normalize(vP-uCam),uL),0.);
 return ambP(vP,up)+uLE*sun*(.145+.07*max(uL.y,0.)+transmission*back*back);
}

void main(){
 float dz=texelFetch(uDp,ivec2(gl_FragCoord.xy),0).r-gl_FragCoord.z;
 if(dz<0.)discard;
 float r2=dot(vU,vU);
 int kind=int(uTy+.5);
 if(uPap>.5){
  if(kind==0){
   if(abs(vU.x)>.8)discard;
   o=vec4(mix(pp(1),vec3(.88,.93,.98),step(0.,vU.x)),.9*vC.w);return;
  }
  if(r2>.85*.85)discard;
  float e=1.-.12*step(.36,r2)*step(0.,vU.y);
  o=vec4((kind==1?pp(2):kind==2?pp(pmatch(uLc)):vec3(.95,.94,.9))*e,vC.w);
  return;
 }
 if(kind==0){
  o=vec4(amb(vec3(0,1,0))*.9+uLE*.04,vC.w*.30*(1.-abs(vU.x))*(1.-abs(vU.y)));
  return;
 }
 if(kind==1||kind==4||kind==6){
  // Approximate the view-space clearance at an intersection. The projection
  // uses a 12 cm near plane. Fade right at a bough, the pond or the ground.
  float gap=dz/(.12002*gl_FragCoord.w*gl_FragCoord.w);
  float a=vC.w*smoothstep(0.,kind==1?.044:.12,gap);
  if(kind==1){
   // A softly feathered, asymmetric aggregate with no hot centre. A nearby
   // flake is defocused while distant subpixel flakes retain their coverage.
   float edge=r2+vU.x*vU.y*(vC.y-.5)*.58+.19*vU.y*(vC.x-.5)+.075*vU.x*sin(vU.y*7.+vC.y*22.);
   float blur=1.-smoothstep(.28,1.65,vC.z);
   a*=(.69+.29*vC.y)*(1.-smoothstep(.16-.22*blur,.99,edge));
  }else if(kind==4)a*=.16*(1.-vU.x*vU.x)*(1.-vU.y*vU.y);
  else a*=.57*(1.-smoothstep(.02,.96,r2));
  if(a<.004)discard;
  vec3 light=localLight(.10);
  if(kind==1)light+=amb(vec3(0,1,0))*.115; // skylight scattered through the flake
  o=vec4(fogc(SNW*light,vP),a);
  return;
 }
 if(kind==2||kind==5){
  float vein=1.;
  if(kind==2){if(r2>1.)discard;}
  else{
   float y=vU.y,wl=.95*pow(max(1.-y*y,0.),.75)*(1.+.25*y);
   if(abs(vU.x)>wl)discard;
   vein=.77+.23*smoothstep(0.,.12,abs(vU.x));
  }
  vec3 tint=kind==5?mix(vec3(1.1,.52,.28),vec3(1.42,1.22,.63),vC.y):vec3(1.);
  o=vec4(fogc(uLc*tint*(.63+.77*vC.x)*vein*localLight(.17),vP),vC.w);
  return;
 }
 float rs=max(1.-sqrt(r2),0.);
 float ry=.35+.65*pow(abs(cos(atan(vU.y,vU.x)*4.5+vC.x*9.)),3.);
 o=vec4(vec3(.85)*(amb(vec3(0,1,0))+uLE*(.10+.45*pow(max(dot(normalize(vP-uCam),uL),0.),6.))),vC.w*pow(rs,1.2)*ry*.9);
}
