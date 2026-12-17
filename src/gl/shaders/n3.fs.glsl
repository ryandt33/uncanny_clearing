uniform float uZ;out vec4 o;
float wh(ivec3 c,int P,int s){c=(c+P*4)%ivec3(P);return h3(c+s*131);}
float wo(vec3 u,float per,int s){vec3 p=u*per;ivec3 i=ivec3(floor(p));float a=9.;int P=int(per);for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec3 c=i+ivec3(x,y,z);vec3 q=vec3(c)+vec3(wh(c,P,s),wh(c,P,s+1),wh(c,P,s+2))-p;a=min(a,dot(q,q));}return clamp(1.-sqrt(a),0.,1.);}
float vn(vec3 u,float per,int s){vec3 p=u*per;ivec3 i=ivec3(floor(p));vec3 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);int P=int(per);
#define Q(a,b,c) wh(i+ivec3(a,b,c),P,s)
 return mix(mix(mix(Q(0,0,0),Q(1,0,0),f.x),mix(Q(0,1,0),Q(1,1,0),f.x),f.y),mix(mix(Q(0,0,1),Q(1,0,1),f.x),mix(Q(0,1,1),Q(1,1,1),f.x),f.y),f.z);}
void main(){vec3 u=vec3(gl_FragCoord.xy/64.,uZ);float v=0.,a=.5;float per=4.;for(int i=0;i<4;i++){v+=a*vn(u,per,i*7);per*=2.;a*=.5;}v=clamp((v-.47)*1.9+.5,0.,1.);
 float w1=wo(u,4.,3)*.625+wo(u,8.,11)*.25+wo(u,16.,17)*.125,w2=wo(u,6.,23)*.625+wo(u,12.,29)*.25+wo(u,24.,31)*.125;
 o=vec4(clamp((v-(1.-w1)*.62)/(1.-(1.-w1)*.62),0.,1.),w1,w2,v);}
