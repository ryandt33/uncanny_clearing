// Drifting (gl/field.js, docs/design/research/leaves-and-snow.md §4): what each texel gives the wind this hop.
// Shelter is Winstral's Sx: the steepest rise to the ground, the snow or an obstacle within 5.6 m upwind. A lee
// (Sx > 0) holds what lands in it; a crest or an open flat (Sx <= 0) loses loose snow and dry fresh leaves. As a
// drift fills a lee its own surface takes the shelter away, so drifts stop at the height of what made them.
uniform sampler2D uFp,uHt,uCan,uOb;uniform vec2 uWd;uniform float uDr,uIce;out vec4 o;
float base(float y){return uIce>=.05?max(WY,y):y;}
float obstacle(vec2 p){
 ivec2 q=clamp(ivec2(floor(p)),ivec2(0),ivec2(1023));
 float bed=texelFetch(uHt,q,0).r;
 float drift=base(bed)+texelFetch(uFp,q,0).r;
 // The obstacle stands on the ground. Deep snow eventually buries it.
 return max(drift,bed+textureLod(uOb,p/1024.,0.).r);
}
void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec4 f=texelFetch(uFp,q,0);vec2 uv=(vec2(q)+.5)/1024.;
 float bed=texelFetch(uHt,q,0).r,z=base(bed)+f.r,sx=-1.;
 for(int k=1;k<=8;k++){float dk=float(k)*.7;vec2 p=vec2(q)+.5-uWd*dk*6.4;float zo=obstacle(p);sx=max(sx,(zo-z)/dk);}
 float can=textureLod(uCan,uv,0.).r,ex=(1.-smoothstep(0.,.3,sx))*(1.+.8*smoothstep(0.,-.25,sx))*(1.-.85*can);
 float ms=max(f.r-.04,0.)*(1.-smoothstep(.26,.44,f.g)),ml=f.b*smoothstep(.45,.8,f.a)*(1.-smoothstep(.005,.03,f.r))*step(WY,bed)/* leaves on the water float instead (fldl.fs) */;
 // Carry snow water equivalent. Transport changes the packing density,
 // and must not change the water mass except through sublimation.
 o=vec4(clamp(uDr*ex,0.,.6)*ms*f.g,clamp(uDr*ex*.7,0.,.5)*ml,0,0);}
