// Quality tier and temporal coverage phase (-1 for MSAA).
uniform vec2 uQuality;
float coverageLimit(vec2 pixel,float cutoff){
 if(uQuality.y<0.)return cutoff;
 // A low-discrepancy threshold follows the camera's subpixel sequence.
 // Resolve the fractional edge over time on a single-sample target.
 float phase=fract(dot(floor(pixel),vec2(.06711056,.00583715)));
 return max(cutoff,.12+.76*fract(52.9829189*phase+uQuality.y));
}
const vec3 SNW=vec3(.90,.90,.89); /* fresh snow albedo, neutral: its blue comes from the sky (docs/design/materials/snow) */
// Exposed litter shows through a thin cap. Density ranges from 0.1 for
// fresh powder to 0.5 as it settles. Keep deep, fresh drifts neutral.
vec3 snowAlbedo(vec4 f){
 float old=smoothstep(.16,.48,f.g);
 float debris=min(f.b,1.)*(1.-smoothstep(.012,.085,f.r));
 return SNW*(.94+.06*smoothstep(.0,.12,f.r))*(1.-.048*old-vec3(.035,.051,.074)*debris);
}
uniform mat4 uVP,uS0,uS1;uniform vec3 uCam,uL,uLE;uniform vec2 uWd;
uniform float uSVon,uSVf;uniform vec3 uSVc;uniform sampler2D uSkA,uSkB,uHt,uM,uCan,uG2,uSV,uFld;uniform sampler2DShadow uSh;uniform sampler2DArray uTx;
uniform float uSkM,uSnow,uWet,uFog,uT,uWind,uCov,uFlash,uClip,uSeason,uFrost,uYr,uShK;uniform vec3 uGr,uGr2;uniform vec2 uCO;
vec4 skyL(vec3 d,float l){float v=sqrt(max(asin(clamp(d.y,-1.,1.)),0.)/(PI*.5));vec2 u=vec2(atan(d.z,d.x)/(2.*PI),clamp(v,.006,.995));if(uSkM>=1.)return textureLod(uSkB,u,l);if(uSkM<=0.)return textureLod(uSkA,u,l);return mix(textureLod(uSkA,u,l),textureLod(uSkB,u,l),uSkM);} // one fetch unless the sky is cross-fading
uniform sampler2D uSkLight;
vec3 skyLookup(vec3 d,float row){
 vec2 uv=vec2(d.x-d.z,d.z+d.x)/max(abs(d.x)+abs(d.z)+max(0.,d.y),1.e-5)*.5+.5;
 float size=float(textureSize(uSkLight,0).x);
 uv=(uv*(size-1.)+.5)/size;
 return textureLod(uSkLight,vec2(uv.x,(uv.y+row)*.5),0.).rgb;
}
vec3 amb(vec3 n){vec3 a=uQuality.x>0.?skyLookup(vec3(n.x,.45+max(n.y,0.),n.z)+1e-3,0.):mix(skyL(normalize(vec3(n.x,.45+max(n.y,0.),n.z)+1e-3),6.).rgb,skyL(vec3(0,.8,.6),7.).rgb,.5);
 float d=.5-.5*n.y;vec3 b=mix(uGr,vec3(.7),uSnow)*(a*.5+uLE*max(uL.y,0.)*.16);return mix(a*1.20,b*1.18,d*d*.85)+uFlash*vec3(.6,.7,1.)*(.5+.5*n.y);}
vec4 hmap(vec2 x){return textureLod(uHt,x/160.+.5,0.);}
// ----- sky visibility (P1/P2 in docs/design): how much open sky a point sees, from the baked volume (svol.fs)
// Ambient and reflected light at the same surface point share this sample.
// The two directions still get independent evaluations of the visibility cone.
vec4 visibilityAt(vec3 p){if(uSVon<.5)return vec4(0.);float kf=clamp((p.y-hmap(p.xz).r)/1.5-.5,0.,15.);float k0=floor(kf),k1=min(k0+1.,15.);vec2 c=clamp((p.xz+80.)*.5,.5,79.5);
 return mix(textureLod(uSV,(vec2(mod(k0,4.),floor(k0/4.))*80.+c)/320.,0.),textureLod(uSV,(vec2(mod(k1,4.),floor(k1/4.))*80.+c)/320.,0.),kf-k0);}
