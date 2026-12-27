#include <stdio.h>
#include <math.h>
#include <stdlib.h>
#define N 4096
static float fr(float x){return x-floorf(x);}
static unsigned h2(int a,int b){unsigned h=a*374761393u+b*668265263u;h=(h^(h>>13))*1274126177u;return h^(h>>16);}
static float hs(int a,int b){return (h2(a,b)&0xffffff)/16777215.f;}
static float ns(float x,float y){int i=floorf(x),j=floorf(y);float u=x-i,v=y-j;u=u*u*u*(u*(u*6-15)+10);v=v*v*v*(v*(v*6-15)+10);return (hs(i,j)*(1-u)+hs(i+1,j)*u)*(1-v)+(hs(i,j+1)*(1-u)+hs(i+1,j+1)*u)*v;}
static float fb(float x,float y,int o){float s=0,a=.5,n=0;while(o--){s+=a*ns(x,y);n+=a;x=x*2.02f+17.3f;y=y*2.02f+9.1f;a*=.5f;}return s/n;}
static float sm(float a,float b,float x){x=(x-a)/(b-a);x=x<0?0:x>1?1:x;return x*x*(3-2*x);}
static float mxf(float a,float b,float t){return a+(b-a)*t;}
int main(){unsigned char*c=malloc(N*N*3),*b=malloc(N*N),*r=malloc(N*N);
#pragma omp parallel for schedule(dynamic,16)
for(int j=0;j<N;j++)for(int i=0;i<N;i++){
 float x=100.f*i/N,y=100.f*j/N; /* cm; grain runs along x */
 float pw=11.2f;int p=floorf(y/pw);float py=y/pw-p;float ed=fminf(py,1-py)*pw; float sd=p*37.7f; float X=x+sd*3.1f+hs(p,5)*60; 
 float jx=70;
 float cy=(py-.5f)*pw+ (hs(p,2)-.5f)*7; /* heart offset */
 float w=(fb(X*.018f,sd+cy*.05f,3)-.5f)*9+(fb(X*.05f,sd+cy*.3f,4)-.5f)*2.2f;
 float R=sqrtf((cy+w)*(cy+w)*1.0f+powf(1.6f+2.6f*fb(X*.012f+9,sd,2),2)); /* cathedral */
 float ring=R*3.6f+ (fb(X*.12f,cy*2.2f+sd,3)-.5f)*.55f; float f=fr(ring); float late=sm(.2f,.8f,f)*(1-sm(.8f,1.0f,f)); 
 late*=.55f+.6f*fb(ring*.7f,sd,2);
 float fib=fb(X*.9f,y*26+sd,3)-.5f, fine=fb(X*2.6f,y*70+sd,2)-.5f; float blot=fb(X*.05f,y*.12f+sd,4)-.5f;
 float po=ns(X*1.15f+31,y*46+sd*7); float pore=sm(.80f,.90f,po)*sm(.15f,.8f,f+.25f)*(0.45f+.55f*ns(X*.35f,y*3)); 
 float ray=sm(.74f,.86f,ns(X*.55f+3,y*5+sd))*.10f;
 float tone=.66f+ (hs(p,3)-.5f)*.16f + blot*.26f - late*.17f + fib*.30f + fine*.20f + ray; 
 float lo[3]={.25f,.145f,.08f},hi[3]={.80f,.60f,.405f}; float t=tone<0?0:tone>1?1:tone; float col[3];for(int k=0;k<3;k++)col[k]=mxf(lo[k],hi[k],t); col[0]*=1+.05f*(hs(p,7)-.5f);col[2]*=1+.18f*(hs(p,8)-.5f);
 float gap=sm(.0f,.055f,ed),bev=sm(.02f,.16f,ed); float jd=70;gap*=sm(0,.05f,jd);bev*=sm(.02f,.14f,jd);
 float sh=(1-.42f*pore)*mxf(.12f,1,gap)*mxf(.9f,1,bev);
 float dent=sm(.93f,.99f,ns(x*1.9f+70,y*2.3f+8))*.06f; sh*=1-dent;
 float ht=.62f-.30f*pore+fib*.16f+fine*.12f-late*.05f; ht=ht*mxf(.0f,1,gap)*mxf(.72f,1,bev);
 float rg=.47f+.25f*pore+.10f*(fb(x*.22f,y*.22f,4)-.5f)*2-.07f*late+fib*.12f; rg=mxf(.9f,rg,gap);
 for(int k=0;k<3;k++){float q=col[k]*sh;q=q<0?0:q>1?1:q;c[(j*N+i)*3+k]=255*powf(q,.92f);}
 b[j*N+i]=255*(ht<0?0:ht>1?1:ht);r[j*N+i]=255*(rg<0?0:rg>1?1:rg);}
 FILE*o=fopen("/tmp/c.ppm","wb");fprintf(o,"P6 %d %d 255\n",N,N);fwrite(c,3,N*N,o);fclose(o);o=fopen("/tmp/b.pgm","wb");fprintf(o,"P5 %d %d 255\n",N,N);fwrite(b,1,N*N,o);fclose(o);o=fopen("/tmp/r.pgm","wb");fprintf(o,"P5 %d %d 255\n",N,N);fwrite(r,1,N*N,o);fclose(o);}
