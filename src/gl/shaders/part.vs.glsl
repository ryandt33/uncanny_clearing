layout(location=0)in vec2 aP;
uniform float uTy,uDr;
uniform vec3 uBx,uRt,uUp,uLc;
uniform vec4 uAir; // integrated wind and ground drift, metres
uniform vec2 uPart; // size of a pixel at one metre, fractional instance count
out vec2 vU;
out vec4 vC;
out vec3 vP;

/* World-space particles. 0 rain, 1 snow, 2 petals, 3 motes, 4 drifting snow,
   5 windblown litter, 6 snow clumps falling from the crowns. The camera selects
   a repeating cell. Nothing within the cell follows the camera. */
vec3 nrmAxis(vec3 n,out vec3 Y){
 vec3 X=normalize(cross(n,abs(n.y)<.9?vec3(0,1,0):vec3(1,0,0)));
 Y=cross(n,X);
 return X;
}

void main(){
 int kind=int(uTy+.5);
 uint s=hs(uint(gl_InstanceID)+hs(uint(uTy*100.+(kind==1?uDr*7.:0.))));
 vec3 r=vec3(RN,RN,RN);
 float q=RN,q2=RN,q3=RN;
 vec3 vel=vec3(0),p=r*uBx,w;
 vec2 a=aP,wd=uWd,side=vec2(-wd.y,wd.x);
 vU=a;
 float al=1.;
 float ph=uT*(2.2+1.8*q2)+q*50.;
 vec2 sd=vec2(cos(q3*80.),sin(q3*80.));
 bool tum=q3<.3;
 if(kind==0){
  vel=vec3(wd.x*uWind*5.,-9.5-2.*q,wd.y*uWind*5.);
  p.xz+=uAir.xy*5.;
  p.y+=vel.y*uT;
 }else if(kind==1){
  // More massive aggregates fall faster. The broad eddies are shared by
  // neighbours. Flutter and each flake's small velocity slip are individual.
  float fall=.49+.85*q*q+.19*q2;
  float carry=1.72+.27*(1.-q);
  p.xz+=uAir.xy*carry;
  p.y-=fall*uT;
  vel=vec3(wd.x*uWind*carry,-fall,wd.y*uWind*carry);
 }else if(kind==2){
  p.xz+=uAir.xy*1.8;
  p.y-=(.75+.55*q+(tum?.4:0.))*uT;
  p.xz+=vec2(sin(uT*.43+r.y*9.),cos(uT*.37+r.x*9.))*.35;
  if(!tum){p.xz+=sd*(.35+.25*q)*sin(ph);p.y+=.09*cos(2.*ph);}
 }else if(kind==3){
  p.xz+=vec2(sin(uT*.31*(1.+q)+q*40.),cos(uT*.27*(1.+q)+q*70.))*1.6;
 }else if(kind==4)p.xz+=uAir.zw*(3.5+5.*q);
 else if(kind==5)p.xz+=uAir.zw*(1.2+1.3*q);
 else {p.xz+=uAir.xy*.8;p.y-=(2.4+1.2*q)*uT;}

 p=uCam+mod(p-uCam,uBx)-uBx*.5;
 float edge=abs(p.y-uCam.y)*2./uBx.y;
 float spin=0.,lift=0.;
 if(kind==1){
  // Divergent patches of snowfall moving across a fixed point. Keep these
  // excursions bounded so a lull or direction change can't teleport a flake.
  vec2 x=p.xz-uAir.xy*2.65;
  float roll=dot(x,vec2(.86,-.49))*.87+p.y*.52-uT*.43;
  float curl=dot(x,vec2(.45,.91))*1.6-p.y*.73+uT*.61;
  float swirl=sin(roll)*cos(curl);
  float k=.13+.27*min(uWind,1.2);
  float a0=uT*(1.35+q2)+q3*47.;
  p.xz+=k*(side*sin(roll)+wd*.61*cos(curl))+.094*vec2(sin(a0),cos(a0*.83));
  p.y+=k*.73*swirl+.046*cos(1.4*a0);
  vel.xz+=side*(.53*k*cos(roll))+.14*vec2(cos(a0),-sin(a0*.83));
  vel.y+=k*.6*cos(roll)*cos(curl);
  al=(.9+.1*swirl)*(1.-smoothstep(.74,.98,edge));
 }else if(kind==5){
  // A rolling pocket of wind lifts a group out of the litter and lets the
  // individuals fan apart and settle again as it passes.
  vec2 x=p.xz-uAir.zw*3.1;
  float wave=.76*x.x-.48*x.y+.83*sin(.85*x.y+.38*uT)-1.23*uT;
  float cell=.57*x.x+.94*x.y+.34*uT;
  lift=smoothstep(.11,.89,cos(wave)*.72+sin(cell)*.43)*uDr;
  spin=wave*2.+q*1.25;
  p.xz+=lift*(side*(.54*sin(spin)+.26*(q3-.5))+wd*.28*cos(spin));
 }
 float gy=hmap(p.xz).r;
 vec4 F=fld(p.xz);
 float floorY=max(gy+snowLift(F.r),WY);
 if(kind==3)p.y=gy+.3+r.y*1.6+.3*sin(uT*.5+q*30.);
 if(kind==4){
  p.y=gy+snowLift(F.r)+.02+.5*r.y*r.y*r.y+.05*sin(uT*3.+q*40.);
  al=smoothstep(.03,.12,F.r)*(1.-smoothstep(.24,.44,F.g))*smoothstep(.15,.7,uDr)*(.3+.7*q2*q2);
 }
 if(kind==5){
  float hop=fract(uT*(.9+.8*q)+q2);
  p.y=gy+.024+(.04+.11*q3)*4.*hop*(1.-hop)*step(.35,q2)+lift*(.39+1.21*q2);
  al=smoothstep(.12,.88,F.b)*smoothstep(.18,.72,F.a)*(1.-smoothstep(.005,.03,F.r))*uDr;
  al*=smoothstep(WY-.01,WY+.07,gy)*(.28+.72*smoothstep(.03,.34,lift));
 }
 float d=length(p-uCam);
 float radial=1.-smoothstep(.35*uBx.x,.5*uBx.x,d);
 if(kind==0){
  vec3 v=normalize(vel),sdv=normalize(cross(v,p-uCam)+1e-6);
  w=p+v*a.y*.17*(1.+.6*uPap)+sdv*a.x*(.0016+d*.00035)*(1.+3.*uPap);
  al=smoothstep(.4,2.,d)*radial;
 }else if(kind==1){
  // Project the actual fall velocity. A flake near the eye streaks while
  // one coming toward it stays almost round. Conserve the projected area
  // when widening subpixel flakes or spreading light over the shutter.
  vec3 forward=cross(uUp,uRt);
  float depth=max(dot(p-uCam,forward),.1);
  vec3 motion=vel-(p-uCam)*(dot(vel,forward)/depth);
  vec2 axis=vec2(dot(motion,uRt),dot(motion,uUp));
  float speed=length(axis);
  axis=speed>.001?axis/speed:vec2(0.,1.);
  float size=.0028+.0094*q*q*q+.0023*q2;
  float radius=max(size,depth*uPart.x*1.02);
  float blur=(1.-smoothstep(.28,1.65,d))*.005;
  float width=radius+blur;
  float span=width+min(speed*.0045,size*1.9);
  float turn=.69+.31*abs(sin(ph*.76+q2*31.));
  vec2 xy=axis*(a.y*span)+vec2(-axis.y,axis.x)*(a.x*width*turn);
  w=p+(uRt*xy.x+uUp*xy.y)*(1.+1.3*uPap);
  float canopy=textureLod(uCan,p.xz/160.+.5,0.).r*(1.-smoothstep(3.,13.,p.y-gy));
  al*=smoothstep(.28,1.,d)*radial*smoothstep(-.004,.08,p.y-floorY);
  al*=1.-.44*canopy;
  al*=min(1.,1.56*size*size/(width*span));
  al*=smoothstep(0.,max(1.,uPart.y*.06),uPart.y-float(gl_InstanceID));
 }else if(kind==2||kind==5){
  float z=kind==2?.035+.02*q:.047+.035*q;
  vec3 n=tum?normalize(vec3(sd.x*cos(ph*1.4),sin(ph*1.4),sd.y*cos(ph*1.4))):normalize(vec3(sd.x*.75*cos(ph),1.,sd.y*.75*cos(ph)));
  if(kind==5)n=normalize(vec3(sin(ph*2.),1.45+lift*1.31*sin(spin),cos(ph*1.7)));
  float lie=kind==2?(gy-p.y)/(.75+.55*q):0.;
  if(lie>0.){p.y=gy+.012+snowLift(F.r);n=normalize(vec3(sd.x*.25,1.,sd.y*.25));al*=1.-smoothstep(2.5,7.,lie);}
  vec3 Y;vec3 X=nrmAxis(n,Y);
  w=p+(X*a.x+Y*a.y*.62)*max(z,d*.0011);
  al*=smoothstep(.65,1.7,d)*radial;
  if(kind==2){float c=textureLod(uCan,p.xz/160.+.5,0.).g;al*=step(q2,c*1.4);}
 }else if(kind==3){
  w=p+(uRt*a.x+uUp*a.y)*max(.011+.007*q2,d*.0013);al=radial;
 }else if(kind==4){
  vec3 v=vec3(wd.x,0,wd.y),sdv=normalize(cross(v,p-uCam)+1e-6);
  w=p+v*a.y*(.085+.17*q)+sdv*a.x*max(.004+.009*q2,d*.0007);
  al*=smoothstep(.5,2.,d)*radial;
 }else{
  float c=textureLod(uCan,p.xz/160.+.5,0.).r;
  w=p+(uRt*a.x+uUp*a.y)*(.032+.056*q);
  al=step(q2,c*1.3-.2)*smoothstep(.8,2.5,d)*radial*smoothstep(.05,.82,p.y-floorY)*(1.-smoothstep(.72,.98,edge));
 }
 if(p.y<gy-.05)al=0.;
 vC=vec4(q,q2,d,al);vP=w;
 gl_Position=al<.006?vec4(2,2,2,1):uVP*vec4(w,1);
}
