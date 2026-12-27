const {_electron}=require('playwright-core');const http=require('http'),path=require('path'),fs=require('fs');const home='/tmp/hb4';fs.rmSync(home,{recursive:true,force:true});
const D=f=>path.join(__dirname,'samples',f),T=f=>path.join(__dirname,f);const ok=(n,v,x='')=>console.log(v?'ok  ':'FAIL',n,x);const hits=[];
http.createServer((q,r)=>{const u=q.url;if(u.endsWith('.jpg')){r.setHeader('content-type','image/jpeg');return r.end(fs.readFileSync(D(u.slice(1))))}
 r.setHeader('content-type','text/html');if(u=='/pass'){r.setHeader('set-cookie','ok=1; Max-Age=99999; Path=/');r.statusCode=302;r.setHeader('location',q.headers.referer);return r.end()}
 const gated=q.headers.host.startsWith('gated')&&!/ok=1/.test(q.headers.cookie||'');hits.push((gated?'CHECK ':'')+q.headers.host+u);
 if(gated){r.statusCode=403;r.setHeader('cf-mitigated','challenge');return r.end('<title>Un instant…</title><script>window._cf_chl_opt={}</script><h1>Are you human?</h1><a id=b href="/pass">Yes</a>')}
 const n=u.split('/').filter(Boolean).pop();r.end(`<title>${n}</title><meta property="og:title" content="${n} (2024)"><meta property="og:image" content="/film.jpg"><meta property="og:description" content="A night porter finds a corridor that is longer on the way back."><script type="application/ld+json">{"@type":"Movie","name":"${n}","image":"/poster.jpg","director":{"name":"Sample Director"},"aggregateRating":{"ratingValue":4.2,"bestRating":5}}</script><body style="margin:0;background:#fff"><img src=/warm.jpg width=100%><h1>${n}</h1><a href="//www.youtube-nocookie.com/embed/geFtxCSz8xI">t</a><div style="height:2000px">`)}).listen(8126);
(async()=>{const errs=[];const o=async()=>{const a=await _electron.launch({executablePath:require('electron'),args:['--no-sandbox','--no-proxy-server','--host-resolver-rules=MAP *.example 127.0.0.1:8126',path.join(__dirname,'../app')],env:{...process.env,HOVERBOARD_HOME:home}});const p=await a.firstWindow();p.on('pageerror',e=>errs.push(e.message));await p.waitForFunction(()=>typeof board!=='undefined'&&board,null,{timeout:8000});return [a,p]};
let [a,p]=await o();const W=ms=>p.waitForTimeout(ms);
// three links at once from a site with a check
await p.evaluate(()=>{addLink('http://gated.example/film/One',{x:0,y:0});addLink('http://gated.example/film/Two',{x:360,y:0});addLink('http://gated.example/film/Three',{x:720,y:0})});await W(2500);
ok('panel opened for the check',await p.evaluate(()=>!panel.hidden&&items.every(i=>i.waiting)));await p.screenshot({path:T('c1.png')});
await p.evaluate(()=>site.executeJavaScript('document.querySelector("#b").click()'));await W(5000);
ok('all three filled after one answer',await p.evaluate(()=>items.every(i=>!i.waiting&&!i.busy&&i.film&&i.image&&i.poster)),JSON.stringify(await p.evaluate(()=>items.map(i=>i.title))));
let h=hits.length;await p.evaluate(()=>addLink('http://gated.example/film/Four',{x:1080,y:0}));await W(1500);
ok('fourth needs no check',await p.evaluate(()=>items[3].film===true)&&!hits.slice(h).some(x=>x.startsWith('CHECK')),hits.slice(h));
// panel reopen
h=hits.length;await p.evaluate(()=>{closePanel();openPanel()});await W(1200);ok('reopening panel does not reload',hits.length===h);
ok('panel page usable',await p.evaluate(()=>site.executeJavaScript('document.title')));await p.evaluate(()=>closePanel());
// live
await p.evaluate(()=>{view.focus();select([items[3].id]);toggleLive(items[3])});await W(3500);ok('live shot saved',await p.evaluate(()=>!!items[3].shot));
ok('live view not rebuilt by shot',await p.evaluate(()=>!!document.querySelector('.live webview')));
await a.close();h=hits.length;[a,p]=await o();await W(2000);ok('restart loads nothing from the web',hits.length===h,hits.slice(h));
ok('live card shows picture',await p.evaluate(()=>document.querySelector('.saved img')?.naturalWidth>0));
await p.evaluate(()=>frame(items));await W(600);await p.screenshot({path:T('c2.png')});
// pictures
await p.evaluate(()=>select([items[0].id,items[3].id]));await p.click('#tools >> text=Make 2 pictures');await p.waitForFunction(()=>items.filter(i=>i.type=='image').length==2);
console.log(JSON.stringify(await p.evaluate(()=>items.filter(i=>i.type=='image').map(({src,w,h,url,was})=>({src,w,h,url,was:!!was})))));
fs.copyFileSync(home+'/My first board/'+await p.evaluate(()=>items[0].src),T('card.png'));
await p.evaluate(f=>addPaths(f,{x:0,y:-300}),[D('Service corridor.mp4')]);await W(800);await p.evaluate(()=>{nodes.get(items.at(-1).id).video.currentTime=3});await W(400);await p.evaluate(()=>select([items.at(-1).id]));await p.click('#tools >> text=Save frame');await W(2500);
fs.copyFileSync(home+'/My first board/'+await p.evaluate(()=>items.at(-1).src),T('frame.png'));
await p.evaluate(()=>frame(items));await W(700);await p.evaluate(()=>select([items[0].id]));await W(200);await p.screenshot({path:T('c3.png')});
await p.click('#tools >> text=Back to card');ok('back to card',await p.evaluate(()=>items[0].type==='link'&&items[0].film));await p.evaluate(()=>view.focus());await p.keyboard.press('Control+z');ok('undo',await p.evaluate(()=>items[0].type==='image'));
// offline
await p.context().setOffline(true);const off=await p.evaluate(()=>!navigator.onLine);console.log('offline flag',off);
if(!off)await p.evaluate(()=>Object.defineProperty(navigator,'onLine',{get:()=>false}));
const q=await p.evaluate(()=>{select([]);const r=nodes.get(items[1].id).root.getBoundingClientRect();return[r.left+r.width/2,r.top+20]});await p.mouse.move(...q);await W(500);ok('offline hover keeps picture',await p.evaluate(()=>!document.querySelector('iframe')&&document.querySelector('.pcard > img').naturalWidth>0));
await a.close();[a,p]=await o();await W(1500);ok('back-to-card files survive restart',await p.evaluate(async()=>{const w=items[0].was;return await hb.media.exists(board,w.image)&&await hb.media.exists(board,w.poster)}));
console.log('faults',await p.evaluate(()=>document.querySelectorAll('.fault').length),'errors',errs);await a.close();process.exit()})().catch(e=>{console.log(e);process.exit(1)});
