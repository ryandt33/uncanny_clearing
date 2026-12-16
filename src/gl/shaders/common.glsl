precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;precision highp sampler2DArray;
const float PI=3.14159265,WY=-.15;
uint hs(uint x){x=x*747796405u+2891336453u;x=((x>>((x>>28u)+4u))^x)*277803737u;return (x>>22u)^x;}
float h3(ivec3 p){return float(hs(uint(p.x)+hs(uint(p.y)+hs(uint(p.z)))))*2.3283064e-10;}
float ns(vec3 x){vec3 f=fract(x);ivec3 i=ivec3(floor(x));f=f*f*(3.-2.*f);ivec2 e=ivec2(0,1);
 return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+e.yyy),f.x),f.y),f.z);}
float fbm(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*ns(p);p=p*2.03+vec3(17.1,9.2,5.3);a*=.5;}return s;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
#define RN (s=hs(s),float(s)*2.3283064e-10)
