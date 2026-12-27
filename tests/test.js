const {_electron}=require('playwright-core');const fs=require('fs'),path=require('path');require('./server.js');
const home='/tmp/hb';fs.rmSync(home,{recursive:true,force:true});
const T=f=>path.join(__dirname,f);const ok=(n,v,x='')=>console.log(v?'ok  ':'FAIL',n,x);
(async()=>{
 const launch=()=>_electron.launch({executablePath:require('electron'),args:['--no-sandbox',path.join(__dirname,'../app')],env:{...process.env,HOVERBOARD_HOME:home}});
 let a=await launch(),p=await a.firstWindow();const errs=[];const hook=p=>{p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()=='error'&&errs.push(m.text()))};hook(p);
 await p.waitForFunction(()=>typeof board!=='undefined'&&board,null,{timeout:8000});await p.waitForTimeout(400);
 await p.screenshot({path:T('s0.png')});
 const vids=[1,2,3].map(i=>T(`shot ${i} #é.mp4`));
 await p.evaluate(f=>addPaths(f,{x:0,y:0}),[...vids,T('a.mov'),T('a.mkv'),T('pic.jpg'),T('prores.mov'),'/x/readme.txt']);
 await p.keyboard.press('f');await p.waitForTimeout(900);
 ok('all copied',await p.evaluate(()=>items.every(i=>i.src.startsWith('assets/'))));
 const st=()=>p.evaluate(()=>items.filter(i=>i.type=='video').map(i=>{const v=nodes.get(i.id).video;return [baseName(i.src),v.readyState,v.paused,+v.currentTime.toFixed(2),v.videoWidth]}));
 console.log(JSON.stringify(await st()));
 const c=async i=>p.evaluate(i=>{const r=nodes.get(items[i].id).root.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.left,r.top,r.width,r.height]},i);
 let q=await c(0);await p.mouse.move(q[0],q[1]);await p.waitForTimeout(900);let s=await st();ok('hover plays',!s[0][2]&&s[0][3]>.3,JSON.stringify(s[0]));ok('others paused',s.slice(1).every(x=>x[2]));
 await p.screenshot({path:T('s1.png')});
 // scrub
 await p.mouse.move(q[2]+q[4]*.75,q[3]+q[5]-4);await p.mouse.down();await p.waitForTimeout(300);s=await st();ok('scrub',Math.abs(s[0][3]-3)<.15,s[0][3]);await p.mouse.up();
 await p.mouse.move(5,500);await p.waitForTimeout(300);s=await st();ok('leave pauses',s[0][2]);
 // move + undo
 let before=await p.evaluate(()=>items[1].x);q=await c(1);await p.mouse.move(q[0],q[1]);await p.mouse.down();await p.mouse.move(q[0]+60,q[1]+90,{steps:5});await p.mouse.up();
 // selection was multi -> moves everything; 
 ok('drag moves',await p.evaluate(b=>items[1].x!==b,before));await p.keyboard.press('Control+z');ok('undo',await p.evaluate(b=>items[1].x===b,before));await p.keyboard.press('Control+y');await p.keyboard.press('Control+z');
 // click selects single, resize
 q=await c(1);await p.mouse.click(q[0],q[1]);ok('single select',await p.evaluate(()=>sel.size)===1);
 q=await c(1);await p.mouse.move(q[2]+q[4],q[3]+q[5]);await p.mouse.down();await p.mouse.move(q[2]+q[4]+80,q[3]+q[5]+60,{steps:4});await p.mouse.up();
 ok('resize keeps ratio',await p.evaluate(()=>Math.abs(items[1].w/items[1].h-640/320)<.01&&items[1].w>430),await p.evaluate(()=>items[1].w));
 await p.click('#tools >> text=Letterbox');await p.click('#tools >> text=Letterbox 1.85');
 ok('bars',await p.evaluate(()=>items[1].bars)===2.39);
 // keep playing
 await p.click('#tools >> text=Keep playing');await p.waitForTimeout(300);await p.mouse.move(5,600);await p.waitForTimeout(300);ok('keep playing',!(await st())[1][2]);
 // links
 await p.evaluate(()=>addLink('http://127.0.0.1:8123/film/x/',{x:1350,y:0}));await p.evaluate(()=>addLink('http://127.0.0.1:8123/plain',{x:1350,y:480}));
 console.log(JSON.stringify(await p.evaluate(()=>items.filter(i=>i.type=='link').map(({title,film,year,director,rating,clip,image,poster,busy})=>({title,film,year,director,rating,clip,image,poster,busy})))));
 // note
 await p.keyboard.press('Escape');
 for(const [i,t] of [[0,'Act 2 interiors'],[1,'Warm practicals,\nno overheads']]){await p.evaluate(i=>newNote({x:i*420,y:-110}),i);await p.keyboard.type(t);await p.keyboard.press('Escape');}
 await p.evaluate(()=>{items.at(-1).tone='red';items.at(-1).size=26;items.at(-2).size=56;commit()});
 await p.keyboard.press('Escape');await p.keyboard.press('f');await p.waitForTimeout(500);
