uniform sampler2D uA;uniform vec2 uRes,uSp;out vec4 o;
void main(){vec2 u=gl_FragCoord.xy/uRes;vec2 d=(uSp-u);float a=0.,w=1.,t=0.;float j=h3(ivec3(gl_FragCoord.xy,1));float as=uRes.x/uRes.y;for(int i=0;i<28;i++){vec2 q=u+d*(float(i)+j)/28.*.92;vec2 e=(uSp-q)*vec2(as,1);a+=textureLod(uA,q,0.).a*exp(-dot(e,e)*9.)*w*step(0.,q.x)*step(q.x,1.)*step(q.y,1.);t+=w;w*=.985;}
 vec2 f=d*vec2(as,1);o=vec4(a/t*exp(-dot(f,f)*1.6));}
