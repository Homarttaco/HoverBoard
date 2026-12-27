const {_electron}=require('playwright-core');const path=require('path'),fs=require('fs');const home='/tmp/hb18';fs.rmSync(home,{recursive:true,force:true});fs.mkdirSync(home);fs.writeFileSync(home+'/settings.json',JSON.stringify({bounds:{x:0,y:0,width:1440,height:900}}));
const D=f=>path.join(__dirname,'samples',f),USER=D('notebook.png');let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',n,JSON.stringify(x))};
(async()=>{const a=await _electron.launch({executablePath:require('electron'),args:['--no-sandbox',path.join(__dirname,'../app')],env:{...process.env,HOVERBOARD_HOME:home}});
const p=await a.firstWindow();p.on('pageerror',e=>{bad++;console.log('ERR',e.message,e.stack.split('\n')[1])});p.on('console',m=>{if(m.type()==='error'&&!/ERR_|Failed to load/.test(m.text())){console.log('console',m.text().slice(0,200))}});
await p.waitForFunction(()=>typeof board!=='undefined'&&board,null,{timeout:9000});await p.waitForTimeout(400);const W=ms=>p.waitForTimeout(ms),shot=n=>p.screenshot({path:path.join(__dirname,n)});
const idle=()=>p.waitForFunction(()=>{const d=Photo.debug();return d.pages&&d.ui.busy.hidden&&!d.ui.pic.hidden},null,{timeout:30000}).then(()=>W(500));
// no journal yet
await p.click('#photoBtn');await W(300);ok('asks for a journal',await p.evaluate(()=>/journal pages/.test(document.querySelector('#photo').textContent)));await p.keyboard.press('Escape');await W(100);ok('Escape closes',await p.evaluate(()=>!Photo.on&&document.querySelector('#photo').hidden));
// a filled journal
await p.evaluate(async(F)=>{setPaper('journal');const k=paper.k,q=n=>({x:pageAt(n).x+PAGE.left*k,y:pageAt(n).y+PAGE.top*k});const add=async(f)=>(await hb.media.copy(board,f)).src;const n=q(10),d=q(11);
 const img=async(f,x,y,w,h,o={})=>items.push({id:uid(),type:'image',src:await add(f),x,y,w,h,...o});const film=async(f,t,x,y,w,o={})=>items.push({id:uid(),type:'link',fmt:2,film:true,url:'https://letterboxd.com/film/x/',host:'letterboxd.com',title:t,year:'2021',poster:await add(f),x,y,w,...o});
 await film(F.poster,'Low Ceiling',n.x,n.y,900,{fav:true,stars:4.5});items.push({id:'noteA1',type:'note',text:'Three nights in a row at the old cinema. Row F, always row F.',tone:'yellow',size:110,w:1500,x:n.x+1100,y:n.y+100});
 await img(F.ridge,n.x+1100,n.y+1300,1900,1070);items.push({id:'noteA2',type:'note',text:'The corridor shot still gives me chills. Light from one side only!',tone:'red',size:110,w:1500,x:n.x,y:n.y+1700});
 await film(F.warm,'Slow Tide',d.x,d.y,800,{stars:5});items.push({id:uid(),type:'link',fmt:2,music:'Spotify',clip:'sp:track:abc',url:'https://open.spotify.com/track/x',host:'open.spotify.com',title:'Night song',by:'Paper Lanterns',image:await add(F.rain),x:d.x+1000,y:d.y,w:800,stars:4});items.push({id:uid(),type:'note',text:'watch it again with Lou',tone:'none',size:120,x:d.x+2000,y:d.y+300});
 items.push({id:'vid1',type:'video',src:await add(F.sea),x:d.x+1900,y:d.y+700,w:1100,h:619,t:1});items[0].to=[{id:'noteA1',tone:'blue',arrow:true}];
 commit();await addSticker('favorite',{x:n.x+850,y:n.y+1250});await addSticker('vinyl',{x:d.x+1750,y:d.y+1000});for(const s of items.filter(i=>i.sticker)){const g=350/s.w;s.w*=g;s.h*=g}commit();goMonth(10)},{poster:D('poster.jpg'),warm:D('Warm corridor.png'),ridge:D('Ridge still.png'),rain:D('rain.jpg'),sea:D('Night sea.mp4')});
await W(900);await shot('p0.png');
await p.click('#photoBtn');await idle();ok('opens on the filled months',await p.evaluate(()=>{const d=Photo.debug().look;return d.left===10&&d.right===11}));await shot('p1.png');
await p.evaluate(()=>{const c=Photo.debug().pages;return c.toDataURL('image/png')}).then(u=>fs.writeFileSync(path.join(__dirname,'pp.png'),Buffer.from(u.split(',')[1],'base64')));
const t=await p.evaluate(async()=>{const a=performance.now();const c=await Photo.shoot(2160);return[c.width,c.height,Math.round(performance.now()-a),c.toDataURL('image/jpeg',.94)]});fs.writeFileSync(path.join(__dirname,'pf.jpg'),Buffer.from(t[3].split(',')[1],'base64'));ok('full size picture',t[1]===2160,t.slice(0,3));

// options
const opt=async(n,f)=>{await p.evaluate(f);await W(150);await idle();await shot(n)};
await opt('p2.png',()=>{const b=[...document.querySelectorAll('#photo .seg button')];b.find(x=>x.textContent==='As on the board').click();document.querySelectorAll('#photo .tints button')[4].click();b.find(x=>x.textContent==='Square').click()});
ok('look is remembered',await p.evaluate(async()=>{const s=(await hb.settings.get()).photo;return s.look.tint==='night'&&s.look.layout==='board'&&s.look.shape==='square'}));
await opt('p3.png',()=>{const b=[...document.querySelectorAll('#photo .seg button')];b.find(x=>x.textContent==='Fill the pages').click();document.querySelectorAll('#photo .tints button')[1].click();b.find(x=>x.textContent==='Story 9:16').click()});
await p.click('#photo .arr >> nth=0');await W(200);await idle();ok('arrows change the months',await p.evaluate(()=>Photo.debug().look.left===8));await p.click('#photo .arr >> nth=1');await idle();
await p.evaluate(()=>{[...document.querySelectorAll('#photo .seg button')].find(x=>x.textContent==='Original').click()});
/* lettering */
await p.evaluate(()=>{[...document.querySelectorAll('#photo .tints button')][0].click()});await idle();await shot('f0.png');ok('three letterings, brush first',await p.evaluate(()=>{const b=[...document.querySelectorAll('#photo .faces button')];return b.length===3&&b[0].getAttribute('aria-checked')==='true'&&paper.kind==='journal'&&document.body.dataset.face==='brush'}));
for(const [i,k,f] of [[1,'graphic','Patrick'],[2,'marker','Reenie'],[0,'brush','Mansalva']]){await p.click(`#photo .faces button >> nth=${i}`);await W(200);await idle();const r=await p.evaluate(()=>[document.body.dataset.face,paper.face,getComputedStyle(document.querySelector('.page h2')).fontFamily,Photo.debug().pages.toDataURL('image/jpeg',.85)]);ok('lettering '+k,r[0]===k&&r[1]===k,r.slice(0,3));fs.writeFileSync(path.join(__dirname,`face-${k}.jpg`),Buffer.from(r[3].split(',')[1],'base64'))}
await p.click('#photo .faces button >> nth=2');await W(200);await idle();await p.click('#photoBtn');await W(300);await p.click('#bgBtn');await W(300);await shot('f1.png');ok('same choice in the Background menu',await p.evaluate(()=>document.querySelector('#menu .faces [data-face=marker]').getAttribute('aria-checked')==='true'));await p.click('#menu .faces [data-face=graphic]');await W(300);await shot('f2.png');ok('remembered with the board and for new ones',await p.evaluate(async()=>{saveNow();const s=await hb.settings.get(),b=await hb.boards.open(board);return s.face==='graphic'&&b.data.paper.face==='graphic'}));await p.keyboard.press('Escape');await p.click('#photoBtn');await idle();
// his example photo, as a new photo
await p.evaluate(f=>Photo.add(f),USER);await W(900);ok('a new photo asks for its marks',await p.evaluate(()=>Photo.debug().mode==='edit'));await shot('p4.png');

{const g=await p.evaluate(()=>Photo.debug().cur.setup.pts);const want={a:[.17,.14],b:[.75,.07],c:[.77,.89],d:[.16,.85]};const off=Math.max(...Object.keys(want).map(k=>Math.hypot(g[k][0]-want[k][0],g[k][1]-want[k][1])));ok('first guess is close',off<.09,off.toFixed(3))}
const N=(x,y)=>[x/720,y/444],real={a:N(112.4,60.5),b:N(541,30.8),c:N(553,398),d:N(112,381.4),s:N(330.5,63),u:N(331,386)};
const pos=k=>p.evaluate(k=>{const r=document.querySelector(`#photo [data-p=${k}]`).getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},k),at=q=>p.evaluate(q=>{const r=Photo.debug().ui.mark.getBoundingClientRect();return[r.left+q[0]*r.width,r.top+q[1]*r.height]},q);
const pull=async(f,t)=>{await p.mouse.move(...f);await p.mouse.down();await p.mouse.move((f[0]+t[0])/2,(f[1]+t[1])/2);await p.mouse.move(...t);await p.mouse.up()};
for(const k in real){const f=await pos(k),t=await at(real[k]);await p.mouse.move(...f);await p.mouse.down();await p.mouse.move(...t,{steps:3});if(k==='b')await shot('p5.png');await p.mouse.up()}
ok('corners go where they are dragged',await p.evaluate(r=>{const s=Photo.debug().editor.setup.pts;return Object.keys(r).every(k=>Math.hypot(s[k][0]-r[k][0],s[k][1]-r[k][1])<.003)},real));
const bend=async(e,from,to)=>{const f=await p.evaluate(([e,x])=>{const l=document.querySelector(`#photo .grab[data-e=${e}]`),r=document.querySelector('#photo .mark').getBoundingClientRect(),q=l.getPointAtLength(l.getTotalLength()*x);return[r.left+q.x,r.top+q.y]},[e,from]);await pull(f,await at(to))};
const count=()=>p.evaluate(()=>Object.values(Photo.debug().editor.setup.mid).flat().length);
// the first bend of each edge is already there: move it, then add the ones close to the fold by clicking the line
const mid=async(e,to)=>{const f=await p.evaluate(e=>{const r=document.querySelector(`#photo .bend[data-e=${e}]`).getBoundingClientRect();return[r.left+r.width/2,r.top+r.height/2]},e);await pull(f,await at(to))};
await mid('at',N(200,56.3));await mid('tb',N(420,43.8));await mid('cu',N(430,388.6));await mid('ud',N(230,383.7));const c0=await count();
await bend('at',.88,N(303,52.3));await bend('at',.96,N(320,53.6));await bend('tb',.05,N(338,55));await bend('tb',.8,N(500,33));await bend('cu',.35,N(490,393));ok('clicking a line adds dots',await count()===c0+5,await count());
await p.evaluate(()=>{const r=document.querySelector('#photo .sld input');r.value=.075;r.dispatchEvent(new Event('input'))});await W(150);await shot('p6.png');
await p.click('#photo .go');await W(900);await shot('p7.png');ok('sees that the pages are written on',await p.evaluate(()=>Photo.debug().editor.setup.empty===false),await p.evaluate(()=>Photo.debug().cur.light.busy));
await p.click('#photo .go');await W(300);await idle();await shot('p8.png');
{const t=await p.evaluate(async()=>{const c=await Photo.shoot(2160);return c.toDataURL('image/jpeg',.94)});fs.writeFileSync(path.join(__dirname,'ph.jpg'),Buffer.from(t.split(',')[1],'base64'))}

const own=()=>p.evaluate(()=>Photo.debug().list.filter(x=>x.own).length);
ok('photo and marks are kept on disk',await p.evaluate(async()=>{const d=Photo.debug(),r=await hb.photo.read(d.cur.id);return !!r.photo&&!!r.front&&r.setup.empty===false&&r.setup.mid.at.length===3}));
// painting and erasing
await p.click('text=Change marks');await W(300);await p.click('#photo .go');await W(300);
const cov=()=>p.evaluate(()=>{const c=Photo.debug().cur.front,x=document.createElement('canvas');x.width=c.width;x.height=c.height;const g=x.getContext('2d');g.drawImage(c,0,0);const d=g.getImageData(c.width*.3|0,c.height*.3|0,c.width*.2|0,c.height*.2|0).data;let s=0;for(let i=3;i<d.length;i+=4)s+=d[i]>127;return s});
const v0=await cov(),q1=await at([.38,.38]),q2=await at([.44,.44]);await pull(q1,q2);await W(200);const v1=await cov();await p.click('#photo .seg button >> text=Erase');await p.evaluate(()=>{const r=document.querySelector('#photo .sld input');r.value=.12;r.dispatchEvent(new Event('input'))});await pull(await at([.36,.36]),await at([.46,.46]));await W(200);const v2=await cov();ok('paint adds, erase removes',v1>v0+200&&v2<v0+40,[v0,v1,v2]);
await p.keyboard.press('Escape');await W(100);ok('Escape goes back one step',await p.evaluate(()=>Photo.debug().editor.step==='pages'));await p.keyboard.press('Escape');await W(400);ok('then leaves the marks as they were',await p.evaluate(()=>Photo.on&&Photo.debug().mode==='view'&&Photo.debug().cur.setup.mid.at.length===3));
// save
await a.evaluate(({dialog})=>{dialog.showSaveDialog=async(w,o)=>{globalThis.asked=o.defaultPath;return{filePath:'/tmp/hb18/out.jpg'}}});await p.click('#photo .go');await p.waitForFunction(()=>/Saved/.test(document.querySelector('#photo .say').textContent),null,{timeout:15000});await shot('p9.png');ok('picture is saved',fs.statSync('/tmp/hb18/out.jpg').size>200000,[await a.evaluate(()=>asked),fs.statSync('/tmp/hb18/out.jpg').size]);
// keys do not reach the board underneath
const n0=await p.evaluate(()=>{select([items[0].id]);return items.length});await p.keyboard.press('Delete');await p.keyboard.press('t');ok('board keys are off',await p.evaluate(()=>items.length)===n0);
// closing and opening again
await p.click('#photoBtn');await W(200);ok('button closes',await p.evaluate(()=>!Photo.on));const id=await p.evaluate(async()=>(await hb.settings.get()).photo.id);await p.click('#photoBtn');await idle();ok('comes back to the same photo',await p.evaluate(()=>Photo.debug().cur.id)===id&&id.startsWith('own-'),id);
await p.click('#stickBtn');await W(200);ok('another tool closes Photo',await p.evaluate(()=>!Photo.on&&!document.querySelector('#tray').hidden));await p.click('#photoBtn');await idle();
// a photo that is given up leaves nothing behind
const o0=await own();await p.evaluate(f=>Photo.add(f),USER);await W(700);await p.click('#photo footer .line');await W(900);ok('Cancel removes the unmarked photo',await own()===o0&&await p.evaluate(()=>Photo.debug().mode==='view'));
await p.evaluate(()=>Photo.add('/tmp/x.heic'));ok('HEIC is explained',await p.evaluate(()=>/HEIC/.test(document.querySelector('#photo .say').textContent)));fs.writeFileSync('/tmp/hb18/bad.jpg','no');await p.evaluate(()=>Photo.add('/tmp/hb18/bad.jpg'));ok('a broken file is explained',await p.evaluate(()=>/JPG or PNG/.test(document.querySelector('#photo .say').textContent)));
{const o=await own();await p.evaluate(async()=>{const id=Photo.debug().list.find(x=>x.own).id;await hb.photo.read(id)});await p.evaluate(()=>[...document.querySelectorAll('#photo .ph')].at(-2).click());await W(500);await idle();await p.click('text=Delete photo');await W(900);ok('Delete photo',await own()===o-1,await own())}
ok('boards list has no photo folder',await p.evaluate(async()=>!(await hb.boards.list()).some(n=>/photo/i.test(n))));
await a.evaluate(({BrowserWindow})=>{const f=BrowserWindow.prototype.setContentSize;BrowserWindow.prototype.setContentSize=function(w,h){return f.call(this,Math.min(w,1600),Math.min(h,900))}});await p.evaluate(()=>document.querySelectorAll('#photo .tints button')[0].click());await W(400);await idle();ok('a small sheet is not cut off',await p.evaluate(()=>{const c=Photo.debug().pages;return c.width<=1600&&Math.abs(c.width/c.height-2520/Math.round(1240/Photo.debug().cur.aspect))<.01}),await p.evaluate(()=>[Photo.debug().pages.width,Photo.debug().pages.height]));
await a.close();console.log(bad?bad+' FAILED':'all good')})().catch(e=>{console.log('CRASH',e.message);process.exit(1)});
