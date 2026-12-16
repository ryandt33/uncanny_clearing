uniform sampler2D uA;uniform vec2 uRes;uniform float uTh;out vec4 o;
void main(){vec2 p=.5/uRes,u=gl_FragCoord.xy/uRes;vec4 s=vec4(0);for(int i=0;i<4;i++){vec4 q=textureLod(uA,u+vec2(i&1,i>>1)*2.*p-p,0.);if(uTh>0.){q.rgb=min(q.rgb*uTh,vec3(12.));q.rgb*=.02+smoothstep(.7,3.,lum(q.rgb));}s+=q;}o=s*.25;}
