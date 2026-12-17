// style pass 2 (half res): anisotropic Kuwahara (Kyprianidis et al. 2009): 8 smooth sectors over an ellipse aligned
// with the local structure (sst.fs), each weighted by its flatness, so the image becomes flat painted masses that keep
// their edges. Half res: the masses are many pixels across, so sty.fs upsamples this at no visible loss, for a quarter
// of the taps over a quarter of the footprint. uK = (abstraction, pixel scale (height/1080)).
uniform sampler2D uA,uB;uniform vec2 uRes,uK;out vec4 o;
void main(){vec2 u=gl_FragCoord.xy/uRes,px=1./vec2(textureSize(uA,0));float ab=uK.x,sc=uK.y;
 vec3 t=textureLod(uB,u,0.).xyz;float E=t.x,F=t.y,G=t.z,rt=sqrt(max((E-G)*(E-G)+4.*F*F,0.)),l1=.5*(E+G+rt),l2=.5*(E+G-rt);
 vec2 tg=vec2(l1-E,-F);tg=dot(tg,tg)>1e-12?normalize(tg):vec2(0,1);float A=l1+l2>1e-7?(l1-l2)/(l1+l2):0.;
 vec3 c=textureLod(uA,u,0.).rgb;
 float R=ab*10.*sc,a=R*(1.+A),b=R/(1.+A);mat2 M=mat2(tg.x,tg.y,-tg.y,tg.x);
 /* the 8 sectors packed as two vec4 lanes per channel (sectors 0-3, 4-7): no arrays, which compile to slow private
    memory, and each sample updates all sectors in a few vector ops */
 vec4 K0=vec4(0,1,2,3)*.7854,K1=K0+3.1416;vec4 r0=vec4(c.r),r1=r0,g0=vec4(c.g),g1=g0,b0=vec4(c.b),b1=b0,
  R0=vec4(c.r*c.r),R1=R0,G0=vec4(c.g*c.g),G1=G0,B0=vec4(c.b*c.b),B1=B0,w0=vec4(1),w1=w0;
 for(int i=1;i<=4;i++)for(int j=0;j<12;j++){float r=float(i)*.25,an=(float(j)+.5*float(i&1))*.5236;vec2 v=r*vec2(cos(an),sin(an));
  vec3 q=textureLod(uA,u+M*(v*vec2(a,b))*px,0.).rgb;float g=exp(-r*r*2.);
  vec4 h0=max(cos(an-K0),0.),h1=max(cos(an-K1),0.);h0*=h0;h0*=h0*g;h1*=h1;h1*=h1*g;
  r0+=q.r*h0;r1+=q.r*h1;g0+=q.g*h0;g1+=q.g*h1;b0+=q.b*h0;b1+=q.b*h1;
  vec3 qq=q*q;R0+=qq.r*h0;R1+=qq.r*h1;G0+=qq.g*h0;G1+=qq.g*h1;B0+=qq.b*h0;B1+=qq.b*h1;w0+=h0;w1+=h1;}
 r0/=w0;g0/=w0;b0/=w0;r1/=w1;g1/=w1;b1/=w1;
 vec4 s0=max(R0/w0-r0*r0,0.)+max(G0/w0-g0*g0,0.)+max(B0/w0-b0*b0,0.),s1=max(R1/w1-r1*r1,0.)+max(G1/w1-g1*g1,0.)+max(B1/w1-b1*b1,0.);
 s0*=400.;s1*=400.;s0*=s0;s1*=s1;vec4 k0=1./(1.+s0*s0),k1=1./(1.+s1*s1);
 vec3 S=vec3(dot(r0,k0)+dot(r1,k1),dot(g0,k0)+dot(g1,k1),dot(b0,k0)+dot(b1,k1));float Z=dot(k0,vec4(1))+dot(k1,vec4(1));
 o=vec4(S/Z,1);}
