const {_electron}=require('playwright-core');const path=require('path'),fs=require('fs');const home='/tmp/hb5';fs.rmSync(home,{recursive:true,force:true});
const T=f=>path.join(__dirname,f);const ok=(n,v,x='')=>console.log(v?'ok  ':'FAIL',n,typeof x=='string'?x:JSON.stringify(x));
(async()=>{const errs=[];const a=await _electron.launch({executablePath:require('electron'),args:['--no-sandbox',path.join(__dirname,'../app')],env:{...process.env,HOVERBOARD_HOME:home}});const p=await a.firstWindow();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()=='error'&&errs.push(m.text()));await p.waitForFunction(()=>typeof board!=='undefined'&&board,null,{timeout:8000});const W=ms=>p.waitForTimeout(ms);
await a.evaluate(({session,shell},dir)=>{globalThis.log=[];const fs=process.getBuiltinModule('fs');shell.openExternal=async u=>{log.push('OPEN '+u)};
 const img=n=>new Response(fs.readFileSync(dir+n),{headers:{'content-type':'image/jpeg'}}),J=o=>new Response(JSON.stringify(o),{headers:{'content-type':'application/json'}}),H=(h,x={})=>new Response(h,{headers:{'content-type':'text/html',...x}});
 session.fromPartition('persist:web').protocol.handle('https',async q=>{const u=new URL(q.url);log.push(u.host+u.pathname+u.search);
  if(u.pathname.endsWith('.jpg'))return img(u.pathname);
  if(u.pathname=='/signin')return H('signed in',{'set-cookie':'acct=1; Path=/; Secure; SameSite=None; Max-Age=9999'});
  if(u.host=='api.deezer.com')return J(u.pathname.startsWith('/track')?{title:'Sample Song',artist:{name:'Sample Artist'},album:{title:'A',cover_xl:'https://cdn.example/rain.jpg'}}:{title:'Night drive',creator:{name:'me'},picture_xl:'https://cdn.example/warm.jpg'});
  if(u.pathname=='/oembed'&&u.host=='open.spotify.com')return J({title:'Sample Track',thumbnail_url:'https://cdn.example/film.jpg'});
  if(u.pathname=='/oembed')return J({title:'Sample video',thumbnail_url:'https://cdn.example/warm.jpg'});
  if(u.pathname=='/embed/iframe-api/v1')return new Response(`window.onSpotifyIframeApiReady({createController(e,o,cb){document.title='made '+o.uri;const l={};cb({addListener(k,f){l[k]=f;setTimeout(f,50)},play(){window.P=1;document.body.style.background='#1a5'}})}})`,{headers:{'content-type':'text/javascript'}});
  if(u.host=='link.deezer.com')return H('<meta property="og:title" content="x"><title>x</title>');
  if(u.host=='open.spotify.com'&&u.pathname.startsWith('/track'))return H('<meta property="og:title" content="Sample Track"><meta property="og:description" content="Sample Band · Album · Song · 2011"><meta property="og:image" content="https://i.scdn.co/film.jpg">');
  if(u.host=='www.youtube.com'&&u.pathname.startsWith('/embed'))return H('<body style="background:#246;color:#fff">player<script>document.title=document.cookie</script>');
  return H('<title>'+u.host+'</title><h1>'+u.host+'</h1>')})},path.join(__dirname,'samples'));
const L=()=>a.evaluate(()=>log.splice(0));
const I=id=>p.evaluate(([id])=>[musicId(id),videoId(id)],[id]);
for(const u of ['https://open.spotify.com/intl-fr/track/2vWE6Btt6Kwc8yRkr6g4Qg?si=x','https://www.deezer.com/fr/track/3135556','https://www.deezer.com/en/playlist/1479458365','https://youtu.be/geFtxCSz8xI?si=1','https://www.youtube.com/watch?v=geFtxCSz8xI&t=3','https://www.youtube.com/playlist?list=PLabcdefghijkl','https://music.youtube.com/watch?v=geFtxCSz8xI','https://www.deezer.com/fr/'])console.log(u,JSON.stringify(await I(u)));
const add=(u,x,y=0)=>p.evaluate(([u,x,y])=>addLink(u,{x,y}),[u,x,y]);
await add('https://open.spotify.com/intl-fr/track/2vWE6Btt6Kwc8yRkr6g4Qg?si=x',0);await add('https://www.deezer.com/fr/track/3135556',360);await add('https://www.deezer.com/en/playlist/1479458365',720);await add('https://www.youtube.com/watch?v=geFtxCSz8xI',1080);
console.log(JSON.stringify(await p.evaluate(()=>items.map(({title,by,music,clip,image,sound})=>({title,by,music,clip,image,sound})))));
await p.evaluate(()=>{frame(items);select([])});await W(600);await L();
const hov=async i=>{const q=await p.evaluate(i=>{const r=nodes.get(items[i].id).root.getBoundingClientRect();return[r.left+r.width/2,r.top+30]},i);await p.mouse.move(...q);await W(1500)};
await hov(0);ok('spotify plays on hover',await p.evaluate(async()=>await document.querySelector('.cover webview')?.executeJavaScript('window.P')===1&&document.querySelector('.cover webview').classList.contains('on')),await L());await p.screenshot({path:T('d1.png')});
await hov(1);ok('only one player',await p.evaluate(()=>document.querySelectorAll('.cover webview').length)===1);console.log(await L());
await hov(3);console.log(await L());
await p.mouse.move(5,700);await W(300);ok('players gone',await p.evaluate(()=>!document.querySelector('.item webview,.item iframe')));
// shared sign-in
await p.evaluate(()=>openPanel('https://www.youtube.com/signin'));await W(1200);

await p.click('#sites >> text=Deezer');await W(900);await p.fill('#go','rain song');await p.keyboard.press('Enter');await W(900);console.log(await L(),await p.getAttribute('#go','placeholder'));
await p.screenshot({path:T('d2.png')});
// YouTube SPA page: add uses the address not stale html
await p.evaluate(()=>openPanel('https://www.youtube.com/watch?v=abcdefghijk'));await W(900);await p.click('#addPage');await W(900);ok('add video from panel',await p.evaluate(()=>items.at(-1).clip)==='yt:abcdefghijk',await p.evaluate(()=>items.at(-1).title));
// open in app
await L();await p.evaluate(()=>{closePanel();apps={spotify:true,deezer:true};select([items[0].id])});await p.click('#tools >> text=Open in Spotify');await p.evaluate(()=>select([items[1].id]));await p.click('#tools >> text=Open in Deezer');await p.click('#tools >> text=Open in browser');await W(200);console.log(await L());
await p.click('#tools >> text=Make picture');await p.waitForFunction(()=>items[1].type=='image');ok('song card to picture',true);await p.evaluate(()=>{frame(items);select([])});await W(700);await p.screenshot({path:T('d3.png')});
// popups
await p.evaluate(()=>openPanel('https://www.deezer.com/'));await W(900);await p.evaluate(()=>site.executeJavaScript('window.x=window.open("https://accounts.google.com/a","l","width=400,height=500");1',true));await W(900);
console.log('windows',await a.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows().map(w=>w.webContents.getURL().slice(0,40)+' pre:'+(!!w.webContents.getLastWebPreferences().preload))));
console.log('errors',[...new Set(errs)]);await a.close();process.exit()})().catch(e=>{console.log(e);process.exit(1)});
