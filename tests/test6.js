const {_electron}=require('playwright-core');const path=require('path'),fs=require('fs'),{execFileSync,spawnSync}=require('child_process');const home='/tmp/hb7';fs.rmSync(home,{recursive:true,force:true});fs.mkdirSync(home);
fs.writeFileSync(home+'/settings.json',JSON.stringify({bounds:{x:0,y:0,width:1440,height:900}}));
const T=f=>path.join(__dirname,f);let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',n,typeof x=='string'?x:JSON.stringify(x))};
(async()=>{const errs=[];const a=await _electron.launch({executablePath:require('electron'),args:['--no-sandbox',path.join(__dirname,'../app')],env:{...process.env,HOVERBOARD_HOME:home}});const p=await a.firstWindow();p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>m.type()=='error'&&errs.push(m.text()));await p.waitForFunction(()=>typeof board!=='undefined'&&board,null,{timeout:8000});const W=ms=>p.waitForTimeout(ms);
await a.evaluate(({session},dir)=>{const fs=process.getBuiltinModule('fs');const img=n=>new Response(fs.readFileSync(dir+n),{headers:{'content-type':'image/jpeg'}}),J=o=>new Response(JSON.stringify(o),{headers:{'content-type':'application/json'}}),H=h=>new Response('<!doctype html><meta charset=utf-8><style>body{background:#111;color:#eee;font:15px sans-serif}.g{display:flex;gap:16px;flex-wrap:wrap}.c{width:140px}img{width:140px;height:140px;display:block}</style>'+h,{headers:{'content-type':'text/html'}});
 const h1='a'.repeat(32),h2='b'.repeat(32);globalThis.log=[];
 session.fromPartition('persist:web').protocol.handle('https',async q=>{const u=new URL(q.url);log.push(u.href);
  if(u.host.includes('dzcdn'))return img(u.pathname.includes(h1)?'/warm.jpg':'/rain.jpg');
  if(u.pathname.endsWith('.jpg'))return img(u.host=='a.ltrbxd.com'?'/poster.jpg':u.host=='i.ytimg.com'?'/film.jpg':'/'+u.pathname.split('/').pop());
  if(u.host=='api.deezer.com'){if(u.pathname=='/search/playlist')return J({data:[{id:1,picture_xl:'https://x.dzcdn.net/images/playlist/zzz/1.jpg'},{id:777,picture_xl:`https://x.dzcdn.net/images/playlist/${h2}/1000.jpg`}]});
   if(u.pathname.startsWith('/playlist'))return J({title:'Christmas mix',nb_tracks:46,fans:2573,picture_xl:'https://x.dzcdn.net/images/playlist/'+h2+'/1.jpg'});
   return J({title:'Chanson with a rather long title',artist:{name:'Sample Artist'},explicit_lyrics:true,cover_xl:'https://x.dzcdn.net/images/cover/'+h1+'/1.jpg'})}
  if(u.pathname=='/oembed')return J({title:'Sample video about lighting a corridor without any windows',author_name:'Sample Channel',thumbnail_url:'https://i.ytimg.com/vi/x/hq.jpg'});
  if(u.host=='www.youtube.com'&&u.pathname=='/watch')return H('<meta property="og:title" content="v"><script>var x={"videoId":"abcdefghijk","lengthSeconds":"235","viewCount":"1412345","publishDate":"2026-11-20T01:00:00-08:00"},y={"videoOwnerRenderer":{"thumbnail":{"thumbnails":[{"url":"https://yt3.ggpht.com/warm.jpg","width":48}]}}}</script>');
  if(u.host=='www.youtube.com')return H('<div class=g><div class=c><a href="/watch?v=abcdefghijk&t=2"><img src="https://i.ytimg.com/vi/abcdefghijk/hq.jpg"></a><a href="/@chan">chan</a><h3><a href="/watch?v=abcdefghijk">Sample</a></h3></div></div>');
  if(u.host=='letterboxd.com'&&u.pathname.startsWith('/film/'))return H('<meta property="og:title" content="Low Ceiling (2024)"><meta property="og:description" content="A night porter finds a corridor that is longer on the way back."><meta property="og:image" content="https://a.ltrbxd.com/b.jpg"><script type="application/ld+json">{"@type":"Movie","name":"Low Ceiling","image":"https://a.ltrbxd.com/resized/film-poster/1/low-ceiling-0-230-0-345-crop.jpg","director":{"name":"Sample Director"},"aggregateRating":{"ratingValue":4.2,"bestRating":5}}</script><a href="//www.youtube.com/embed/geFtxCSz8xI">t</a>');
  if(u.host=='letterboxd.com')return H('<ul class=g><li class=c><div style="position:relative"><img src="https://a.ltrbxd.com/p.jpg"><a href="/film/low-ceiling/" style="position:absolute;inset:0"></a></div></li></ul>');
  if(u.host=='www.deezer.com')return H(`<div class=g>
   <div class=c id=t1><div><img draggable=false style="-webkit-user-drag:none" src="https://x.dzcdn.net/images/cover/${h1}/2.jpg"></div><a href="/en/album/555">Album one</a><a href="/en/artist/9">Sample Artist</a></div>
   <div class=c id=t2 draggable=true><img draggable=false src="https://x.dzcdn.net/images/playlist/${h2}/2.jpg"><a href="/en/playlist/777">Christmas</a></div>
   <div class=c id=t3><img alt="Christmas mix" src="https://x.dzcdn.net/images/playlist/${h2}/3.jpg"><p>No link</p></div></div>
   <script>t2.addEventListener('dragstart',e=>{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','{"internal":1}')});document.addEventListener('dragstart',e=>{e.preventDefault()})</script>`);
  return H('')})},path.join(__dirname,'samples'));
const drag=(x0,y0,x1,y1)=>console.log(spawnSync('python3',[T('drag.py'),x0,y0,x1,y1].map(String),{env:process.env}).stderr.toString().slice(0,200));
const from=async(url,sel)=>{await p.evaluate(u=>openPanel(u),url);await W(1300);const o=await p.evaluate(()=>{const r=site.getBoundingClientRect();return[r.left,r.top]});const q=JSON.parse(await p.evaluate(s=>site.executeJavaScript(`JSON.stringify((r=>[r.left+r.width/2,r.top+r.height/2])(document.querySelector(${JSON.stringify(s)}).getBoundingClientRect()))`),sel));return[o[0]+q[0],o[1]+q[1]]};
const one=async(name,url,sel,x,y,test)=>{const n=await p.evaluate(()=>items.length);const s=await from(url,sel);if(name=='deezer album')await p.mouse.move(s[0],s[1]);drag(s[0],s[1],x,y);await W(2200);const r=await p.evaluate(n=>items.length==n+1?items.at(-1):{count:items.length-n},n);ok('drag '+name,test(r),{type:r.type,url:r.url,title:r.title,by:r.by,count:r.count})};
await one('letterboxd poster','https://letterboxd.com/films/','li a',60,130,r=>r.film&&r.poster);
await one('youtube video','https://www.youtube.com/','.c img',330,130,r=>r.clip=='yt:abcdefghijk'&&r.secs==235&&r.avatar&&r.views);
await one('deezer album','https://www.deezer.com/en/','#t1 img',60,520,r=>r.clip=='dz:album:555');
await one('deezer playlist with own dragging','https://www.deezer.com/en/','#t2 img',290,520,r=>r.clip=='dz:playlist:777');
await one('deezer cover without link','https://www.deezer.com/en/','#t3 img',520,520,r=>r.clip=='dz:playlist:777');
// as from firefox
const n=await p.evaluate(()=>items.length);
await p.evaluate(h=>{const d=new DataTransfer();const u=`https://x.dzcdn.net/images/playlist/${h}/264x264.jpg`;d.setData('text/uri-list',u);d.setData('text/html',`<img src="${u}" alt="Christmas mix">`);view.dispatchEvent(new DragEvent('drop',{dataTransfer:d,clientX:740,clientY:520,bubbles:true}))},'b'.repeat(32));await W(1500);
ok('firefox cover drop',await p.evaluate(()=>items.at(-1).clip)==='dz:playlist:777');
console.log('pick',await p.evaluate(()=>[knownLink('https://i.ytimg.com/vi/abcdefghijk/hq720.jpg'),knownLink('spotify:track:2vWE6Btt6Kwc8yRkr6g4Qg'),knownLink('https://example.com/a')]));
// pill
const s=await from('https://www.youtube.com/','.c img');await p.mouse.move(s[0]+3,s[1]+3);await p.mouse.move(s[0],s[1]);await W(400);await p.screenshot({path:T('e0.png')});await p.mouse.click(s[0]-30,s[1]-55);await W(2000);ok('add button',await p.evaluate(()=>items.length)===n+2);
await p.evaluate(()=>{closePanel();select([]);const o=items;let x=0;o.forEach(i=>{i.x=x;i.y=0;x+=i.w+20});commit();frame(items,40,2)});await W(700);await p.mouse.move(5,800);await W(300);await p.screenshot({path:T('e1.png')});
const c=async i=>p.evaluate(i=>{const r=nodes.get(items[i].id).root.getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},i);
await p.mouse.move(...await c(0));await W(450);await p.screenshot({path:T('e2.png')});
await p.evaluate(()=>{items[2].sound=false;commit()});await p.mouse.move(...await c(2));await W(500);ok('silent song waits',await p.evaluate(()=>!document.querySelector('.cover webview')));await p.screenshot({path:T('e3.png')});
const b=await p.evaluate(()=>{const r=nodes.get(items[2].id).root.querySelector('.play').getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]});await p.mouse.click(...b);await W(800);ok('play button',await p.evaluate(()=>!!document.querySelector('.cover webview')));
await p.mouse.move(5,800);await p.evaluate(()=>{items[0].y=0;select([]);frame(items.slice(0,3),50,3)});await W(700);await p.screenshot({path:T('n1.png')});await p.mouse.move(...await c(0));await W(500);await p.screenshot({path:T('n2.png')});
// old card migration and refresh
await p.evaluate(()=>{delete items[1].by;delete items[1].secs;delete items[1].fmt;const f=items[0];delete f.fmt;f.w=340;modern(f);select([items[1].id])});ok('old film card resized',await p.evaluate(()=>items[0].w)===230);
await p.click('#tools >> text=Refresh');await W(1500);ok('refresh fills in details',await p.evaluate(()=>items[1].secs===235&&items[1].by==='Sample Channel'));
await p.click('#tools >> text=Make picture');await W(2500);ok('video card to picture',await p.evaluate(()=>items[1].type)==='image');fs.copyFileSync(home+'/My first board/'+await p.evaluate(()=>items[1].src),T('e4.png'));
console.log('faults',await p.evaluate(()=>document.querySelectorAll('.fault').length),'errors',[...new Set(errs)],'bad',bad);await a.close();process.exit()})().catch(e=>{console.log(e);process.exit(1)});