// cosine-weighted sky visibility for normal n, relative to an open hemisphere (1 in the open, toward 0 under cover)
float skyVisFrom(vec4 c,vec3 n){if(uSVon<.5)return 1.;float e=.886227*c.x+1.023327*dot(c.yzw,n);return clamp(e/max(1.5708+1.5708*n.y,.6),0.,1.);}
float skyVis(vec3 p,vec3 n){return skyVisFrom(visibilityAt(p),n);}
// sky light through the volume: the open-sky ambient scaled by what the point sees, plus the light the leaves themselves
// scatter on (a leaf reflects and transmits about a fifth of what lands on it, mostly green)
vec3 ambientFrom(vec4 c,vec3 n){if(uSVon<.5)return amb(n);
 // as amb(), but the crowns take only the sky's share; the light bounced up off the ground is shaded only where the
 // ground itself is (half as much); what the sky doesn't reach is lit by the crowns, by the light the leaves scatter
 float v=clamp((.886227*c.x+1.023327*dot(c.yzw,n))/max(1.5708+1.5708*n.y,.6),0.,1.),vu=clamp((.886227*c.x+1.023327*c.z)/3.1416,0.,1.);
 vec3 a=uQuality.x>0.?skyLookup(vec3(n.x,.45+max(n.y,0.),n.z)+1e-3,0.):mix(skyL(normalize(vec3(n.x,.45+max(n.y,0.),n.z)+1e-3),6.).rgb,skyL(vec3(0,.8,.6),7.).rgb,.5);
 float d=.5-.5*n.y,w=d*d*.85;vec3 b=mix(uGr,vec3(.7),uSnow)*(a*.5*vu+uLE*max(uL.y,0.)*.16*(.35+.65*vu));
 return a*1.2*(1.-w)*v+b*1.18*w+(1.-v)*(1.-w)*uSVf*uSVc*(lum(a)+uLE*max(uL.y,0.)*.3183)+uFlash*vec3(.6,.7,1.)*(.5+.5*n.y);}
vec3 ambP(vec3 p,vec3 n){return ambientFrom(visibilityAt(p),n);}
/* the ground ledger (gl/field.js): r snow depth, g its density, b leaf litter (layers), a litter freshness */
vec4 fld(vec2 x){return textureLod(uFld,x/160.+.5,0.);}
float snowD(vec2 x,vec4 h,float can){return fld(x).r*step(max(abs(x.x),abs(x.y)),79.4);}
/* the first few cm of snow fill the thatch and the soil's relief (white at once, patchy where thin); only past that
   does the surface rise, and then it is all snow: the ground under it never grows */
