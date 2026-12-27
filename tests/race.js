// draws the photo pages again and again and looks for pictures that came out empty
const {_electron}=require('playwright-core');const path=require('path'),fs=require('fs');const home='/tmp/hbrace';fs.rmSync(home,{recursive:true,force:true});fs.mkdirSync(home);
const D=f=>path.join(__dirname,'samples',f),N=+process.argv[2]||24;
(async()=>{const a=await _electron.launch({executablePath:require('electron'),args:['--no-sandbox',path.join(__dirname,'../app')],env:{...process.env,HOVERBOARD_HOME:home}});const p=await a.firstWindow();await p.waitForFunction(()=>typeof board!=='undefined'&&board);await p.waitForTimeout(500);
const idle=()=>p.waitForFunction(()=>{const d=Photo.debug();return d.pages&&d.ui.busy.hidden&&!d.ui.pic.hidden},null,{timeout:30000});
await p.evaluate(()=>setPaper('journal'));await p.waitForTimeout(500);
await p.evaluate(async f=>{const q=pageAt(0),k=paper.k;for(const[i,x,y,w,h]of[[0,110,560,480,270],[1,680,560,480,270],[2,140,960,270,360]])items.push({id:'i'+i,type:'image',src:(await hb.media.copy(board,f[i])).src,x:q.x+x*k,y:q.y+y*k,w:w*k,h:h*k});commit();goMonth(0)},[D('Ridge still.png'),D('Warm corridor.png'),D('poster.jpg')]);await p.waitForTimeout(700);
const T0=Date.now();let bad=0,first=null;for(let i=0;i<N;i++){
 const cold=i%4!==3;if(cold)await a.evaluate(({BrowserWindow})=>{for(const w of BrowserWindow.getAllWindows())if(!w.isVisible())w.destroy()});
 await p.click('#photoBtn');await idle();
 // the corridor and the others have bright spots; an empty print is one flat dark area
 const r=await p.evaluate(()=>{const c=Photo.debug().pages,g=c.getContext('2d'),W=c.width,H=c.height,d=g.getImageData(0,0,W/2,H).data,w=W>>1;let flat=0,n=0;for(let y=8;y<H-8;y+=8)for(let x=8;x<w-8;x+=8){const o=(y*w+x)*4,v=d[o]+d[o+1]+d[o+2];if(v<150){n++;const q=(y*w+x+6)*4,z=((y+6)*w+x)*4;if(d[o]===d[q]&&d[o]===d[z]&&d[o+2]===d[q+2])flat++}}return{n,flat}});
 const imgs=await a.evaluate(async({BrowserWindow})=>{const w=BrowserWindow.getAllWindows().find(w=>!w.isVisible());return w?w.webContents.executeJavaScript("[...document.images].map(i=>[i.src.split('/').pop().slice(0,12),i.complete,i.naturalWidth,i.className].join(' ')).join(' | ')"):'gone'});
 first=first||r.n;if(r.n!==first)bad++;if(i<2||r.n!==first)console.log(i,cold?'cold':'warm',JSON.stringify(r),i<2?imgs:'');if(process.argv[3])await p.evaluate(()=>Photo.debug().pages.toDataURL('image/jpeg',.6)).then(u=>fs.writeFileSync('/tmp/race'+i+'.jpg',Buffer.from(u.split(',')[1],'base64')));
 await p.keyboard.press('Escape');await p.waitForTimeout(150);if(await p.evaluate(()=>!document.querySelector('#photo').hidden))await p.click('#photoBtn');await p.waitForTimeout(100)}
console.log('ms per draw',Math.round((Date.now()-T0)/N),'different',bad,'of',N);await a.close()})().catch(e=>{console.log('CRASH',e.message.slice(0,400));process.exit(1)});
