layout(location=0)in vec2 aP;out vec3 vP;void main(){vP=vec3(aP.x*79.,WY,aP.y*79.);gl_Position=uVP*vec4(vP,1);}