float snowLift(float d){return max(d-.03,0.);}
float cloudSh(vec2 x){float n=textureLod(uTx,vec3(x*.0035+uCO,5.),3.).a;return mix(1.,smoothstep(.36,.52,n+.10-uCov*.10),clamp(uCov*2.,0.,.66)*(1.-smoothstep(.7,1.,uCov)));}
// two cascades in one atlas (near on the left, far on the right); 6-tap rotated disc, blended across the seam
uniform vec2 uShadowPhase;
uniform float uShPx; // one texel of a cascade, in cascade uv
uniform sampler2D uShM; // per 16x16 atlas tile (dilated to its neighbours): min and max depth (shmm.fs)
float shTap(vec4 a,float o,float px,vec2 fc){a.xy=a.xy*.5+.5;a.z=a.z*.5+.5-.0006;
 // every tap lies within ~9 texels, inside the tile's dilated bounds: wholly in front of or behind them, all six agree
 // A single texel means the bounds pass was intentionally skipped.
 ivec2 dims=textureSize(uShM,0);
 if(uQuality.x==0.&&dims.x>1){
  vec2 mm=texelFetch(uShM,ivec2(clamp(vec2(a.x*.5+o,a.y),0.,.99999)*vec2(dims)),0).rg;
  if(a.z<=mm.x)return 1.;
  if(a.z>mm.y)return 0.;
 }
 // Six equal-area rings, one sample in each. Adjacent rings move
 // in opposite directions to keep the total squared radius constant.
 // Their angles are 2.4*(i+.5), rotated with one sine/cosine pair.
 bool jitter=uShadowPhase.x>=0.;
 float rnd=float(hs(uint(fc.x)+65536u*uint(fc.y)))*2.3283064e-10;
 float j=jitter?fract(rnd*37.+uShadowPhase.y):.5;
 float phi=fract(52.98*fract(dot(fc,vec2(.0671,.00584))));
 float r=(jitter?phi+.22*(rnd-.5):phi)*6.283+max(0.,uShadowPhase.x);
 vec2 axis=vec2(cos(r),sin(r))*px;
 mat2 rot=mat2(axis,vec2(-axis.y,axis.x));
 if(uQuality.x>0.){
  // Rotate a diametric pair through the filter disc over the TAA sequence.
  vec2 off=axis*(1.062*sqrt(1.+4.*j));
  off.x*=.5;
  vec2 uv=vec2(a.x*.5+o,a.y);
  return .5*(texture(uSh,vec3(uv+off,a.z))+texture(uSh,vec3(uv-off,a.z)));
 }
 float sum=0.;
 {vec2 u=a.xy+rot*vec2(0.38462303,0.98930875)*sqrt(0.+j);sum+=texture(uSh,vec3(u.x*.5+o,u.y,a.z));}
 {vec2 u=a.xy+rot*vec2(-0.95186024,-0.46971136)*sqrt(2.-j);sum+=texture(uSh,vec3(u.x*.5+o,u.y,a.z));}
 {vec2 u=a.xy+rot*vec2(1.01916848,-0.29658434)*sqrt(2.+j);sum+=texture(uSh,vec3(u.x*.5+o,u.y,a.z));}
 {vec2 u=a.xy+rot*vec2(-0.55119663,0.90711021)*sqrt(4.-j);sum+=texture(uSh,vec3(u.x*.5+o,u.y,a.z));}
 {vec2 u=a.xy+rot*vec2(-0.20627062,-1.04121040)*sqrt(4.+j);sum+=texture(uSh,vec3(u.x*.5+o,u.y,a.z));}
 {vec2 u=a.xy+rot*vec2(0.85540194,0.62845380)*sqrt(6.-j);sum+=texture(uSh,vec3(u.x*.5+o,u.y,a.z));}
 return sum/6.;
}
float shadow(vec3 p,vec3 n,vec2 fc){
 if(uShK==0.)return 1.;
 vec3 q=p+n*.035;vec4 a=uS0*vec4(q,1);float e0=max(abs(a.x),abs(a.y));
 float s1=1.;if(e0>.8||a.z>=1.){vec4 b=uS1*vec4(q+n*.05,1);if(max(abs(b.x),abs(b.y))<.97&&b.z<1.)s1=shTap(b,.5,uShPx*1.4,fc);}
 float s=s1;if(e0<.96&&a.z<1.)s=mix(shTap(a,0.,uShPx*3.,fc),s1,smoothstep(.8,.96,e0));
 return mix(1.,s,uShK);}
vec3 fogc(vec3 c,vec3 p){vec3 v=p-uCam;float d=length(v);v/=d;float m=max(dot(v,uL),0.);
 float h=exp(-max(p.y,0.)*.05);float f=1.-exp(-d*uFog*h-pow(d*uFog*.55,2.));
 vec3 dir=vec3(v.x,.05+max(v.y,0.),v.z);
 vec3 s=(uQuality.x>0.?skyLookup(dir,1.):skyL(normalize(dir),4.).rgb)*.82+uLE*(.006*pow(m,5.)+.003)*(1.-uCov*.7)+uFlash*.3;return mix(c,s,clamp(f,0.,1.));}
