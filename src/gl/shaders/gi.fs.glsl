// contact shade (a) and one bounce of nearby light (rgb), gathered from what the camera sees
uniform sampler2D uA,uZp,uCp;uniform vec2 uRes;uniform float uFr,uPyr; /* uPyr: taps closer than 2^uPyr half-res pixels read full resolution, farther ones the pyramid */out vec4 o;
void main(){vec2 u=gl_FragCoord.xy/uRes;float d=textureLod(uDp,u,0.).r;if(d>=.99999){o=vec4(0,0,0,1);return;}float z=zl(d);vec3 P=vpos(u,z);vec2 px=1./vec2(textureSize(uDp,0));
 vec3 r=vpos(u+vec2(px.x*2.,0),zl(textureLod(uDp,u+vec2(px.x*2.,0),0.).r))-P,l=P-vpos(u-vec2(px.x*2.,0),zl(textureLod(uDp,u-vec2(px.x*2.,0),0.).r)),t=vpos(u+vec2(0,px.y*2.),zl(textureLod(uDp,u+vec2(0,px.y*2.),0.).r))-P,b=P-vpos(u-vec2(0,px.y*2.),zl(textureLod(uDp,u-vec2(0,px.y*2.),0.).r));
 vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));n.z=-abs(n.z);vec3 up=vec3(uU.y,uV.y,uW.y);n=normalize(n+up*.45);
 float R=mix(.9,2.6,clamp(z/30.,0.,1.));float sr=clamp(R/(z*uPj.y*2.),.012,.22);float j=ign(gl_FragCoord.xy,mod(uFr,32.));float oc=0.,w=0.;vec3 g=vec3(0);vec2 as=vec2(uRes.y/uRes.x,1.);
 // Rotate by the fixed increment using one matrix rather than computing
 // 14 sets of trigonometric functions. The directions still advance by
 // 2.39996 radians and retain the original per-frame interleaved jitter.
 float a=j*(7.*2.39996);
 vec2 dir=vec2(cos(a),sin(a));
 const mat2 turn=mat2(-.7373666964,.6754926758,-.6754926758,-.7373666964);
 float invR2=3./(R*R);
 int taps=uLightScale>2.?10:14;
 for(int i=0;i<taps;i++){
  float k=(float(i)+j)/float(taps);
  vec2 offset=dir*(as*(sr*k*k)+2.*px);
  dir=turn*dir;
  vec2 q=u+offset;
  if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)continue;
  // Angular footprint in half-resolution pixels. A fixed radius in each
  // mip keeps the far gathers local, even on an ultrawide display.
  float lv=min(floor(log2(sr*(uRes.y*uLightScale*.5)*k*k+1.))-uPyr,5.);
  bool full=lv<0.;
  float dq=full?textureLod(uDp,q,0.).r:textureLod(uZp,q,lv).r;
  w+=1.;
  if(dq>=.99999)continue;
  vec3 v=vpos(q,zl(dq))-P;
  float L=length(v)+1.e-4;
  float c=dot(n,v)/L;
  float f=(1.-smoothstep(.6*R,2.5*R,L))/(1.+L*L*invR2);
  oc+=max(c-.12-.0012*z/L,0.)*f;
  if(c>0.&&f>0.){
   vec3 color=(full?textureLod(uA,q,0.):textureLod(uCp,q,lv)).rgb;
   g+=min(color,vec3(8.))*c*f;
  }
 }
 o=vec4(g/max(w,1.)*3.0,clamp(1.-oc/max(w,1.)*1.7,0.,1.));}
