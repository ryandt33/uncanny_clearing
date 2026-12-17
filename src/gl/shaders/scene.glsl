uniform mat4 uVP,uS0,uS1;uniform vec3 uCam,uL,uLE;uniform vec2 uWd;
uniform float uSVon,uSVf;uniform vec3 uSVc;uniform sampler2D uSkA,uSkB,uHt,uM,uCan,uG2,uSV;uniform sampler2DShadow uSh;uniform sampler2DArray uTx;
uniform float uSkM,uSnow,uWet,uFog,uT,uWind,uCov,uFlash,uClip,uSeason,uFrost,uYr,uShK;uniform vec3 uGr,uGr2;uniform vec2 uCO;
vec4 skyL(vec3 d,float l){float v=sqrt(max(asin(clamp(d.y,-1.,1.)),0.)/(PI*.5));vec2 u=vec2(atan(d.z,d.x)/(2.*PI),clamp(v,.006,.995));if(uSkM>=1.)return textureLod(uSkB,u,l);if(uSkM<=0.)return textureLod(uSkA,u,l);return mix(textureLod(uSkA,u,l),textureLod(uSkB,u,l),uSkM);} // one fetch unless the sky is cross-fading
vec3 amb(vec3 n){vec3 a=mix(skyL(normalize(vec3(n.x,.45+max(n.y,0.),n.z)+1e-3),6.).rgb,skyL(vec3(0,.8,.6),7.).rgb,.5);
 float d=.5-.5*n.y;vec3 b=mix(uGr,vec3(.7),uSnow)*(a*.5+uLE*max(uL.y,0.)*.16);return mix(a*1.20,b*1.18,d*d*.85)+uFlash*vec3(.6,.7,1.)*(.5+.5*n.y);}
vec4 hmap(vec2 x){return textureLod(uHt,x/160.+.5,0.);}
// ----- sky visibility (P1/P2 in docs/design): how much open sky a point sees, from the baked volume (svol.fs)
vec4 svS(vec3 p){float kf=clamp((p.y-hmap(p.xz).r)/1.5-.5,0.,15.);float k0=floor(kf),k1=min(k0+1.,15.);vec2 c=clamp((p.xz+80.)*.5,.5,79.5);
 return mix(textureLod(uSV,(vec2(mod(k0,4.),floor(k0/4.))*80.+c)/320.,0.),textureLod(uSV,(vec2(mod(k1,4.),floor(k1/4.))*80.+c)/320.,0.),kf-k0);}
// cosine-weighted sky visibility for normal n, relative to an open hemisphere (1 in the open, toward 0 under cover)
float skyVis(vec3 p,vec3 n){if(uSVon<.5)return 1.;vec4 c=svS(p);float e=.886227*c.x+1.023327*dot(c.yzw,n);return clamp(e/max(1.5708+1.5708*n.y,.6),0.,1.);}
// sky light through the volume: the open-sky ambient scaled by what the point sees, plus the light the leaves themselves
// scatter on (a leaf reflects and transmits about a fifth of what lands on it, mostly green)
vec3 ambP(vec3 p,vec3 n){if(uSVon<.5)return amb(n);
 // as amb(), but the crowns take only the sky's share; the light bounced up off the ground is shaded only where the
 // ground itself is (half as much); what the sky doesn't reach is lit by the crowns, by the light the leaves scatter
 vec4 c=svS(p);float v=clamp((.886227*c.x+1.023327*dot(c.yzw,n))/max(1.5708+1.5708*n.y,.6),0.,1.),vu=clamp((.886227*c.x+1.023327*c.z)/3.1416,0.,1.);
 vec3 a=mix(skyL(normalize(vec3(n.x,.45+max(n.y,0.),n.z)+1e-3),6.).rgb,skyL(vec3(0,.8,.6),7.).rgb,.5);
 float d=.5-.5*n.y,w=d*d*.85;vec3 b=mix(uGr,vec3(.7),uSnow)*(a*.5*vu+uLE*max(uL.y,0.)*.16*(.35+.65*vu));
 return a*1.2*(1.-w)*v+b*1.18*w+(1.-v)*(1.-w)*uSVf*uSVc*(lum(a)+uLE*max(uL.y,0.)*.3183)+uFlash*vec3(.6,.7,1.)*(.5+.5*n.y);}
