// depth and colour pyramids for the GI gather: level 0 is half resolution, each level halves again. Depth keeps a
// real sample per texel (rotated-grid pick, as in Scalable Ambient Obscurance), never an average, so no tap sees a
// depth that is not in the scene; colour is the box average.
uniform sampler2D uZp,uCp,uA;uniform float uLv;layout(location=0)out vec4 oz;layout(location=1)out vec4 oc;
void main(){ivec2 p=ivec2(gl_FragCoord.xy),r=ivec2((p.y&1)^1,(p.x&1)^1);
 if(uLv<0.){ivec2 m=textureSize(uDp,0)-1;oz=vec4(texelFetch(uDp,min(p*2+r,m),0).r);oc=textureLod(uA,(vec2(p*2)+1.)/vec2(textureSize(uA,0)),0.);return;}
 // the source level is bound as the textures' only level (base = max = it), so it is fetched as level 0
 ivec2 m=textureSize(uZp,0)-1;oz=vec4(texelFetch(uZp,min(p*2+r,m),0).r);
 oc=(texelFetch(uCp,min(p*2,m),0)+texelFetch(uCp,min(p*2+ivec2(1,0),m),0)+texelFetch(uCp,min(p*2+ivec2(0,1),m),0)+texelFetch(uCp,min(p*2+1,m),0))*.25;}
