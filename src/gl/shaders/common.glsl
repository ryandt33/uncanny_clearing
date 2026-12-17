precision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;precision highp sampler2DArray;
const float PI=3.14159265,WY=-.15;
uint hs(uint x){x=x*747796405u+2891336453u;x=((x>>((x>>28u)+4u))^x)*277803737u;return (x>>22u)^x;}
float h3(ivec3 p){return float(hs(uint(p.x)+hs(uint(p.y)+hs(uint(p.z)))))*2.3283064e-10;}
float ns(vec3 x){vec3 f=fract(x);ivec3 i=ivec3(floor(x));f=f*f*(3.-2.*f);ivec2 e=ivec2(0,1);
 return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+e.yyy),f.x),f.y),f.z);}
float fbm(vec3 p,int n){float a=.5,s=0.;for(int i=0;i<n;i++){s+=a*ns(p);p=p*2.03+vec3(17.1,9.2,5.3);a*=.5;}return s;}
float lum(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
#define RN (s=hs(s),float(s)*2.3283064e-10)
// Oklab from linear RGB (any magnitude; the cube root keeps HDR safe) and back; hrot turns the hue by a and scales chroma
vec3 okf(vec3 c){c=max(c,vec3(0));vec3 l=pow(vec3(dot(c,vec3(.4122214708,.5363325363,.0514459929)),dot(c,vec3(.2119034982,.6806995451,.1073969566)),dot(c,vec3(.0883024619,.2817188376,.6299787005)))+1e-9,vec3(1./3.));
 return vec3(dot(l,vec3(.2104542553,.7936177850,-.0040720468)),dot(l,vec3(1.9779984951,-2.4285922050,.4505937099)),dot(l,vec3(.0259040371,.7827717662,-.8086757660)));}
vec3 oki(vec3 k){vec3 l=vec3(k.x+.3963377774*k.y+.2158037573*k.z,k.x-.1055613458*k.y-.0638541728*k.z,k.x-.0894841775*k.y-1.2914855480*k.z);l=l*l*l;
 return max(vec3(4.0767416621*l.x-3.3077115913*l.y+.2309699292*l.z,-1.2684380046*l.x+2.6097574011*l.y-.3413193965*l.z,-.0041960863*l.x-.7034186147*l.y+1.7076147010*l.z),vec3(0));}
vec3 hrot(vec3 c,float a,float ch){vec3 k=okf(c);float cs=cos(a),sn=sin(a);k.yz=mat2(cs,sn,-sn,cs)*k.yz*ch;return oki(k);}
