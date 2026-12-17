layout(location=0)in vec3 aG;uniform ivec2 uCh;uniform vec4 uN,uFb;out vec3 vP,vN;out vec4 vC;out float vA;
void main(){uint s=hs(uint(gl_InstanceID)+977u+hs(uint(uCh.x+4096)+hs(uint(uCh.y+4096))));
 vec2 x=(vec2(uCh)+vec2(RN,RN))*4.;float r3=RN,r4=RN,r5=RN,r6=RN;vec4 m=textureLod(uM,x/160.+.5,0.);float can=textureLod(uCan,x/160.+.5,0.).r;float ht=hmap(x).r;
 vec2 yo=vec2(fract(uYr*.371),fract(uYr*.617));float pt=textureLod(uTx,vec3(x*.016+yo,5.),1.5).a,pq=textureLod(uTx,vec3(x*.034-yo.yx*1.7+.4,5.),2.).a;float sel=clamp(r4*.34+clamp((pt-.28)*2.1,0.,1.)*.66,0.,1.);m.z=clamp(m.z*.35+smoothstep(.46,.66,pq)*1.1,0.,1.);
 float ty=sel<.36?0.:sel<.62?1.:sel<.80?2.:3.;bool um=fract(r4*37.)<.055&&pt>.46;bool lu=fract(r4*53.)<.075&&pq>.50&&pt<.56;float dryU=smoothstep(.38,.52,uSeason);float bl=ty<.5?uFb.x:ty<1.5?uFb.y:ty<2.5?uFb.z:uFb.w;
 bl=smoothstep(r5*.7,r5*.7+.3,bl)*step(r3,m.z*m.x*(1.-can));
 if(um){ty=4.;bl=smoothstep(.15,.27,uSeason)*step(r3,m.x*1.1*(1.-can));}

 if(lu&&!um){ty=5.;bl=smoothstep(.20+.08*r5,.28+.08*r5,uSeason)*(1.-smoothstep(.40,.49,uSeason))*step(r3,m.x*(1.-.7*can));}
 float shd=clamp(can*1.35,0.,1.);if(uSeason<.265&&uSeason>.11&&r3<shd*1.2-.12&&pt>.36){ty=6.;bl=smoothstep(.12+.03*r5,.165+.03*r5,uSeason)*(1.-smoothstep(.225,.26,uSeason));}
 if(uSeason<.11||uSeason>.93){float q=uSeason>.5?uSeason-1.:uSeason;ty=pt<.52?7.:8.;bl=smoothstep(-.06+.05*r5,-.01+.05*r5,q)*(1.-smoothstep(.075,.108,q))*step(r3,(.15+.85*smoothstep(.45,.62,pq))*(.35+.65*m.x+.4*shd));um=false;}
 // per flower from its own distance: past ~14 m a head is a pixel or two, so fewer heads are kept and they grow to keep the same colour coverage
 float db=max(length(x-uCam.xz)-1.,0.),nb=uN.x*clamp(pow(14./max(db,14.),1.2),.12,1.);float uNy=min(sqrt(uN.x/nb),2.4);
 bl*=clamp((nb-float(gl_InstanceID))/(nb*.25),0.,1.);if(uPap>.5)bl*=step(fract(r3*13.1),.2);/* cut paper: fewer, bigger heads */
 if(bl<.05||ht<WY+.05||dot(x,x)>2300.){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vC=vec4(0);vA=1.;return;}
 float H=(ty<.5?.22:ty<1.5?.28:ty<3.5?.36:ty<4.5?.74:ty<5.5?.62:ty<6.5?.22:ty<7.5?.085:.07)*(.75+.6*r6)*(.5+.5*bl);float a=r5*6.283;vec2 ld=vec2(cos(a),sin(a));
 float gu=textureLod(uTx,vec3(x*.02-uWd*uT*.035,5.),2.).a;vec2 of=(ld*.18+uWd*uWind*(.2+1.1*smoothstep(.35,.7,gu))*(.8+.25*sin(uT*2.7+r3*20.)))*H*.7;
 vec3 top=vec3(x.x+of.x,ht+H,x.y+of.y);vec3 up=normalize(vec3(ld.x*.5+of.x,1.,ld.y*.5+of.y));vec3 rt=normalize(cross(up,vec3(ld.y,0,-ld.x))),fw=cross(rt,up);vec3 p;
 if(aG.x>.5&&ty>4.5){bool sp=ty<5.5;vec3 cr=normalize(cross(vec3(0,1,0),uCam-vec3(x.x,ht,x.y)));float W=(1.+.9*uPap)*(1.+(uAlF.w-1.)*uAlA.x*r6*r6)*(sp?.027:ty<6.5?.042:ty<7.5?.016:.024)*(.8+.4*r6)*bl*min(uNy,1.6),Z=sp?H*.21:ty<6.5?.055:ty<7.5?.016:.026;vec2 q=aG.yz;vec3 c0=top-vec3(0,Z*(sp?.85:.5),0);p=c0+cr*q.x*W+vec3(of.x*.2,1.,of.y*.2)*q.y*Z;vN=normalize(uCam-p+vec3(0,.6,0)*length(uCam-p));vC=vec4(q,ty,r3);}
 else if(aG.x<.5){vec3 cr=normalize(cross(vec3(0,1,0),uCam-vec3(x.x,ht,x.y)));float t=aG.z;p=vec3(x.x+of.x*t*t,ht+H*t,x.y+of.y*t*t)+cr*aG.y*(ty>3.5&&ty<5.5?.0030:.0016)*uNy;vN=vec3(0,1,0);vC=vec4(0,t,ty>3.5&&ty<4.5?10.:9.,ty>3.5&&ty<4.5?dryU:r3);}
 else{float R=(1.+.9*uPap)*(1.+(uAlF.w-1.)*uAlA.x*r6*r6)*(ty<.5?.021:ty<1.5?.014:ty<2.5?.040:ty<3.5?.020:.046*(1.-.35*dryU))*(.8+.4*r6)*bl*(ty>3.5?min(uNy,1.25):uNy);vec2 q=aG.yz;float l=length(q);p=top+(rt*q.x+fw*q.y+up*l*l*(ty>3.5?-.25:ty>1.5?.45:ty>.5?.3:-.12))*R;vN=normalize(up*1.2+rt*q.x*.3+fw*q.y*.3);vC=vec4(q,ty,ty>3.5?dryU:r3);}
 /* ao: how deep the head sits in the sward (the grass.vs height terms: short blades plus the tall fraction), docs/design/materials/flowers */
 float Hs=.23*(.6+.7*m.x)*(1.-.25*can)+m.y*.42*.75;vA=mix(.42,1.,smoothstep(-.12,.10,p.y-ht-Hs*.85));
 vP=p;gl_Position=uVP*vec4(p,1);}
