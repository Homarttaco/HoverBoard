import numpy as np,cv2
rng=np.random.default_rng(7)
def spec(n,beta,seed,lo=0,hi=1e9,h=None): # periodic noise, so the tile has no seam
    r=np.random.default_rng(seed);h=h or n;f=np.fft.rfft2(r.normal(size=(h,n)));fy=np.fft.fftfreq(h)[:,None]*h;fx=np.fft.rfftfreq(n)[None]*n;q=np.hypot(fx,fy);q[0,0]=1;m=q**(-beta/2)*((q>=lo)&(q<=hi));m[0,0]=0
    a=np.fft.irfft2(f*m,s=(h,n));return (a/a.std()).astype(np.float32)
N=1024
def fibres(n,count,seed,lmin=10,lmax=46): # short curved hairs, wrapped around the edges
    r=np.random.default_rng(seed);S=2;a=np.zeros((n*S,n*S),np.float32)
    for _ in range(count):
        x,y=r.uniform(0,n,2);t=r.uniform(0,6.283);l=r.uniform(lmin,lmax);k=r.normal(0,.035);p=[]
        for i in range(12): p.append((x,y));x+=np.cos(t)*l/12;y+=np.sin(t)*l/12;t+=k*l/12
        p=np.array(p);v=float(r.uniform(.25,1))
        for ox in(-n,0,n):
            for oy in(-n,0,n):
                q=((p+[ox,oy])*S);
                if q.max()<0 or q.min()>n*S: continue
                b=np.zeros_like(a[:1]);cv2.polylines(a,[np.int32(q*8)],False,v,1,cv2.LINE_AA,3)
    return cv2.resize(a,(n,n),interpolation=cv2.INTER_AREA)
fd=fibres(N,900,1);fl=fibres(N,1500,2);cloud=spec(N,2.6,3,1,14);mid=spec(N,1.4,4,16,120);fine=spec(N,.35,5,100);tooth=spec(N,.9,11,60,420)
# light from the upper left across the tooth of the paper
sh=(np.roll(tooth,1,0)+np.roll(tooth,1,1)-2*tooth);sh/=sh.std()
flecks=np.zeros((N,N),np.float32)
for _ in range(130):
    x,y=rng.integers(3,N-3,2);cv2.ellipse(flecks,(int(x),int(y)),(int(rng.integers(1,3)),1),float(rng.uniform(0,180)),0,360,float(rng.uniform(.3,1)),-1,cv2.LINE_AA)
def paper(name,rgb,c=.0065,m=.006,f=.016,s=.014,hd=.085,hl=.05,fk=.16,q=80):
    v=1+cloud*c+mid*m+fine*f+sh*s-fd*hd+fl*hl-flecks*fk
    im=np.float32(rgb)[None,None]*v[...,None];im=im*(1+cloud[...,None]*np.float32([.18,0,-.35])*c)
    cv2.imwrite(f'{name}.webp',np.clip(im[...,::-1],0,255).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,q])
