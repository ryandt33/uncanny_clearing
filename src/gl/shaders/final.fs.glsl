uniform sampler2D uA,uB,uC;uniform float uLT,uPap,uBloom;uniform vec4 uAlA;uniform vec2 uRes;uniform float uExp,uFr,uSat,uSh2,uZone;uniform vec3 uAgx;uniform vec3 uTn;out vec4 o;
vec3 agx(vec3 v){v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v;
 v=clamp((log2(max(v,1e-10))-uAgx.x)/uAgx.y,0.,1.);vec3 a=v*v,b=a*a;v=15.5*b*a-40.14*b*v+31.96*b-6.868*a*v+.4298*a+.1191*v-.00232;
 v=pow(max(v,0.),vec3(uAgx.z));float l=dot(v,vec3(.2126,.7152,.0722));v=l+uSat*(v-l);
 return mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v;}
void main(){vec2 u=gl_FragCoord.xy/uRes;vec3 c=textureLod(uA,u,0.).rgb;if(uPap>.5){o=vec4(c,1);return;}/* cut-paper pieces are display colours already */vec2 p=1./vec2(textureSize(uA,0));
 vec3 b=(textureLod(uA,u+vec2(p.x,0),0.).rgb+textureLod(uA,u-vec2(p.x,0),0.).rgb+textureLod(uA,u+vec2(0,p.y),0.).rgb+textureLod(uA,u-vec2(0,p.y),0.).rgb)*.25;
 if(uAlA.x>.5){c=hrot(c,uAlA.y,1.15);b=hrot(b,uAlA.y,1.15);}/* alien: the whole world's light turned to another hue */c=c*uExp;b*=uExp;vec3 sh=c/(1.+c)-b/(1.+b);c=max(c*(1.+clamp(sh*uSh2,-.55,.65)),0.);
 /* local tone mapping (camera, P8): the eye opens up large shaded areas. From the blurred log luminance (bloom chain alpha, 1/16 res)
    regions below middle grey are lifted by a fraction of their deficit, capped; highlights are left alone, so no bright halos */
 {float bL=textureLod(uC,u,0.).a;c*=exp2(clamp((log2(.18)-bL)*uLT,0.,1.6));}
 c+=textureLod(uB,u,0.).rgb*uBloom;c*=uTn;
 if(uZone>.5){float z=log2(max(lum(c),1e-6)/.18)+5.;int k=int(clamp(floor(z+.5),0.,10.)); // Adams zones: V = middle grey
  const vec3 Z[11]=vec3[11](vec3(0),vec3(.2,0,.35),vec3(.1,.1,.75),vec3(0,.45,.9),vec3(0,.7,.55),vec3(.5,.5,.5),vec3(.55,.85,.1),vec3(1,.9,0),vec3(1,.55,0),vec3(1,.1,.1),vec3(1));
  o=vec4(Z[k]*(.75+.25*fract(z+.5)),1);return;}vec2 v=u-.5;c*=1.-.5*dot(v,v);c=clamp(agx(c),0.,1.);{float l=lum(c);c+=mix(vec3(-.006,.002,.012),vec3(.012,.004,-.012),smoothstep(.15,.8,l))*(1.-abs(l*2.-1.)*.6);c=clamp(c,0.,1.);}
 c+=(h3(ivec3(gl_FragCoord.xy,int(uFr)))-.5)*.016;o=vec4(c,1);}
