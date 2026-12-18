// turns every height field into a normal (xy), roughness (z) and cavity (w) map
uniform sampler2DArray uTx;uniform float uK,uR,uOakV;out vec4 o;
float H(vec2 u,float l){return textureLod(uTx,vec3(u,uK),l).a;}
void main(){vec2 u=gl_FragCoord.xy/uR;float e=1./uR;vec2 g=vec2(0);float w=0.;for(int i=0;i<3;i++){float s=exp2(float(i))*e,l=float(i)*.8;g+=vec2(H(u+vec2(s,0),l)-H(u-vec2(s,0),l),H(u+vec2(0,s),l)-H(u-vec2(0,s),l))/(2.*s)*(i==0?.5:.8);w+=1.;}
 if(uK<.5)g.y*=uOakV;
 float k=uK>9.5?.022:uK<.5?.023:uK<1.5?.010:uK<2.5?.014:uK<3.5?.026:uK<4.5?.030:uK<5.5?.022:uK<6.5?.034:uK<7.5?.016:uK<8.5?.040:.026;vec3 n=normalize(vec3(-g*k*.6,1.));
 float h=H(u,0.);float cv=clamp(.5+(h-H(u,3.5))*1.1+(h-H(u,5.5))*1.1,0.,1.);float ro=uK>9.5?.95:uK<3.5?mix(.97,.88,h):uK<4.5?.95:uK<6.5?mix(.9,.48,h):uK<7.5?.8:uK<8.5?mix(.95,.72,h):.97;if(uK>.5&&uK<1.5)ro=mix(.92,.72,h);
 o=vec4(n.xy*.5+.5,ro,cv);
 // Packed ground layers. The soil palette is reconstructed from red.
 // Thatch uses only the strand tint and the local blade height.
 if(uK==4.||uK==7.)o.ba=vec2(textureLod(uTx,vec3(u,uK),0.).r,h);
 // Layer 5 is a general noise field. XY already supplies the water and
 // lily normals. Use its spare channels for filtered snow grains.
 if(uK==5.){
  ivec2 p=ivec2(gl_FragCoord.xy);
  o.ba=vec2(h3(ivec3(p,137)),h3(ivec3(p,167)));
 }
}
