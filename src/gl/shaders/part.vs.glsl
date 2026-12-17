layout(location=0)in vec2 aP;uniform float uTy,uDr;uniform vec3 uBx,uRt,uUp,uLc;out vec2 vU;out vec4 vC;out vec3 vP;
/* Particles in a box that wraps around the camera (docs/design/research/leaves-and-snow.md §2-3, §6 phase 4).
   uTy: 0 rain, 1 snow, 2 falling leaves or petals, 3 motes, 4 drifting snow (a sheet of streamers skimming the
   ground in a drift wind), 5 leaves skittering over the ground in a gale, 6 snow clumps falling from the crowns. */
vec3 nrmAxis(vec3 n,out vec3 Y){vec3 X=normalize(cross(n,abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0)));Y=cross(n,X);return X;}
void main(){uint s=hs(uint(gl_InstanceID)+hs(uint(uTy*100.+(uTy>.5&&uTy<1.5?uDr*7.:0.))));vec3 r=vec3(RN,RN,RN);float q=RN,q2=RN,q3=RN;vec3 vel;vec3 p;vec2 a=aP;vU=aP;float al=1.;
 vec2 wd=uWd;float gust=1.+.35*sin(uT*.7+r.x*3.)*sin(uT*.23+r.z*2.);
 if(uTy<.5)vel=vec3(wd.x*uWind*5.,-9.5-2.*q,wd.y*uWind*5.);
 /* snow: fall speed by size (aggregates fall faster, ~.5-1.5 m/s), carried by the wind, so it slants */
 else if(uTy<1.5)vel=vec3(wd.x*(uWind*1.9+.15)*gust,-.5-.9*q*q-.2*q2,wd.y*(uWind*1.9+.15)*gust);
 else if(uTy<2.5)vel=vec3(wd.x*(uWind*1.5+.2)*gust,-.75-.55*q,wd.y*(uWind*1.5+.2)*gust);
 else if(uTy<3.5)vel=vec3(0);
 else if(uTy<4.5)vel=vec3(wd.x,0,wd.y)*(3.5+5.*q)*uDr;
 else if(uTy<5.5)vel=vec3(wd.x,0,wd.y)*(1.2+2.6*q)*uDr;
 else vel=vec3(wd.x*uWind*.8,-2.4-1.2*q,wd.y*uWind*.8);
 p=r*uBx+vel*uT;
 if(uTy>.5&&uTy<1.5)p+=vec3(sin(uT*(.6+q)+q*40.)+.6*sin(uT*.43+r.y*9.),.25*sin(uT*.9+q*30.),cos(uT*(.7+q)+q*70.)+.6*cos(uT*.37+r.x*9.))*(.22+.5*uWind);
 /* a leaf: most flutter (a swing to and fro, gliding down at each end and lifting at the crest of the swing), some
    tumble end over end and fall faster; both on a slow meander */
 float ph=uT*(2.2+1.8*q2)+q*50.;vec2 sd=vec2(cos(q3*80.),sin(q3*80.));bool tum=q3<.3;
 if(uTy>1.5&&uTy<2.5){p+=vec3(sin(uT*.43+r.y*9.),0,cos(uT*.37+r.x*9.))*.35;if(tum)p.y-=.4*uT;else{p.xz+=sd*(.35+.25*q)*sin(ph);p.y+=.09*cos(2.*ph);}}
 if(uTy>2.5&&uTy<3.5)p+=vec3(sin(uT*.31*(1.+q)+q*40.),.4*sin(uT*.43+q*20.),cos(uT*.27*(1.+q)+q*70.))*1.6;
 vec3 b=uBx;vec3 pw=p;p=uCam+mod(p-uCam,b)-b*.5;
 if(uTy>2.5&&uTy<3.5)p.y=hmap(p.xz).r+.3+r.y*1.6+.3*sin(uT*.5+q*30.);
 /* the ground sheet: drifting snow hugs the surface (most of it in the lowest 30 cm), leaves hop along it */
 float gy=hmap(p.xz).r;vec4 F=fld(p.xz);
 if(uTy>3.5&&uTy<4.5){p.y=gy+F.r+.02+.5*r.y*r.y*r.y+.05*sin(uT*3.+q*40.);al=smoothstep(.03,.12,F.r)*(1.-smoothstep(.24,.44,F.g))*smoothstep(.15,.7,uDr)*(.3+.7*q2*q2);}
 if(uTy>4.5&&uTy<5.5){float hp=fract(uT*(.9+.8*q)+q2);p.y=gy+.02+(.15+.3*q3)*4.*hp*(1.-hp)*step(.35,q2);al=smoothstep(.2,1.,F.b)*smoothstep(.45,.8,F.a)*(1.-smoothstep(.005,.03,F.r))*uDr;}
 vec3 w;float d=length(p-uCam);
 if(uTy<.5){vec3 v=normalize(vel);vec3 sdv=normalize(cross(v,p-uCam));w=p+v*a.y*.17*(1.+.6*uPap)+sdv*a.x*(.0016+d*.00035)*(1.+3.*uPap);/* cut paper: rain as slivers of paper, wide enough to read */al=smoothstep(.4,2.,d)*(1.-smoothstep(b.x*.35,b.x*.5,d));}
 else if(uTy<1.5){float z=.0055+.018*q*q*q+.005*q2;w=p+(uRt*a.x+uUp*a.y)*max(z,d*.0030)*(1.+1.2*uPap);al=smoothstep(.3,1.2,d)*(1.-smoothstep(b.x*.35,b.x*.5,d));}
 else if(uTy<2.5||(uTy>4.5&&uTy<5.5)){
  /* the leaf's own plane: tilted with the swing, spun when tumbling; lying flat once it lands (it rests there, fading,
     until its box wraps it back to the top) */
  float z=uLc.r>.6?.035+.02*q:.05+.035*q;vec3 n=tum?normalize(vec3(sd.x*cos(ph*1.4),sin(ph*1.4),sd.y*cos(ph*1.4))):normalize(vec3(sd.x*.75*cos(ph),1.,sd.y*.75*cos(ph)));
  if(uTy>4.5)n=normalize(vec3(sin(ph*2.),1.5,cos(ph*1.7)));
  float lie=uTy<2.5?(gy-p.y)/(.75+.55*q):0.;if(lie>0.){p.y=gy+.012+F.r;n=normalize(vec3(sd.x*.25,1.,sd.y*.25));al*=1.-smoothstep(2.5,7.,lie);}
  vec3 Y;vec3 X=nrmAxis(n,Y);w=p+(X*a.x+Y*a.y*.62)*max(z,d*.0011);
  al*=smoothstep(1.6,3.4,d)*(1.-smoothstep(b.x*.35,b.x*.5,d));
  if(uTy<2.5){float c=textureLod(uCan,p.xz/160.+.5,0.).g;al*=step(q2,c*1.4);}}
 else if(uTy<3.5){w=p+(uRt*a.x+uUp*a.y)*max(.011+.007*q2,d*.0013);al=(1.-smoothstep(b.x*.35,b.x*.5,d));}
 else if(uTy<4.5){vec3 v=normalize(vec3(wd.x,0,wd.y));vec3 sdv=normalize(cross(v,p-uCam));w=p+v*a.y*(.12+.25*q)+sdv*a.x*max(.006+.01*q2,d*.0016);al*=smoothstep(.5,2.,d)*(1.-smoothstep(b.x*.3,b.x*.5,d));}
 else{/* a clump off a loaded branch: only under crowns, a soft puff that spreads as it falls */float c=textureLod(uCan,p.xz/160.+.5,0.).r;float z=.04+.07*q;w=p+(uRt*a.x+uUp*a.y)*max(z,d*.003);al=step(q2,c*1.3-.2)*smoothstep(.8,2.5,d)*(1.-smoothstep(b.x*.35,b.x*.5,d))*smoothstep(gy+.1,gy+1.2,p.y);}
 if(w.y<gy-.05)al=0.;if(uTy>.5&&uTy<1.5&&w.y<gy+F.r)al=0.;vC=vec4(q,q2,d,al);vP=w;gl_Position=al<.01?vec4(2,2,2,1):uVP*vec4(w,1);}