await p.evaluate(()=>{Keep.alive=async()=>true}); q=await c(await p.evaluate(()=>items.findIndex(i=>i.film)));await p.mouse.move(q[0],q[3]+30);await p.waitForTimeout(1100);
 ok('trailer iframe',await p.evaluate(()=>document.querySelector('iframe')?.src||''),await p.evaluate(()=>document.querySelector('iframe')?.src));
 await p.mouse.move(5,600);await p.waitForTimeout(200);ok('trailer stops',!await p.evaluate(()=>document.querySelector('iframe')));
 await p.evaluate(()=>select([items.find(i=>i.type=='note').id]));await p.waitForTimeout(800);
 await p.screenshot({path:T('s2.png')});
 // live
 await p.evaluate(()=>{select([items.find(i=>i.host&&!i.film).id])});await p.click('#tools >> text=Live page');await p.waitForTimeout(1500);
 await p.keyboard.press('f');await p.waitForTimeout(600);
 const wv=await p.evaluate(async()=>{const w=document.querySelector('.live webview');return w.executeJavaScript('document.title+"|"+typeof require+"|"+typeof hb')});ok('live page',wv.startsWith('Lighting'),wv);
 // panel
 await p.click('#webBtn');await p.fill('#go','http://127.0.0.1:8123/film/y/');await p.keyboard.press('Enter');await p.waitForTimeout(1500);
 const n=await p.evaluate(()=>items.length);await p.click('#addPage');await p.waitForTimeout(1200);ok('add from panel',await p.evaluate(()=>items.length)===n+1,await p.evaluate(()=>items.at(-1).title));
 await a.evaluate(async({BrowserWindow})=>{const i=await BrowserWindow.getAllWindows()[0].webContents.capturePage();require=undefined;return process.getBuiltinModule('fs').writeFileSync('/tmp/hoverboard-s3.png',i.toPNG())});
 await p.click('#closePanel');
 // tidy, copy paste across boards
 await p.keyboard.press('Escape');await p.evaluate(()=>view.focus());await p.keyboard.press('Control+a');await p.keyboard.press('Control+Shift+T');await p.keyboard.press('f');await p.waitForTimeout(700);await p.screenshot({path:T('s4.png')});
 const overlap=await p.evaluate(()=>{const b=items.map(box);let c=0;b.forEach((q,i)=>b.slice(i+1).forEach(r=>{if(q.x<r.x+r.w-1&&r.x<q.x+q.w-1&&q.y<r.y+r.h-1&&r.y<q.y+q.h-1)c++}));return c});ok('tidy no overlap',overlap===0,overlap);
 const cnt=await p.evaluate(()=>items.length);
 await p.evaluate(()=>{const d=new DataTransfer();window.dispatchEvent(new ClipboardEvent('copy',{clipboardData:d,bubbles:true}))});
 ok('clip',await p.evaluate(()=>clip.length)===cnt);
 // rename, new board
 await p.click('#boardBtn');await p.screenshot({path:T('s5.png')});await p.click('#menu >> text=Rename board');await p.fill('#menu input','Interiors é');await p.keyboard.press('Enter');await p.waitForTimeout(800);
 ok('rename',await p.evaluate(()=>board==='Interiors é'&&items.length)===cnt,JSON.stringify(fs.readdirSync(home)));
 await p.evaluate(()=>{clip=picked()});
 await p.evaluate(async()=>{select(items.map(i=>i.id));window.dispatchEvent(new ClipboardEvent('copy',{clipboardData:new DataTransfer()}));await openBoard(await hb.boards.create('Two'));await pasteItems()});
 await p.waitForTimeout(700);ok('paste to other board',await p.evaluate(()=>items.length)===cnt,fs.readdirSync(home+'/Two/assets').length+' assets');
 await p.evaluate(()=>openBoard('Interiors é'));await p.waitForTimeout(500);
 // delete file handling + restart
 await a.close();a=await launch();p=await a.firstWindow();hook(p);await p.waitForFunction(()=>typeof board!=='undefined'&&board,null,{timeout:8000});await p.waitForTimeout(800);
 ok('restart restores',await p.evaluate(()=>board+items.length)==='Interiors é'+cnt);
 fs.unlinkSync(home+'/Interiors é/'+await p.evaluate(()=>items.find(i=>i.type=='video').src));await p.evaluate(()=>openBoard(board));await p.waitForTimeout(800);
 console.log(await p.evaluate(()=>[...document.querySelectorAll('.fault')].map(f=>f.textContent)));
 console.log('errors',[...new Set(errs)]);
 await a.close();process.exit(0)})().catch(e=>{console.log(e);process.exit(1)});
