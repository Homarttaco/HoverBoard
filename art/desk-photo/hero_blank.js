import './scene_blank.js';
import * as TT from 'three';
window.hero=(q,lamp)=>{
 const small=q==='low';
 const base={w:small?540:1296,h:small?675:1620,n:small?{sun:24,dome:48}:{sun:112,dome:176},st:window.STL,turn:7,grain:97,cover:'#28323c',
 cam:[2.4,63,39],look:[.3,0.6,-.6],fov:35,lens:.17,sun:[-.74,.60,-.50],soft:1.15,sunCol:'#ffd9ae',sunI:4.3,dome:['#d9b795','#cfe0f5'],domeI:1.0,envI:.5,envRot:1.2,
 gobo:(g,L,{T,rad,rnd})=>{ // a paned window and a branch, out of shot, between the sun and the desk
  const w=new T.Group();w.position.copy(L).multiplyScalar(95).add(new T.Vector3(-1,0,2));w.lookAt(w.position.clone().sub(L));w.rotateZ(rad(7));g.add(w);const b=(x,y,a,h)=>{const m=new T.Mesh(new T.PlaneGeometry(a,h));m.position.set(x,y,0);w.add(m)};
  for(const x of [-13.5,13.5])b(x,0,2.3,130);for(const y of [-19,17])b(0,y,150,2.3);b(-75,0,62,160);b(80,0,66,160);b(0,78,220,70);b(0,-82,220,70);
  const leaf=(p,s,r,t)=>{const h=new T.Shape();h.moveTo(0,0);h.bezierCurveTo(1.6,1.2,1.9,4,0,7);h.bezierCurveTo(-1.9,4,-1.6,1.2,0,0);const m=new T.Mesh(new T.ShapeGeometry(h,10));m.position.copy(p);m.scale.setScalar(s);m.rotation.set(t,rnd()*.9-.45,r);br.add(m)};
  const br=new T.Group();br.position.copy(L).multiplyScalar(46).add(new T.Vector3(17,0,-15));br.lookAt(br.position.clone().sub(L));g.add(br);
  for(let k=0;k<3;k++){const bx=-3+k*7,rot=rad(118+k*17);for(let i=0;i<9;i++){const d=i*2.5,x=bx+Math.cos(rot)*d,y=Math.sin(rot)*d-8;leaf(new T.Vector3(x,y,i*.3),.62+.25*rnd(),rot-Math.PI/2+(i%2?1:-1)*rad(48+rnd()*22),rnd()*.8-.4)}const st=new T.Mesh(new T.PlaneGeometry(.28,24));st.position.set(bx+Math.cos(rot)*11,Math.sin(rot)*11-8,0);st.rotation.z=rot-Math.PI/2;br.add(st)}},
 layout:({sheet:sh0,stick:st0,A,T,add,M,book,scene,S,cv,tex,ph,under,lin,rad})=>{const sheet=()=>{},stick=(n,x,z,...r)=>{if(z>12)st0(n,x-13.5,z+1.6,...r)};
  // November
  sheet(A.low(),{x:-11.15,z:-1.05,w:6.4,h:9.5,r:3.2,curl:.10,lift:[-1,1,.42],rough:.36});
  sheet(A.ridge(),{x:-4.9,z:-1.9,w:7.3,h:5.26,r:-4.5,curl:.13,lift:[1,-1,.30],rough:.34});
  stick('tape-gold.png',-4.75,-4.55,4.0,-2,{rough:.3,metal:.55});
  stick('tape-stripes.png',-11.3,-5.75,3.9,8);
  stick('favorite.png',-8.0,2.55,2.7,8,{bridge:true,n:30});
  stick('stamp-mountain.png',-3.1,3.05,2.35,-7);
  // December
  sheet(A.tide(),{x:5.35,z:-1.05,w:7.0,h:10.31,r:-2.2,curl:.11,lift:[1,1,.50],rough:.34});
  sheet(A.song(),{x:12.45,z:-1.35,w:4.75,h:6.0,r:4.5,curl:.09,lift:[1,-1,.34],rough:.38});
  sheet(A.hall(),{x:12.2,z:6.0,w:4.9,h:5.86,r:-6,curl:.12,lift:[-1,1,.35],rough:.36});
  stick('tape-kraft.png',12.6,-4.2,3.4,-5);
  stick('vinyl.png',14.5,1.35,2.7,0,{curl:.05});
  stick('sparkles-gold.png',8.75,-5.9,1.9,6);
  stick('stamp-moon.png',7.9,6.1,2.0,7);
  // loose on the desk
  sheet(A.ridge3(),{x:-15.0,z:15.9,w:5.2,h:6.22,r:16,curl:.14,lift:[1,1,.4],rough:.35});
  sheet(A.rain(),{x:-6.2,z:16.4,w:7.7,h:5.54,r:-9,curl:.13,lift:[1,-1,.45],rough:.35});
  stick('ticket-cream.png',5.3,14.3,5.3,-10,{curl:.06,rough:.7});
  // no ribbon: it would lie over the pages
  if(0){const pts=[];for(let i=0;i<=60;i++){const t=i/60,z=6+9.6*t,x=.18+1.0*Math.sin(t*2.4)*t;pts.push([x,z])}const v=[],ix=[];pts.forEach(([x,z],i)=>{const y=z<10.55?Math.max(ph(.3,z),ph(-.3,z))+.05:Math.max(.05,(ph(.3,10.5)+.05)*(1-Math.pow((z-10.55)/2.6,.8)))+.03;v.push(x-.3,y,z,x+.3,y,z);if(i){const q=i*2;ix.push(q-2,q,q-1,q-1,q,q+1)}});const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();add(g,new T.MeshStandardMaterial({color:'#b5532f',roughness:.55,side:T.DoubleSide}))}
  // coffee
  const cup=new T.Group();cup.position.set(14.6,0,-18.6);scene.add(cup);const lathe=(p,m,o=cup)=>add(new T.LatheGeometry(p.map(a=>new T.Vector2(...a)),96),m,o);const cer=M({color:'#e9e4da',roughness:.28,side:T.DoubleSide});
  lathe([[0,.25],[3.2,.25],[3.6,.32],[6.6,.95],[7.1,1.12],[7.15,1.2],[7.0,1.22],[6.5,1.08],[3.7,.5],[3.3,.44],[0,.44]],cer);
  lathe([[0,.46],[2.1,.46],[2.25,.62],[3.3,1.9],[3.95,3.6],[4.15,5.5],[4.2,5.95],[4.1,6.04],[3.98,5.95],[3.9,5.4],[3.7,3.7],[3.0,2.1],[2.0,.95],[0,.8]],cer);
  {const [c,g]=cv(1024,1024),q=g.createRadialGradient(512,512,40,512,512,512);q.addColorStop(0,'#5a3013');q.addColorStop(.72,'#4a240d');q.addColorStop(.93,'#7a4a22');q.addColorStop(1,'#3b1d0a');g.fillStyle=q;g.fillRect(0,0,1024,1024);g.lineCap='round';g.globalAlpha=.9;
   const he=(k,col)=>{g.fillStyle=col;g.beginPath();g.moveTo(512,512+250*k);g.bezierCurveTo(512-90*k,512+150*k,512-330*k,512+40*k,512-290*k,512-130*k);g.bezierCurveTo(512-250*k,512-280*k,512-70*k,512-270*k,512,512-120*k);g.bezierCurveTo(512+70*k,512-270*k,512+250*k,512-280*k,512+290*k,512-130*k);g.bezierCurveTo(512+330*k,512+40*k,512+90*k,512+150*k,512,512+250*k);g.fill()};
   g.filter='blur(5px)';he(1.18,'#c79a63');he(1.06,'#f0dcb8');he(.62,'#d9b27c');he(.5,'#f4e4c6');g.filter='none';g.globalAlpha=1;
   const d=add(new T.CircleGeometry(3.93,72),M({map:tex(c),roughness:.12}),cup);d.rotation.x=-Math.PI/2;d.rotation.z=.5;d.position.y=5.35}
  const hp=new T.CatmullRomCurve3([[3.7,4.9,0],[5.2,5.2,0],[6.1,4.2,0],[5.5,2.9,0],[3.4,2.4,0]].map(a=>new T.Vector3(...a)));const hd=add(new T.TubeGeometry(hp,40,.36,12),cer,cup);hd.rotation.y=-.6;
  // pen
  const pen=new T.Group();pen.position.set(12.6,.62,17.6);pen.rotation.set(0,rad(24),0);scene.add(pen);const pl=(p,m)=>{const o=add(new T.LatheGeometry(p.map(a=>new T.Vector2(...a)),48),m,pen);o.rotation.z=Math.PI/2;return o};const bl=M({color:'#15171b',roughness:.16}),au=M({color:'#d6a748',roughness:.24,metalness:1});
  pl([[0,-7],[.3,-6.95],[.5,-6.6],[.58,-5],[.6,-.4]],bl);pl([[.62,-.4],[.64,-.38],[.64,-.12],[.62,-.1]],au);pl([[.62,-.1],[.64,.4],[.62,4.6],[.5,6.3],[.34,6.7],[0,6.75]],bl);pl([[.645,4.7],[.66,4.72],[.65,4.95],[.63,4.97]],au);{const c=add(new T.CapsuleGeometry(.1,4.2,4,12),au,pen);c.rotation.z=Math.PI/2;c.position.set(-2.6,.73,0)}
  // washi rolls
  const roll=(n,x,z,h,R,ry,tip)=>{const i=S[n],[c,g]=cv(1400,i.height);for(let q=0;q<1400;q+=i.width-40)g.drawImage(i,20,0,i.width-40,i.height,q,0,i.width-40,i.height);const t=tex(c,{rep:1});t.repeat.set(1,1);const o=new T.Group();o.position.set(x,h/2+.02,z);o.rotation.y=ry;scene.add(o);const out=add(new T.CylinderGeometry(R,R,h,96,1,true),M({map:t,roughness:.6}),o);const sh=new T.Shape();sh.absarc(0,0,R,0,Math.PI*2,false);const ho=new T.Path();ho.absarc(0,0,1.55,0,Math.PI*2,true);sh.holes.push(ho);const [rc,rg]=cv(512,512);rg.fillStyle='#efe6d3';rg.fillRect(0,0,512,512);for(let q=60;q<256;q+=2.4){rg.strokeStyle=`rgba(120,95,60,${.05+.2*Math.random()})`;rg.beginPath();rg.arc(256,256,q,0,7);rg.stroke()}const cp=new T.ShapeGeometry(sh,72),uv=cp.attributes.uv;for(let k=0;k<uv.count;k++)uv.setXY(k,uv.getX(k)/(2*R)+.5,uv.getY(k)/(2*R)+.5);const cap=add(cp,M({map:tex(rc),roughness:.8}),o);cap.rotation.x=-Math.PI/2;cap.position.y=h/2;const inn=add(new T.CylinderGeometry(1.55,1.55,h,72,1,true),M({color:'#c9a878',roughness:.9,side:T.BackSide}),o);const in2=add(new T.CylinderGeometry(1.38,1.38,h,72,1,true),M({color:'#b8966a',roughness:.9,side:T.DoubleSide}),o);const rg2=add(new T.RingGeometry(1.38,1.56,72),M({color:'#c9a878',roughness:.9}),o);rg2.rotation.x=-Math.PI/2;rg2.position.y=h/2+.004};
  roll('tape-stars.png',-15.6,-16.6,1.5,2.75,.4);roll('tape-stripes.png',-10.4,-18.4,1.5,2.45,1.9);
 }};
 if(lamp){Object.assign(base,{night:true,cover:'#1b1512',wood:'#8f7f78',cam:[-3,70,33],look:[-.2,.6,-.3],fov:32.5,sun:[.66,.70,-.42],soft:2.6,sunCol:'#ffc98e',dome:['#3a2a22','#4a5e8c'],domeI:.8,envI:.32,gobo:(g,L,{T})=>{const sh=new T.Shape();sh.absarc(0,0,90,0,Math.PI*2,false);const h=new T.Path();h.absellipse(-2,1,25,24,0,Math.PI*2,true);sh.holes.push(h);const m=new T.Mesh(new T.ShapeGeometry(sh,64));m.position.copy(L).multiplyScalar(120);m.lookAt(new T.Vector3());g.add(m)}});if(!small){base.w=1080;base.h=1350;base.n={sun:96,dome:128}}}
 if(window.CROP)base.crop=window.CROP;return go(base)};
window.lamp=(q)=>hero(q,1);
window.patch=(q)=>{window.CROP=[250,480,160,200];return hero(q,1)};
