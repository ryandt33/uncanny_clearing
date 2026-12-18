uniform vec3 uSun,uLd,uLc,uHill;uniform vec2 uRes,uOff;uniform float uCv,uDk,uNt,uFl,uHz,uMorph;uniform highp sampler3D uN3;uniform int uSt;out vec4 o;
uniform vec3 uBR,uBO,uStar;/* Rayleigh, absorbing gas, star colour: Earth's, or an alien world's (sim/alien.js xeno) */
#define BR uBR
#define BO uBO
const float BM=6e-6;const float RE=6.36e6,RA=6.42e6;
vec2 dens(float h){return vec2(exp(-h/8000.),exp(-h/1200.));}
float top(vec3 p,vec3 d){float b=dot(p,d);return -b+sqrt(max(b*b-dot(p,p)+RA*RA,0.));}
vec3 odS(vec3 p,vec3 s){float L=top(p,s)/6.;vec2 a=vec2(0);float mn=1e9;for(int i=0;i<6;i++){float h=length(p+s*L*(float(i)+.5))-RE;mn=min(mn,h);a+=dens(max(h,-2000.))*L;}return BR*a.x+BM*1.1*a.y+BO*a.x+max(-mn,0.)*2e-4;}
vec3 atmo(vec3 rd){vec3 p0=vec3(0,RE+20.,0);float L=min(top(p0,rd),4e5);float mu=dot(rd,uSun);float pr=.0596831*(1.+mu*mu);const float g=.78;float pm=.0795775*(1.-g*g)/pow(1.+g*g-2.*g*mu,1.5);
 vec3 od=vec3(0),R=vec3(0);float t0=0.;for(int i=0;i<16;i++){float t1=L*pow(float(i+1)/16.,2.);float dt=t1-t0;vec3 p=p0+rd*(t0+dt*.5);t0=t1;vec2 d=dens(length(p)-RE)*dt;d.y*=uHz;od+=BR*d.x+BM*1.1*d.y+BO*d.x;vec3 T=exp(-od),Ts=exp(-odS(p,uSun));
  R+=T*(Ts*(BR*d.x*pr+BM*d.y*pm)+(BR*d.x+BM*d.y)*(.028+.06*Ts)*smoothstep(-.12,.5,uSun.y));}
 // Near sunset, upper-atmosphere light still scatters into the Earth's shadow.
 // The shadow rises by about R * depression^2 / 2. Use two density scale heights
 // for the longer reach of multiple scattering and the existing view optical depth.
 float dip=min(uSun.y,0.);
 float tw=exp(-.5*RE*dip*dip/16000.)*(1.-smoothstep(0.,.24,uSun.y));
 vec3 twilight=.35*tw*(1.-exp(-min(od,vec3(.7))));
 float ml=max(dot(rd,uLd),0.);return (R*20.+twilight)*uStar+uNt*(vec3(.0026,.0045,.0098)*(1.+1.2*exp(-rd.y*5.))+uLc*(.012*pow(ml,40.)+.006*pow(ml,6.)));}
float cl(vec3 p,bool fine){float h=(p.y-1300.)/1900.;if(h<0.||h>1.)return 0.;vec3 q=p;q.xz+=uOff*9000.+h*vec2(260.,-150.);
 vec4 m=textureLod(uN3,vec3(q.xz/23000.,.37+uMorph*.1),0.);float cv=clamp(mix(.10,.98,uCv)+(m.a-.5)*(1.3-1.1*uCv),0.,1.);if(cv<.02)return 0.;
 vec4 n=textureLod(uN3,q/vec3(4300.,3900.,4300.)+vec3(0,uMorph*.06,0),0.);float tall=mix(.45,1.,clamp((m.a-.35)*2.2,0.,1.));float pr=smoothstep(0.,.07,h)*(1.-smoothstep(tall*.45,tall,h));
 float d=(n.r*.75+n.a*.35)*pr;d=clamp((d-(1.-cv)*.86)/max(1.-(1.-cv)*.86,.05),0.,1.);if(d<=0.||!fine)return d;
 vec4 e=textureLod(uN3,q/820.,0.);float er=mix(1.-e.b,e.b,clamp(h*5.,0.,1.));float e2=textureLod(uN3,q/250.,0.).g;return clamp(d-(er*.52+(1.-e2)*.20)*(1.-d*.8)*(1.-.5*uCv),0.,1.)*mix(1.,1.5,h);}
