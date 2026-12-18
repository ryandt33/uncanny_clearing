layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec2 aX;layout(location=3)in vec2 aU;out vec2 vUv;out vec3 vP,vN;flat out float vM;out float vK;uniform vec2 uRd;
void main(){vec3 p=aP;vUv=aU;vK=aX.y;if(aX.x>1.5&&aX.x<2.5){
  // Scale around the actual root. Submerged portions stay below the waterline.
  p.y+=aU.y*(uRd.x-1.);
  float h=max(0.,min(aU.y*uRd.x,p.y-WY));
  p.xz+=uWd*h*h*uWind*.09*(1.+.6*sin(uT*1.6+p.x*2.+p.z));
 }
 if(aX.x<.5&&uClip<-50.){{float sd=snowD(p.xz,hmap(p.xz),0.);p.y=mix(p.y,max(p.y,WY)+snowLift(sd),smoothstep(.015,.035,sd));}/* snow lies on the ground, or on the pond's ice (from the ice level, never from the bed); thin snow on the ice is water.fs's */}vP=p;vN=aN.xyz;vM=aX.x;gl_Position=uVP*vec4(p,1);if(aX.x>2.5&&aX.x<3.5&&uRd.y<aX.y)gl_Position=vec4(2,2,2,1);}
