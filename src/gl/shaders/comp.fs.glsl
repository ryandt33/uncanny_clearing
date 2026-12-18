uniform sampler2D uA,uB,uC;uniform vec2 uRes;uniform vec3 uLE;uniform float uGI,uFd;out vec4 o;
void main(){vec2 u=gl_FragCoord.xy/uRes;vec4 s=textureLod(uA,u,0.);float d=textureLod(uDp,u,0.).r,z=zl(d);vec4 g=vec4(0);float v=0.,w=0.;vec2 p=1./vec2(textureSize(uB,0));
 if(uLightScale>2.){
  // Joint bilateral upsampling. Fetch the four texel centres, preserving
  // geometrical edges even when the light buffers have odd dimensions.
  vec2 st=u*vec2(textureSize(uB,0))-.5;
  vec2 f=fract(st);
  for(int i=0;i<4;i++){
   vec2 corner=vec2(i&1,i>>1);
   vec2 q=(floor(st)+corner+.5)*p;
   vec2 wt=mix(1.-f,f,corner);
   vec2 air=textureLod(uC,q,0.).rg;
   float zq=air.y;
   float k=(.0001+wt.x*wt.y)*(exp(-abs(zq-z)/(z*.06+.05))+1e-4);
   g+=k*textureLod(uB,q,0.);
   v+=k*air.x;
   w+=k;
  }
 }else for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 q=u+vec2(x,y)*p*1.5;float zq=zl(textureLod(uDp,q,0.).r);float k=exp(-abs(zq-z)/(z*.06+.05))*(x==0&&y==0?2.:1.)+1e-4;g+=k*textureLod(uB,q,0.);v+=k*textureLod(uC,q,0.).r;w+=k;}g/=w;v/=w;
 vec3 c=s.rgb;if(d<.99999){float f=uGI;float mx=max(c.r,max(c.g,c.b))+1e-4;vec3 al=c/mx;float ao=mix(1.,mix(.18,1.,g.a),f);vec3 aoc=mix(vec3(ao),vec3(1),.35*al*(1.-ao));c=c*aoc+g.rgb*al*.62*f;}
 c+=uLE*v;o=vec4(c,s.a);}
