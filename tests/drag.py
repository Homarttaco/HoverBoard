import sys,time
from Xlib import X,display
from Xlib.ext import xtest
d=display.Display();x0,y0,x1,y1=map(int,sys.argv[1:5])
def mv(x,y): xtest.fake_input(d,X.MotionNotify,x=int(x),y=int(y));d.sync()
mv(x0,y0);time.sleep(.3);xtest.fake_input(d,X.ButtonPress,1);d.sync();time.sleep(.15)
n=30
for i in range(1,n+1): mv(x0+(x1-x0)*i/n,y0+(y1-y0)*i/n);time.sleep(.025)
time.sleep(.4);mv(x1+3,y1+3);time.sleep(.3);xtest.fake_input(d,X.ButtonRelease,1);d.sync();time.sleep(.2)
