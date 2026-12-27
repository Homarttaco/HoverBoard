const {_electron}=require('playwright-core');const path=require('path'),fs=require('fs');const home='/tmp/hb11';fs.rmSync(home,{recursive:true,force:true});const T=f=>path.join(__dirname,f),D=f=>path.join(__dirname,'samples',f);const B=home+'/Map';fs.mkdirSync(B+'/assets',{recursive:true});
for(const f of ['poster.jpg','warm.jpg','rain.jpg','Service corridor.mp4','Night sea.mp4'])fs.copyFileSync(D(f),B+'/assets/'+f);
fs.writeFileSync(B+'/board.json',JSON.stringify({items:[{id:'film',type:'link',film:true,title:'Low Ceiling',host:'letterboxd.com',url:'https://letterboxd.com/film/x/',poster:'assets/poster.jpg',x:0,y:120,w:230,fmt:2,fav:true},{id:'v1',type:'video',src:'assets/Service corridor.mp4',x:420,y:0,w:360,h:202,t:2},{id:'v2',type:'video',src:'assets/Night sea.mp4',x:420,y:300,w:360,h:202,t:2},{id:'song',type:'link',music:'Deezer',clip:'dz:track:1',title:'Night song',by:'Artist',image:'assets/rain.jpg',x:960,y:60,w:200,fmt:2},{id:'n',type:'note',text:'Cold light',tone:'white',size:26,x:470,y:590}],view:{x:110,y:110,z:1}}));
let bad=0;const ok=(n,v,x='')=>{if(!v)bad++;console.log(v?'ok  ':'FAIL',n,typeof x=='string'?x:JSON.stringify(x))};
(async()=>{const o=async()=>{const a=await _electron.launch({executablePath:require('electron'),args:['--no-sandbox',path.join(__dirname,'../app')],env:{...process.env,HOVERBOARD_HOME:home}});const p=await a.firstWindow();p.on('pageerror',e=>{bad++;console.log('ERR',e.message)});await p.waitForFunction(()=>typeof board!=='undefined'&&board&&items.length);await p.waitForTimeout(700);return[a,p]};
let [a,p]=await o();const W=ms=>p.waitForTimeout(ms);
const L=()=>p.evaluate(()=>items.flatMap(i=>(i.to||[]).map(t=>i.id+'>'+t.id)).sort());const drawn=()=>p.evaluate(()=>document.querySelectorAll('.line .ln').length);
const mid=(id,fx=.5,fy=.5)=>p.evaluate(([id,fx,fy])=>{const r=nodes.get(id).root.getBoundingClientRect();return[r.left+r.width*fx,r.top+r.height*fy]},[id,fx,fy]);
const dot=async id=>{await p.mouse.move(...await mid(id,.5,.6));await p.mouse.move(...await mid(id,.8,.5));await W(60);return p.evaluate(()=>{const r=document.querySelector('#dot').getBoundingClientRect();return r.width?[r.left+13,r.top+13]:null})};
const link=async(id,x,y,shot)=>{const d=await dot(id);await p.mouse.move(...d,{steps:4});await p.mouse.down();await p.mouse.move(x,y,{steps:8});await W(80);if(shot)await p.screenshot({path:T(shot)});await p.mouse.up();await W(80)};
ok('dot appears on hover',!!await dot('film'));await p.mouse.move(60,850);await W(400);ok('dot goes away',await p.evaluate(()=>document.querySelector('#dot').hidden));
await link('film',...await mid('v1'));await link('film',...await mid('v2'),'j1.png');ok('one item to several',(await L()).join()==='film>v1,film>v2',await L());ok('drawn',await drawn()===2);
await link('v1',...await mid('film'));ok('no double line',(await L()).length===2);
await p.evaluate(()=>select(['v1','v2']));await link('v1',...await mid('song'));ok('selection to one item',(await L()).join()==='film>v1,film>v2,v1>song,v2>song',await L());
await p.evaluate(()=>select([]));await link('v2',...await mid('n'));
const e=[1130,700];await link('song',...e);ok('new note at line end',await p.evaluate(()=>!!editing));await p.keyboard.type('Rain on the way home');await p.mouse.click(60,850);await W(150);ok('note linked',(await L()).length===6&&await p.evaluate(()=>items.at(-1).text==='Rain on the way home'));
await link('song',1300,250);await p.mouse.click(60,850);await W(150);ok('empty note leaves nothing',(await L()).length===6&&await p.evaluate(()=>items.length)===6);
// moving updates line
const d0=await p.evaluate(()=>document.querySelector('[data-key="film>v1"] .ln').getAttribute('d'));const q=await mid('v1');await p.mouse.move(...q);await p.mouse.down();await p.mouse.move(q[0]+30,q[1]-40,{steps:4});ok('line follows while dragging',d0!==await p.evaluate(()=>document.querySelector('[data-key="film>v1"] .ln').getAttribute('d')));await p.mouse.up();
// pick a line, colour, arrow
const m=await p.evaluate(()=>{const g=document.querySelector('[data-key="v2>song"] .ln');const q=g.getPointAtLength(g.getTotalLength()/2),r=view.getBoundingClientRect();return[q.x*cam.z+cam.x+r.left,q.y*cam.z+cam.y+r.top]});await p.mouse.click(...m);await W(100);ok('line selected',await p.evaluate(()=>line&&line.from==='v2'));
await p.click('#tools [aria-label="Yellow line"]');await p.click('#tools >> text=Arrow');await W(80);await p.screenshot({path:T('j2.png')});ok('colour and arrow',await p.evaluate(()=>{const t=get('v2').to.find(t=>t.id==='song');return t.tone==='yellow'&&t.arrow}));
await p.evaluate(()=>view.focus());await p.keyboard.press('Delete');ok('delete line only',(await L()).length===5&&await p.evaluate(()=>items.length)===6);await p.keyboard.press('Control+z');ok('undo line',(await L()).length===6&&await drawn()===6);
await p.evaluate(()=>{select(['song'])});await p.keyboard.press('Delete');ok('deleting an item takes its lines',(await L()).length===3&&await drawn()===3,await L());await p.keyboard.press('Control+z');ok('undo brings them back',await drawn()===6);
await p.keyboard.press('Control+a');await p.keyboard.press('Control+d');ok('duplicate copies lines',await drawn()===12);await p.keyboard.press('Control+z');
await p.evaluate(()=>select(['film']));await p.click('#tools >> text=Make picture');await p.waitForFunction(()=>get('film').type==='image');ok('picture keeps lines',await drawn()===6);await p.click('#tools >> text=Back to card');ok('card keeps lines',await drawn()===6);
// escape cancels
{const d=await dot('film');await p.mouse.move(...d);await p.mouse.down();await p.mouse.move(400,800,{steps:4});await p.keyboard.press('Escape');await p.mouse.up();ok('escape cancels',await p.evaluate(()=>!editing&&items.length===6));}
// zoomed out, still works
await p.evaluate(()=>{select([]);cam={x:300,y:200,z:.4};applyCam()});await W(80);ok('dot when zoomed out',!!await dot('v2'));
await p.mouse.move(60,850);await W(400);await p.evaluate(()=>{frame(items,90,1.2)});await W(600);await p.screenshot({path:T('j3.png')});
await a.close();[a,p]=await o();ok('restart keeps lines',await p.evaluate(()=>document.querySelectorAll('.line .ln').length)===6);console.log('bad',bad);await a.close();process.exit()})().catch(e=>{console.log(e);process.exit(1)});
