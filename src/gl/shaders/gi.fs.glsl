// contact shade (a) and one bounce of nearby light (rgb), gathered from what the camera sees
uniform sampler2D uA,uZp,uCp;uniform vec2 uRes;uniform float uFr,uPyr; /* uPyr: taps closer than 2^uPyr half-res pixels read full resolution, farther ones the pyramid */out vec4 o;
void main(){vec2 u=gl_FragCoord.xy/uRes;float d=textureLod(uDp,u,0.).r;if(d>=.99999){o=vec4(0,0,0,1);return;}float z=zl(d);vec3 P=vpos(u,z);vec2 px=1./vec2(textureSize(uDp,0));
 vec3 r=vpos(u+vec2(px.x*2.,0),zl(textureLod(uDp,u+vec2(px.x*2.,0),0.).r))-P,l=P-vpos(u-vec2(px.x*2.,0),zl(textureLod(uDp,u-vec2(px.x*2.,0),0.).r)),t=vpos(u+vec2(0,px.y*2.),zl(textureLod(uDp,u+vec2(0,px.y*2.),0.).r))-P,b=P-vpos(u-vec2(0,px.y*2.),zl(textureLod(uDp,u-vec2(0,px.y*2.),0.).r));
 vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));n.z=-abs(n.z);vec3 up=vec3(uU.y,uV.y,uW.y);n=normalize(n+up*.45);
 float R=mix(.9,2.6,clamp(z/30.,0.,1.));float sr=clamp(R/(z*uPj.y*2.),.012,.22);float j=ign(gl_FragCoord.xy,mod(uFr,32.));float oc=0.,w=0.;vec3 g=vec3(0);vec2 as=vec2(uRes.y/uRes.x,1.);
 for(int i=0;i<14;i++){float k=(float(i)+j)/14.,a=(float(i)+j*7.)*2.39996;vec2 q=u+vec2(cos(a),sin(a))*as*sr*k*k+px*vec2(cos(a),sin(a))*2.;if(q.x<0.||q.y<0.||q.x>1.||q.y>1.)continue;float lv=clamp(floor(log2(max(length((q-u)*uRes),1.)))-uPyr,-1.,5.);bool fr=lv<0.;float dq=fr?textureLod(uDp,q,0.).r:textureLod(uZp,q,lv).r;float zq=zl(dq);vec3 v=vpos(q,zq)-P;float L=length(v)+1e-4;float c=dot(n,v)/L;float f=1./(1.+L*L/(R*R)*3.);f*=smoothstep(R*2.5,R*.6,L);
  oc+=max(c-.12-.0012*z/L,0.)*f;if(dq<.99999)g+=min((fr?textureLod(uA,q,0.):textureLod(uCp,q,lv)).rgb,vec3(8.))*max(c,0.)*f;w+=1.;}
 o=vec4(g/max(w,1.)*3.0,clamp(1.-oc/max(w,1.)*1.7,0.,1.));}
