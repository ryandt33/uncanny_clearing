// Floating leaves (gl/field.js, docs/design/research/leaves-and-snow.md §6.7): litter on open water is carried by
// the wind (a hand's breadth a day in calm air, most of a metre in a gale) and a little by the slope of the bed
// (towards the shallows), a fraction of a texel per pass, in an upwind scheme that
// moves it between texels without making or losing any. Land does not pass it on, so it fetches up along the bank
// as a wrack line; ice holds it where it is.
uniform sampler2D uFp,uHt;uniform vec2 uWd;uniform float uIce,uSp;out vec4 o;
float ht(ivec2 q){return texelFetch(uHt,clamp(q,ivec2(0),ivec2(1023)),0).r;}
vec2 vel(ivec2 q){float h=ht(q);if(h>=WY)return vec2(0);
 float li=smoothstep(.1,.55,uIce*1.25-.3*(1.-smoothstep(0.,.3,WY-h)));if(li>.03)return vec2(0);
 vec2 g=vec2(ht(q+ivec2(2,0))-ht(q-ivec2(2,0)),ht(q+ivec2(0,2))-ht(q-ivec2(0,2)));float gl=length(g);
 vec2 d=uWd*.8+(gl>1e-4?g/gl:vec2(0))*.25*smoothstep(0.,.008,gl);float dl=length(d);return dl>1e-3?d/dl*uSp:vec2(0);}
void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec4 f=texelFetch(uFp,q,0);vec2 v=vel(q);
 float b=f.b*(1.-abs(v.x)-abs(v.y)),ab=b*f.a;
 for(int k=0;k<4;k++){ivec2 e=k==0?ivec2(-1,0):k==1?ivec2(1,0):k==2?ivec2(0,-1):ivec2(0,1);ivec2 n=clamp(q+e,ivec2(0),ivec2(1023));
  vec2 vn=vel(n);float t=k==0?max(vn.x,0.):k==1?max(-vn.x,0.):k==2?max(vn.y,0.):max(-vn.y,0.);vec4 g=texelFetch(uFp,n,0);b+=g.b*t;ab+=g.b*g.a*t;}
 o=vec4(f.rg,b,b>1e-5?ab/b:0.);}
