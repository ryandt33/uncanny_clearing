layout(location=0)in vec3 aG;uniform vec4 uSt[16];uniform float uGrow;out vec3 vP,vN;out vec4 vC; // aG: angle, profile t, part (0 stem, 1 cap, 2 gills, 3 ring)
// vC: x type (0 fly agaric, 1 fairy-ring champignon, 2 brown mottlegill), y profile t (stem -1-t, gills 2+t, ring 4+t), z angle, w per-cap random
void main(){int k=gl_InstanceID/30,i=gl_InstanceID-k*30;vec4 S=uSt[k];float r1=h3(ivec3(i,k,1)),r2=h3(ivec3(i,k,2)),r3=h3(ivec3(i,k,3)),r4=h3(ivec3(i,k,4));float ty=floor(S.w),ph=fract(S.w);
 bool ring=S.z>.3;float a=ring?float(i)/30.*6.283+(r1-.5)*.22:r1*6.283;float R=ring?S.z*(1.+.08*sin(a*3.+ph*20.))+(r2-.5)*.12:sqrt(r2)*.22;vec2 x=S.xy+vec2(cos(a),sin(a))*R;
 float g=smoothstep(r3*.45,r3*.45+.4,uGrow)*step(.5,S.z+1.);if(ring&&fract(a*.318+ph)<.16)g=0.;int pt=int(aG.z+.5);
 if(g<.03||k>15||S.z<=0.||(pt==3&&ty>.5)){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vC=vec4(0);return;}
 bool am=ty<.5;float sz=(am?.125:ty<1.5?.092:.066)*(.55+.9*r4)*g,op=smoothstep(.2,1.,g)*(.55+.45*r2);vec3 p,n;float an=aG.x,t=aG.y;vec2 d=vec2(cos(an),sin(an));
 float hg=sz*(am?2.3:ty<1.5?1.2:2.1);
 // stem radius along its height: the fly agaric swells into a bulb at the foot and narrows under the cap
 float sr0=am?.105:.17;
 #define SR(t) (sz*mix(sr0*1.25,sr0*.92,t)*(1.+(am?.85:.5)*smoothstep(am?.2:.3,0.,t)*(am?1.-smoothstep(.05,0.,t)*.45:(1.-t))))
 // cap: a dome that flattens as it opens; c(t) gives radius and height for profile t (0 crown .. 1 rim)
 float fl=mix(1.15,am?.42:.55,op),ck=ty>1.5?1.25:.72;
 #define CAPR(t) (sin(min((t)*1.75,1.5708))*((t)>.9?mix(1.,.93,((t)-.9)*10.):1.))
 #define CAPH(t) (cos(min((t)*1.75,1.65))*fl*ck)
 float rimR=CAPR(1.)*sz,rimY=hg+CAPH(1.)*sz*.75-.05*sz;
 if(pt==0){float sr=SR(t)*(1.+.03*sin(an*5.+r1*20.));p=vec3(d.x*sr,t*hg,d.y*sr);float ds=(SR(t+.02)-SR(t))/(.02*hg);n=normalize(vec3(d.x,-ds,d.y));vC=vec4(ty,-1.-t,an,r4);}
 else if(pt==1){float th=t*1.75;float rr=CAPR(t),hh=CAPH(t);float wv=am?1.+.025*sin(an*3.+r1*30.)*t:1.;p=vec3(d.x*rr*sz*wv,hg+hh*sz*.75-.05*sz,d.y*rr*sz*wv);n=normalize(vec3(d.x*sin(th),(cos(th)+.15)/max(fl,.3),d.y*sin(th)));vC=vec4(ty,t,an,r4);}
 else if(pt==2){float sr=SR(1.);float r=mix(sr,rimR*.985,t);float y=mix(hg-.04*sz,rimY+.004*sz,t)+sz*.10*fl*sin(PI*t)*.5;p=vec3(d.x*r,y,d.y*r);n=normalize(vec3(d.x*.15,-1.,d.y*.15));vC=vec4(ty,2.+t,an,r4);}
 else{float yt=.8*hg,sr=SR(.8)*1.02;float r=sr*(1.+.7*t)*(1.+.09*sin(an*6.+r1*9.)*t);float y=yt-t*.13*hg-t*t*.04*hg;p=vec3(d.x*r,y,d.y*r);n=normalize(vec3(d.x,.55,d.y));vC=vec4(ty,4.+t,an,r4);}
 p*=1.+uAlA.x*uAlC.w*pow(r4,2.5);/* alien: a few giants */vec2 ln=(vec2(r3,r4)-.5)*.5;p.xz+=ln*p.y;p.y+=hmap(x).r-.01;p.xz+=x;vP=p;vN=n;gl_Position=uVP*vec4(p,1);}
