out vec2 vQ;uniform vec2 uJ;void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;vQ=p-uJ;gl_Position=vec4(p,1.,1.);}
