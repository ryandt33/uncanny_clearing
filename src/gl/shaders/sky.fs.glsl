in vec2 vQ;uniform vec3 uU,uV,uW,uSD,uSC,uMD;uniform vec2 uF;uniform float uMir,uNight,uRot;layout(location=0)out vec4 o;
void main(){vec3 d=normalize(uW+uU*vQ.x*uF.x+uV*vQ.y*uF.y);if(uMir>.5)d.y=-d.y;vec4 k=skyL(d,0.);vec3 c=k.rgb;if(d.y<.004)c=mix(c,skyL(vec3(d.x,.02,d.z),5.).rgb*vec3(.5,.55,.5),smoothstep(.004,-.03,d.y));
 float s=dot(d,uSD);c+=uSC*k.a*((1.-uMir)*60.*smoothstep(.99988,.99993,s)+.9*pow(max(s,0.),3000.)+.10*pow(max(s,0.),260.));
 float m=dot(d,uMD);if(m>.9995&&d.y>0.){vec3 a=normalize(cross(uMD,vec3(0,1,0))),b=cross(a,uMD);vec2 q=vec2(dot(d,a),dot(d,b))/.0118;float r=length(q);float ds=smoothstep(1.,.95,r);float mz=sqrt(max(1.-r*r,0.));float lit=smoothstep(-.1,.3,dot(vec3(q,mz),normalize(vec3(.55,.2,.8))));
   c=mix(c,vec3(1.0,.96,.88)*(.50+.5*fbm(vec3(q*2.6,3.),4)-.25*smoothstep(.45,.6,fbm(vec3(q*1.4,8.),3)))*lit*1.5+c*.4,ds*k.a*uNight);}
 if(uNight>.01&&d.y>.0){float cr=cos(uRot),sr=sin(uRot);vec3 t=vec3(d.x,d.y*cr-d.z*sr,d.y*sr+d.z*cr);vec3 a=abs(t);vec3 g=t/max(a.x,max(a.y,a.z));int fc=a.x>a.y&&a.x>a.z?0:a.y>a.z?1:2;vec2 u=(fc==0?g.yz:fc==1?g.xz:g.xy)*95.;
  ivec2 ce=ivec2(floor(u));int sg=fc*2+(t[fc]>0.?1:0);float r=h3(ivec3(ce,sg));vec2 p=vec2(h3(ivec3(ce,sg+20)),h3(ivec3(ce,sg+40)))*.7+.15;float br=pow(fract(r*91.3),9.)*2.4+.05;float px=max(fwidth(u.x)+fwidth(u.y),.06);
  float st=step(.90,r)*br*smoothstep(px*.75,0.,length(fract(u)-p))*min(1.,.02/(px*px*.5+.004));vec3 tc=mix(vec3(1.,.82,.65),vec3(.72,.83,1.),fract(r*37.));
  float mw=exp(-pow(dot(t,normalize(vec3(.5,.35,.8)))*4.2,2.));float mf=fbm(t*5.+3.,5);c+=k.a*uNight*smoothstep(0.,.25,d.y)*(tc*st*.55+vec3(.011,.012,.018)*mw*smoothstep(.32,.75,mf)*1.6);}
 if(max(uAlA.x,uXe.x)>.5&&d.y>-.02){vec3 P=vec3(cos(uAlD.x)*cos(uAlD.y),sin(uAlD.y),sin(uAlD.x)*cos(uAlD.y));float dp=dot(d,P);
  if(dp>.5){vec3 a=normalize(cross(P,vec3(0,1,0))),b=cross(a,P);vec2 q=vec2(dot(d,a),dot(d,b))/uAlD.z;float r=length(q),ds=smoothstep(1.,.97,r),mz=sqrt(max(1.-r*r,0.));
   float lit=.08+.92*clamp(dot(vec3(q,mz),normalize(vec3(.6,.5,.6))),0.,1.);float cr=cos(uAlD.w),sr=sin(uAlD.w);vec2 rq=mat2(cr,sr,-sr,cr)*q;
   vec3 pc=hrot(vec3(.8,.5,.3),uAlE.x+.8*sin(rq.y*9.+2.*sin(rq.x*2.5)),1.4)*(.75+.25*sin(rq.y*23.));
   float er=length(rq*vec2(1.,4.5)),ring=smoothstep(1.3,1.36,er)*smoothstep(2.3,2.2,er)*(.55+.45*sin(er*37.));float front=step(0.,-rq.y);
   float sk=max(lum(c),.002)*2.2+.004;c=mix(c,pc*lit*sk,ds*(1.-ring*front));c=mix(c,hrot(vec3(.7,.65,.6),uAlE.x+2.,1.)*sk*.9,ring*(1.-ds*(1.-front))*.8);}}
 o=vec4(uPap>.5?skyPaper(c):uIr>.5?vec3(c.r*.85,c.r,c.g)/* infrared: blue sky goes deep, clouds stay white */:c,k.a*step(0.,d.y));}
