flat in float vEdge;in vec3 vP;in vec2 vU;flat in vec4 vI;flat in vec3 vR,vF;in float vH;uniform sampler2DArray uIa,uIb;uniform vec3 uPg[7],uPa[7],uPb[7];uniform vec2 uPs[7];layout(location=0)out vec4 o;
void main(){
#ifdef CLIP
if(vP.y<uClip)discard;
#endif
float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));float ix=vI.x+step(mix(.25,.75,j),vI.y);ix=mod(ix,8.);
 vec2 cell=vec2(mod(ix,4.),floor(ix/4.));vec2 u=(cell+clamp(vU,.004,.996))/vec2(4.,2.);int L=int(vI.z);vec2 dx=dFdx(vU)/vec2(4,2)*.7,dy=dFdy(vU)/vec2(4,2)*.7;
 // The summer and bare photographs use identical coverage in both
 // outputs. Test the first atlas before fetching the surviving normal.
 float amt=uPs[L].x,r2=fract(vI.w*7.7);
 amt=clamp(amt*1.25-.25*r2*(1.-amt),0.,1.);
 float lod=max(0.,log2(max(length(dx*vec2(4.,2.)),length(dy*vec2(4.,2.)))*300.));
 bool bare=amt<.02;
 float layer=float(L*2);
 vec4 B;
 if(!bare){
  B=textureGrad(uIa,vec3(u,layer),dx,dy);
  bare=B.r/max(B.a,.01)>.5&&B.g/max(B.a,.01)>amt;
 }
 if(bare){
  layer+=1.;
  B=textureGrad(uIa,vec3(u,layer),dx,dy);
 }
 float al=bare?B.a*1.5:B.a;
 al=clamp((al*(1.+lod*.22)-.42)/max(fwidth(al),.06)+.5,0.,1.);
 if(vEdge<1.&&fract(j*7.13+max(0.,uQuality.y))>vEdge)discard;
 if(al<coverageLimit(gl_FragCoord.xy,.08))discard;
 vec2 norm=textureGrad(uIb,vec3(u,layer),dx,dy).rg/max(B.a,.02);
 B/=max(B.a,.02);
 vec2 nx=norm*2.-1.;vec3 n=normalize(vR*nx.x+vec3(0,nx.y,0)+vF*sqrt(max(1.-dot(nx,nx),.05)));float lf=step(.5,B.r);
 float au=smoothstep(B.g*.5,B.g*.5+.45,clamp(uPs[L].y*1.3-.3*r2,0.,1.));vec3 g=uPg[L]*(.72+.5*B.g)*(.92+.16*r2)*mix(vec3(1),vec3(1.08,1.01,.9),fract(vI.w*3.3)*.5);vec3 ac=mix(uPa[L],uPb[L],fract(vI.w*5.1))*(.7+.5*B.g);if(uPap>.5)au=step(.5,au);
 vec3 alb=mix(mix(vec3(.045,.036,.028),vec3(.22,.185,.15),B.g),mix(g,ac,au),lf),tr=lf*mix(g*vec3(1.,1.,.7),ac*vec3(1.,.9,.7),au);
 if(L==3){alb*=mix(1.,.40+.45*B.g,lf);tr*=.10;}else{alb*=mix(1.,.42+.62*B.g*B.g+.10*r2,lf);tr*=.38*(.4+.8*B.g);}
 float sn=uSnow*smoothstep(.2,.65,n.y+B.g*.25)*mix(.75,.85,lf);alb=mix(alb,SNW,sn);tr*=1.-sn;alb*=1.-.2*uWet*(1.-sn);
 float ao=B.b*mix(.22,1.,smoothstep(.0,.62,vH));vec3 v=normalize(uCam-vP);float d=dot(n,uL),nl=clamp(d*.8+.2,0.,1.);float edge=smoothstep(.10,.75,vH+max(uL.y,0.)*.35);float sh=edge*mix(.45,1.,B.b)*cloudSh(vP.xz);
 // as the near leaves (leaf.fs): transmission only with the sun behind. The cuticle's sheen summed over a crown: the leaves
 // face every way and shade each other, so one smooth crown normal must carry only a faint broad lobe, never a leaf's gloss
 vec4 skyData=visibilityAt(vP);
 vec3 c=alb*uLE*nl*sh/PI+tr*uLE*(max(-d,0.)*1.4+pow(max(dot(-v,uL),0.),5.)*.6)*sh/PI+(alb+tr*.3)*ambientFrom(skyData,n)*ao*ao*1.05+lf*(1.-sn)*(uLE*sh*ggx(n,v,uL,.92,.04)*.3+envFrom(skyData,n,v,.92,.04)*ao*.25);
 o=vec4(fogq(c,lf>.5?mix(uPg[L],mix(uPa[L],uPb[L],.5),au)*.8:alb,sh,vP,vI.w)/* cut paper: a far tree is one flat crown, lit and shaded */,al);}