paper('paper',(244,235,217));paper('paper-white',(249,248,244),c=.004,m=.004,f=.012,hd=.055,fk=.09);paper('paper-kraft',(196,161,121),c=.014,m=.016,f=.034,s=.026,hd=.17,hl=.11,fk=.28)
paper('paper-grey',(60,63,68),c=.016,m=.02,f=.05,s=.05,hd=.10,hl=.24,fk=-.2);paper('paper-night',(32,44,66),c=.02,m=.02,f=.05,s=.05,hd=.10,hl=.28,fk=-.25);paper('paper-black',(28,29,32),c=.02,m=.03,f=.06,s=.07,hd=.10,hl=.32,fk=-.3)
# ---- folds and creases, as light and shade on their own
W,H=1240,1640;yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
def crease(i,folds,npts,amp):
    r=np.random.default_rng(40+i);S=np.zeros((H,W),np.float32);wob=cv2.resize(spec(512,2.4,50+i,2,40),(W,H),interpolation=cv2.INTER_CUBIC);wob2=cv2.resize(spec(512,2.0,60+i,2,60),(W,H),interpolation=cv2.INTER_CUBIC)
    # crumpled once and pressed flat again: large facets, each tilted a little
    P=np.stack([r.uniform(-80,W+80,npts),r.uniform(-80,H+80,npts)],1).astype(np.float32);d1=np.full((H,W),1e9,np.float32);d2=d1.copy();own=np.zeros((H,W),np.int32)
    sm=lambda q,z:cv2.resize(spec(256,3.4,z+i,1,9),(W,H),interpolation=cv2.INTER_CUBIC);X=xx+sm(0,80)*26;Y=yy+sm(0,90)*26
    for j,(px,py) in enumerate(P):
        d=(X-px)**2+(Y-py)**2;n1=d<d1;d2=np.where(n1,d1,np.minimum(d2,d));d1=np.where(n1,d,d1);own[n1]=j
    tilt=r.normal(0,1,npts).astype(np.float32)[own];S+=cv2.GaussianBlur(tilt,(0,0),16)*.010*amp
    e=(np.sqrt(d2)-np.sqrt(d1));strength=np.clip(cv2.resize(spec(256,2,70+i,1,9),(W,H),interpolation=cv2.INTER_CUBIC)*.8+.1,0,1.5);side=np.sign(tilt)
    S+=(np.exp(-(e/2.0)**2)*.055*side-np.exp(-((e-5)/6)**2)*.02*side)*strength*amp
    for (a,b,c,w,k) in folds: # a line a*x+b*y=c, a sharp ridge with a soft valley beside it
        d=(a*xx+b*yy-c)+wob*.8;t=np.clip(.75+.45*wob2,.15,1.4);S+=(np.exp(-(d/1.3)**2)*.13-np.exp(-((d-4.5)/4.5)**2)*.075-np.exp(-((d-16)/26)**2)*.030+np.exp(-((d+18)/30)**2)*.020)*k*t
    S*=1; out=np.zeros((H,W,4),np.uint8);dark=S<0;A=np.clip(np.abs(S)*np.where(dark,1.55,2.4),0,.6)
    out[...,:3]=np.where(dark[...,None],np.uint8([14,30,52]),np.uint8([255,255,255]));out[...,3]=(A*255+r.uniform(0,1,(H,W))).astype(np.uint8)
    cv2.imwrite(f'crease{i}.webp',out,[cv2.IMWRITE_WEBP_QUALITY,72]);return S
c=np.cos;s=np.sin
def L(deg,x,y,w=1,k=1): a=np.deg2rad(deg);return (c(a),s(a),c(a)*x+s(a)*y,w,k)
C=[crease(0,[L(90.3,620,815)],34,1),crease(1,[L(.4,622,0,1,.8),L(89.7,0,828,1,.9)],30,.8),crease(2,[L(47,1130,1530,1,1.1),L(91,0,548,1,.7),L(89.4,0,1092,1,.7)],40,.9)]
# ---- night sky
n=1600
neb=spec(n,3.4,21,1,60);neb2=spec(n,3.0,22,1,60);ridge=1-np.abs(spec(n,3.0,23,1,40))*.9
yy,xx=np.mgrid[0:n,0:n]/n;band=np.exp(-((np.sin(np.pi*(xx+yy*1.0)+.35*neb*.55))**2)/.10) # a band that meets itself at the edges
dust=np.clip(spec(n,2.6,24,3,200)*.6+.2,0,1.4)
m=np.clip(band*(.55+.45*np.clip(ridge,-.5,1)),0,1)
sky=np.zeros((n,n,3),np.float32);sky[:]=(9,14,30);sky+=np.clip(neb*.5+.5,0,2)[...,None]*np.float32((5,9,22));sky+=np.clip(neb2*.5,0,2)[...,None]*np.float32((12,3,17))
sky+=(m*(1-.72*np.clip(dust*band,0,1)))[...,None]*np.float32((64,66,92));sky+=(m**3*np.clip(neb2,0,2))[...,None]*np.float32((34,16,26))
st=np.zeros((n,n,3),np.float32);r=np.random.default_rng(31);K=np.float32([[1,.82,.66],[1,.94,.86],[1,1,1],[.86,.93,1],[.72,.84,1]])
P=np.clip(m+.16,0,1);P/=P.max();cnt=0
while cnt<9000:
    x,y=r.integers(0,n,2)
    if r.random()>P[y,x]: continue
    st[y,x]+=K[r.integers(0,5)]*min(230,27/ r.random()**.62);cnt+=1