// cut-paper mode (docs/design README F.1): every piece (a leaf, a blade, a trunk) becomes one flat piece of construction
// paper. The paper is chosen from the piece's own colour (its albedo) and its seed, never from how it is lit at this
// instant, so a leaf moving in the wind keeps its paper; the seed shifts lightness so neighbouring pieces pick different
// papers and stay distinct. Sun or shade only switches between the lit and the shade tone of that choice, so form
// survives. The result is a display colour, which comp.fs and final.fs pass through untouched in this mode.
uniform float uPap,uPx;
vec3 paperOf(vec3 a,float sh,float s){vec3 d=pow(clamp(a*2.4,0.,1.),vec3(.4545));d=max(lum(d)+(d-lum(d))*1.6,vec3(0));/* paper is bolder than nature: autumn leaves go gold, orange and red, not brown */
 d*=(.9+.2*fract(s*7.13+.21))/* small: neighbours often share a paper and read as clumps */*mix(.6,1.,smoothstep(.3,.7,sh));return pp(pmatch(d));}
// infrared film (false colour, as colour-infrared film records it): near infrared shows as red, red as green, green
// as blue. Living leaves reflect near infrared strongly (about half; the leaf's cells scatter it), so foliage glows
// red and pink; dry plants, soil and bark reflect it moderately; water and blue sky hardly at all, so they go dark.
// The near-infrared albedo is estimated from the visible one (green over red and blue = chlorophyll), and the
// lighting is kept as it was (the colour over the albedo), so sun, shade, fog and tone mapping stay physical.
uniform float uIr;
// Turning leaves keep most of their infrared (the cells are intact while the pigments change), so warm, saturated
// albedos read high too, and autumn foliage prints yellow-orange, as on the film.
vec3 irOf(vec3 c,vec3 a){float la=max(lum(a),1e-4),veg=max(smoothstep(.0,.3,(a.g-max(a.r,a.b))/la),.8*smoothstep(.25,.7,(a.r-a.b)/la)),nir=mix(min(la*1.4+.05,.9),.55,veg);return vec3(nir,a.r,a.g)*(lum(c)/la);}
// alien world (src/sim/alien.js draws these from a seed): uAlA on, global hue turn (applied in final), chroma, patch swing;
// uAlB patch frequency, tree twist, bulge, grass spiral; uAlC grass stretch, floating share, float height, mushroom scale;
// uAlD planet; uAlE planet hue, liquid hue, glowing share, glow hue; uAlF crown stretch, boulder scale, grass width, flower scale
uniform vec4 uAlA,uAlB,uAlC,uAlD,uAlE,uAlF,uXe;
// each region of the land takes its own hue turn, so neighbouring patches disagree; a few specimens glow
vec3 alienOf(vec3 c,vec3 p,float s){float f=uAlB.x,ph=uAlA.y*3.;
 float a=uAlA.w*(.6*sin(p.x*f+1.7*sin(p.z*f*.7+ph))+.4*sin(p.z*f*1.3-p.x*f*.5+ph*.5))+.5*(fract(s*3.7)-.5);c=hrot(c,a,uAlA.z);
 float gl=step(fract(s*91.7+uAlA.y),uAlE.z);return c+gl*hrot(vec3(.25,.9,.5),uAlE.w+fract(s*7.1)*1.5,1.3)*(.55+.45*sin(uT*1.7+s*31.))*.3/max(uPx,1e-4);}
// trees: twisted about the trunk with height, and bulging along it (static: moving geometry without motion vectors smears under TAA) (tree.vs and every leaf.vs placement)
vec3 alW(vec3 l,vec4 tr){if(uAlA.x<.5)return l;float h=max(l.y,0.),sd=fract(tr.x*.37+tr.z*.71);float a=h*uAlB.y*(.6+.8*sd),cs=cos(a),sn=sin(a);
 l.xz=mat2(cs,sn,-sn,cs)*l.xz*(1.+uAlB.z*sin(h*(1.+sd)+sd*6.)*smoothstep(0.,1.5,h));l.y*=1.+.3*sd*uAlB.z;
 /* the crown above the trunk squashed into a parasol or drawn up into a spire (volume kept), each tree its own amount */
 float k=pow(uAlF.x,.5+sd),y0=1.4;if(l.y>y0){l.y=y0+(l.y-y0)*k;l.xz/=sqrt(k);}return l;}
