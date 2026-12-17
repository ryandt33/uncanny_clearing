// the ground ledger as drawn: the last two steps blended by how far time has gone into the next (gl/field.js)
uniform sampler2D uFp,uFq;uniform float uAl;out vec4 o;
void main(){ivec2 q=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(uFp,q,0),b=texelFetch(uFq,q,0);o=mix(a,b,uAl);}
