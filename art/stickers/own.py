import base64,glob,math,random,json,os
random.seed(7)
F={}
for k,p in dict(Fell='im-fell-english/files/im-fell-english-latin-400-normal',FellI='im-fell-english/files/im-fell-english-latin-400-italic',Bungee='bungee/files/bungee-latin-400-normal',Brush='caveat-brush/files/caveat-brush-latin-400-normal',Neon='monoton/files/monoton-latin-400-normal',Abril='abril-fatface/files/abril-fatface-latin-400-normal',Marker='permanent-marker/files/permanent-marker-latin-400-normal').items():
    F[k]=base64.b64encode(open(f'node_modules/@fontsource/{p}.woff2','rb').read()).decode()
F['Arch']=base64.b64encode(open('app/fonts/archivo.woff2','rb').read()).decode()
out=[]
def S(name,label,cat,keys,w,h,body,edge=True,defs=''):
    used=[k for k in F if f"'{k}'" in body]
    css=''.join(f"@font-face{{font-family:'{k}';src:url(data:font/woff2;base64,{F[k]}) format('woff2');font-weight:100 900;font-stretch:62% 125%}}" for k in used)
    open(f'stk/own/{name}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="{w}" height="{h}" viewBox="0 0 {w} {h}"><style>{css}</style><defs>{defs}</defs>{body}</svg>')
    out.append(dict(f=name,n=label,c=cat,k=keys,edge=edge))
def T(s,x,y,z,font,fill,x2=''): return f"<text x='{x}' y='{y}' font-size='{z}' font-family=\"'{font}'\" fill='{fill}' text-anchor='middle' {x2}>{s}</text>"
def star(cx,cy,r,q=.45,n=5,rot=-90):
    return 'M'+'L'.join(f"{cx+(r if i%2==0 else r*q)*math.cos(math.radians(rot+i*180/n)):.1f} {cy+(r if i%2==0 else r*q)*math.sin(math.radians(rot+i*180/n)):.1f}" for i in range(2*n))+'z'
def R(x,y,w,h,f,r=0,e=''): return f"<rect x='{x}' y='{y}' width='{w}' height='{h}' rx='{r}' fill='{f}' {e}/>"
def C(x,y,r,f,e=''): return f"<circle cx='{x}' cy='{y}' r='{r}' fill='{f}' {e}/>"
def P(d,f='none',e=''): return f"<path d='{d}' fill='{f}' {e}/>"
INK='#1d1b22'
# ---- film
st=''.join(P(f'M{20+i*62} 0l34 0l-26 46l-34 0z','#f4f1e6') for i in range(-1,6))
S('clapper','Clapperboard','film','film movie cinema take scene',334,330,f"<g transform='translate(4 32)'><g transform='rotate(-14 20 92)'><clipPath id='a'><rect x='14' y='46' width='300' height='46' rx='6'/></clipPath>{R(14,46,300,46,INK,6)}<g clip-path='url(#a)'><g transform='translate(0 46)'>{st}</g></g></g>{R(14,96,300,190,INK,10)}{R(28,150,272,2,'#6d6a75')}{R(28,214,272,2,'#6d6a75')}{R(118,152,2,62,'#6d6a75')}{R(212,152,2,62,'#6d6a75')}"+T('TAKE ONE',164,138,30,'Bungee','#f3c52f')+T('SCENE',72,172,13,'Arch','#b5b2bd')+T('ROLL',165,172,13,'Arch','#b5b2bd')+T('TAKE',256,172,13,'Arch','#b5b2bd')+T('12',72,205,30,'Marker','#fff')+T('A3',165,205,30,'Marker','#fff')+T('7',256,205,30,'Marker','#fff')+T('night, interior',164,262,34,'Brush','#fff')+'</g>')
holes=''.join(C(150+76*math.cos(math.radians(a)),150+76*math.sin(math.radians(a)),30,'#2a2730') for a in range(-90,270,72))
S('reel','Film reel','film','film movie cinema projector',300,300,C(150,150,142,'#8f98a6')+C(150,150,130,'#c9d0da')+C(150,150,120,'#aab3c0')+holes+C(150,150,20,'#2a2730')+C(150,150,8,'#e9edf2')+P('M52 92A118 118 0 0 1 128 36','none',"stroke='#fff' stroke-width='7' stroke-linecap='round' opacity='.7'"))
def ticket(name,label,a,b,bg,fg,keys):
    n=''.join(C(x,y,9,'#000') for x in (0,340) for y in range(14,150,24))
    S(name,label,'film',keys,340,156,f"<mask id='m'><rect width='340' height='156' fill='#fff'/>{n}</mask><g mask='url(#m)'>{R(0,0,340,156,bg)}{R(24,14,292,128,'none',4,f'stroke="{fg}" stroke-width="3"')}{P('M262 14V142','none',f'stroke="{fg}" stroke-width="3" stroke-dasharray="7 6"')}</g>"+T(a,143,82,46,'Abril',fg)+T(b,143,116,19,'Arch',fg,"font-weight='650'")+T('0427',290,80,24,'Arch',fg,"font-weight='700' transform='rotate(90 290 78)'"))
