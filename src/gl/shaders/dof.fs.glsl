uniform sampler2D uA;uniform vec2 uRes;uniform float uFo,uAp,uMx;out vec4 o;
float coc(float z){return clamp(uAp*(1./uFo-1./z),-uMx,uMx*.35);}
void main(){vec2 u=gl_FragCoord.xy/uRes,p=1./uRes;float z=zl(textureLod(uDp,u,0.).r);float c=abs(coc(z));vec3 s=textureLod(uA,u,0.).rgb;float w=1.;vec3 a=s;float mr=uMx;
 for(int i=0;i<26;i++){float f=sqrt((float(i)+.6)/26.)*mr,t=float(i)*2.39996;vec2 q=u+vec2(cos(t),sin(t))*f*vec2(uRes.y/uRes.x,1.);float zq=zl(textureLod(uDp,q,0.).r);float cq=abs(coc(zq));if(zq>z+.2)cq=min(cq,c*1.2);float k=smoothstep(f-1.5*p.y,f+.5*p.y,cq)*step(p.y,cq);a+=min(textureLod(uA,q,0.).rgb,vec3(60.))*k;w+=k;}
 o=vec4(a/w,1);}
