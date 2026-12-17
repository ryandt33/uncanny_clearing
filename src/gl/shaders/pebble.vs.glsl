layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec4 aI0;layout(location=3)in vec4 aI1;
out vec3 vP,vN,vL;flat out float vK;
// one stone: a unit archetype, flattened (aI1.x), tilted (aI1.z) and turned (aI1.y), at size aI0.w
void main(){float s=aI0.w,cy=cos(aI1.y),sy=sin(aI1.y),ct=cos(aI1.z),st=sin(aI1.z);
 mat3 R=mat3(cy,0,-sy,0,1,0,sy,0,cy)*mat3(1,0,0,0,ct,st,0,-st,ct);vec3 f=vec3(1.,aI1.x,1.);
 float k=fract(aI0.x*7.31+aI0.z*3.7),fl=max(uAlA.x,uXe.x)*step(k,uAlC.y),kk=k/max(uAlC.y,.01);s*=1.+fl*(uAlF.y-1.)*kk*kk;/* alien: some stones float, the highest grown into boulders */
 vP=aI0.xyz+R*(aP*f*s);vP.y+=fl*uAlC.z*(.5+kk*(1.+2.5*kk)+.15*sin(uT*.8+aI0.x*5.));/* alien: some stones float */vN=normalize(R*(aN/f));vL=aP;vK=aI1.w;gl_Position=uVP*vec4(vP,1);}
