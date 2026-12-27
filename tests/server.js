const http=require('http'),fs=require('fs');
const film=`<html><head><title>x</title><meta property="og:title" content="Blade Runner 2049 (2017)"><meta property="og:description" content="Thirty years after the events of the first film, a new blade runner unearths a long-buried secret."><meta property="og:image" content="/pic.jpg"><meta name="twitter:label1" content="Directed by"><meta name="twitter:data1" content="Denis Villeneuve"><meta name="twitter:data2" content="4.10 out of 5"><script type="application/ld+json">
/* <![CDATA[ */
{"@type":"Movie","name":"Blade Runner 2049","image":"http://127.0.0.1:8123/poster.jpg","director":[{"@type":"Person","name":"Denis Villeneuve"}],"aggregateRating":{"ratingValue":4.1,"bestRating":5},"releasedEvent":[{"startDate":"2017"}]}
/* ]]> */
</script></head><body><h1>Film page</h1><a href="//www.youtube-nocookie.com/embed/geFtxCSz8xI?rel=0">trailer</a><img src="/pic.jpg" width=300></body></html>`;
const plain=`<html><head><title>Lighting notes for interiors</title></head><body style="font:30px sans-serif;background:#246;color:#fff"><h1>A page without a picture</h1><p>Body text</p><div style="height:3000px"></div></body></html>`;
http.createServer((q,r)=>{const u=q.url;if(u.endsWith('.jpg')){r.setHeader('content-type','image/jpeg');return r.end(fs.readFileSync(__dirname+u))}r.setHeader('content-type','text/html');r.end(u.startsWith('/film')?film:plain)}).listen(8123);
