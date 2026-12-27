import numpy as np,cv2,sys,json
def load(b,w,h): return [np.fromfile(f'{b}.{k}.raw',np.float32).reshape(h,w,3)[::-1] for k in('sun','dome')]
def agx(x):
    M=np.array([[.842479062253094,.0784335999999992,.0792237451477643],[.0423282422610123,.878468636469772,.0791661274605434],[.0423756549057051,.0784336,.879142973793104]],np.float32)
    x=np.maximum(x@M.T,1e-10);x=np.clip((np.log2(x)+12.47393)/(4.026069+12.47393),0,1)
    x2=x*x;x4=x2*x2;y=15.5*x4*x2-40.14*x4*x+31.96*x4-6.868*x2*x+.4298*x2+.1191*x-.00232
    return y
def dev(b,w,h,out,sun=1,dome=1,ev=0,wb=(1,1,1),pw=1.12,sat=1.18,vig=.22,grain=.010,q=95,scale=None):
    s,d=load(b,w,h);x=(s*sun+d*dome)*np.float32(wb)*2**ev
    gl=cv2.GaussianBlur(np.maximum(x-1.1,0),(0,0),w/70);x=x+gl*.22
    y=np.clip(agx(x),0,1)**pw;l=(y*[.2126,.7152,.0722]).sum(2,keepdims=True);y=l+(y-l)*sat
    Mi=np.array([[1.1968790051201,-.0980208811401,-.0990297440797],[-.0528968517574,1.1519031299041,-.0989611768448],[-.0529716355144,-.0980434501171,1.1510736726411]],np.float32);y=y@Mi.T
    yy,xx=np.mgrid[0:h,0:w];r=np.hypot((xx/w-.5),(yy/h-.5)*1.05);y=y*(1-vig*np.clip(r*1.35,0,1)[...,None]**2.4)
    y=np.clip(y,0,1);g=np.random.default_rng(1).normal(size=(h,w,1)).astype(np.float32);g=cv2.GaussianBlur(g,(0,0),.6)[...,None]*1.6;y=np.clip(y+g*grain,0,1)
    im=(y[...,::-1]*255+.5).astype(np.uint8)
    if scale: im=cv2.resize(im,scale,interpolation=cv2.INTER_AREA)
    cv2.imwrite(out,im,[1,q]);return im
if __name__=='__main__': a=sys.argv;dev(a[1],int(a[2]),int(a[3]),a[4],**(json.loads(a[5]) if len(a)>5 else {}))
