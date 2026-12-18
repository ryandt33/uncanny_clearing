uniform float uLightScale;
uniform sampler2D uDp;uniform vec4 uPj;uniform vec3 uCm,uU,uV,uW; // uPj: fx,fy,A,B
uniform vec2 uJt;
float zl(float d){return uPj.w/((d*2.-1.)+uPj.z);}
vec3 vpos(vec2 u,float z){vec2 n=u*2.-1.-uJt;return vec3(n*uPj.xy*z,z);}
vec3 wdir(vec3 p){return uU*p.x+uV*p.y+uW*p.z;}
float ign(vec2 p,float f){p+=5.588238*f;return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
