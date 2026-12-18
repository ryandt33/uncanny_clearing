// A single shared template for the animated fern. Pin width and the integral
// of the rachis tangent are fixed in the frond's own frame. The vertex shader
// applies the seasonal elevation, plant scale and wind after rotating this basis.
function section(t) {
  let x=0,y=0;
  const step=t/5;
  for(let i=0;i<5;i++){
    const a=-1.5*(step*(i+.5))**2*.95;
    x+=Math.cos(a)*step;
    y+=Math.sin(a)*step;
  }
  return [x,y,Math.sin(Math.PI*t**.62)*.98+.02];
}

const width=u=>.16*(1-u)**.6*Math.min(1,.5+u*3);
const rachis=[0,.15,.3,.45,.6,.75,.9,1];
// The tip tapers to a single vertex, eliminating a zero-area triangle per pinna.
// As a pinna shrinks in projection, drop intermediate rows. Preserve the area of
// each strip using the trapezoid rule on the piecewise-linear width profile.
const profiles=[[0,.25,.5,.75,1],[0,.25,.75,1],[0,.3,1],[0,1]];
function area(us){
  let a=0;
  for(let i=1;i<us.length;i++)a+=(us[i]-us[i-1])*(width(us[i])+width(us[i-1]));
  return a;
}
const scales=profiles.map(us=>area(profiles[0])/area(us));
export function fernTemplate() {
  const vertices=[],indices=[],levels=[];
  function strip(frond,t,side,level){
    const steps=side?profiles[level]:rachis;
    for(let i=0;i<steps.length;i++){
      const u=side?steps[i]:0, z=side?t:steps[i], j=vertices.length/8;
      const [x,y,pr]=section(z), hw=side?width(u)*scales[level]:0;
      const tip=u===1;
      vertices.push(frond,tip&&level>1?0:-1,z,side*(1+u),x,y,pr,hw);
      if(i)indices.push(j-2,j-1,j);
      if(tip)continue;
      vertices.push(frond,1,z,side*(1+u),x,y,pr,hw);
      if(i)indices.push(j-1,j+1,j);
    }
  }
  // Buckets are upper bounds on the longest pinna's projected length in px.
  // Shorter ones near the frond tip can simplify sooner.
  for(const pixels of [Infinity,40,28,20,14,10,7,5,3.5,2.5]){
    const i0=indices.length,v0=vertices.length/8;
    for(let f=0;f<9;f++){
      strip(f,0,0,0);
      for(let k=0;k<14;k++)for(const side of [-1,1]){
        const t=.1+.86*(k+.5+side*.18)/14, span=pixels*section(t)[2];
        strip(f,t,side,span>18?0:span>9?1:span>2.5?2:3);
      }
    }
    levels.push({pixels,offset:i0*2,n:indices.length-i0,nv:vertices.length/8-v0});
  }
  return {levels,vertices:new Float32Array(vertices),indices:new Uint16Array(indices)};
}
export function fernLevel(levels,pixels){
  let k=0;
  while(k+1<levels.length&&pixels<=levels[k+1].pixels)k++;
  return levels[k];
}
