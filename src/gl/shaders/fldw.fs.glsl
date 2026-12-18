// Drifting, second half (gl/field.js): each texel keeps what it did not give and gathers what the wind brought from
// a metre upwind (a bilinear gather at a fixed shift, so nothing is made or lost but the blowing snow that
// sublimates). Then the snow slumps where it stands steeper than it can: a symmetric exchange with the eight
// neighbours, so it too conserves; cold fresh snow holds ~38 degrees, settled or wet snow steeper.
uniform sampler2D uFp,uFq,uHt;uniform vec2 uWd;uniform float uDw,uIce,uCreep;out vec4 o;
vec2 flx(ivec2 q){
 // Open boundary. Outside the ledger there is no incoming mass.
 if(any(lessThan(q,ivec2(0)))||any(greaterThan(q,ivec2(1023))))return vec2(0);
 return texelFetch(uFq,q,0).rg;
}
float base(float y){return uIce>=.05?max(WY,y):y;}
void main(){
 ivec2 q=ivec2(gl_FragCoord.xy);
 vec4 f=texelFetch(uFp,q,0);
 float bed=texelFetch(uHt,q,0).r,zi=base(bed)+f.r;
 vec2 tal=vec2(0);
 // At most 60% blows away. Reserve the remainder for eight symmetric
 // exchanges so that a steep isolated cell cannot send more than it holds.
 float cap=uDw>.5?.05:.12;
 for(int k=0;k<8;k++){
  ivec2 e=k<4?ivec2(k==0?1:k==1?-1:0,k==2?1:k==3?-1:0):ivec2(k==4||k==6?1:-1,k<6?1:-1);
  ivec2 n=q+e;
  if(any(lessThan(n,ivec2(0)))||any(greaterThan(n,ivec2(1023))))continue;
  vec4 g=texelFetch(uFp,n,0);
  float zj=base(texelFetch(uHt,n,0).r)+g.r,ds=(k<4?1.:1.4142)*.15625,dz=zi-zj;
  vec2 donor=dz>0.?f.rg:g.rg;
  float rest=mix(.78,1.05,smoothstep(.30,.45,donor.y));
  // Small downhill creep in deep snow rounds the sharp shoulders of drifts.
  // The time step is divided among wind hops, avoiding storm-dependent blur.
  float slip=.12*max(0.,abs(dz)-rest*ds);
  float creep=uCreep*smoothstep(.045,.18,donor.x)*max(0.,abs(dz)-.06*ds);
  float depth=min(cap*donor.x,max(slip,creep));
  tal-=sign(dz)*depth*vec2(1.,donor.y);
 }
 float d=f.r,swe=d*f.g,b=f.b,a=f.a;
 if(uDw>.5){vec2 ou=flx(q);vec2 p=vec2(q)-uWd*6.4;ivec2 i0=ivec2(floor(p));vec2 t=p-vec2(i0);
  vec2 inn=mix(mix(flx(i0),flx(i0+ivec2(1,0)),t.x),mix(flx(i0+ivec2(0,1)),flx(i0+ivec2(1,1)),t.x),t.y);
  // The downwind snow settles at 0.30 density. Convert the outgoing
  // mass back to volume using the donor's density before depositing it.
  inn.x*=.94;swe+=inn.x-ou.x;d+=inn.x/.30-ou.x/max(f.g,.1);
  b-=ou.y;a=(a*b+.8*inn.y)/max(b+inn.y,1e-6);b+=inn.y;}
 swe+=tal.y;d+=tal.x;d=max(d,0.);
 /* open water swallows the snow that drifts or slumps into it (ice keeps it); leaves float (fldl.fs) */if(bed<WY+.02&&uIce<.05)d=0.;
 o=vec4(d,d>1e-5?clamp(swe/d,.1,.55):.1,max(b,0.),b>1e-5?a:0.);}
