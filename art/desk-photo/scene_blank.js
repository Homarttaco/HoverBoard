import * as T from 'three';
import { EXRLoader } from 'three/examples/jsm/loaders/EXRLoader.js';
import apt from '@pmndrs/assets/hdri/apartment.exr.js';
const rad=d=>d*Math.PI/180, clamp=(v,a,b)=>Math.min(b,Math.max(a,v)), sm=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)};
let seed=5;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const img=s=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=()=>j(new Error(s));i.src=s});
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d')]};
const tex=(c,o={})=>{const t=new T.CanvasTexture(c);t.colorSpace=o.data?T.NoColorSpace:T.SRGBColorSpace;t.anisotropy=8;if(o.rep){t.wrapS=t.wrapT=T.RepeatWrapping}t.needsUpdate=true;return t};
const PW=16,PH=21.2;
window.go=async(opt)=>{
 for(const [n,f] of [['Fell','imfell'],['Caveat','caveat'],['Reenie','reenie'],['Abril','abril'],['Arch','archivo']]){const x=new FontFace(n,`url(st/${f}.woff2)`,n==='Arch'?{weight:'100 900',stretch:'62% 125%'}:{});await x.load();document.fonts.add(x)}
 const P=o=>Object.fromEntries(o),I={};for(const n of ['ridge','ridge2','sea','sea2','rain','rain2','hall','warm'])I[n]=await img(`tex/${n}.png`);I.paper=await img(opt.night?'tex/paper-night.jpg':'tex/paper.jpg');
 const S={};for(const n of opt.st)S[n]=await img(`st/${n}`);
 const night=!!opt.night, ink=opt.night?'#e9dfc4':'#1b2543';
 // ---- pages
 const K=110; // px per cm
 const page=()=>{const [c,g]=cv(PW*K,PH*K);g.fillStyle='#f5f2ea';g.fillRect(0,0,c.width,c.height);g.globalAlpha=.16;for(let y=0;y<c.height;y+=900)for(let x=0;x<c.width;x+=900)g.drawImage(I.paper,x,y,900,900);return c};const page0=(month,no,draw)=>{const [c,g]=cv(PW*K,PH*K);for(let y=0;y<c.height;y+=900)for(let x=0;x<c.width;x+=900)g.drawImage(I.paper,x,y,900,900);if(!night){g.globalAlpha=.35;g.fillStyle='#fffaf0';g.fillRect(0,0,c.width,c.height);g.globalAlpha=1}
  g.fillStyle=night?'#f3e6bd':'#251a11';g.font=`${2.35*K}px Fell`;g.fillText(month,1.35*K,3.05*K);g.strokeStyle=night?'rgba(170,195,240,.2)':'rgba(82,72,130,.34)';g.lineWidth=3;for(let y=4.3;y<PH-1.6;y+=.82){g.beginPath();g.moveTo(1.35*K,y*K);g.lineTo((PW-1.35)*K,y*K);g.stroke()}
  g.font=`${.55*K}px Fell`;g.fillText(no,no%2?1.35*K:(PW-1.9)*K,(PH-.75)*K);draw(g);return c};
 const hand=(g,s,x,y,z=.86,col=ink,f='Caveat')=>{g.save();g.translate(x*K,y*K);g.rotate(rad(-1+rnd()*1.2));g.fillStyle=col;g.font=`${f==='Caveat'?500:400} ${z*K}px ${f}`;g.fillText(s,0,0);g.restore()};
 const stamp=(g,n,x,y,w,r=0,a=.85)=>{const i=S[n];if(!i)return;g.save();g.translate(x*K,y*K);g.rotate(rad(r));g.globalAlpha=a;g.globalCompositeOperation=night?'lighten':'multiply';const h=w*i.height/i.width;g.drawImage(i,-w*K/2,-h*K/2,w*K,h*K);g.restore()};
 const L=page('November',11,g=>{hand(g,'three nights in a row at the old cinema,',1.5,15.75);hand(g,'row F, always row F. the corridor shot',1.5,16.57);hand(g,'still gives me chills.',1.5,17.39);hand(g,'light from one side only. remember this.',1.5,19.0);stamp(g,'underline.png',4.6,19.32,6.2,0,.8);stamp(g,'watched.png',11.4,17.5,3.9,-8);night||stamp(g,'coffee-ring.png',13.6,20.4,6.2,20,.42)});
 const R=page('December',12,g=>{hand(g,'the sea one!!',1.6,16.55,1.05);hand(g,'4.5, maybe 5',2.6,17.5,.9);hand(g,'on repeat all week:',9.9,4.35,.76);hand(g,'night song',10.9,5.15,.95,night?'#f0a24c':'#a5352d');hand(g,'watch it again with Lou',1.6,19.15)});
 // ---- prints
 const cover=(g,i,x,y,w,h,fx=.5)=>{const k=Math.max(w/i.width,h/i.height),sw=w/k,sh=h/k;g.drawImage(i,(i.width-sw)*fx,(i.height-sh)/2,sw,sh,x,y,w,h)};
 const print=(i,w,h,b,fx,cap,bot=b)=>{const k=120,[c,g]=cv(w*k,h*k);g.fillStyle='#f7f5ef';g.fillRect(0,0,c.width,c.height);cover(g,i,b*k,b*k,(w-2*b)*k,(h-b-bot)*k,fx);if(cap){g.fillStyle='#2b2f3d';g.font=`500 ${.78*k}px Caveat`;g.textAlign='center';g.fillText(cap,w*k/2,(h-bot*.3)*k)}return c};
 const poster=(i,w,h,fx,fn)=>{const k=120,[c,g]=cv(w*k,h*k);cover(g,i,0,0,c.width,c.height,fx);fn(g,w*k,h*k);return c};
 const A={
  low:()=>poster(I.warm,6.4,9.5,.5,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);q.addColorStop(0,'rgba(0,0,0,.05)');q.addColorStop(1,'rgba(10,4,0,.55)');g.fillStyle=q;g.fillRect(0,0,w,h);g.textAlign='center';g.fillStyle='#f3e3c4';g.font=`${h*.125}px Abril`;g.fillText('Low',w/2,h*.45);g.fillText('Ceiling',w/2,h*.565);g.font=`600 ${h*.022}px Arch`;g.fillText('there is always one more door',w/2,h*.92)}),
  tide:()=>poster(I.sea,7.4,10.9,.27,(g,w,h)=>{g.textAlign='left';g.fillStyle='#eaf1f4';g.font=`${h*.128}px Fell`;g.fillText('Slow',w*.08,h*.73);g.fillText('Tide',w*.08,h*.845);g.font=`600 ${h*.021}px Arch`;g.fillText('a film about waiting',w*.085,h*.93);g.textAlign='right';g.fillText('winter',w*.92,h*.93)}),
  song:()=>{const k=120,[c,g]=cv(5.3*k,6.7*k);g.fillStyle='#17181b';g.fillRect(0,0,c.width,c.height);cover(g,I.rain,.32*k,.32*k,4.66*k,4.66*k,.35);g.fillStyle='#fff';g.font=`650 ${.5*k}px Arch`;g.fillText('Night song',.36*k,5.62*k);g.fillStyle='#b3b3b3';g.font=`450 ${.4*k}px Arch`;g.fillText('Paper Lanterns',.36*k,6.2*k);return c},
  ridge:()=>print(I.ridge2,8.6,6.2,.36,.7),hall:()=>print(I.hall,5.6,6.7,.38,.5,'stage 3, 2 am',1.35),rain:()=>print(I.rain2,8.2,5.9,.34,.6),ridge3:()=>print(I.ridge,5.6,6.7,.38,.8,'the drive home',1.35),sea2:()=>print(I.sea2,8.4,6,.34,.4)};
 // ---- scene
 const scene=new T.Scene(),book=new T.Group();scene.add(book);book.rotation.y=rad(opt.turn??6);
 const M=(o)=>new T.MeshStandardMaterial({envMapIntensity:1,...o});
 const add=(g,m,p=book,cast=true)=>{const o=new T.Mesh(g,m);o.castShadow=cast;o.receiveShadow=true;p.add(o);return o};
 // desk
 const wc=await img('tex/wood_c.jpg'),wb=await img('tex/wood_b.jpg'),wr=await img('tex/wood_r.jpg');
 const desk=add(new T.PlaneGeometry(140,140),M({map:tex(wc,{rep:1}),bumpMap:tex(wb,{data:1,rep:1}),bumpScale:2.2,roughnessMap:tex(wr,{data:1,rep:1}),roughness:1.05,color:opt.wood||'#ffffff'}),scene);desk.rotation.x=-Math.PI/2;desk.rotation.z=rad(opt.grain??90);desk.castShadow=false;for(const t of ['map','bumpMap','roughnessMap']){desk.material[t].repeat.set(1.4,1.4)}
 // linen noise
 const [lc,lg]=cv(512,512);const ld=lg.createImageData(512,512);for(let y=0;y<512;y++)for(let x=0;x<512;x++){const v=128+40*Math.sin(x*.785)*(.6+.4*rnd())+40*Math.sin(y*.785)*(.6+.4*rnd())+(rnd()-.5)*50;ld.data.set([v,v,v,255],(y*512+x)*4)}lg.putImageData(ld,0,0);const lin=tex(lc,{data:1,rep:1});lin.repeat.set(.35,.35);
 // covers
 const rr=(w,h,r)=>{const s=new T.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);return s};
 const cg=new T.ExtrudeGeometry(rr(2*PW+1.1,PH+.9,.35),{depth:.2,bevelEnabled:true,bevelSize:.06,bevelThickness:.06,bevelSegments:3});cg.rotateX(-Math.PI/2);cg.translate(0,.06,0);add(cg,M({color:opt.cover||'#2c3440',roughness:.82,bumpMap:lin,bumpScale:1.5}));
 const y0=.3,TH=[1.35,1.05];
 const ph=(x,z)=>{const s=x<0?0:1,u=Math.abs(x),t=TH[s];let y=y0+t*(1-Math.exp(-u/.95))*(1-.10*sm(9,16,u))+.13*Math.exp(-Math.pow((u-3.2)/2.2,2));y+=.035*Math.sin(z*.45+u*.3+s*2)*sm(1,6,u);const c=sm(12.5,16,u)*sm(5.5,10.6,z);y+=(s?.62:.22)*c*c;return y};
 for(const s of [0,1]){const sg=s?1:-1,nx=90,nz=70,g=new T.PlaneGeometry(1,1,nx,nz),p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++){const a=uv.getX(i),b=1-uv.getY(i),x=s?a*PW:-PW+a*PW,z=-PH/2+b*PH;p.setXYZ(i,x,ph(x===0?sg*.001:x,z),z)}g.computeVertexNormals();
  add(g,M({map:tex(s?R:L),roughness:.93,side:T.DoubleSide}));
  // page block sides
  const [ec,eg]=cv(64,512);eg.fillStyle=night?'#2a3750':'#e9dfcb';eg.fillRect(0,0,64,512);for(let i=0;i<150;i++){eg.fillStyle=`rgba(${rnd()>.5?'90,70,45':'255,250,238'},${.12+.3*rnd()})`;eg.fillRect(0,rnd()*512,64,1+rnd()*2)}const em=M({map:tex(ec,{rep:1}),roughness:.95,side:T.DoubleSide});
  const strip=(pts)=>{const v=[],u=[],ix=[];pts.forEach(([x,z,y],i)=>{v.push(x,y0-.02,z,x,y-.012,z);u.push(i*.2,0,i*.2,(y-y0)/1.5);if(i){const q=i*2;ix.push(q-2,q,q-1,q-1,q,q+1)}});const e=new T.BufferGeometry();e.setAttribute('position',new T.Float32BufferAttribute(v,3));e.setAttribute('uv',new T.Float32BufferAttribute(u,2));e.setIndex(ix);e.computeVertexNormals();add(e,em)};
  const N=60,fl=(x,z)=>ph(x,z)-(s?.62:.22)*Math.pow(sm(12.5,16,Math.abs(x))*sm(5.5,10.6,z),2)*.93;for(const z of [PH/2-.03,-PH/2+.03])strip([...Array(N+1)].map((_,i)=>{const x=sg*(.02+(PW-.06)*i/N);return[x,z,fl(x,z)]}));strip([...Array(N+1)].map((_,i)=>{const z=-PH/2+.03+(PH-.06)*i/N;return[sg*(PW-.04),z,fl(sg*(PW-.04),z)]}));
 }
 // sheets that lie on whatever is under them
 const sheets=[];const base=(x,z)=>Math.abs(x)<PW&&Math.abs(z)<PH/2?ph(x,z):(Math.abs(x)<PW+.55&&Math.abs(z)<PH/2+.45?y0:0);
 const under=(x,z)=>{let y=base(x,z);for(const s of sheets){const v=s(x,z);if(v!==null&&v+.028>y)y=v+.028}return y};
 const sheet=(c,o)=>{const {x,z,w,h,r=0,curl=.12,lift=[0,0,0],n=26,flat=false}=o,cr=Math.cos(rad(r)),sr=Math.sin(rad(r));const wx=(u,v)=>[x+u*cr+v*sr,z-u*sr+v*cr];
  const nx=n,nz=Math.max(4,Math.round(n*h/w)),ys=[];const raw=(u,v)=>{const [a,b]=wx(u,v);return under(a,b)};
  const top=(u,v)=>{let m=-9;for(const [a,b] of [[0,0],[.4,0],[-.4,0],[0,.4],[0,-.4],[.28,.28],[-.28,.28],[.28,-.28],[-.28,-.28]])m=Math.max(m,raw(clamp(u+a,-w/2,w/2),clamp(v+b,-h/2,h/2)));return m};
  const f=(u,v)=>{if(flat&&o.bridge){let s=0,k=0;for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){s+=top(clamp(u+i*.2,-w/2,w/2),clamp(v+j*.2,-h/2,h/2));k++}return s/k+.02}const R0=flat?.12:.9;let s=0,k=0;for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){s+=raw(clamp(u+i*R0/2,-w/2,w/2),clamp(v+j*R0/2,-h/2,h/2));k++}let y=Math.max(s/k,raw(u,v)-.004)+(flat?.012:.03);const U=u/(w/2),V=v/(h/2);y+=curl*(Math.pow(Math.abs(U),2.4)*.75+Math.pow(Math.abs(V),2.6)*.5);const d=(U*lift[0]+V*lift[1])/Math.hypot(lift[0]||0,lift[1]||0)||0;y+=(lift[2]||0)*Math.pow(clamp((d-.35)/1,0,2),2);return y};
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++)ys.push(f(-w/2+w*i/nx,-h/2+h*j/nz));
  const g=new T.PlaneGeometry(1,1,nx,nz),p=g.attributes.position;for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const [a,b]=wx(-w/2+w*i/nx,-h/2+h*j/nz);p.setXYZ(j*(nx+1)+i,a,ys[j*(nx+1)+i],b)}g.computeVertexNormals();
  const t=tex(c),m=M({map:t,roughness:o.rough??.42,side:T.DoubleSide,...(o.alpha?{alphaTest:.5}:{}),...(o.metal?{metalness:o.metal}:{})});const e=add(g,m);if(!o.alpha){const bk=add(g,new T.MeshStandardMaterial({color:'#efece4',roughness:.8,side:T.BackSide}));bk.castShadow=false;m.side=T.FrontSide;m.shadowSide=T.DoubleSide}
  sheets.push((X,Z)=>{const dx=X-x,dz=Z-z,u=dx*cr-dz*sr,v=dx*sr+dz*cr;if(Math.abs(u)>w/2||Math.abs(v)>h/2)return null;const a=clamp((u/w+.5)*nx,0,nx-.001),b=clamp((v/h+.5)*nz,0,nz-.001),i=a|0,j=b|0,q=(I,J)=>ys[J*(nx+1)+I],s=a-i,t=b-j;return(q(i,j)*(1-s)+q(i+1,j)*s)*(1-t)+(q(i,j+1)*(1-s)+q(i+1,j+1)*s)*t});return e};
 const stick=(n,x,z,w,r,o={})=>{const i=S[n];const [c,g]=cv(i.width,i.height);g.drawImage(i,0,0);sheet(c,{x,z,w,h:w*i.height/i.width,r,curl:.015,alpha:true,flat:true,n:18,rough:.38,...o})};
 opt.layout({sheet,stick,A,T,add,M,book,scene,S,cv,tex,ph,under,lin,rad,I});
 // ---- camera and light
 const W=opt.w,H=opt.h,cam=new T.PerspectiveCamera(opt.fov||27,W/H,5,400),cp=new T.Vector3(...opt.cam),ct=new T.Vector3(...opt.look);cam.up.set(...(opt.up||[0,1,0]));
  {cam.position.copy(cp);cam.lookAt(ct);cam.updateMatrixWorld();book.updateMatrixWorld(true);const pj=(x,z)=>{const v=new T.Vector3(x,ph(x===0?.001:x,z),z).applyMatrix4(book.matrixWorld).project(cam);return[+(v.x*.5+.5).toFixed(5),+(.5-v.y*.5).toFixed(5)]};const ln=(n,f)=>[...Array(n)].map((_,i)=>f(i/(n-1)));
   for(const s of [-1,1])for(const e of [-1,1])console.log('EDGE'+JSON.stringify([s,e,ln(9,t=>pj(s*PW*(1-t),e*PH/2))]));for(const s of [-1,1])console.log('SIDE'+JSON.stringify([s,ln(5,t=>pj(s*PW,(t-.5)*PH))]));console.log('SPINE'+JSON.stringify(ln(5,t=>pj(0,(t-.5)*PH))))}
 const rn=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});rn.setSize(W,H,false);rn.shadowMap.enabled=true;rn.shadowMap.type=T.BasicShadowMap;rn.toneMapping=T.NoToneMapping;rn.outputColorSpace=T.LinearSRGBColorSpace;
 const ex=await new EXRLoader().loadAsync(apt);ex.mapping=T.EquirectangularReflectionMapping;const pm=new T.PMREMGenerator(rn);scene.environment=pm.fromEquirectangular(ex).texture;scene.environmentRotation.y=opt.envRot||0;
 T.ShaderChunk.lights_fragment_maps=T.ShaderChunk.lights_fragment_maps.replace('iblIrradiance += getIBLIrradiance( geometryNormal );','');
 const mk=(sz,s,far)=>{const l=new T.DirectionalLight('#fff',1);l.castShadow=true;l.shadow.mapSize.set(sz,sz);Object.assign(l.shadow.camera,{left:-s,right:s,top:s,bottom:-s,near:1,far});l.shadow.normalBias=.012;l.shadow.bias=-.00012;l.shadow.radius=0;scene.add(l,l.target);return l};
 const sun=mk(4096,34,330),dome=mk(2048,46,200);const gobo=new T.Group();scene.add(gobo);const Ld=new T.Vector3(...opt.sun).normalize();opt.gobo(gobo,Ld,{T,rad,rnd});gobo.traverse(o=>{if(o.isMesh){o.castShadow=true;o.material=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false,depthWrite:false})}});
 const fl=()=>new T.WebGLRenderTarget(W,H,{type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false}),one=new T.WebGLRenderTarget(W,H,{type:T.HalfFloatType});
 const qs=new T.Scene(),qc=new T.OrthographicCamera(-1,1,1,-1,0,1),qm=new T.ShaderMaterial({uniforms:{a:{value:null},b:{value:null},k:{value:1}},vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 v;uniform sampler2D a,b;uniform float k;void main(){vec3 n=min(texture2D(b,v).rgb,vec3(12.));gl_FragColor=vec4(mix(texture2D(a,v).rgb,n,k),1.);}',depthTest:false,depthWrite:false});qs.add(new T.Mesh(new T.PlaneGeometry(2,2),qm));
 const ax=new T.Vector3().crossVectors(Ld,new T.Vector3(0,1,.01)).normalize(),ay=new T.Vector3().crossVectors(ax,Ld).normalize();
 const hal=(i,b)=>{let f=1,r=0;while(i){f/=b;r+=f*(i%b);i=Math.floor(i/b)}return r};
 const run=async(kind,n)=>{let A0=fl(),B0=fl();const t=performance.now();for(let i=0;i<n;i++){const q=i+1;cam.setViewOffset(W,H,hal(q,2)-.5,hal(q,3)-.5,W,H);
   const lr=Math.sqrt(hal(q,5))*(opt.lens??.55),la=hal(q,7)*6.283;cam.position.copy(cp);cam.lookAt(ct);const rx=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,0),uy=new T.Vector3().setFromMatrixColumn(cam.matrixWorld,1);cam.updateMatrixWorld();rx.setFromMatrixColumn(cam.matrixWorld,0);uy.setFromMatrixColumn(cam.matrixWorld,1);cam.position.addScaledVector(rx,lr*Math.cos(la)).addScaledVector(uy,lr*Math.sin(la));cam.lookAt(ct);cam.updateMatrixWorld();
   if(kind==='sun'){sun.visible=true;dome.visible=false;gobo.visible=true;scene.environmentIntensity=0;const r=Math.sqrt(hal(q,11))*Math.tan(rad(opt.soft??1.5)),a=hal(q,13)*6.283;sun.position.copy(Ld).addScaledVector(ax,r*Math.cos(a)).addScaledVector(ay,r*Math.sin(a)).normalize().multiplyScalar(170);sun.color.set(opt.sunCol);sun.intensity=opt.sunI;}
   else{sun.visible=false;dome.visible=true;gobo.visible=false;scene.environmentIntensity=opt.envI??.55;const u=hal(q,11),v=hal(q,13)*6.283,c=Math.sqrt(1-u*.985),s=Math.sqrt(1-c*c),d=new T.Vector3(s*Math.cos(v),c,s*Math.sin(v));dome.position.copy(d).multiplyScalar(100);const f=Math.pow(clamp(d.dot(new T.Vector3(Ld.x,.25,Ld.z).normalize())*.5+.5,0,1),2.2);dome.color.copy(new T.Color(opt.dome[0]).lerp(new T.Color(opt.dome[1]),f));dome.intensity=opt.domeI*(.35+1.5*f)/Math.max(c,.18)*c;}
   if(kind!=='sun'){/* cosine is sampled: divide it back out of the lambert term */dome.intensity=opt.domeI*(.35+1.5*Math.pow(clamp(dome.position.clone().normalize().dot(new T.Vector3(Ld.x,.25,Ld.z).normalize())*.5+.5,0,1),2.2))/Math.max(dome.position.y/100,.2);}
   if(opt.crop){one.scissorTest=true;one.scissor.set(...opt.crop)}rn.setRenderTarget(one);rn.setClearColor('#000',1);rn.clear();rn.render(scene,cam);qm.uniforms.a.value=A0.texture;qm.uniforms.b.value=one.texture;qm.uniforms.k.value=1/q;rn.setRenderTarget(B0);rn.render(qs,qc);[A0,B0]=[B0,A0];if(i%8===0){const px=new Float32Array(4);rn.readRenderTargetPixels(A0,0,0,1,1,px);await new Promise(r=>setTimeout(r))}}
  const o=new Float32Array(W*H*4);rn.readRenderTargetPixels(A0,0,0,W,H,o);console.log(kind,n,((performance.now()-t)/1000).toFixed(1)+'s');return o};
 const out={};for(const k of ['sun','dome']){const d=await run(k,opt.n[k]);const f=new Float32Array(W*H*3);for(let i=0;i<W*H;i++){f[i*3]=d[i*4];f[i*3+1]=d[i*4+1];f[i*3+2]=d[i*4+2]}out[k]=f;const u=new Uint8Array(f.buffer);let s='';const CH=0x8000;const parts=[];for(let i=0;i<u.length;i+=CH*3)parts.push(btoa(String.fromCharCode.apply(null,u.subarray(i,i+CH*3))));out[k]=parts}
 return out;
};
