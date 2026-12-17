layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aI0;layout(location=3)in vec4 aI1;
out vec3 vP,vN,vL;flat out float vK;
// one stone: a unit archetype, flattened (aI1.x), tilted (aI1.z) and turned (aI1.y), at size aI0.w
void main(){float s=aI0.w,cy=cos(aI1.y),sy=sin(aI1.y),ct=cos(aI1.z),st=sin(aI1.z);
 mat3 R=mat3(cy,0,-sy,0,1,0,sy,0,cy)*mat3(1,0,0,0,ct,st,0,-st,ct);vec3 f=vec3(1.,aI1.x,1.);
 vP=aI0.xyz+R*(aP*f*s);vN=normalize(R*(aN/f));vL=aP;vK=aI1.w;gl_Position=uVP*vec4(vP,1);}