ticket('ticket-red','Admit one ticket','Admit one','late show, row F','#c8372d','#ffe9c9','ticket cinema entry')
ticket('ticket-cream','Matinee ticket','Matinee','seat 14, balcony','#f2dfae','#7a2219','ticket cinema afternoon')
ticket('ticket-blue','Midnight ticket','Midnight','double feature','#23366e','#f6d77a','ticket cinema night')
hs=''.join(R(14+i*30,y,16,13,'#f4f1e6',3) for i in range(12) for y in (10,127))
fr=''.join(R(14+i*118,34,108,82,c,4) for i,c in enumerate(['url(#g1)','url(#g2)','url(#g3)']))
S('film-strip','Film strip','film','film negative frames 35mm',372,150,R(0,0,372,150,'#1b181d',4)+hs+fr+C(66,72,18,'#ffe2a3')+P('M14 116L52 78L84 104L104 86L122 116z','#3a2438')+P('M132 116V90h16V64h22v30h14V54h24v40h32v22z','#101c33')+P('M250 100q28 -22 54 -4t54 -6v26h-108z','#0d3a44'),defs="<linearGradient id='g1' x2='0' y2='1'><stop stop-color='#f08a4b'/><stop offset='1' stop-color='#d9486a'/></linearGradient><linearGradient id='g2' x2='0' y2='1'><stop stop-color='#2f4f9a'/><stop offset='1' stop-color='#e0a15a'/></linearGradient><linearGradient id='g3' x2='0' y2='1'><stop stop-color='#8fe0d0'/><stop offset='1' stop-color='#1f7f86'/></linearGradient>")
S('vhs','Video tape','film','vhs tape retro rental',330,200,R(0,0,330,200,'#26242b',12)+R(28,24,274,104,'#f3ecd9',6)+R(28,24,274,20,'#e2513a')+R(28,44,274,9,'#f0a13a')+R(28,53,274,9,'#f3cf4a')+T('Be kind, rewind',165,100,34,'Marker','#1d1b22')+R(60,142,210,40,'#3b3843',6)+C(98,162,14,'#e8e3d6')+C(232,162,14,'#e8e3d6')+C(98,162,5,'#26242b')+C(232,162,5,'#26242b'))
def burst(cx,cy,r,q,n): return star(cx,cy,r,q,n)
S('masterpiece','Masterpiece','film','best award great chef',330,330,P(burst(165,165,162,.88,22),'#d99a16')+C(165,165,128,'#f7d774')+C(165,165,118,'none',"stroke='#9c6407' stroke-width='3'")+T('Master',165,160,58,'Abril','#5e3504')+T('piece',165,212,58,'Abril','#5e3504')+P(star(165,88,20),'#9c6407')+P(star(125,96,11)+star(205,96,11),'#9c6407'))
S('plot-twist','Plot twist','film','surprise comic shock',360,260,P('M180 4L214 52L276 18L272 74L352 74L300 124L350 172L276 176L276 238L216 200L176 256L142 204L78 240L84 178L6 176L60 128L8 78L86 78L80 22L146 54z','#f0402f')+P('M180 34L206 72L254 46L250 92L310 92L272 126L306 158L254 160L254 210L212 182L178 224L148 182L102 208L106 160L52 160L88 128L52 94L108 94L104 48L152 74z','#ffd93b')+T('PLOT',182,126,56,'Bungee',INK,"transform='rotate(-6 180 130)'")+T('TWIST!',182,172,46,'Bungee',INK,"transform='rotate(-6 180 130)'"))
S('the-end','The end','film','credits finish classic',340,230,R(0,0,340,230,'#15141a',10)+R(12,12,316,206,'none',4,"stroke='#d8cfb8' stroke-width='3'")+T('The End',170,136,76,'FellI','#f4ecd6')+P('M80 164q90 26 180 0','none',"stroke='#d8cfb8' stroke-width='3'"))
def stamp(name,label,s,col,keys,w=330,h=120,z=54,cat='film'):
    specks=''.join(C(random.uniform(0,w),random.uniform(0,h),random.uniform(.8,3.2),'#000') for _ in range(150))
    S(name,label,cat,keys,w,h,f"<mask id='m'><rect width='{w}' height='{h}' fill='#fff'/>{specks}</mask><g mask='url(#m)' opacity='.92'>{R(6,6,w-12,h-12,'none',10,f'stroke="{col}" stroke-width="7"')}{R(17,17,w-34,h-34,'none',5,f'stroke="{col}" stroke-width="2.5"')}{T(s,w/2,h/2+z*.36,z,'Arch',col,'font-weight="850" style="font-stretch:78%;letter-spacing:2px"')}</g>",False)
