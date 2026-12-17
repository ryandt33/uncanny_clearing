// cut-paper pass 2 (low res): an edge-aware blur of the colour, weighted by depth similarity, so the colour field
// is smooth within an object and keeps its silhouette; the sheets are cut from this field in sty.fs.
// The depth is blurred plainly for layering. uP.x = tap spacing in texels (the piece size).
uniform sampler2D uA;uniform vec2 uRes;uniform vec4 uP;out vec4 o;
void main(){vec2 u=gl_FragCoord.xy/uRes,h=uP.x/uRes;vec4 C=textureLod(uA,u,0.);vec3 s=vec3(0);float W=0.,Z=0.,Zw=0.;
 for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){vec4 q=textureLod(uA,u+vec2(x,y)*h,0.);float w=exp(-float(x*x+y*y)*.18-min(abs(q.a-C.a),.7)*2.5);/* capped: a leafy edge against the sky blends instead of a per-texel checker */s+=q.rgb*w;W+=w;float g=exp(-float(x*x+y*y)*.18);Z+=q.a*g;Zw+=g;}
 /* depth for layering: plainly blurred, so only big steps (a tree against the sky, a ground strip) make a new
    layer, not every gap between blades or leaves */
 o=vec4(s/W,Z/Zw);}