float snowD(vec2 x,vec4 h,float can){return h.g*pow(uSnow,1.15)*(1.-.5*can)*step(max(abs(x.x),abs(x.y)),79.4);}
float cloudSh(vec2 x){float n=textureLod(uTx,vec3(x*.0035+uCO,5.),3.).a;return mix(1.,smoothstep(.36,.52,n+.10-uCov*.10),clamp(uCov*2.,0.,.66)*(1.-smoothstep(.7,1.,uCov)));}
// two cascades in one atlas (near on the left, far on the right); 6-tap rotated disc, blended across the seam
uniform float uShPx; // one texel of a cascade, in cascade uv
uniform sampler2D uShM; // per 16x16 atlas tile (dilated to its neighbours): min and max depth (shmm.fs)
float shTap(vec4 a,float o,float px,vec2 fc){a.xy=a.xy*.5+.5;a.z=a.z*.5+.5-.0006;
 // every tap lies within ~9 texels, inside the tile's dilated bounds: wholly in front of or behind them, all six agree
 {vec2 mm=texelFetch(uShM,ivec2(clamp(vec2(a.x*.5+o,a.y),0.,.99999)*vec2(textureSize(uShM,0))),0).rg;if(a.z<=mm.x)return 1.;if(a.z>mm.y)return 0.;}float r=fract(52.98*fract(dot(fc,vec2(.0671,.00584))))*6.283,s=0.;
 for(int i=0;i<6;i++){float k=float(i)+.5,t=r+k*2.4,d=sqrt(k/6.)*2.6*px;vec2 u=a.xy+vec2(cos(t),sin(t))*d;s+=texture(uSh,vec3(u.x*.5+o,u.y,a.z));}return s/6.;}
float shadow(vec3 p,vec3 n,vec2 fc){
 float far=length(p-uCam);vec3 q=p+n*.035;vec4 a=uS0*vec4(q,1);float e0=max(abs(a.x),abs(a.y));
 float s1=1.;if(e0>.8||a.z>=1.){vec4 b=uS1*vec4(q+n*.05,1);if(max(abs(b.x),abs(b.y))<.97&&b.z<1.)s1=shTap(b,.5,uShPx*1.4,fc);}
 float s=s1;if(e0<.96&&a.z<1.)s=mix(shTap(a,0.,uShPx*3.,fc),s1,smoothstep(.8,.96,e0));
 return mix(1.,s,uShK);}
vec3 fogc(vec3 c,vec3 p){vec3 v=p-uCam;float d=length(v);v/=d;float m=max(dot(v,uL),0.);
 float h=exp(-max(p.y,0.)*.05);float f=1.-exp(-d*uFog*h-pow(d*uFog*.55,2.));
 vec3 s=skyL(normalize(vec3(v.x,.05+max(v.y,0.),v.z)),4.).rgb*.82+uLE*(.006*pow(m,5.)+.003)*(1.-uCov*.7)+uFlash*.3;return mix(c,s,clamp(f,0.,1.));}
// wind moves trunks, branches and leaves with the same field so nothing detaches
vec3 sway(vec3 l,float ph){float h=max(l.y,0.),r=length(l.xz);float g=.55+.45*sin(uT*.7+ph)+.35*sin(uT*1.9+ph*2.3);
 vec3 d=vec3(uWd.x,0,uWd.y)*g*uWind*h*h*.0016;d+=vec3(sin(uT*1.7+l.x*.8+ph),.7*sin(uT*2.1+l.z*.9+ph),cos(uT*1.5+l.y*.7))*uWind*.011*r*min(h,1.);return d;}
