// the shallowest snow in each 4 m grass chunk (gl/field.js reads it back): a chunk under at least this much snow
// everywhere has its grass pressed flat and draws only the few stiff stems that stand through it
uniform sampler2D uFp;out vec4 o;
void main(){ivec2 c=ivec2(gl_FragCoord.xy);int x0=int(floor(25.6*float(c.x))),y0=int(floor(25.6*float(c.y))),x1=int(ceil(25.6*float(c.x+1))),y1=int(ceil(25.6*float(c.y+1)));float m=9.;
 for(int j=0;j<27;j++)for(int i=0;i<27;i++){ivec2 q=ivec2(x0+i,y0+j);if(q.x<x1&&q.y<y1)m=min(m,texelFetch(uFp,min(q,ivec2(1023)),0).r);}
 o=vec4(m,0,0,1);}
