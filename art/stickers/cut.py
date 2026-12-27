import cv2,numpy as np,json,os,glob
from concurrent.futures import ProcessPoolExecutor
out='app/stickers';os.makedirs(out,exist_ok=True)
for f in glob.glob(out+'/*'): os.remove(f)
def cut(a):
    src,f,edge=a; im=cv2.imread(src,-1)
    if im is None or im.ndim<3 or im.shape[2]<4: return None
    al=im[...,3]; ys,xs=np.where(al>8)
    if len(xs)<50: return None
    im=im[ys.min():ys.max()+1,xs.min():xs.max()+1]; pad=24 if edge else 10
    im=cv2.copyMakeBorder(im,pad,pad,pad,pad,cv2.BORDER_CONSTANT,value=(0,0,0,0)).astype(np.float32)/255
    a1=im[...,3]; col=im[...,:3]*a1[...,None]
    if edge:
        solid=(a1*255).astype(np.uint8); d=cv2.dilate(solid,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(25,25)))
        d=cv2.morphologyEx(d,cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(21,21)))
        cs,_=cv2.findContours((d>127).astype(np.uint8),cv2.RETR_EXTERNAL,cv2.CHAIN_APPROX_NONE); full=np.zeros_like(d); cv2.drawContours(full,cs,-1,255,-1)
        w=cv2.GaussianBlur(np.maximum(d,full),(5,5),0).astype(np.float32)/255
        base=np.maximum(w,a1); col=col+ (1-a1)[...,None]*base[...,None]*np.float32([.985,.99,.99]); a1=base
    sh=cv2.GaussianBlur(np.roll(a1,(4,2),(0,1)),(0,0),4)*(.36 if edge else .24)
    A=a1+(1-a1)*sh; rgb=np.where(A[...,None]>1e-4,col/np.maximum(A,1e-4)[...,None],0)
    o=np.dstack([np.clip(rgb,0,1),np.clip(A,0,1)]); o=(o*255+.5).astype(np.uint8)
    cv2.imwrite(f'{out}/{f}.webp',o,[cv2.IMWRITE_WEBP_QUALITY,86]); return f,o.shape[1],o.shape[0]
own=json.load(open('stk/own.json')); em=json.load(open('stk/emoji.json'))
jobs=[(f'stk/raw/own/{o["f"]}.png',o['f'],o['edge']) for o in own]+[(f'stk/raw/emoji/{o["f"]}.png',o['f'],True) for o in em]
with ProcessPoolExecutor(2) as ex: sz={r[0]:r[1:] for r in ex.map(cut,jobs,chunksize=20) if r}
idx=[[o['f'],o['n'],o['c'],o['k'],*sz[o['f']]] for o in own+em if o['f'] in sz]
open(out+'/index.js','w').write("'use strict';\n// file, name, group, search words, width, height\nconst STICKERS = "+json.dumps(idx,ensure_ascii=False,separators=(',',':'))+";\n")
print(len(idx),sum(os.path.getsize(f) for f in glob.glob(out+'/*'))/1e6,'MB')
# paper, cork and star tiles
rng=np.random.default_rng(3)
def noise(n,s):
    g=rng.normal(size=(n,n)).astype(np.float32); k=int(s*6)|1; p=k; g=cv2.copyMakeBorder(g,p,p,p,p,cv2.BORDER_WRAP); g=cv2.GaussianBlur(g,(k,k),s)[p:-p,p:-p]; return (g-g.mean())/g.std()
os.makedirs('app/bg',exist_ok=True); N=512
p=np.float32([214,232,243])+(noise(N,.8)*2.2+noise(N,6)*2.4+noise(N,40)*2)[...,None]*np.float32([1.15,1,.9]); cv2.imwrite('app/bg/paper.jpg',np.clip(p,0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,88])
c=np.full((N,N,3),(92,143,190),np.float32); c+=(noise(N,1.4)*9+noise(N,4)*9+noise(N,22)*6)[...,None]*np.float32([.8,1,1.05])
for _ in range(900):
    x,y=rng.integers(0,N,2); r=rng.uniform(1.5,6); col=[(48,86,128),(120,176,222),(60,104,150),(38,66,100)][rng.integers(4)]; ang=float(rng.uniform(0,180)); a=(r,r*float(rng.uniform(.4,.9)))
    for dx in(-N,0,N):
        for dy in(-N,0,N):
            if -10<x+dx<N+10 and -10<y+dy<N+10: cv2.ellipse(c,((float(x+dx),float(y+dy)),a,ang),col,-1,cv2.LINE_AA)
c=cv2.GaussianBlur(cv2.copyMakeBorder(c,4,4,4,4,cv2.BORDER_WRAP),(3,3),0)[4:-4,4:-4]; cv2.imwrite('app/bg/cork.jpg',np.clip(c,0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,86])
M=1024; s=np.zeros((M,M,3),np.float32)+np.float32([44,24,16])
def n2(z): 
    global N; return noise(M,z)
neb=np.clip(noise(M,70)*.5+noise(M,28)*.25,0,2); s+=neb[...,None]*np.float32([46,20,30])
for _ in range(620):
    x,y=rng.integers(8,M-8,2); r=float(rng.choice([.7,.9,1.2,1.7],p=[.5,.3,.15,.05])); t=[(255,240,225),(210,230,255),(255,255,255)][rng.integers(3)]; b=float(rng.uniform(.45,1)); cv2.circle(s,(int(x*8),int(y*8)),int(r*8),tuple(v*b for v in t),-1,cv2.LINE_AA,3)
cv2.imwrite('app/bg/stars.jpg',np.clip(s,0,255).astype(np.uint8),[cv2.IMWRITE_JPEG_QUALITY,90])
