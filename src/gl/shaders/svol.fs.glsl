// sky visibility volume (bake): for each cell of an 80x80x16 grid (2 m across, 1.5 m tall, layers measured up from the
// ground) march rays over the upper hemisphere through the crown density atlas and the terrain, and store the
// transmittance to the sky as linear SH (c0, c1.xyz): V(w) ~ .282095*c0 + .488603*dot(c1,w). Layout: 4x4 tiles of 80x80,
// tile k = layer k. Recomputed only when the woods change (growth, season), never per frame.
uniform float uRays;uniform sampler2D uDn,uHt;out vec4 o;
float hT(vec2 x){return textureLod(uHt,clamp(x/160.+.5,0.,1.),0.).r;}
float dens(vec3 p){float th=hT(p.xz),yr=p.y-th;if(yr<0.)return 1e3;
 // outside the 160 m square it is all wood: crowns up to about 16 m, open trunk space under them
 if(abs(p.x)>79.||abs(p.z)>79.)return yr<3.?.05:yr<17.?.32:0.;
 float kf=yr/1.5-.5;if(kf>15.5)return 0.;kf=clamp(kf,0.,15.);float k0=floor(kf),k1=min(k0+1.,15.);
 vec2 c=clamp((p.xz+80.)*.5,.5,79.5);
 vec2 a=(vec2(mod(k0,4.),floor(k0/4.))*80.+c)/320.,b=(vec2(mod(k1,4.),floor(k1/4.))*80.+c)/320.;
 return mix(textureLod(uDn,a,0.).r,textureLod(uDn,b,0.).r,kf-k0)*2.;}
void main(){ivec2 q=ivec2(gl_FragCoord.xy);ivec2 t=q/80,c=q-t*80;float k=float(t.y*4+t.x);
 vec2 xz=-80.+(vec2(c)+.5)*2.;vec3 P=vec3(xz.x,hT(xz)+(k+.5)*1.5,xz.y);
 int N=int(uRays);float c0=0.;vec3 c1=vec3(0);float j=h3(ivec3(q,7))*6.2831853;
 for(int i=0;i<N;i++){float z=(float(i)+.5)/float(N),r=sqrt(1.-z*z),f=float(i)*2.3999632+j;vec3 d=vec3(r*cos(f),z,r*sin(f));
  float T=1.,s=.6,ds=.5;for(int n=0;n<28;n++){float sg=dens(P+d*s);if(sg>100.){T=0.;break;}T*=exp(-sg*ds);s+=ds;ds=.45+.14*s;if(T<.01||s>110.)break;}
  c0+=T*.282095;c1+=T*.488603*d;}
 float w=6.2831853/float(N);o=vec4(c0*w,c1*w);}
