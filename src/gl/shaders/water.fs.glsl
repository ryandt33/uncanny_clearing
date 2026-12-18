in vec3 vP;uniform sampler2D uRf;uniform vec2 uRes;uniform float uIce,uRain;uniform vec4 uRings[8];uniform sampler2D uFl,uScn,uDp;uniform vec3 uFw;uniform vec2 uZAB;
float lzf(float d){return uZAB.y/(uZAB.x+d*2.-1.);}/* view depth from the depth buffer */layout(location=0)out vec4 o;
// gusts: cat's-paw patches drifting downwind. They roughen the surface (ripple and roughness, never colour); between
// them the pond lies calm enough to mirror the banks (docs/design/materials/water)
float gust(vec2 x){vec2 p=x*.11-uWd*uT*.5;float n=ns(vec3(p,uT*.06))*.62+ns(vec3(p*2.4+7.,uT*.1))*.38;return smoothstep(.40,.70,n+uWind*.3-.08);}
// Two strips along the brooks, packed by world/flow.js. Left carries velocity
// and riffles. The right stores slope and aeration around the standing stones.
vec2 flowUV(vec2 x){
 float cx=7.5-.53*clamp(x.y-1.,0.,65.);
 return vec2(clamp(.25+(x.x-cx)/40.,.001,.499),x.y/160.+.5);
}
vec2 decode(vec2 x){return (x*255.-128.)/127.;}
// Analytic slopes of ns() in the horizontal plane. Each octave evaluates its
// lattice once instead of reconstructing three nearly identical height fields.
vec2 slope(vec3 p){
 ivec3 i=ivec3(floor(p));vec3 f=fract(p),a=f*f*(3.-2.*f);
 ivec2 e=ivec2(0,1);
 vec4 z=mix(vec4(h3(i),h3(i+e.yxx),h3(i+e.xyx),h3(i+e.yyx)),
            vec4(h3(i+e.xxy),h3(i+e.yxy),h3(i+e.xyy),h3(i+e.yyy)),a.z);
 return 6.*f.xy*(1.-f.xy)*vec2(mix(z.y-z.x,z.w-z.z,a.y),mix(z.z-z.x,z.w-z.y,a.x));
}
vec2 rippleSlope(vec2 x,float W){
 vec2 p=W*(.0030*1.7*slope(vec3(x*1.7+uWd*uT*.5,uT*.35))+
           .0011*4.7*slope(vec3(x*4.7+uWd*uT*.9,uT*.7)));
 for(int i=0;i<8;i++){
  vec4 r=uRings[i];float a=uT-r.z;
  if(r.w>.5&&a>0.&&a<7.){
   vec2 q=x-r.xy;float d=length(q),w=d-a*.75,f=1./(1.+d*.6);
   p+=q/max(d,.001)*(.022*f*exp(-w*w*9.-a*.5))*(19.*cos(w*19.)-(18.*w+.6*f)*sin(w*19.));
  }
 }
 if(uRain>.02)for(int k=0;k<3;k++){
  float scale=3.1+float(k)*.7;vec2 q=x*scale+float(k)*7.3;
  ivec2 c=ivec2(floor(q));float tt=uT*1.3+h3(ivec3(c,k));float f=fract(tt);int e=int(floor(tt));
  vec2 ce=vec2(h3(ivec3(c,e+k*31)),h3(ivec3(c.yx,e+77)))*.6+.2;
  float on=step(h3(ivec3(c,e+9)),uRain);vec2 dr=fract(q)-ce;float d=length(dr),w=d-f*.34;
  p+=dr/max(d,.001)*(.0016*scale*on*(1.-f)*exp(-w*w*900.))*(60.*cos(w*60.)-1800.*w*sin(w*60.));
 }
 return p;
}
// Broken filament and cell scales in the fixed frame of the wake. Advect
// both with the deflected current and filter out bubbles smaller than a pixel.
float froth(vec2 p,vec4 dd){
 vec4 warp=textureGrad(uTx,vec3(p*1.65,5.),dd.xy*1.65,dd.zw*1.65);
 p+=vec2((warp.a-.5)*.027,(warp.r-.2)*.16);
 vec2 line=vec2(3.7,15.),cell=vec2(10.6,18.7);
 float strand=textureGrad(uTx,vec3(p*line,5.),dd.xy*line,dd.zw*line).a;
 float scatter=textureGrad(uTx,vec3(p*cell,5.),dd.xy*cell,dd.zw*cell).a;
 float film=smoothstep(.47,.78,.67*strand+.33*warp.a);
 return film*(.15+.85*smoothstep(.38,.78,scatter));
}
#ifndef REFLECTION_DEMAND
uniform sampler2DArray uLfT;
// The litter field controls how many leaves have accumulated. Sample the
// actual tree species atlas for their outlines, veins and weathered edges.
vec4 floatingLeaves(vec2 x,vec4 dd,vec2 ledger,float ice,float distance){
 float density=min(1.,1.6*(1.-exp(-ledger.x)));
 float freshness=smoothstep(.09,.83,ledger.y);
 vec3 mean=mix(vec3(.050,.035,.020),vec3(.134,.075,.032),freshness);
 float far=max(smoothstep(10.,24.,distance),smoothstep(.022,.068,length(abs(dd.xy)+abs(dd.zw))));
 float alpha=0.;vec3 colour=mean;
 if(far<1.)for(int l=0;l<3;l++){
  // Non-aligned lattices at three scales avoid ordered rows at the margin.
  mat2 basis=l==0?mat2(1.):l==1?mat2(.8,.6,-.6,.8):mat2(.28,-.96,.96,.28);
  basis*=l==0?9.1:l==1?7.3:10.8;
  vec2 p=basis*x+float(l)*vec2(.37,.61);
  ivec3 id=ivec3(floor(p),l);
  float chance=h3(id);
  if(chance>=density)continue;
  float h1=h3(id+7),h2=h3(id+17),h3v=h3(id+23);
  float layer=floor(min(3.99,4.*h2));
  float size=.53+.25*h3v;
  vec2 center=fract(p)-.5-(vec2(h3(id+37),h3(id+41))-.5)*(.80-.80*size);
  float angle=h1*6.283;
  mat2 spin=mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
  float aspect=layer==2.?.84:layer==3.?.42:.56+.14*chance;
  vec2 scale=1./(size*vec2(1.,aspect));
  vec2 uv=spin*center*scale+.5;
  if(max(abs(uv.x-.5),abs(uv.y-.5))>=.5)continue;
  vec2 dx=spin*basis*dd.xy*scale,dy=spin*basis*dd.zw*scale;
  vec4 texel=textureGrad(uLfT,vec3(uv,layer),dx,dy);
  float aa=clamp(3.*max(length(dx),length(dy)),.055,.46);
  float shape=smoothstep(.5-aa,.5+aa,texel.a);
  float opacity=shape*smoothstep(0.,.055,density-chance);
  if(opacity>alpha){
   vec3 rot=mix(vec3(.036,.024,.012),vec3(.076,.056,.035),h1);
   vec3 russet=mix(vec3(.114,.044,.019),vec3(.216,.137,.039),h3v);
   colour=mix(rot,russet,smoothstep(.12,.87,ledger.y+.26*(h2-.5)));
   colour*=.49+.71*texel.r+.22*texel.b;
   alpha=opacity;
  }
 }
 float cover=1.-pow(1.-.18*density,3.);
 return vec4(mix(colour,mean,far),mix(alpha,cover,far)*(1.-.45*ice));
}
#endif
#ifdef REFLECTION_DEMAND
// tools/wgslVariants.mjs supplies the four-sample depth test for this stub.
bool hiddenWater(vec3 p){return p.z < -1.;}
#endif
void main(){
 float dep=WY-hmap(vP.xz).r;if(dep<-.02)discard;
#ifdef REFLECTION_DEMAND
 if(hiddenWater(gl_FragCoord.xyz))discard;
#endif
 vec3 v=normalize(uCam-vP);float dist=length(uCam-vP);
 float g=gust(vP.xz),sb=smoothstep(5.2,7.5,length(vP.xz-vec2(6.3,4.9)));
 vec2 cu=flowUV(vP.xz);
 vec4 fw=textureLod(uFl,cu,0.);fw.xy=decode(fw.xy);
 vec2 slopeXZ=rippleSlope(vP.xz,(.25+uWind)*mix(.1,1.,g)*(1.-.65*fw.a));
 vec3 n=normalize(vec3(-slopeXZ.x,1.,-slopeXZ.y));
 float spd=length(fw.xy),aeration=0.,az=0.,bw=0.;
 vec2 a0=vec2(0.),a1=vec2(0.);
 vec4 dd=vec4(dFdx(vP.xz),dFdy(vP.xz));
 if(fw.a>0.){
  vec4 wake=textureLod(uFl,cu+vec2(.5,0.),0.);
  az=(wake.a-.5)*6.2831853;
  aeration=wake.b;
  // Backtrace two overlapping parcels. The phase varies gradually along the
  // channel so the cross-fade never pulses down the whole length at once.
  float p0=fract(uT*.69+dot(vP.xz,vec2(.073,.119))),p1=fract(p0+.5);
  bw=smoothstep(0.,1.,abs(1.-2.*p0));
  a0=vP.xz-fw.xy*((p0-.5)/.69);
  a1=vP.xz-fw.xy*((p1-.5)/.69)+vec2(3.72,1.58);
  float gain=inversesqrt(1.-2.*bw*(1.-bw));
  // Centimetre-scale ripples move over the larger, steady V waves.
  vec2 t=fw.xy/max(.04,spd);
  vec2 wave=gain*mix(slope(vec3(a0*4.6,.37)),slope(vec3(a1*4.6,.37)),bw);
  vec2 micro=gain*(2.*mix(textureGrad(uNm,vec3(a0*1.24,5.),dd.xy*1.24,dd.zw*1.24).xy,
                         textureGrad(uNm,vec3(a1*1.24,5.),dd.xy*1.24,dd.zw*1.24).xy,bw)-1.);
  float speed=smoothstep(.02,.57,spd);
  vec2 moving=(wave+.65*t*dot(t,wave))*(.037*speed+.090*fw.b)+micro*(.07+.13*speed+.20*fw.b);
  vec2 standing=.24*decode(wake.xy)*(1.+.28*dot(wave,t));
  vec2 flow=moving+standing;
  n=normalize(n-fw.a*vec3(flow.x,0.,flow.y));
 }
 {vec2 r1=texture(uNm,vec3(vP.xz*.34+uWd*uT*.035,5.)).xy*2.-1.,r2=texture(uNm,vec3(vP.zx*.83-uWd.yx*uT*.05,5.)).xy*2.-1.;float k=(.05+.16*uWind)*mix(.12,1.,g)*(1.-.6*fw.a);n=normalize(n+vec3(r1.x+r2.y*.7,0,r1.y+r2.x*.7)*k);}
 vec4 FW=fld(vP.xz),tx=vec4(0);float ice=0.;
 if(uIce>0.){
  tx=texture(uTx,vec3(vP.xz*.23,5.));
  ice=smoothstep(0.,.42,uIce*1.35-tx.a*.45-sb*smoothstep(.0,.34,dep+(texture(uTx,vec3(vP.xz*.13+.6,5.)).a-.5)*.62+(tx.r-.2)*.35)*1.5);
  ice=max(ice,smoothstep(.0,.03,FW.r)*step(.001,uIce)); // ice stays under the snow lying on it
  n=normalize(mix(n,vec3((tx.a-.5)*.03,1,(tx.r-.2)*.03),ice));
 }
 // Air to water. Use the same refracted angle for the two Fresnel polarizations
 // and for the path to the bed. The coordinate system is world space throughout.
 float c=clamp(dot(n,v),0.,1.);
 const float eta=.75;
 float ct=sqrt(1.-eta*eta*(1.-c*c));
 vec2 a1r=vec2(eta*c,c),a2r=vec2(ct,eta*ct),pol=(a1r-a2r)/(a1r+a2r);
 float F=.5*dot(pol,pol);
 vec2 su=gl_FragCoord.xy/uRes;
 // Project through the actual mirrored camera. Suppress off-screen offsets
 // smoothly and keep the reflected stems attached at the bank.
 vec3 reflected=reflect(-v,n)*vec3(1.,-1.,1.);
 vec4 rp=uVP*vec4(reflected,0.);
 vec2 border=min(su,1.-su);
 float fade=smoothstep(.0,.10,min(border.x,border.y));
 vec2 uv=mix(su,.5+.5*rp.xy/max(rp.w,.1),fade*(1.-ice*.7)*mix(.3,.72,smoothstep(0.,.4,dep)));
 float agitation=max(g*(1.-.6*fw.a),clamp(spd*.96+fw.b*.78,0.,1.)*fw.a);
 float rough=mix(.03,.11+.04*uWind,agitation);
 // Unresolved slopes broaden the reflected image in proportion to angular
 // width and pixel density. Leave the calmest mirror at its native resolution.
 float footprint=.27*rough*rough*float(textureSize(uRf,0).y);
 float mip=min(4.,.5*log2(1.+footprint*footprint));
#ifdef REFLECTION_DEMAND
 // Keep the probe and the visible water on the same projected reflection.
 o=vec4(uv,vec2(textureSize(uRf,0)));
#else
 vec3 rf=textureLod(uRf,uv,mix(mip,4.,ice*.75)).rgb;
 float sh=shadow(vP,vec3(0,1,0),gl_FragCoord.xy)*cloudSh(vP.xz);
 // Project a refracted ray to the local bed. Validate the candidate in world
 // space, since foreground stems and the opposite bank cannot be underwater.
 vec3 rd=-eta*v+(eta*c-ct)*n;
 float reach=max(dep,0.)/max(-rd.y,.2);
 float zs=dot(vP-uCam,uFw);
 vec4 stepClip=uVP*vec4(rd*reach,0.);
 float zbTarget=max(zs+stepClip.w,.1);
 vec2 offset=(.5*stepClip.xy+(.5-su)*stepClip.w)/zbTarget;
 // Fade near viewport edges. A width of three offsets bounds the fade
 // derivative to 0.5, avoiding compressed UVs that stretch the last pixels.
 vec2 room=mix(su,1.-su,step(vec2(0.),offset))/(abs(offset)+1e-5);
 float visible=smoothstep(0.,3.,min(room.x,room.y));
 vec2 ru=su+visible*offset;
 float zb=lzf(textureLod(uDp,ru,0.).r);
 float slopeY=(vP.y-uCam.y)/max(zs,.1);
 float bedY=uCam.y+mix(slopeY,(vP.y-uCam.y+rd.y*reach)/zbTarget,visible)*zb;
 if(zb<zs-.02||bedY>WY){
  ru=su;zb=lzf(textureLod(uDp,su,0.).r);
  bedY=uCam.y+slopeY*zb;
 }
 vec3 bl=textureLod(uScn,ru,0.).rgb;
 float depth=clamp(WY-bedY,0.,3.);
 // Downward skylight plus the return path to the surface. The flowing brook
 // transmits more than the algal pond. Both pick up the same sky and sun.
 float pth=depth*(1.+1./max(-rd.y,.2));
 vec3 T3=exp(-pth*mix(vec3(1.7,1.15,1.4),vec3(.86,.42,.44),sb));
 vec3 sky=ambP(vP,vec3(0,1,0)),beam=uLE*max(uL.y,0.)*sh/PI;
 vec3 body=mix(vec3(.016,.027,.022),vec3(.009,.019,.02),sb)*(sky+beam*.30);
 vec3 col=rf*F+uLE*ggx(n,v,uL,rough,.02)*sh*(1.-ice)+(bl*T3+body*(1.-T3))*(1.-F);float a=1.;
 float sc=0.;
 if(ice>0.){sc=smoothstep(.15,.55,min(FW.r*9.,1.15)/* the ledger's snow on the ice */-texture(uTx,vec3(vP.xz*vec2(.05,.11)+.2,5.)).a*.95+.1*tx.a);// The ground shader reaches full snow coverage at 3 cm.
  sc=max(sc,smoothstep(.012,.03,FW.r));
  // The same cap hides reflected light and frozen litter. Bare ice
  // conserves the transmitted fraction as the angle becomes oblique.
  vec3 frozen=vec3(.30,.38,.42)*(.6+.6*tx.a)*(1.-F);
  vec3 al=mix(frozen,snowAlbedo(FW),sc);
  vec3 ic=al*(beam+sky)+rf*F*(1.-sc);col=mix(col,ic,ice);a=mix(a,mix(.96,1.,sc),ice);
  // Fade across the depth intersection with the snow-lifted mesh. Slightly
  // submerged drifts otherwise meet the flat ice in visible triangle edges.
  float gap=max(0.,-slopeY*(lzf(textureLod(uDp,su,0.).r)-zs));
  a*=mix(1.,smoothstep(.001,.13,gap),ice*sc*sc);
 }
 // Air entrained around rocks drifts away downstream, leaving broken flecks
 // in the wake. Foam reflects the available light and vanishes under ice.
 if(aeration>.005&&ice<1.){
  vec2 axis=vec2(cos(az),sin(az));
  mat2 frame=mat2(axis.x,-axis.y,axis.y,axis.x);
  vec4 d=vec4(frame*dd.xy,frame*dd.zw);
  float cover=mix(froth(frame*a0,d),froth(frame*a1,d),bw)*pow(aeration,1.52);
  vec3 air=vec3(.58,.63,.62)*(sky+beam);
  col=mix(col,air,(.72*cover+.010*aeration)*(1.-ice)*fw.a);
 }
 // Floating leaves gather in slack water. The film rocks their outline
 // gently with each ripple, while the same leaves sit still under ice.
 if(FW.b>.01&&sc*ice<1.){
  float drift=(1.-ice)*smoothstep(.28,.82,spd)*fw.a;
  vec2 pos=vP.xz+.042*n.xz*(1.-ice);
  vec4 litter=floatingLeaves(pos,dd,FW.ba,ice,dist);
  vec3 wet=litter.rgb*(beam+sky)*(1.-F)+rf*F*.70;
  float visible=litter.a*(1.-ice*sc)*(1.-.65*drift)*mix(.74,.92,FW.a);
  col=mix(col,wet,visible);
 }
 float edg=smoothstep(-.02,.02,dep);if(uAlA.x>.5)col=hrot(col,uAlE.y,1.5);/* alien: the liquid is its own colour */vec3 f=fogc(uIr>.5?mix(vec3(.10,.16,.34)*lum(col)*1.2,col,ice):col,vP);/* infrared: open water absorbs it and goes dark; ice and snow reflect it and stay pale */o=vec4(f,a*edg);
 /* cut paper: the pond is interleaved strips of blue paper, wavy and overlapping, flowing steadily, with no water effects */
 if(uPap>.5){float w=vP.z*2.6+.35*sin(vP.x*1.7+1.3)+.2*sin(vP.x*4.1+vP.z*.7)-uT*.25;/* the strips keep their shape and flow steadily across */float k=floor(w);int pi=int(h3(ivec3(int(k),11,3))*4.);
  vec3 P=pi==0?pp(0):pi==1?pp(15):pi==2?pp(20):vec3(.30,.50,.72);o=vec4(P*(1.-.18*smoothstep(.8,1.,fract(w))),step(.5,edg));}
#endif
}
