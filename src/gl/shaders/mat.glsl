uniform sampler2DArray uNm;
mat3 cotan(vec3 N,vec3 p,vec2 uv){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(uv),d=dFdy(uv);vec3 bp=cross(b,N),ap=cross(N,a);vec3 T=bp*c.x+ap*d.x,B=bp*c.y+ap*d.y;float s=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));return mat3(T*s,B*s,N);}
// GGX with height-correlated visibility; cavities block highlights
float ggx(vec3 n,vec3 v,vec3 l,float r,float f0){vec3 h=normalize(v+l);float a=r*r,a2=a*a,nh=max(dot(n,h),0.),nl=max(dot(n,l),0.),nv=max(dot(n,v),.03),d=nh*nh*(a2-1.)+1.;float V=.5/(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2)+1e-4);return min(a2/(PI*d*d)*V*(f0+(1.-f0)*pow(1.-max(dot(v,h),0.),5.))*nl,8.);}
vec3 envS(vec3 n,vec3 v,float r,float f0){float nv=clamp(abs(dot(n,v)),.12,1.);float F=f0+(max(1.-r,f0)-f0)*pow(1.-nv,5.);vec3 R=reflect(-v,n);vec3 D=R+vec3(0,.05+.5*r,0);return (uQuality.x>0.?skyLookup(D,1.):skyL(normalize(D),2.+5.*r).rgb)*F*smoothstep(-.5,.4,R.y);}
// the sky reflection seen through the canopy: what the sky-visibility volume lets through along the mirror direction
vec3 envFrom(vec4 c,vec3 n,vec3 v,float r,float f0){vec3 R=reflect(-v,n);return envS(n,v,r,f0)*skyVisFrom(c,normalize(R+vec3(0,.3,0)));}
// parallax occlusion: walk the view ray through the height field, then walk towards the sun for self-shadow
vec2 pom(vec2 uv,float L,vec3 V,float dep,vec2 dx,vec2 dy,float n,out float h){dep*=smoothstep(.06,.42,V.z);vec2 st=V.xy/max(V.z,.22)*dep/n;float z=1.,dz=1./n,ph=1.,pz=1.;vec2 u=uv;h=textureGrad(uTx,vec3(u,L),dx,dy).a;for(int i=0;i<40;i++){if(h>=z||float(i)>=n)break;ph=h;pz=z;u-=st;z-=dz;h=textureGrad(uTx,vec3(u,L),dx,dy).a;}vec2 ua=u+st;float za=z+dz;if(z<1.)for(int i=0;i<5;i++){vec2 um=(u+ua)*.5;float zm=(z+za)*.5,hm=textureGrad(uTx,vec3(um,L),dx,dy).a;if(hm>=zm){u=um;z=zm;h=hm;}else{ua=um;za=zm;}}return u;} // binary refinement between the last two march samples: no terraces
float pomSh(vec2 uv,float L,vec3 l,float h,float dep,vec2 dx,vec2 dy){if(l.z<=.02)return 0.;vec2 st=l.xy/max(l.z,.2)*dep*.16;float s=1.;for(int i=1;i<=6;i++){float f=float(i);float z=h+f*.16;if(z>1.)break;s=min(s,1.-clamp((textureGrad(uTx,vec3(uv+st*f,L),dx,dy).a-z)*5.,0.,1.));}return s;}
// rough diffuse (Oren-Nayar, qualitative): bark and other coarse surfaces flatten and back-scatter instead of
// shading like smooth Lambertian plastic; s is the facet slope spread in radians
float onD(vec3 n,vec3 v,vec3 l,float s){float nl=dot(n,l);if(nl<=0.)return 0.;float nv=max(dot(n,v),1e-3),s2=s*s,A=1.-.5*s2/(s2+.33),B=.45*s2/(s2+.09);
 float g=max(0.,dot(normalize(v-n*nv+1e-5),normalize(l-n*nl+1e-5)));float lo=min(nl,nv),hi=max(nl,nv);return nl*(A+B*g*sqrt(max(0.,1.-lo*lo))*sqrt(max(0.,1.-hi*hi))/hi);}
