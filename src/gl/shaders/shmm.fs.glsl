// shadow tile bounds, in two stages so each pixel does little work: stage 0 takes the min and max depth of each 4x4
// block of the shadow atlas; stage 1 takes 4x4 of those (a 16x16 tile) widened to the 3x3 neighbourhood of tiles,
// so one lookup bounds every tap shTap() can take around a point in that tile
uniform sampler2D uShD;uniform float uSt;out vec4 o;
#ifdef WGPU
// tools/wgsl.mjs replaces this body with textureGather (the GLSL front end it uses has none)
vec4 gath(vec2 u){return vec4(textureLod(uShD,u,0.).r);}
#endif
void main(){ivec2 p=ivec2(gl_FragCoord.xy);float lo=1.,hi=0.;
 if(uSt<.5){ivec2 b=p*4;
#ifdef WGPU
  vec2 r=1./vec2(textureSize(uShD,0)); // four texels per fetch where the API has gather (WebGPU): see gath()
  for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec4 g=gath(vec2(b+ivec2(2*x+1,2*y+1))*r);lo=min(lo,min(min(g.x,g.y),min(g.z,g.w)));hi=max(hi,max(max(g.x,g.y),max(g.z,g.w)));}
#else
  for(int y=0;y<4;y++)for(int x=0;x<4;x++){float d=texelFetch(uShD,b+ivec2(x,y),0).r;lo=min(lo,d);hi=max(hi,d);}
#endif
 }
 else{ivec2 m=textureSize(uShD,0)-1;for(int y=-4;y<8;y++)for(int x=-4;x<8;x++){vec2 t=texelFetch(uShD,clamp(p*4+ivec2(x,y),ivec2(0),m),0).rg;lo=min(lo,t.x);hi=max(hi,t.y);}}
 o=vec4(lo,hi,0,1);}
