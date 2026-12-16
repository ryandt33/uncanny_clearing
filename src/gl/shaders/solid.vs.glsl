layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec2 aX;layout(location=3)in vec2 aU;out vec2 vUv;out vec3 vP,vN;flat out float vM;out float vK;uniform vec2 uRd;
void main(){vec3 p=aP;vUv=aU;vK=aX.y;if(aX.x>1.5&&aX.x<2.5){float y=max(p.y-WY,0.);p.y=WY+y*uRd.x;float h=y*uRd.x;p.xz+=uWd*h*h*uWind*.09*(1.+.6*sin(uT*1.6+p.x*2.+p.z));}
 if(aX.x<.5&&uClip<-50.){p.y+=snowD(p.xz,hmap(p.xz),textureLod(uCan,p.xz/160.+.5,0.).r);}vP=p;vN=aN.xyz;vM=aX.x;gl_Position=uVP*vec4(p,1);if(aX.x>2.5&&aX.x<3.5&&uRd.y<aX.y)gl_Position=vec4(2,2,2,1);}
