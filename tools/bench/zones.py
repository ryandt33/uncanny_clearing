# python3 tools/bench/zones.py dir → per view, % of pixels in each Adams zone (0..X) from images rendered with __dbg.zone
# Targets (docs/design C): open meadow mostly V-VI, sunlit foliage VI, treeline/understory III-IV, nothing large at 0-I or IX-X
import sys, os, numpy as np
from PIL import Image
Z = np.array([(0,0,0),(.2,0,.35),(.1,.1,.75),(0,.45,.9),(0,.7,.55),(.5,.5,.5),(.55,.85,.1),(1,.9,0),(1,.55,0),(1,.1,.1),(1,1,1)])
d = sys.argv[1]
print('view     ' + ' '.join(f'{n:>4}' for n in ['0','I','II','III','IV','V','VI','VII','VIII','IX','X']) + '  mean')
for f in sorted(os.listdir(d)):
    if not f.endswith('.png'): continue
    a = np.asarray(Image.open(os.path.join(d, f)).convert('RGB'), dtype=np.float32).reshape(-1, 3) / 255
    # each zone colour is scaled .75-1 by the zone fraction: match by direction
    n = a / np.maximum(np.linalg.norm(a, axis=1, keepdims=True), 1e-4)
    zn = Z / np.maximum(np.linalg.norm(Z, axis=1, keepdims=True), 1e-4)
    k = np.argmax(n @ zn.T, axis=1); k[a.sum(1) < .05] = 0
    # grey V and white X share a direction: split by brightness
    k[(k == 5) & (a.mean(1) > .8)] = 10; k[(k == 10) & (a.mean(1) <= .8)] = 5
    h = np.bincount(k, minlength=11) / len(k) * 100
    print(f'{f[:-4]:8} ' + ' '.join(f'{v:4.0f}' for v in h) + f'  {(h * np.arange(11)).sum() / 100:4.1f}')
