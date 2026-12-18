// Match the PCG slot sequence in plant.vs. The CPU only removes impossible
// slots. The shader still decides the species, seasonal visibility and shape.
import { ss } from '../core/math';
import { WY } from '../world/terrain';

export function hashSlot(x) {
  x = (Math.imul(x, 747796405) + 2891336453) >>> 0;
  x = Math.imul((x >>> ((x >>> 28) + 4)) ^ x, 277803737) >>> 0;
  return ((x >>> 22) ^ x) >>> 0;
}

// A full 2x2 maximum overestimates the density near the foot of each tree.
// Interpolate instead, allowing for texel weight rounding and unorm precision.
// These points lie within ±64 m of centre, well inside the 160 m textures.
function sample(map, size, stride, ch, x, z) {
  const u = (x/160+.5)*size-.5, v = (z/160+.5)*size-.5;
  const i = (Math.floor(v)*size+Math.floor(u))*stride+ch;
  return bilinear(map,i,stride,stride*size,u%1,v%1);
}
function bilinear(A,i,dx,dz,u,v) {
  return (A[i]*(1-u)+A[i+dx]*u)*(1-v) + (A[i+dz]*(1-u)+A[i+dz+dx]*u)*v;
}

export function plantSlots(chunks, count, M0, G2, MS, HG, HS, canopy, CS) {
  const ids = new Float32Array(chunks.length * count * 2);
  const weights = new Float32Array(chunks.length * count * 4);
  const snap = new Uint8Array(chunks.length * 36);
  const eps = 3/255;
  for(const [index,c] of chunks.entries()) {
    const {i,j} = c;
    const base=hashSlot(i+4096+hashSlot(j+4096));
    const o = index*count*2;
    c.plantOffset=o;
    c.coverOffset=((j*4+CS/2-1)*CS+i*4+CS/2-1)*2;
    c.cards=0;
    c.ferns=-1;
    for(let id=0;id<count;id++){
      let seed=hashSlot(id+4111+base);
      const rand=()=>((seed=hashSlot(seed))*2.3283064e-10);
      const x=(i+rand())*4, z=(j+rand())*4, r=rand();
      const lush=sample(G2,MS,4,0,x,z)/255+eps;
      const variation=sample(G2,MS,4,2,x,z)/255+eps;
      // Clearings only reduce M.r. M.a, G2 and the underlying height stay
      // fixed even after planting, so all the following work is one-time.
      const grass=sample(M0,MS,4,0,x,z)/255+eps;
      const water=Math.max(0,sample(M0,MS,4,3,x,z)/255-eps);
      if(r>1-ss(.35,.8,lush*.7+variation*.5)*.25*grass-.002)
        ids[o+count+c.cards++]=id;
      // Invert the fern probability to the minimum canopy required. Leave
      // extra room for filtering, a 2-byte canopy drift and half-float height.
      const height=sample(HG,HS,2,0,x,z);
      const threshold=(r-.002)/(.85*Math.max(1-water,1e-5));
      const k=(index*count+id)*4;
      const u=x+CS*.5-.5, v=z+CS*.5-.5;
      weights[k]=(Math.floor(v)*CS+Math.floor(u))*2;
      weights[k+1]=u%1;
      weights[k+2]=v%1;
      weights[k+3]=threshold>1 || height<WY+.05-.025 ? 256 :
        (threshold+.12-ss(.6,.95,lush)*.34)*(255/1.32)-5;
    }
  }
  function changed(c,o){
    for(let j=0;j<6;j++){
      let p=c.coverOffset+j*CS*2;
      for(let i=0;i<6;i++,p+=2)
        if(Math.abs(canopy[p]-snap[o++])>2)return true;
    }
    return false;
  }
  function update(upload){
    // Each chunk owns its apron. Sharing a snapshot would mask changes in
    // a neighbouring chunk when their bilinear footprints overlap.
    for(let index=0;index<chunks.length;index++){
      const c=chunks[index], o=c.plantOffset;
      let b=index*36;
      if(c.ferns>=0 && !changed(c,b))continue;
      for(let j=0;j<6;j++){
        let p=c.coverOffset+j*CS*2;
        for(let i=0;i<6;i++,p+=2)snap[b++]=canopy[p];
      }
      const first=c.ferns<0;
      let n=0;
      for(let id=0,k=index*count*4;id<count;id++,k+=4){
        if(bilinear(canopy,weights[k],2,2*CS,weights[k+1],weights[k+2])>=weights[k+3])
          ids[o+n++]=id;
      }
      c.ferns=n;
      if(!first && n)upload(o,n);
    }
  }
  return {ids,update};
}
