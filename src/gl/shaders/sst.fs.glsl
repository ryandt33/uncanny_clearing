// style pass 1 (half res): the smoothed structure tensor of the tone-mapped image, for the anisotropic Kuwahara and
// stroke direction in sty.fs. xyz = (gx.gx, gx.gy, gy.gy) of the colour gradient, Gaussian-weighted over 5x5 taps.
uniform sampler2D uA;uniform vec2 uRes;out vec4 o;
void main(){vec2 u=gl_FragCoord.xy/uRes,p=1./vec2(textureSize(uA,0));vec3 T=vec3(0);float W=0.;
 for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec2 q=u+vec2(x,y)*p*2.;float w=exp(-float(x*x+y*y)*.25);
  vec3 gx=textureLod(uA,q+vec2(p.x,0),0.).rgb-textureLod(uA,q-vec2(p.x,0),0.).rgb,gy=textureLod(uA,q+vec2(0,p.y),0.).rgb-textureLod(uA,q-vec2(0,p.y),0.).rgb;
  T+=w*vec3(dot(gx,gx),dot(gx,gy),dot(gy,gy));W+=w;}
 o=vec4(T/W*.25,1);}