stamp('watched','Watched stamp','WATCHED','#b3261e','seen done finished')
stamp('to-watch','To watch stamp','TO WATCH','#1f4fa3','watchlist later next')
stamp('rewatch','Rewatch stamp','REWATCH','#23743f','again repeat')
stamp('approved','Approved stamp','APPROVED','#23743f','yes ok good',350)
stamp('rejected','Rejected stamp','REJECTED','#b3261e','no bad nope',350)
stamp('finished','Finished stamp','FINISHED','#5b2a86','done read book',350,cat='books')
def rosette(name,label,a,b,c1,c2,cat,keys):
    pet=''.join(C(130+96*math.cos(math.radians(i*18)),130+96*math.sin(math.radians(i*18)),25,c1) for i in range(20))
    S(name,label,cat,keys,260,350,P('M78 200L40 338L84 312L112 346L142 216z',c2)+P('M182 200L220 338L176 312L148 346L118 216z',c2)+pet+C(130,130,88,'#fff6dc')+C(130,130,78,'none',f"stroke='{c1}' stroke-width='4'")+T(a,130,128,34,'Abril',c2)+T(b,130,164,34,'Abril',c2)+P(star(130,82,17),c1))
rosette('favorite','Favorite rosette','My','favorite','#e8b62c','#a35d0b','film','best love award gold')
rosette('best-year','Best of the year rosette','Best of','the year','#e2574c','#7e1d17','film','award winner red')
S('five-stars','Five stars','film','rating score review best',400,96,''.join(P(star(48+i*76,52,40,.48),'#f3c52f',"stroke='#b17a05' stroke-width='4' stroke-linejoin='round'") for i in range(5)))
S('ten-ten','Ten out of ten','film','score rating perfect',240,240,C(120,120,116,'#5736c9')+C(120,120,102,'none',"stroke='#ffe14d' stroke-width='5' stroke-dasharray='2 11' stroke-linecap='round'")+T('10',112,128,96,'Bungee','#ffe14d')+T('out of 10',120,170,32,'Brush','#fff'))
bul=''.join(C(x,y,7,'#ffe9a8') for x,y in [(18+i*33.8,18) for i in range(10)]+[(18+i*33.8,162) for i in range(10)]+[(18,18+i*36) for i in range(1,4)]+[(322,18+i*36) for i in range(1,4)])
S('now-showing','Now showing marquee','film','cinema theatre sign lights',340,180,R(0,0,340,180,'#a81f26',12)+bul+R(36,36,268,108,'#fbf4df',4)+T('NOW',170,84,42,'Bungee','#1d1b22')+T('SHOWING',170,128,42,'Bungee','#a81f26'))
S('popcorn-hero','Popcorn','film','snack cinema',230,300,''.join(C(x,y,r,'#fff1c9',"stroke='#e2b558' stroke-width='5'") for x,y,r in [(60,96,30),(100,66,34),(150,64,34),(184,96,28),(88,108,30),(130,102,34),(164,116,24)])+P('M28 112H202L178 290H52z','#fbf6ea')+''.join(P(f'M{28+i*35} 112h17.5l{(-24*(2*(i*35+17)/174-1)):.1f} 178h-12z','#d9342b') for i in range(5))+R(50,176,130,48,'#fbf6ea',24)+T('POP!',115,212,34,'Bungee','#d9342b'))
S('cult-classic','Cult classic neon','film','neon retro sign',350,190,R(0,0,350,190,'#1a1030',22)+R(14,14,322,162,'none',14,"stroke='#ff4fa0' stroke-width='5'")+T('CULT',175,92,66,'Neon','#6ff3ff')+T('CLASSIC',175,150,50,'Neon','#ff8cc4'))
S('grey-ball','Grey and chrome balls','film','vfx lighting reference hdri environment art',330,200,C(88,96,80,'url(#a)')+C(242,96,80,'url(#b)')+P('M166 172a90 34 0 0 1 152 -48a80 80 0 0 1 -152 48z','#3f3a35',"opacity='.0'")+R(162,60,6,120,'#4b4b52')+P('M172 120q70 -34 140 0','none',"stroke='#2c3a4b' stroke-width='5' opacity='.7'")+C(212,60,13,'#fff',"opacity='.95'"),defs="<radialGradient id='a' cx='.35' cy='.3' r='.8'><stop stop-color='#c2c2c2'/><stop offset='.6' stop-color='#7d7d7d'/><stop offset='1' stop-color='#333'/></radialGradient><linearGradient id='b' x2='0' y2='1'><stop stop-color='#dff1ff'/><stop offset='.46' stop-color='#7fb2df'/><stop offset='.54' stop-color='#4a4038'/><stop offset='1' stop-color='#cbb391'/></linearGradient>")
cols=['#735244','#c29682','#627a9d','#576c43','#8580b1','#67bdaa','#d67e2c','#505ba6','#c15a63','#5e3c6c','#9dbc40','#e0a32e','#383d96','#469449','#af363c','#e7c71f','#bb5695','#0885a1','#f3f3f2','#c8c8c8','#a0a0a0','#7a7a79','#555','#343434']
S('colour-chart','Color chart','film','colour vfx lighting reference patches environment art',330,226,R(0,0,330,226,'#16151a',10)+''.join(R(14+(i%6)*51.4,14+(i//6)*51,45,45,c,3) for i,c in enumerate(cols)))
# ---- music
S('vinyl','Vinyl record','music','record lp album song',300,300,C(150,150,146,'#17151b')+''.join(C(150,150,r,'none',"stroke='#34303b' stroke-width='2'") for r in range(66,140,11))+C(150,150,52,'#e5533d')+C(150,150,7,'#fff')+P('M150 14A136 136 0 0 1 270 86L196 128A52 52 0 0 0 150 98z','#fff',"opacity='.13'")+T('SIDE A',150,134,17,'Bungee','#ffe9c9')+T('33 rpm',150,180,18,'Brush','#ffe9c9'))
S('cassette','Mixtape','music','cassette tape retro mix',330,214,R(0,0,330,214,'#f27b4b',14)+R(24,20,282,124,'#fdf3dc',8)+R(24,92,282,16,'#36a8a0')+R(24,108,282,16,'#f3c52f')+T('mixtape for you',165,58,34,'Brush',INK)+R(80,72,170,48,'#2a2730',24)+C(108,96,17,'#fdf3dc')+C(222,96,17,'#fdf3dc')+C(108,96,6,'#2a2730')+C(222,96,6,'#2a2730')+P('M84 214L98 166H232L246 214z','#c95a2f')+C(124,190,6,'#2a2730')+C(206,190,6,'#2a2730'))
S('on-repeat','On repeat','music','loop song again',250,250,C(125,125,121,'#1fa463')+P('M66 126a59 59 0 0 1 102 -40M184 126a59 59 0 0 1 -102 40','none',"stroke='#fff' stroke-width='14' stroke-linecap='round'")+P('M178 58v42h-42zM72 194v-42h42z','#fff')+T('ON',125,122,28,'Bungee','#fff')+T('REPEAT',125,148,22,'Bungee','#fff'))
S('turn-it-up','Turn it up','music','loud volume bass',330,190,P('M20 20H310L330 95L310 170H20L0 95z','#ff3d7f')+T('TURN IT',165,86,52,'Bungee','#fff')+T('UP!',165,148,60,'Bungee','#ffe14d'))
S('headphones-mood','In my own world','music','headphones mood listening',300,250,P('M52 168V130a98 98 0 0 1 196 0V168','none',"stroke='#2a2730' stroke-width='20'")+R(26,138,50,84,'#7a4bff',20)+R(224,138,50,84,'#7a4bff',20)+T('in my own',150,152,34,'Brush','#5736c9')+T('world',150,190,42,'Brush','#5736c9'))
S('goosebumps','Goosebumps','music','chills emotion',320,140,P('M30 70a50 50 0 0 1 60 -48a70 40 0 0 1 110 -4a56 44 0 0 1 86 32a40 40 0 0 1 -10 74a60 30 0 0 1 -90 4a70 30 0 0 1 -104 -2a50 40 0 0 1 -52 -56z','#8fd8ff')+T('goosebumps',160,88,50,'Brush','#143a66'))
# ---- books
S('must-read','Must read bookmark','books','book recommend',150,330,P('M10 0H140V324L75 270L10 324z','#c8372d')+R(24,14,102,3,'#ffe9c9')+T('MUST',75,86,38,'Bungee','#ffe9c9')+T('READ',75,126,38,'Bungee','#ffe9c9')+P(star(75,190,30),'#f3c52f'))
S('one-more','One more chapter','books','reading night book',330,220,P('M165 40C120 10 60 10 14 26V196C60 180 120 182 165 210C210 182 270 180 316 196V26C270 10 210 10 165 40z','#fbf4df',"stroke='#6b3f1d' stroke-width='9' stroke-linejoin='round'")+P('M165 40V210','none',"stroke='#cdb98d' stroke-width='5'")+T('one more',90,96,34,'Brush','#6b3f1d')+T('chapter',90,134,34,'Brush','#6b3f1d')+T('then',240,92,32,'Brush','#6b3f1d')+T('sleep',240,128,32,'Brush','#6b3f1d')+P('M226 150a14 14 0 1 0 20 14a17 17 0 0 1 -20 -14z','#e8b62c'))
bk=[('#2f6f8f',30,150,'NOIR'),('#d7913a',26,170,'POEMS'),('#8d3b46',34,140,'ATLAS'),('#4f7a4a',28,176,'MYTHS'),('#3a3560',36,158,'COSMOS')]
b='';x=20
for c,w,h,t in bk: b+=R(x,200-h,w,h,c,3)+R(x,200-h+12,w,4,'#f4e7c6')+R(x,184,w,4,'#f4e7c6')+T(t,x+w/2,200-h/2+5,15,'Arch','#f4e7c6',f"font-weight='700' transform='rotate(90 {x+w/2} {200-h/2})'"); x+=w+3
S('book-stack','Row of books','books','shelf library spines',210,214,b+R(8,200,194,12,'#7b4a25',4))
S('page-turner','Page turner','books','exciting book quick',260,260,C(130,130,126,'#f3c52f')+C(130,130,112,'none',"stroke='#7a4b05' stroke-width='4'")+T('Page',130,122,64,'Abril','#4c2d02')+T('turner',130,178,64,'Abril','#4c2d02'))
S('made-me-cry','Made me cry','books','sad tears emotion',250,300,P('M125 6C70 100 14 150 14 200a111 94 0 0 0 222 0C236 150 180 100 125 6z','#4aa3f0')+P('M52 196a72 60 0 0 0 44 52','none',"stroke='#fff' stroke-width='10' stroke-linecap='round' opacity='.75'")+T('made me',125,178,40,'Brush','#fff')+T('cry',125,226,58,'Brush','#fff'))
# ---- journal bits
def tape(name,label,bg,pat,keys,w=360):
    z=lambda x,s:' '.join(f'L{x+(s*7 if i%2 else 0)} {i*7.1:.1f}' for i in range(9))
    d='M0 0'+f'L{w} 0'+' '.join(f'L{w-(7 if i%2 else 0)} {i*7.1:.1f}' for i in range(9))+'L0 57'+' '.join(f'L{(7 if i%2 else 0)} {57-i*7.1:.1f}' for i in range(9))+'z'
    S(name,label,'journal','washi tape strip '+keys,w,57,f"<clipPath id='c'><path d='{d}'/></clipPath><g clip-path='url(#c)' opacity='.93'>{R(0,0,w,57,bg)}{pat}</g>",False)
tape('tape-stripes','Striped tape','#fbf1dc',''.join(P(f'M{i*28-60} 57l40 -57h14l-40 57z','#e4604e') for i in range(18)),'red stripes')
tape('tape-dots','Dotted tape','#2f8f8a',''.join(C(12+i*24,14 if i%2 else 42,6.5,'#fdf3dc') for i in range(16)),'teal dots')
tape('tape-gingham','Gingham tape','#fff',''.join(R(i*28,0,14,57,'#f0a13a',0,"opacity='.55'") for i in range(14))+''.join(R(0,i*28,360,14,'#f0a13a',0,"opacity='.55'") for i in range(3)),'orange check')
tape('tape-stars','Starry tape','#23366e',''.join(P(star(18+i*30,18 if i%2 else 39,8 if i%3 else 11),'#f6d77a') for i in range(12)),'night blue stars')
tape('tape-film','Film tape','#1b181d',''.join(R(10+i*24,y,12,10,'#f4f1e6',2) for i in range(16) for y in (6,41)),'film perforation black')
tape('tape-gold','Gold tape','url(#g)','','gold metal shiny')
s=open('stk/own/tape-gold.svg').read().replace('<defs></defs>',"<defs><linearGradient id='g' x2='1' y2='.3'><stop stop-color='#b57f0c'/><stop offset='.25' stop-color='#f7dd8b'/><stop offset='.45' stop-color='#d29a14'/><stop offset='.65' stop-color='#fff2bd'/><stop offset='1' stop-color='#c08a12'/></linearGradient></defs>"); open('stk/own/tape-gold.svg','w').write(s)
tape('tape-hearts','Heart tape','#ffd9e0',''.join(P(f'M{20+i*32} {36 if i%2 else 30}c-14 -12 -10 -22 -2 -20q2 0 3 4q2 -4 5 -4c8 0 9 9 -6 20z','#e0416a') for i in range(11)),'pink love')
tape('tape-kraft','Kraft tape','#c69c6d',''.join(P(f'M0 {random.uniform(0,57):.0f}H360','none',"stroke='#a97f50' stroke-width='1' opacity='.4'") for _ in range(12)),'brown paper plain')
S('coffee-ring','Coffee ring','journal','stain cup mug',260,260,"<g opacity='.62' fill='none' stroke='#6b3f1d'>"+"<path d='M130 18a112 112 0 1 0 60 20' stroke-width='11' opacity='.8'/><path d='M126 26a104 104 0 1 0 74 26' stroke-width='4' opacity='.7'/><path d='M60 206a104 104 0 0 0 120 18' stroke-width='16' opacity='.35'/></g>"+C(222,42,5,'#6b3f1d',"opacity='.5'")+C(238,66,3,'#6b3f1d',"opacity='.5'"),False)
S('paper-clip','Paper clip','journal','attach metal',90,220,P('M62 60V160a20 20 0 0 1 -40 0V48a32 32 0 0 1 60 0V168','none',"stroke='#7f8a99' stroke-width='9' stroke-linecap='round'")+P('M60 60V160a20 20 0 0 1 -36 6','none',"stroke='#dfe6ee' stroke-width='3' stroke-linecap='round'"),False)
def pin(name,label,c,d,keys): S(name,label,'journal','push pin '+keys,110,130,P('M58 84L74 128','none',"stroke='#8b93a0' stroke-width='6' stroke-linecap='round'")+C(52,54,46,d)+C(48,48,42,c)+C(34,32,12,'#fff',"opacity='.6'"),False)
pin('pin-red','Red pin','#e2443a','#9d1f18','red');pin('pin-blue','Blue pin','#3b82e0','#1b4a91','blue');pin('pin-yellow','Yellow pin','#f6cb3c','#b57f0c','yellow')
S('polaroid','Instant photo frame','journal','polaroid picture frame',280,330,P('M0 0H280V330H0zM20 20V258H260V20z','#fbfaf5',"fill-rule='evenodd'")+P('M20 20H260V258H20z','none',"stroke='#d9d6cb' stroke-width='2'"),False)
S('photo-corner','Photo corners','journal','scrapbook album frame',300,220,P('M0 0H64L0 64zM300 0V64L236 0zM0 220V156L64 220zM300 220H236L300 156z','#26222b'),False)
S('torn-paper','Torn paper','journal','note scrap paper',320,200,P('M6 10L40 4L90 12L150 5L210 11L270 4L314 10L310 60L316 110L309 160L314 188L286 194L262 186L236 197L204 188L176 198L142 187L110 197L80 188L50 197L24 188L4 194L10 140L3 90z','#fbf6e6')+''.join(P(f'M22 {y}H298','none',"stroke='#b9cbe0' stroke-width='2'") for y in range(48,180,28)),False)
S('sticky-note','Sticky note','journal','memo yellow note',230,230,P('M4 4H226V170L176 226H4z','#ffe26a')+P('M176 226V178Q178 170 188 170H226z','#e0b93a')+R(4,4,222,34,'#f7d54d'),False)
S('bubble','Speech bubble','journal','talk quote comic',300,220,P('M150 6C230 6 294 44 294 96S230 186 150 186Q134 186 118 183Q92 208 54 214Q76 190 74 170C32 154 6 128 6 96C6 44 70 6 150 6z','#fff',f"stroke='{INK}' stroke-width='8' stroke-linejoin='round'"))
def doodle(name,label,d,c,w,h,keys,sw=11): S(name,label,'journal','doodle hand drawn '+keys,w,h,P(d,'none',f"stroke='{c}' stroke-width='{sw}' stroke-linecap='round' stroke-linejoin='round'"),False)
doodle('arrow-curl','Curly arrow','M14 120C60 20 140 10 150 60C156 100 96 104 104 66C114 22 210 20 262 84M262 84L222 82M262 84L256 42','#e2443a',280,140,'point')
doodle('arrow-swoop','Swoop arrow','M12 20C60 130 160 150 250 96M250 96L208 88M250 96L232 134','#1f4fa3',264,150,'point')
doodle('circle-scribble','Scribbled circle','M210 30C120 -6 14 30 14 86C14 140 130 160 218 132C300 104 300 40 214 24C150 12 70 22 34 54','#e2443a',300,160,'ring highlight',9)
doodle('underline','Double underline','M10 20C90 8 200 10 310 16M30 44C120 32 200 34 290 40','#1f4fa3',320,58,'line',10)
doodle('crown','Crown','M20 130L10 40L70 86L110 14L150 86L210 40L200 130z','#e0a315',220,146,'king queen best')
doodle('heart-doodle','Heart doodle','M110 176C30 116 8 82 16 50C28 8 88 10 110 56C132 10 192 8 204 50C212 82 190 116 104 180','#e0416a',220,192,'love')
doodle('spark','Spark lines','M90 14V60M36 36L66 72M144 36L114 72M12 92L56 98M168 92L124 98','#e0a315',180,112,'pop shine')
S('highlight-yellow','Yellow highlighter','journal','marker swipe',330,60,P('M6 14C90 4 230 10 324 6L318 50C220 46 110 56 10 52z','#ffe14d',"opacity='.6'"),False)
S('highlight-pink','Pink highlighter','journal','marker swipe',330,60,P('M6 14C90 4 230 10 324 6L318 50C220 46 110 56 10 52z','#ff7fb0',"opacity='.55'"),False)
S('sparkles-gold','Gold sparkles','journal','shine magic star',240,220,''.join(P(f'M{x} {y-r}Q{x+r*.12} {y-r*.12} {x+r} {y}Q{x+r*.12} {y+r*.12} {x} {y+r}Q{x-r*.12} {y+r*.12} {x-r} {y}Q{x-r*.12} {y-r*.12} {x} {y-r}z','#f0b92a') for x,y,r in [(96,112,86),(196,52,42),(188,176,34)]))
wax='M'+'L'.join(f'{120+(103+4*math.sin(math.radians(a*5))+3.5*math.sin(math.radians(a*9+40))+2*math.sin(math.radians(a*14)))*math.cos(math.radians(a)):.1f} {120+(103+4*math.sin(math.radians(a*5))+3.5*math.sin(math.radians(a*9+40))+2*math.sin(math.radians(a*14)))*math.sin(math.radians(a)):.1f}' for a in range(0,360,2))+'z'
S('wax-seal','Wax seal','journal','letter red envelope',240,240,P(wax,'#a51d24')+C(120,120,78,'#8a141b')+C(120,120,74,'#b4252d')+P(star(120,118,52,.46),'#8a141b')+P(star(118,115,50,.46),'#cf3d44')+P('M44 92A84 84 0 0 1 96 42','none',"stroke='#f0868b' stroke-width='7' stroke-linecap='round' opacity='.7'"),False)
def post(name,label,bg,art,val):
    n=''.join(C(x,y,8,'#000') for x in range(0,221,22) for y in (0,264))+''.join(C(x,y,8,'#000') for y in range(0,265,22) for x in (0,220))
    S(name,label,'journal','postage stamp travel letter',220,264,f"<mask id='m'><rect width='220' height='264' fill='#fff'/>{n}</mask><g mask='url(#m)'>{R(0,0,220,264,'#fbf6e6')}{R(20,20,180,224,bg)}<clipPath id='q'><rect x='20' y='20' width='180' height='224'/></clipPath><g clip-path='url(#q)'>{art}</g></g>"+T(val,172,54,30,'Abril','#fff'),False)
post('stamp-mountain','Mountain stamp','#f2a65a',C(110,110,34,'#fff0c2')+P('M10 210L80 110L120 170L160 120L220 210V250H10z','#7d4a6d')+P('M10 236L70 180L130 226L170 196L220 236V250H10z','#3f2a4f'),'7c')
post('stamp-moon','Moon stamp','#1c2b57',C(100,120,46,'#f6e7b8')+C(82,106,8,'#dcc98f')+C(114,134,11,'#dcc98f')+P('M20 210q45 -18 90 0t90 0v40h-180z','#0f1a38')+''.join(P(star(x,y,7),'#f6e7b8') for x,y in [(42,56),(60,178),(170,92),(160,176)]),'9c')
post('stamp-city','City stamp','#5fb8b0',P('M20 244V150h30v-40h34v60h20V80h38v90h22v-44h36v118z','#17404a')+''.join(R(x,y,7,9,'#ffe08a') for x,y in [(58,122),(70,122),(58,142),(112,94),(126,94),(112,116),(126,136),(172,140),(186,160)]),'5c')
wv=''.join(P(f'M168 {y}q18 -12 36 0t36 0t36 0t36 0','none',"stroke='#3a3a44' stroke-width='5'") for y in (58,80,102,124))
S('postmark','Postmark','journal','post travel ink date',330,180,f"<g opacity='.75'>{C(90,90,80,'none',chr(115)+'troke="#3a3a44" stroke-width="6"')}{C(90,90,56,'none','stroke="#3a3a44" stroke-width="3"')}{wv}</g>"+T('24 DEC',90,98,24,'Arch','#3a3a44',"font-weight='750'"),False)
for i,(n,l,s,bg,fg) in enumerate([('label-inspo','Inspiration label','inspiration','#1d1b22','#fff'),('label-mood','Mood label','mood','#c8372d','#fff'),('label-idea','Idea label','big idea','#f3c52f','#1d1b22'),('label-lighting','Lighting label','lighting','#23743f','#fff'),('label-colour','Color label','color','#1f4fa3','#fff'),('label-todo','To do label','to do','#f27b4b','#1d1b22')]):
    w=60+len(s)*27; S(n,l,'journal','label tag word '+s,w,66,R(0,0,w,66,bg,7)+T(s,w/2,46,44,'Arch',fg,"font-weight='700' style='font-stretch:84%'"))
json.dump(out,open('stk/own.json','w'));print(len(out))
