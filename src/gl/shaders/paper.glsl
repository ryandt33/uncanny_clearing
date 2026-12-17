// cut-paper collage: the sheet palette, shared by pl.fs (which sheet a pixel belongs to) and sty.fs (its colour).
// Construction-paper colours in display space: flat, a little saturated, a few greys and an off-white.
vec3 pp(int i){
 if(i<4)return i==0?vec3(.45,.66,.85):i==1?vec3(.72,.83,.92):i==2?vec3(.95,.94,.90):vec3(.70,.72,.74);
 if(i<8)return i==4?vec3(.07,.10,.07):i==5?vec3(.12,.25,.12):i==6?vec3(.22,.42,.17):vec3(.42,.60,.22);
 if(i<12)return i==8?vec3(.64,.70,.30):i==9?vec3(.85,.75,.42):i==10?vec3(.68,.50,.22):vec3(.40,.27,.15);
 if(i<16)return i==12?vec3(.20,.14,.09):i==13?vec3(.54,.53,.49):i==14?vec3(.28,.29,.29):vec3(.12,.24,.27);
 if(i<20)return i==16?vec3(.78,.17,.12):i==17?vec3(.88,.48,.16):i==18?vec3(.48,.34,.62):vec3(.90,.62,.70);
 if(i<24)return i==20?vec3(.14,.17,.32):i==21?vec3(.96,.76,.20):i==22?vec3(.58,.10,.12):vec3(.74,.32,.12);/* gold, crimson, rust: autumn */
 return vec3(.14,.17,.32);}
const int NP=24;
vec3 okl(vec3 c){c=pow(max(c,vec3(0)),vec3(2.2));vec3 l=pow(vec3(dot(c,vec3(.4122,.5363,.0514)),dot(c,vec3(.2119,.6807,.1074)),dot(c,vec3(.0883,.2817,.63)))+1e-6,vec3(1./3.));
 return vec3(dot(l,vec3(.2105,.7936,-.0041)),dot(l,vec3(1.978,-2.4286,.4506)),dot(l,vec3(.0259,.7828,-.8087)));}
/* the nearest paper to a colour, in Oklab with chroma weighted so greens stay green (the palette above, in Oklab) */
int pmatch(vec3 c){vec3 k=okl(c);const vec3 PK[24]=vec3[24](vec3(0.7180,-0.0369,-0.0830),vec3(0.8590,-0.0199,-0.0383),vec3(0.9548,-0.0013,0.0134),vec3(0.7834,-0.0035,-0.0085),vec3(0.1723,-0.0188,0.0134),vec3(0.3243,-0.0607,0.0448),vec3(0.4756,-0.0885,0.0752),vec3(0.6325,-0.0919,0.1067),vec3(0.7366,-0.0588,0.1170),vec3(0.8133,-0.0065,0.1091),vec3(0.6331,0.0251,0.1048),vec3(0.4155,0.0313,0.0609),vec3(0.2543,0.0179,0.0320),vec3(0.6269,-0.0015,0.0155),vec3(0.4009,-0.0035,-0.0011),vec3(0.3295,-0.0341,-0.0246),vec3(0.5406,0.1717,0.0989),vec3(0.6850,0.0895,0.1281),vec3(0.5243,0.0696,-0.0955),vec3(0.7783,0.0875,0.0007),vec3(0.2892,0.0026,-0.0764),vec3(0.8394,0.0047,0.1599),vec3(0.4307,0.1467,0.0716),vec3(0.5680,0.1126,0.1063));int bi=0;float bd=1e9;
 for(int i=0;i<NP;i++){vec3 d=k-PK[i];d.yz*=2.2;float e=dot(d,d);if(e<bd){bd=e;bi=i;}}return bi;}
