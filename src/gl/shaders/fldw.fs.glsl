// Drifting, second half (gl/field.js): each texel keeps what it did not give and gathers what the wind brought from
// a metre upwind (a bilinear gather at a fixed shift, so nothing is made or lost but the blowing snow that
// sublimates). Then the snow slumps where it stands steeper than it can: a symmetric exchange with the eight
// neighbours, so it too conserves; cold fresh snow holds ~38 degrees, settled or wet snow steeper.
uniform sampler2D uFp,uFq,uHt;uniform vec2 uWd;uniform float uDw,uIce;out vec4 o;
vec2 flx(ivec2 q){return texelFetch(uFq,clamp(q,ivec2(0),ivec2(1023)),0).rg;}
void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec4 f=texelFetch(uFp,q,0);float zi=texelFetch(uHt,q,0).r+f.r,ti=mix(.78,1.05,smoothstep(.3,.45,f.g));
 float tal=0.;
 for(int k=0;k<8;k++){ivec2 e=k<4?ivec2(k==0?1:k==1?-1:0,k==2?1:k==3?-1:0):ivec2(k==4||k==6?1:-1,k<6?1:-1);ivec2 n=clamp(q+e,ivec2(0),ivec2(1023));
  vec4 g=texelFetch(uFp,n,0);float zj=texelFetch(uHt,n,0).r+g.r,ds=(k<4?1.:1.4142)*.15625,dz=zi-zj;
  if(dz>0.)tal-=clamp(.12*(dz-ti*ds),0.,f.r*.12);
  else tal+=clamp(.12*(-dz-mix(.78,1.05,smoothstep(.3,.45,g.g))*ds),0.,g.r*.12);}
 float d=f.r,swe=d*f.g,b=f.b,a=f.a;
 if(uDw>.5){vec2 ou=flx(q);vec2 p=vec2(q)-uWd*6.4;ivec2 i0=ivec2(floor(p));vec2 t=p-vec2(i0);
  vec2 inn=mix(mix(flx(i0),flx(i0+ivec2(1,0)),t.x),mix(flx(i0+ivec2(0,1)),flx(i0+ivec2(1,1)),t.x),t.y);
  inn.x*=.94;swe+=-ou.x*f.g+inn.x*.3;d+=inn.x-ou.x;b-=ou.y;a=(a*b+.8*inn.y)/max(b+inn.y,1e-6);b+=inn.y;}
 swe+=tal*f.g;d+=tal;d=max(d,0.);
 /* open water swallows the snow that drifts or slumps into it (ice keeps it); leaves float (fldl.fs) */if(zi-f.r<WY+.02&&uIce<.05)d=0.;
 o=vec4(d,d>1e-5?clamp(swe/d,.1,.55):.1,max(b,0.),b>1e-5?a:0.);}