// Xeno world: living leaves carry another pigment (uXe: on, hue turn from chlorophyll green, chroma, lightness). Only
// what reads as green albedo is turned, by one fixed angle, so the plants keep their own variety among themselves;
// dry grass, bark, soil and stone are untouched
vec3 xenoOf(vec3 c,vec3 a){float la=max(lum(a),1e-4),veg=smoothstep(.02,.22,(a.g-max(a.r,a.b))/la);return mix(c,hrot(c,uXe.y,uXe.z)*uXe.w,veg);}
vec3 fogq(vec3 c,vec3 a,float sh,vec3 p,float s){if(uPap>.5)return paperOf(a,sh,s);if(uAlA.x>.5)c=alienOf(c,p,s);if(uXe.x>.5)c=xenoOf(c,a);return fogc(uIr>.5?irOf(c,a):c,p);}
/* the sky: from its exposed colour, but only among sky papers (navy, blues, white, greys, an orange for sunset),
   so a dusk sky never picks purple or brown */
vec3 skyPaper(vec3 c){vec3 d=c*uPx;d=d/(1.+.6*d);vec3 k=okl(pow(max(d,vec3(0)),vec3(.4545)));int bi=0;float bd=1e9;
 for(int j=0;j<7;j++){int i=j==0?20:j==1?0:j==2?1:j==3?2:j==4?3:j==5?13:17;vec3 e=k-okl(pp(i));e.yz*=1.5;float q=dot(e,e);if(q<bd){bd=q;bi=i;}}return pp(bi);}
/* for what has no albedo of its own (the sky): from the exposed colour */
vec3 fogp(vec3 c,vec3 p,float s){if(uPap<.5)return fogc(c,p);vec3 d=c*uPx;d=d/(1.+.6*d);d=pow(max(d,vec3(0)),vec3(.4545));return pp(pmatch(d));}
// The wind transform is shared by the wood and every attached shoot.
// A rational small-angle rotation preserves length even at the gust peak.
uniform vec4 uBend;
vec3 turned(vec3 v,vec3 spin){
 vec3 a=cross(spin,v);
 return v+(a+.5*cross(spin,a))/(1.+.25*dot(spin,spin));
}
vec3 sway(vec3 l,float centreY,float forkWord,float scale,out vec3 spin){
 uint bits=floatBitsToUint(forkWord);
 vec3 pivot=vec3(0.,centreY,0.);
 vec3 extra=vec3(0.);
 if(bits!=0u){
  pivot=(vec3(float(bits&255u),float((bits>>8u)&255u),float((bits>>16u)&255u))-vec3(128.,0.,128.))
        *vec3(.0625,1./12.,.0625)*scale;
  float compliance=.44+.56*float((bits>>26u)&7u)/7.;
  float side=float((bits>>24u)&3u)/1.5-1.;
  vec2 a=uBend.zw*compliance;
  // Side forks rock and twist slightly around their actual attachment.
  // No spatial phase function runs along the length of the wood.
  extra=vec3(a.y+.35*side*a.x,side*(a.x+a.y)*.6,-a.x+.35*side*a.y);
 }
 float h=max(0.,pivot.y);
 vec2 slope=2.*h*uBend.xy;
 vec3 stem=vec3(slope.y,0.,-slope.x);
 spin=stem+extra;
 // Bend the main axis, then rotate each entire limb with its tangent.
 // Integrating the vertical component to second order shortens the stem
 // projection as it leans. Use one height per ring, including bark relief.
 vec3 anchor=vec3(0.,pivot.y,0.);
 vec3 shift=vec3(.5*slope.x,-dot(slope,slope)/6.,.5*slope.y)*h;
 return shift+(turned(pivot-anchor,stem)-(pivot-anchor))+(turned(l-pivot,spin)-(l-pivot));
}
