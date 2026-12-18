layout(location=0)in vec3 aP;layout(location=1)in vec3 aQ;layout(location=2)in vec4 aN;layout(location=3)in vec4 aT;layout(location=4)in vec2 aU;layout(location=5)in float aFork;
uniform vec4 uTr;uniform vec4 uTg;uniform vec4 uShl; // shell: top (local y), relief depth (local units), bark layer, vertical scale
out vec3 vP,vN;out vec2 vU;out float vR;out vec3 vO;
void main(){float g=uTg.x;float f=clamp((g-aT.w)/max(aT.x-aT.w,1e-4),0.,1.);vec3 c=mix(aQ,aP,f);
 float a=max(g-aT.x,0.)/(1.-aT.x+.03);float r=g>aT.x?aT.z*pow(a,1.12)+.0016:0.;r*=1.-smoothstep(aT.y,aT.y+.05,g);
 // A terminal shoot narrows towards the bud. Keep the existing minimum
 // projected width so distant winter silhouettes retain their coverage.
#ifdef BRANCH
 if(abs(aN.w)<.75)r*=.18;
#else
 if(aN.w<-.5)r*=.18;
#endif
 vec3 pc=uTr.xyz+vec3(0,c.y,0);if(g>aT.x&&g<aT.y)r=max(r,length(pc-uCam)*.00055/uTg.y);
#ifdef BRANCH
 // Align each ring with the projected tangent. The two interpolated normals
 // shade the strip as a rounded stem and retain the upward snow response.
 float cs=cos(uTr.w),sn=sin(uTr.w);
 vec3 d=uCam-uTr.xyz;
 vec3 eye=vec3(cs*d.x-sn*d.z,d.y,sn*d.x+cs*d.z);
 vec3 v=normalize(eye-c*uTg.y),ax=normalize(aN.xyz+1e-6);
 vec3 n=normalize(cross(ax,v)+1e-5)*sign(aN.w);
 vec3 face=normalize(v-ax*dot(v,ax)+1e-5);
 r*=aU.x;
 vec2 uv=vec2(.377+sign(aN.w)*r,aU.y*uShl.w);
#else
 vec3 n=aN.xyz;float an=atan(n.z,n.x);r*=1.+exp(-c.y/max(r*3.2,.02))*(.55+.4*sin(an*5.+1.3)+.25*sin(an*3.+.4))*.62+.06*sin(an*4.+c.y*1.7)*smoothstep(.06,.18,r); // root flare and fluting on every tube by height and girth, so a stem leaving a low fork matches the trunk
 vec2 uv=vec2(aU.x,aU.y*uShl.w);
 float big=smoothstep(.035,.11,r*uTg.y);
#ifdef SHELL
 // the bark's relief as geometry: outward from the trunk surface by the height field (furrow floors on the surface), at
 // a mip of about the ring spacing; it fades out below the shell's top, where the plain trunk carries on
 r+=textureLod(uTx,vec3(uv,uShl.z),5.).a*uShl.y*big*(1.-smoothstep(uShl.x-.4,uShl.x-.05,c.y));
#else
 // under a shell, the plain trunk tucks just inside it so the two never fight for depth
 if(aN.w>.5&&uShl.x>0.)r*=1.-.05*(1.-smoothstep(uShl.x-.6,uShl.x-.05,c.y));
#endif
 if(uPap>.5)r*=smoothstep(.010,.024,r*uTg.y);/* cut paper: only the bigger limbs, as a hand would cut them; the thin ones taper to nothing (in the vertex shader, so early depth stays on) */
 float cs=cos(uTr.w),sn=sin(uTr.w);
#endif
 r*=1.-uTg.w;
 vec3 l=alW((c+n*r)*uTg.y,uTr);vec3 spin;l+=sway(l,c.y*uTg.y,aFork,uTg.y,spin);
#ifdef BRANCH
 n=normalize(.9*n+.46*face);
#endif
 n=turned(n,spin);
 vP=vec3(cs*l.x+sn*l.z,l.y,-sn*l.x+cs*l.z)+uTr.xyz;vN=vec3(cs*n.x+sn*n.z,n.y,-sn*n.x+cs*n.z);vU=uv;vR=r*uTg.y;vO=l;gl_Position=uVP*vec4(vP,1);}