void main(){vec2 uv=gl_FragCoord.xy/uRes;float ph=uv.x*2.*PI,el=uv.y*uv.y*PI*.5;vec3 rd=vec3(cos(el)*cos(ph),sin(el),cos(el)*sin(ph));vec3 c=atmo(rd);float Tc=1.;float mu=dot(rd,uLd);
 float ci=fbm(vec3(rd.xz/(rd.y+.12)*vec2(1.1,3.4)+vec2(2.,7.)+uOff*2.,4.+uMorph),5);float cm=smoothstep(.5,.85,ci)*.5*smoothstep(.03,.3,rd.y);c=mix(c,uLc*(.06+.16*pow(max(mu,0.),8.))+c*.5,cm);Tc*=1.-cm*.5;
 vec3 up=atmo(normalize(vec3(-.2*uLd.x,1.,-.2*uLd.z)));
 if(rd.y>.028){float a=1300./rd.y,b=min(3200./rd.y,a+26000.),dt=(b-a)/float(uSt),T=1.;vec3 S=vec3(0);
  vec3 am=up+uLc*.05;am=mix(am,vec3(lum(am))*vec3(.93,.975,1.04),uCv*.7)*(1.-.55*uDk);float j=h3(ivec3(gl_FragCoord.xy,3));float pA=.0795775*(1.-.64)/pow(1.64-1.6*mu,1.5),pB=.0795775*(1.-.0625)/pow(1.0625+.5*mu,1.5);
  for(int i=0;i<uSt;i++){if(T<.015)break;vec3 p=rd*(a+dt*(float(i)+j));float d=cl(p,true);if(d>.002){float od=0.,st=45.;vec3 lp=p;for(int k=0;k<5;k++){lp+=uLd*st;od+=cl(lp,k<2)*st;st*=1.9;}
    float sg=d*.030,tr=exp(-sg*dt);float tau=od*.030;float E=0.,A=1.,B=1.,C=1.;for(int k=0;k<3;k++){E+=B*exp(-tau*A)*mix(pB,mix(pB,pA,.65),C);A*=.28;B*=.62;C*=.5;}
    float h=(p.y-1300.)/1900.;float pw=mix(1.,1.-exp(-d*9.),.45*(1.-max(mu,0.)));vec3 l=uLc*E*2.6*pw*(1.-.80*uDk)+am*(.42+.75*h)+uFl*vec3(.7,.8,1.)*(.4+2.*pow(max(dot(normalize(rd.xz),vec2(.6,-.8)),0.),8.));S+=T*(1.-tr)*l;T*=tr;}}
  float far=exp(-a*.000042*(1.-.7*uCv))*smoothstep(.028,.085,rd.y);c=mix(c,c*T+S,far);Tc*=mix(1.,T,far);}
 if(uCv>.5){float ov=smoothstep(.5,1.,uCv)*smoothstep(.16,.02,rd.y);vec3 gy=(vec3(lum(up))*vec3(.95,1.,1.06)+uLc*.03)*(1.-.5*uDk);c=mix(c,gy,ov);Tc*=1.-ov;}
 float dg=el*57.2958;vec3 hz=c;vec2 cp=vec2(cos(ph),sin(ph));
 for(int i=0;i<3;i++){float f=float(i);float r=3.1-f*.95+2.*(fbm(vec3(cp*(2.2+f*1.5),f*7.),3)-.45)+(.12+.1*f)*(fbm(vec3(cp*(60.+f*50.),f),3)-.4);float m=smoothstep(r+.06,r-.06,dg);
  vec3 g=uHill*(.4+.7*fbm(vec3(cp*(50.+f*40.),dg*4.),4))*(uLc*(.08+.2*max(uLd.y,0.))+up*.9);c=mix(c,mix(g,hz*.85,clamp(.70-.2*f+uCv*.2,0.,.97)),m);Tc*=1.-m;}
 {float fg=clamp((uHz-1.)*.25,0.,1.),rn=uCv*uDk;float k=max(fg*(.25+.75*exp(-rd.y*2.6)),rn*.85*exp(-rd.y*9.));vec3 gy=vec3(lum(up))*vec3(.97,1.,1.04)*(1.15-.45*uDk)+uLc*(.035+.05*pow(max(mu,0.),6.))*(1.-.8*uCv);c=mix(c,gy,k);Tc*=1.-k;}
 o=vec4(max(c,0.),Tc);}
