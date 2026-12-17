# python3 tools/bench/cmp.py refDir testDir → per view: pixel PSNR, perceptual PSNR/SSIM at 1/4 scale (≈3 arcmin per px on a 57" G9), mean luma shift
import sys,glob,os,numpy as np
from PIL import Image
from skimage.metrics import structural_similarity as ssim
a,b=sys.argv[1],sys.argv[2];R=[]
def ld(f): return np.asarray(Image.open(f).convert('RGB'),dtype=np.float32)
def ds(x,k): H,W,_=x.shape; return x[:H//k*k,:W//k*k].reshape(H//k,k,W//k,k,3).mean((1,3))
def ps(x,y): m=((x-y)**2).mean(); return 99 if m==0 else 10*np.log10(255**2/m)
for f in sorted(glob.glob(a+'/*.png')):
  n=os.path.basename(f);g=b+'/'+n
  if not os.path.exists(g): continue
  x=ld(f);y=ld(g);x4=ds(x,4);y4=ds(y,4);L=[.2126,.7152,.0722]
  R.append((n[:-4],ps(x,y),ps(x4,y4),ssim(x4@L,y4@L,data_range=255),(y@L).mean()-(x@L).mean()))
for n,p,p4,s4,dl in R: print(f"{n:8s} px {p:6.2f}  perc {p4:6.2f} ssim4 {s4:.4f}  dLuma {dl:+.2f}")
print("mean px %.2f perc %.2f ssim4 %.4f  min perc %.2f"%tuple([np.mean([r[i] for r in R]) for i in (1,2,3)]+[min(r[2] for r in R)]))
