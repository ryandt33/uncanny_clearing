uniform sampler2D uA,uB;uniform vec2 uRes;out vec4 o;
void main(){vec2 u=gl_FragCoord.xy/uRes,p=1.2/vec2(textureSize(uA,0));vec4 s=vec4(0);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float k=(2.-abs(float(x)))*(2.-abs(float(y)));s+=k*textureLod(uA,u+vec2(x,y)*p,0.);w+=k;}o=textureLod(uB,u,0.)+s/w*.85;}
