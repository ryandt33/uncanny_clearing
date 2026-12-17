// cut-paper pass 1 (low res, a texel is 4 px at 1080p): the mean colour of each texel's footprint, and its log2
// view depth (the nearest of four taps, so thin near things keep their depth)
uniform sampler2D uA;uniform vec2 uRes;out vec4 o;
void main(){vec2 u=gl_FragCoord.xy/uRes,h=.25/uRes;vec3 c=vec3(0);float z=1e9;
 for(int y=0;y<4;y++)for(int x=0;x<4;x++){vec2 q=u+(vec2(x,y)-1.5)*h;c+=textureLod(uA,q,0.).rgb;}
 for(int k=0;k<4;k++){vec2 q=u+vec2(k&1,k>>1)*h*2.-h;float d=textureLod(uDp,q,0.).r;z=min(z,d>.99999?1e4:zl(d));/* the sky sits about 3 octaves behind the far woods, not 7 */}
 o=vec4(c/16.,log2(clamp(z,.1,1e3)));}
