layout(location=0)in vec2 aP;uniform float uTy;uniform vec3 uBx,uRt,uUp;out vec2 vU;out vec4 vC;out vec3 vP;
void main(){uint s=hs(uint(gl_InstanceID)+hs(uint(uTy*100.)));vec3 r=vec3(RN,RN,RN);float q=RN,q2=RN;vec3 vel;vec3 p;vec2 a=aP;vU=aP;float al=1.;
 if(uTy<.5){vel=vec3(uWd.x*uWind*5.,-9.5-2.*q,uWd.y*uWind*5.);}else if(uTy<1.5){vel=vec3(uWd.x*(uWind*1.6+.15),-.45-.95*q,uWd.y*(uWind*1.6+.15));}
 else if(uTy<2.5){vel=vec3(uWd.x*(uWind*1.5+.2),-.55-.35*q,uWd.y*(uWind*1.5+.2));}else vel=vec3(0);
 p=r*uBx+vel*uT;if(uTy>.5&&uTy<2.5)p+=vec3(sin(uT*(.6+q)+q*40.)+.6*sin(uT*.43+r.y*9.),.25*sin(uT*.9+q*30.),cos(uT*(.7+q)+q*70.)+.6*cos(uT*.37+r.x*9.))*(uTy<1.5?.22+.5*uWind:.35);
 if(uTy>2.5)p+=vec3(sin(uT*.31*(1.+q)+q*40.),.4*sin(uT*.43+q*20.),cos(uT*.27*(1.+q)+q*70.))*1.6;
 vec3 b=uBx;p=uCam+mod(p-uCam,b)-b*.5;if(uTy>2.5)p.y=hmap(p.xz).r+.3+r.y*1.6+.3*sin(uT*.5+q*30.);
 vec3 w;float d=length(p-uCam);
 if(uTy<.5){vec3 v=normalize(vel);vec3 sd=normalize(cross(v,p-uCam));w=p+v*a.y*.17*(1.+.6*uPap)+sd*a.x*(.0016+d*.00035)*(1.+3.*uPap);/* cut paper: rain as slivers of paper, wide enough to read */al=smoothstep(.4,2.,d)*(1.-smoothstep(b.x*.35,b.x*.5,d));}
 else if(uTy<2.5){float z=uTy<1.5?.0055+.018*q*q*q+.005*q2:.035+.02*q;float t=uT*(1.5+2.*q)+q*50.;vec3 X=uTy<1.5?uRt:normalize(uRt*cos(t)+uUp*sin(t)),Y=uTy<1.5?uUp:normalize(cross(X,vec3(sin(t*.7),.5,cos(t*.6))));w=p+(X*a.x+Y*a.y*(uTy<1.5?1.:.6))*max(z,d*(uTy<1.5?.0030:.0011))*(1.+1.2*uPap*step(uTy,1.5));al=smoothstep(uTy<1.5?.3:1.6,uTy<1.5?1.2:3.4,d)*(1.-smoothstep(b.x*.35,b.x*.5,d));if(uTy>1.5){float c=textureLod(uCan,p.xz/160.+.5,0.).g;al*=step(q2,c*1.4);}}
 else{w=p+(uRt*a.x+uUp*a.y)*max(.011+.007*q2,d*.0013);al=(1.-smoothstep(b.x*.35,b.x*.5,d));}
 if(w.y<hmap(w.xz).r)al=0.;vC=vec4(q,q2,d,al);vP=w;gl_Position=al<.01?vec4(2,2,2,1):uVP*vec4(w,1);}
