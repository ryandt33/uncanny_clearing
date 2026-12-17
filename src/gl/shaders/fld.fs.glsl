// The ground ledger's step (gl/field.js, docs/design/research/leaves-and-snow.md): one texel per 16 cm of the
// meadow, r snow depth (m), g snow density (0.1 fresh .. 0.5 ripe), b leaf litter (layers of leaves), a litter
// freshness (1 just fallen .. 0 dark and rotten). The sky's inputs over the step come in as integrals (sim/climate.js).
uniform sampler2D uFp,uSrc,uHt,uCan;uniform float uSn,uMc,uDays,uTm,uPdd,uKl,uKa,uDdf;uniform vec4 uLd;uniform float uIce;out vec4 o;
/* leaves shed between s0 and s1 (growth.js leafState: e the tree's offset, uLd.zw the gales' at each end) */
float shed(float e,vec4 l){return smoothstep(.625+e+l.w,.735+e+l.w,l.y)-smoothstep(.625+e+l.z,.735+e+l.z,l.x);}
void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec4 f=texelFetch(uFp,q,0),H=texelFetch(uHt,q,0);vec2 uv=(vec2(q)+.5)/1024.;float can=textureLod(uCan,uv,0.).r;
 float land=step(WY+.02,H.r),li=(1.-land)*smoothstep(.1,.55,uIce*1.25-.3*(1.-smoothstep(0.,.3,WY-H.r)))/* the ice here: the shallow margins thaw first */,ok=max(clamp(H.g/.006,0.,1.),li)*step(max(abs(uv.x-.5),abs(uv.y-.5)),.4962);
 /* snow: falls by the drift template's catch (hollows and lees take more), less under leaves and needles */
 float d=f.r,rho=max(f.g,.1),swe=d*rho,fr=uSn*mix(1.,H.g*uMc,.6)*(1.-.5*can)*ok;
 swe+=fr*.1;d+=fr;rho=d>1e-5?swe/d:.1;
 float warm=step(-1.,uTm),tg=mix(.36,.5,warm);rho=tg+(rho-tg)*exp(-(.06+.12*warm)*uDays);
 /* melt: degree-days, more on slopes that face the noon sun (south-west here), less in the shade of the crowns */
 vec2 gr=vec2(texelFetch(uHt,min(q+ivec2(2,0),ivec2(1023)),0).r-texelFetch(uHt,max(q-ivec2(2,0),ivec2(0)),0).r,texelFetch(uHt,min(q+ivec2(0,2),ivec2(1023)),0).r-texelFetch(uHt,max(q-ivec2(0,2),ivec2(0)),0).r)/.625;
 float asp=clamp(1.-4.*dot(gr,vec2(-.848,-.53)),.35,2.4)*(1.-.45*can);
 swe=max(0.,swe-uDdf*uPdd*asp);/* on rotting ice the snow goes soft and sinks into meltwater over days, gone before the ice is */if(land<.5){float th=1.-li;swe=max(0.,swe*exp(-.9*th*uDays)-.006*th*uDays);if(li<.03)swe=0.;}d=swe>1e-6?swe/rho:0.;if(d<=0.)rho=.1;
 /* litter: shed by the crowns above (leaf source map: r leaves, g the trees' phenology offset), rotting */
 vec2 sr=textureLod(uSrc,uv,0.).rg;float add=sr.r*max(shed(sr.g,uLd),0.)*(land>.5?ok:step(max(abs(uv.x-.5),abs(uv.y-.5)),.4962))/* on the water too: it floats */;
 float b=f.b,a=f.a,un=smoothstep(.01,.05,d);b*=exp(-uKl*mix(1.,.35,un));if(land<.5&&li<.03)b*=exp(-.04*uDays)/* waterlogged leaves sink, half in two to three weeks */;a*=exp(-uKa*mix(1.,.3,un));
 a=(a*b+add)/max(b+add,1e-6);b+=add;
 o=vec4(d,rho,b,b>1e-5?a:0.);}
