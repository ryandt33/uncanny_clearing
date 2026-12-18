// temporal supersampling: reproject last frame, clip it to what this pixel's neighbours allow
uniform sampler2D uA,uB;uniform vec2 uRes;uniform mat4 uPV;uniform float uMixK;out vec4 o;
vec3 tm(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 um(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),1e-3);}
vec3 yc(vec3 c){return vec3(dot(c,vec3(.25,.5,.25)),dot(c,vec3(.5,0,-.5)),dot(c,vec3(-.25,.5,-.25)));}vec3 cy(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
uniform float uExp,uStill;
void main(){vec2 u=gl_FragCoord.xy/uRes,p=1./uRes;vec3 c=vec3(0),m=vec3(0),m2=vec3(0);float dn=1.;vec2 bd=vec2(0);float w=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  if(uLightScale>3.&&abs(x)+abs(y)>1)continue;
  vec2 q=u+vec2(x,y)*p;vec3 s=yc(tm(textureLod(uA,q,0.).rgb*uExp));m+=s;m2+=s*s;vec2 r=vec2(x,y)-uJt*uRes*.5;float k=exp(-3.2*dot(r,r));c+=s*k;w+=k;
  if(uStill<.5){
   float d=textureLod(uDp,q,0.).r;if(d<dn){dn=d;bd=vec2(x,y)*p;}
  }
 }
 float taps=uLightScale>3.?5.:9.;c/=w;m/=taps;m2=sqrt(max(m2/taps-m*m,0.));
 // The kernel above reconstructs the unjittered pixel. History and uPV
 // are also unjittered. Removing jitter again via vpos() makes a stationary
 // silhouette swim across its history on each of the 16 camera samples.
 // With identical unjittered view projections the reprojection is the
 // pixel centre for every depth. The cubic filter has one unit tap there.
 float k=uMixK;
 vec3 H;
 if(uStill>.5)H=texelFetch(uB,ivec2(gl_FragCoord.xy),0).rgb;
 else{
 vec3 ray=vec3(((u+bd)*2.-1.)*uPj.xy,1.);
 vec3 P=uCm+wdir(ray*(dn>=.99999?600.:zl(dn)));
 vec4 h=uPV*vec4(P,1);
 vec2 q=h.xy/h.w*.5+.5-bd;if(h.w<=0.||q.x<0.||q.y<0.||q.x>1.||q.y>1.)k=1.;
 vec2 sp=q*uRes,tc=floor(sp-.5)+.5,f=sp-tc;vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),wm=w1+w2,tm1=(tc+w2/wm)*p,t0=(tc-1.)*p,t3=(tc+2.)*p;
 H=textureLod(uB,vec2(tm1.x,t0.y),0.).rgb*wm.x*w0.y+textureLod(uB,vec2(t0.x,tm1.y),0.).rgb*w0.x*wm.y+textureLod(uB,tm1,0.).rgb*wm.x*wm.y+textureLod(uB,vec2(t3.x,tm1.y),0.).rgb*w3.x*wm.y+textureLod(uB,vec2(tm1.x,t3.y),0.).rgb*wm.x*w3.y;H/=wm.x*w0.y+w0.x*wm.y+wm.x*wm.y+w3.x*wm.y+wm.x*w3.y;
 }
 vec3 hy=yc(tm(max(H,0.)*uExp));vec3 e=m2*1.1+1e-4;vec3 dv=hy-m;vec3 a=abs(dv/e);float mx=max(a.x,max(a.y,a.z));if(mx>1.)hy=m+dv/mx;
 vec3 r=mix(hy,c,k);o=vec4(max(um(clamp(cy(r),0.,.999)),0.)/uExp,1);}
