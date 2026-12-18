// Two low-frequency hemispheres from the same, cross-fading sky. The
// rotated octahedral projection fills the square, including the horizon.
// Lower half = diffuse irradiance. Upper half = haze and rough reflections.
uniform vec2 uRes;
out vec4 o;
void main(){
 float side=step(uRes.x,gl_FragCoord.y);
 vec2 uv=(gl_FragCoord.xy-vec2(0.,side*uRes.x)-.5)/(uRes.x-1.)*2.-1.;
 vec2 xz=vec2(uv.x+uv.y,uv.y-uv.x)*.5;
 vec3 d=normalize(vec3(xz.x,max(0.,1.-abs(xz.x)-abs(xz.y)),xz.y));
 vec3 c=skyL(d,side>0.?4.:6.).rgb;
 if(side==0.)c=mix(c,skyL(vec3(0,.8,.6),7.).rgb,.5);
 o=vec4(c,1.);
}
