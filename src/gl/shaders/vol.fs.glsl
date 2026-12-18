// light beams: march the view ray and test every step against the sun's shadow map
uniform mat4 uS0,uS1;uniform sampler2DShadow uSh;uniform sampler2DArray uTx;uniform vec2 uRes,uCO;uniform vec3 uL;uniform float uFr,uDen,uCov,uMist,uT;out vec4 o;
float sm(vec3 p){vec4 a=uS0*vec4(p,1);float f=0.;if(max(abs(a.x),abs(a.y))>.96||a.z>1.){a=uS1*vec4(p,1);f=.5;if(max(abs(a.x),abs(a.y))>.97||a.z>1.)return 1.;}a.xyz=a.xyz*.5+.5;return texture(uSh,vec3(a.x*.5+f,a.y,a.z-.001));}
void main(){vec2 u=gl_FragCoord.xy/uRes;float z=zl(textureLod(uDp,u,0.).r);vec3 v=vpos(u,1.);float k=length(v);vec3 d=wdir(v)/k;float T=min(z*k,52.),j=ign(gl_FragCoord.xy,mod(uFr,32.));float s=0.,t0=0.,tr=1.;
 int taps=uLightScale>2.?14:20;
 for(int i=0;i<taps;i++){float e=(float(i)+1.)/float(taps);float t1=T*e*e*.5+T*e*.5,dt=t1-t0,t=t0+dt*j;t0=t1;vec3 p=uCm+d*t;if(p.y<-.4)break;float h=exp(-max(p.y,0.)*mix(.10,.30,uMist));float m=uMist>.02?mix(1.,.35+1.5*textureLod(uTx,vec3(p.xz*.012+uCO*1.5+p.y*.02,5.),3.).a,uMist):1.;float c=mix(1.,smoothstep(.36,.52,textureLod(uTx,vec3(p.xz*.0035+uCO,5.),3.).a+.10-uCov*.10),clamp(uCov*2.,0.,.66)*(1.-smoothstep(.7,1.,uCov)));
  float q=h*m*uDen*dt;s+=tr*q*sm(p)*c;tr*=exp(-q*.8);}
 float mu=dot(d,uL);const float g=.62;float ph=.0795775*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5)+.02;o=vec4(s*ph,z,0,1);}
