layout(location=0)in vec2 aP;layout(location=1)in vec4 aI;layout(location=2)in vec4 aJ; // pos,scale ; rot,layer,rnd,lean
uniform float uEdge;flat out float vEdge;uniform vec2 uSz[7];uniform vec3 uRt;out vec3 vP;out vec2 vU;flat out vec4 vI;flat out vec3 vR,vF;out float vH;
void main(){int L=int(aJ.y);vec2 z=uSz[L]*aI.w;vec3 c=vec3(aI.x,aI.y,aI.z);vec3 f=uCam-c;f.y=0.;float d=length(f);f/=max(d,.01);vec3 r=vec3(f.z,0,-f.x);
 float sw=sin(uT*.8+aJ.z*40.)*.012*uWind+.010*uWind;vec3 p=c+r*aP.x*z.x+vec3(0,(aP.y*.5+.5)*z.y,0);p.xz+=uWd*sw*(aP.y*.5+.5)*z.y;
 float a=atan(f.x,f.z)-aJ.x;a=fract(a/6.2831853)*8.;vU=aP*.5+.5;vP=p;vI=vec4(floor(a),fract(a),aJ.y,aJ.z);vR=r;vF=f;vH=aP.y*.5+.5;gl_Position=uVP*vec4(p,1);vEdge=uEdge>0.?smoothstep(uEdge,uEdge+8.,d):1.;if(d<3.||vEdge==0.)gl_Position=vec4(2,2,2,1);}
