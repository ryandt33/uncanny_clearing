in vec3 vP,vN;in vec4 vC;in vec3 vK;layout(location=0)out vec4 o;
void main(){vec3 n=normalize(vN),v=normalize(uCam-vP);vec3 alb=mix(uGr,uGr2,vC.y)*(.78+.5*vC.w);alb*=mix(mix(vec3(1.14,1.04,.72),vec3(.80,.97,1.15),smoothstep(.25,.75,vK.x)),vec3(1),.35+.5*vC.y);if(vK.y>.5){float hd=smoothstep(.62,.80,vC.x);vec3 sc=vK.x<.36?vec3(.30,.235,.115):vK.x<.62?vec3(.27,.165,.135):vec3(.235,.215,.12);alb=mix(alb,sc*(.75+.5*vK.z),hd*smoothstep(.2,.36,uSeason));}alb*=mix(.8,1.12,vC.x);alb*=1.-.25*uWet;
 float sn=max(uFrost*.75*(1.-.6*(1.-vC.z)),min(uSnow*1.3,1.))*smoothstep(.2,1.,vC.x)*(.30+.65*fract(vC.w*13.));alb=mix(alb,SNW,sn);
 float sh=shadow(vP,vec3(0,1,0),gl_FragCoord.xy)*cloudSh(vP.xz);float d=dot(n,uL);float nl=clamp(d*.8+.2,0.,1.);float bk=pow(max(dot(-v,uL),0.),4.);
 vec3 h=normalize(v+uL);float sp=pow(max(dot(n,h),0.),26.)*(.03+.2*uWet)*vC.x;
 vec3 c=alb*uLE*nl*sh/PI*(.45+.55*vC.z)+alb*vec3(1.5,1.5,.5)*uLE*(bk*.85+.13)*sh*vC.x/PI*(1.-sn)+uLE*sp*sh*.4*(1.-sn)+alb*ambP(vP,n)*vC.z*1.05;
 o=vec4(fogq(c,alb,sh,vP,vC.w),1);}
