layout(location=0)in vec3 aG;uniform ivec2 uCh;uniform vec4 uN;uniform vec4 uGs; // uN: instances drawn, _, density multiplier, full count ; uGs: height,tall,droop,_
out vec3 vP,vN;out vec4 vC;out vec3 vK;
void main(){uint s=hs(uint(gl_InstanceID)+hs(uint(uCh.x+4096)+hs(uint(uCh.y+4096))));
 vec2 x=(vec2(uCh)+vec2(RN,RN))*4.;float b=aG.x;float r3=RN,r4=RN,r5=RN,r6=RN;vec4 m=textureLod(uM,x/160.+.5,0.);float can=textureLod(uCan,x/160.+.5,0.).r;
 vec4 g2=textureLod(uG2,x/160.+.5,0.);float r7=RN,r8=RN;bool tall=r4<(m.y*.42+.07*m.x)*uGs.y;
 float tus=0.;{ivec2 tc=ivec2(floor(x/1.45));float a=h3(ivec3(tc,5));if(r7<.62&&a<.10+.62*smoothstep(.25,.75,g2.r)*m.x+.25*m.y){vec2 c=(vec2(tc)+.2+.6*vec2(h3(ivec3(tc,6)),h3(ivec3(tc,7))))*1.45;float R=.07+.17*h3(ivec3(tc,8));float t=r8*6.283;vec2 q=c+vec2(cos(t),sin(t))*R*sqrt(fract(r7*37.));vec4 m2=textureLod(uM,c/160.+.5,0.);if(m2.x>.35){x=q;m=m2;tus=.5+.5*h3(ivec3(tc,9));}}}float ok=step(r3,m.x*1.05-.35*can);
 // per blade, from its own distance: once a blade is narrower than about half a pixel, fewer blades are kept and the
 // survivors widen to cover the same ground, so density changes smoothly across the meadow with no chunk seams
 float db=max(length(x-uCam.xz)-1.,0.),nb=clamp(uN.w*pow(7./max(db,7.),1.05),380.,uN.w)*uN.z,wm=min(pow(uN.w*uN.z/nb,.8),6.);
 for(int i=0;i<int(b);i++){r5=RN;r6=RN;}float ang=r5*6.283;x+=vec2(cos(ang),sin(ang))*(.012+.045*r6)*step(.5,b)*min(wm,3.);
 vec4 hh=hmap(x);float ht=hh.r;float H=(tall?(.46+.50*r6)*(.75+.5*g2.b):(.11+.24*r6)*(.6+.7*m.x)*(.75+.6*smoothstep(.2,.8,g2.r+g2.a*.4)))*uGs.x*(1.-.25*can)*(.82+.45*g2.r);if(tus>0.&&!tall)H=(.26+.40*r6)*tus*uGs.x*(1.-.2*can);float sz=clamp((nb-float(gl_InstanceID))/(nb*.3),0.,1.);H*=ok*(.35+.65*sz);
 vec4 FL=fld(x);float sD=FL.r*step(max(abs(x.x),abs(x.y)),79.4);
 /* the ledger presses the meadow down: past ~10 cm of snow only stiff tall stems stand through it (gl/field.js thins
    those chunks to the stems alone), and a mat of fallen leaves smothers the short blades under the crowns */
 bool stiff=tall&&float(gl_InstanceID)<.12*nb;if(sD>.1&&!stiff)H=0.;if(!tall&&H<.06+.07*FL.b)H=0.;if(!stiff&&fract(r6*7.31)<.85*smoothstep(.5,2.5,FL.b))H=0.;/* a thick fall of leaves flattens and smothers the sward under the crowns */
 if(H<.012||H*.92<sD||ht<WY+.03||dot(x,x)>2300.){gl_Position=vec4(2,2,2,1);vP=vN=vec3(0);vC=vec4(0);vK=vec3(0);return;}
 float t=aG.z,w=(tall?.0026:.0034)*(1.+.5*r6)*wm*sz*(1.+5.*uPap)*(1.+(uAlF.z-1.)*uAlA.x*r4)/* alien: ribbon blades; cut paper: fewer, wider blades, each a strip of paper */;float a2=ang+1.57+(r6-.5);vec2 bd=vec2(cos(ang),sin(ang)),sd=vec2(cos(a2),sin(a2));
 float bn=(.2+.8*r5)*(tall?.5:tus>0.?1.15:.85)*uGs.z;
 float gu=textureLod(uTx,vec3(x*.02-uWd*uT*.035,5.),2.).a;vec2 wd=uWd*(uWind*(.25+1.5*smoothstep(.35,.7,gu))*(.8+.25*sin(uT*3.1+r3*20.)));
 vec2 of=(bd*bn*.75+wd*.62)*H*pow(t,1.8);float dr=dot(of,of)/max(H,.01)*.5;
 vec3 p=vec3(x.x,ht-.015+H*t-min(dr,H*t*.6),x.y);float pf=1.-pow(t,1.6)*.85;if(tall&&r3>.45*m.x){pf=t<.5?.55:t<.7?.5:t<.95?1.6:.2;}p.xz+=of+sd*aG.y*w*pf;if(uAlA.x>.5){float tw=t*(1.2+1.8*r6)+r3*6.283+uT*(.06+.1*r5);p.xz+=vec2(cos(tw),sin(tw))*H*t*uAlB.w*(.6+.8*r4);p.y+=H*t*uAlC.x*(.4+.6*r4);}/* alien: corkscrew tendrils */
 vec3 fn=normalize(vec3(bd.x,.6,bd.y)-vec3(of.x,0,of.y)*.5);vN=normalize(mix(fn,vec3(0,1,0),.5)+vec3(sd.x,0,sd.y)*aG.y*.35);
 vP=p;float far=0.;
 float dry=tall?.75:clamp((r5*1.5-.65)+(m.y-.4)*.3+(g2.g-.45)*.8-(g2.r-.4)*.5+(tus>0.?(tus-.7)*1.2:0.),0.,1.);vK=vec3(g2.b,tall?1.:0.,fract(r3*11.));vC=vec4(t,dry,mix(.22+.78*t*t*1.1,.85,far)*(1.-.45*can),r3);gl_Position=uVP*vec4(p,1);}