wrap=lambda a,sg:cv2.GaussianBlur(np.pad(a,((40,40),(40,40),(0,0)),'wrap'),(0,0),sg)[40:-40,40:-40]
sky+=wrap(st,.62)*1.9+wrap(np.clip(st-60,0,None),3.2)*4.5
big=np.zeros((n,n,3),np.float32)
def star(a,x,y,rad,col,spike=0):
    h,w=a.shape[:2];R=int(rad*16);yy,xx=np.mgrid[-R:R+1,-R:R+1].astype(np.float32);d=np.hypot(xx,yy);g=np.exp(-(d/rad)**2)*1.1+np.exp(-(d/(rad*3.6)))*.30+np.exp(-(d/(rad*8)))*.06
    if spike: g+=(np.exp(-np.abs(xx)/(rad*.30))*np.exp(-np.abs(yy)/(rad*4))+np.exp(-np.abs(yy)/(rad*.30))*np.exp(-np.abs(xx)/(rad*4)))*spike
    g=np.where(d<R,g*np.clip((R-d)/(R*.4),0,1),0);a[np.ix_((np.arange(y-R,y+R+1))%h,(np.arange(x-R,x+R+1))%w)]+=g[...,None]*col*255
for _ in range(46): star(big,int(r.integers(n)),int(r.integers(n)),r.uniform(1.1,2.0),K[r.integers(0,5)]*r.uniform(.5,1))
sky+=big;sky=255*(1-np.exp(-sky/235))*1.06;sky+=r.normal(0,1.1,sky.shape)
cv2.imwrite('stars.jpg',np.clip(sky[...,::-1],0,255).astype(np.uint8),[1,86])
b2=np.zeros((1300,1300,3),np.float32) # nearer stars on their own layer, so the sky has depth when you move
for i in range(30): star(b2,int(r.integers(1300)),int(r.integers(1300)),r.uniform(1.5,3.3),K[r.integers(0,5)]*r.uniform(.6,1),.5 if i<9 else 0)
al=np.clip(b2.max(2)/255,0,1);o=np.zeros((1300,1300,4),np.uint8);o[...,:3]=np.clip(b2/np.maximum(al,1e-3)[...,None],0,255)[...,::-1];o[...,3]=al*255;cv2.imwrite('stars-near.webp',o,[cv2.IMWRITE_WEBP_QUALITY,82])
# preview
def page(p,cr,a=1):
    t=cv2.imread(p).astype(np.float32);t=np.tile(t,(2,2,1))[:H,:W];k=cv2.imread(cr,-1).astype(np.float32);A=k[...,3:]/255*a;return (t*(1-A)+k[...,:3]*A).astype(np.uint8)
a=[page('paper.webp','crease0.webp'),page('paper-white.webp','crease1.webp'),page('paper-kraft.webp','crease2.webp'),page('paper-night.webp','crease0.webp',.6)]
cv2.imwrite('pv.png',cv2.resize(np.hstack(a),None,fx=.4,fy=.4,interpolation=cv2.INTER_AREA));cv2.imwrite('pv2.png',np.hstack([a[0][500:1100,300:1000],a[1][500:1100,300:1000],a[3][500:1100,200:700]]))
