'use strict';
/* A plain text list in, cards out: every line is looked up on the film, book, music or video sites and the best match is offered. */
const List = (() => {
  const me = { on: false }, enc = encodeURIComponent; let ui = {}, rows = [], run = 0, set = null;
  const TYPES = { auto: 'Work it out', movie: 'Films', book: 'Books', song: 'Songs', album: 'Albums', youtube: 'YouTube videos' }, ONEOF = { movie: 'Film', book: 'Book', song: 'Song', album: 'Album', youtube: 'YouTube' };
  const HEADS = [['movie', /^(films?|movies?|cin[eé]ma|s[eé]ries?|tv|shows?|watchlist|watched|to watch|[aà] voir)$/], ['book', /^(books?|livres?|novels?|romans?|reading|to read|[aà] lire|comics|bd|manga)$/], ['album', /^(albums?|vinyls?|lps?|disques?)$/], ['song', /^(music|musique|songs?|tracks?|chansons?|singles?|to listen|[aà] [eé]couter)$/], ['youtube', /^(youtube|videos?|vid[eé]os?)$/]];
  const typeOf = (t) => (HEADS.find((h) => h[1].test(t.trim().toLowerCase())) || [])[0];

  /* ---------- reading the list ---------- */
  me.read = (text, kind = 'auto') => {
    const out = []; let now = '';
    for (const raw of text.split(/\r?\n/)) {
      let t = raw.replace(/[\u200b\ufeff]/g, '').trim(); if (!t || /^[-=_*~]{3,}$/.test(t)) continue;
      const url = (t.match(/https?:\/\/[^\s<>)\]]+/) || [])[0]; if (url && knownLink(url)) { out.push({ raw: t, url: knownLink(url) }); continue; }
      const hash = /^#{1,6}\s+/.test(t); t = t.replace(/^#{1,6}\s+/, '').replace(/^(?:[-*•‣◦–—+·]\s+)+/, '').replace(/^\[[ xX✓]?\]\s*/, '').replace(/^\(?\d{1,3}[.)]\s+/, '').replace(/\*\*|__/g, '').trim(); if (!t) continue;
      const head = t.replace(/:$/, '').trim(), k = typeOf(head); if (k) { now = k; continue; } if (hash || /:$/.test(t)) { now = ''; continue; }
      const r = { raw: t, kind: kind !== 'auto' ? kind : now }, pre = t.match(/^([\p{L} ]{2,9})\s*:\s+(.+)$/u); if (pre && typeOf(pre[1])) { r.kind = typeOf(pre[1]); t = pre[2]; }
      const st = t.match(/\s*[-–—(,]?\s*(\d(?:[.,]\d)?)\s*\/\s*(5|10)\)?\s*$/), sy = t.match(/\s*[-–—(]?\s*([★⭐]{1,5})(½?)[☆]*\)?\s*$/u); // "4.5/5", "8/10" or stars become your rating
      if (st) { const v = +st[1].replace(',', '.') / (st[2] === '10' ? 2 : 1); if (v <= 5) { r.stars = Math.round(v * 2) / 2; t = t.slice(0, st.index); } } else if (sy) { r.stars = Math.min(5, [...sy[1]].length + (sy[2] ? 0.5 : 0)); t = t.slice(0, sy.index); }
      const y = t.match(/\s*[([]((?:18|19|20)\d\d)[)\]]/) || t.match(/\s*[,–—-]\s*((?:18|19|20)\d\d)\s*$/); if (y && t.replace(y[0], '').trim()) { r.year = y[1]; t = t.replace(y[0], ' '); }
      t = t.replace(/\s+/g, ' ').replace(/^["“«\s]+|["”»\s,;]+$/g, '').trim(); if (!t) continue;
      r.text = t; r.ways = [{ title: t }]; // the ways a line can be split into a title and a maker
      const dash = t.split(/\s+[-–—|]\s+/); if (dash.length === 2) r.ways.push({ title: dash[0], by: dash[1] }, { title: dash[1], by: dash[0] });
      const by = t.match(/^(.+)\s+(?:by|par|directed by)\s+(.+)$/i) || t.match(/^(.+?),\s+([^,]+)$/); if (by) r.ways.push({ title: by[1], by: by[2] });
      for (const w of r.ways) w.title = w.title.replace(/^["“«\s]+|["”»\s]+$/g, '');
      out.push(r);
    }
    return out.slice(0, 200);
  };

  /* ---------- how well a result fits a line ---------- */
  const flat = (s) => plain(String(s || '')).replace(/&/g, ' and ').replace(/['’`]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const NUM = { ii: '2', iii: '3', iv: '4', two: '2', three: '3', one: '1' };
  function like(a, b) { a = flat(a); b = flat(b); if (!a || !b) return 0; if (a === b) return 1; const f = (s) => s.split(' ').filter((w, i, l) => l.length < 2 || !/^(the|a|an|le|la|les|un|une)$/.test(w)).map((w) => NUM[w] || w), x = f(a), y = f(b); if (x.join(' ') === y.join(' ')) return 0.98; const rest = [...y]; let n = 0; for (const w of x) { const i = rest.indexOf(w); if (i >= 0) { n++; rest.splice(i, 1); } } return (2 * n) / (x.length + y.length) * 0.96; }
  const bare = (t) => String(t).replace(/\s*[([][^)\]]*[)\]]\s*$/, '').replace(/\s*:\s+.*$/, (m) => (m.length > 3 ? '' : m));
  function grade(row, c, at) {
    let best = 0; for (const w of row.ways) { const t = Math.max(...[c.title, ...(c.alts || [])].map((x) => Math.max(like(w.title, x), like(w.title, bare(x)) * 0.97))); const s = w.by ? (c.by ? t * 0.72 + Math.max(like(w.by, c.by), flat(c.by).includes(flat(w.by)) || flat(w.by).split(' ').pop() === flat(c.by).split(' ').pop() ? 0.95 : 0) * 0.28 : t * 0.86) : t; best = Math.max(best, s); }
    if (row.year && c.year) best += row.year === String(c.year) ? 0.12 : Math.abs(row.year - c.year) < 2 ? 0.02 : -0.3;
    return best - at * 0.012;
  }

  /* ---------- the sites ---------- */
  class Ask extends Error { constructor(site, url) { super(site); this.site = site; this.url = url; } } // the site wants an answer from a person first
  const json = async (url) => { const r = await hb.find.json(url); if (!r.json && !r.check && !r.status) throw new Error('offline'); return r; };
  function boxd(j) { // take films out of the answer, whatever its exact shape
    const out = [], seen = new Set(), walk = (o) => {
      if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(walk);
      const link = Object.values(o).find((v) => typeof v === 'string' && /^(?:https:\/\/letterboxd\.com)?\/film\/[\w-]+\/?$/.test(v)), name = o.name || o.title || o.filmName, slug = link ? link.match(/\/film\/([\w-]+)/)[1] : name && typeof o.slug === 'string' && /^[\w-]+$/.test(o.slug) && !/^(director|actor)/.test(o.type || '') ? o.slug : '';
      if (slug && name && !seen.has(slug)) { seen.add(slug); const pic = [o.image125, o.image150, o.posterUrl, o.poster, o.image].find((v) => typeof v === 'string' && /^https:/.test(v)); out.push({ kind: 'movie', site: 'Letterboxd', url: `https://letterboxd.com/film/${slug}/`, title: name, alts: [o.originalName, o.original_title].filter(Boolean), year: o.releaseYear || o.year || '', by: [].concat(o.directors || []).map((d) => d?.name || d).filter((d) => typeof d === 'string').join(', '), thumb: pic || '' }); return; }
      Object.values(o).forEach(walk);
    }; walk(j); return out;
  }
  let boxdOff = 0;
  async function films(q) {
    if (Date.now() > boxdOff) { try { const r = await json('https://letterboxd.com/s/autocompletefilm?limit=8&q=' + enc(q)); if (r.json) return boxd(r.json); boxdOff = Date.now() + 120000; } catch (e) { if (!navigator.onLine) throw e; boxdOff = Date.now() + 120000; } }
    // Letterboxd is not answering searches: Wikidata knows the Letterboxd address of most films
    const s = await json('https://www.wikidata.org/w/api.php?action=query&list=search&format=json&srlimit=8&srsearch=' + enc('haswbstatement:P6127 ' + q)), ids = (s.json?.query?.search || []).map((x) => x.title).filter((x) => /^Q\d+$/.test(x)); if (!ids.length) return [];
    const e = (await json(`https://www.wikidata.org/w/api.php?action=wbgetentities&format=json&props=labels|aliases|claims&languages=en|fr|nl&ids=${ids.join('|')}`)).json?.entities || {}, val = (x, p) => x.claims?.[p]?.map((c) => c.mainsnak?.datavalue?.value).filter(Boolean) || [];
    return ids.map((i) => e[i]).filter((x) => x && val(x, 'P6127')[0]).map((x) => { const names = [...Object.values(x.labels || {}), ...Object.values(x.aliases || {}).flat()].map((l) => l.value); return { kind: 'movie', site: 'Letterboxd', url: `https://letterboxd.com/film/${val(x, 'P6127')[0]}/`, title: x.labels?.en?.value || names[0] || '', alts: names, year: (val(x, 'P577').map((d) => (d.time || '').slice(1, 5)).sort()[0]) || '', by: '', thumb: '' }; });
  }
  async function books(q) {
    if (set.books === 'hardcover') { const r = await hb.find.links('https://hardcover.app/search?q=' + enc(q), '/books/'); const l = r.out.filter((x) => x.title && /\/books\/[^/]+$/.test(x.url)).map((x) => ({ kind: 'book', site: 'Hardcover', url: x.url, title: x.title, by: x.by, year: '', thumb: x.thumb })); if (l.length) return l; if (isCheck(r.html || '', r.at)) throw new Ask('Hardcover', r.at); }
    const r = await json('https://www.goodreads.com/book/auto_complete?format=json&q=' + enc(q)).catch((e) => { if (!navigator.onLine) throw e; return {}; });
    if (Array.isArray(r.json) && r.json.length) return r.json.filter((b) => b.bookUrl).map((b) => ({ kind: 'book', site: 'Goodreads', url: new URL(b.bookUrl, 'https://www.goodreads.com').href.split('?')[0], title: b.bookTitleBare || b.title, alts: [b.title], by: b.author?.name || '', year: '', thumb: String(b.imageUrl || '').replace(/\._S[XY]\d+_/, ''), many: +b.ratingsCount || 0 }));
    const o = await json('https://openlibrary.org/search.json?limit=8&fields=key,title,author_name,first_publish_year,cover_i&q=' + enc(q)); return (o.json?.docs || []).map((b) => ({ kind: 'book', site: 'Open Library', url: 'https://openlibrary.org' + b.key, title: b.title, by: (b.author_name || [])[0] || '', year: b.first_publish_year || '', thumb: b.cover_i ? `https://covers.openlibrary.org/b/id/${b.cover_i}-L.jpg` : '' }));
  }
  async function music(q, kind) {
    const what = kind === 'album' ? 'album' : 'track';
    if (set.music === 'spotify') { const r = await hb.find.links(`https://open.spotify.com/search/${enc(q)}/${what}s`, `/${what}/`); const l = r.out.filter((x) => x.title && musicId(x.url)).map((x) => ({ kind, site: 'Spotify', url: knownLink(x.url), title: x.title, by: x.by, year: '', thumb: x.thumb })); if (l.length) return l; }
    const r = await json(`https://api.deezer.com/search/${what}?limit=10&q=` + enc(q)); return (r.json?.data || []).map((t) => ({ kind, site: 'Deezer', url: `https://www.deezer.com/${what}/${t.id}`, title: t.title, by: t.artist?.name || '', year: '', secs: what === 'track' ? t.duration || 0 : 0, thumb: t.album?.cover_big || t.cover_big || t.album?.cover_medium || t.cover_medium || '' }));
  }
  me.tubes = (html) => { // videos on a YouTube results page
    const i = html.indexOf('ytInitialData = '); if (i < 0) return []; let j; try { j = JSON.parse(html.slice(i + 16, html.indexOf(';</script>', i))); } catch { return []; }
    const out = [], say = (t) => t?.simpleText || (t?.runs || []).map((r) => r.text).join(''), walk = (o) => { if (!o || typeof o !== 'object' || out.length > 9) return; const v = o.videoRenderer; if (v?.videoId) out.push({ kind: 'youtube', site: 'YouTube', url: 'https://www.youtube.com/watch?v=' + v.videoId, title: say(v.title), by: say(v.ownerText || v.longBylineText), year: '', thumb: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg` }); else Object.values(o).forEach(walk); }; walk(j); return out;
  };
  async function tubes(q) { const u = 'https://www.youtube.com/results?hl=en&search_query=' + enc(q), r = await hb.page.read(u, true); if (r.check || isCheck(r.html || '', r.url || u)) throw new Ask('YouTube', u); return me.tubes(r.html || ''); }
  const SITES_OF = { movie: films, book: books, song: (q) => music(q, 'song'), album: (q) => music(q, 'album'), youtube: tubes };

  async function lookUp(row, kind) { // try the whole line first, then its parts
    const asks = [...new Set([row.ways.length > 1 && kind !== 'movie' && kind !== 'youtube' ? row.text.replace(/\s+[-–—|]\s+|\s+(?:by|par)\s+|,\s+/gi, ' ') : row.text, ...row.ways.slice(1).map((w) => w.title), bare(row.text)])].filter(Boolean).slice(0, 4), all = [];
    for (const q of asks) { (await SITES_OF[kind](q)).forEach((c, i) => { if (c.title && !all.some((o) => o.url === c.url)) all.push({ ...c, s: grade(row, c, i) }); }); if (all.some((c) => c.s > 0.86)) break; }
    const w = row.text.split(' '); if (!all.length && w.length > 2) (await SITES_OF[kind](w.slice(0, w[0].length > 3 ? 1 : 2).join(' '))).forEach((c, i) => all.push({ ...c, s: grade(row, c, i) })); // a typo further on in the line
    return all;
  }
  async function find(row) {
    if (row.url) { const k = musicId(row.url) ? (/:album:/.test(musicId(row.url)) ? 'album' : 'song') : videoId(row.url) ? 'youtube' : /\/film\/|boxd\.it/.test(row.url) ? 'movie' : 'book'; row.found = [{ kind: k, site: hostOf(row.url), url: row.url, title: row.raw.replace(/https?:\/\/\S+/, '').trim() || row.url.replace(/^https?:\/\/(www\.)?/, ''), by: '', year: '', thumb: '', s: 1 }]; row.at = 0; row.state = 'ok'; return; }
    const kinds = row.kind ? [row.kind] : ['movie', 'book', 'song'], bias = { movie: 0.03, book: 0.015 }; let ask = null, down = 0;
    const got = (await Promise.all(kinds.map((k) => lookUp(row, k).catch((e) => { if (e instanceof Ask) ask = e; else down++; return []; })))).flat();
    if (!row.kind) for (const c of got) c.s += bias[c.kind] || 0;
    row.found = got.filter((c) => c.s > 0.42).sort((a, b) => b.s - a.s).slice(0, 8); row.at = 0; row.ask = null;
    const [a, b] = row.found; row.state = a ? (a.s < 0.8 || (!row.year && !row.kind && b && b.kind !== a.kind && a.s - b.s < 0.02 && flat(a.title) !== flat(b.title)) ? 'unsure' : 'ok') : ask ? 'ask' : down === kinds.length ? 'down' : 'none'; if (ask) row.ask = ask; row.use = !!a;
  }

  /* ---------- the panel ---------- */
  const words = (c) => [c.year, c.by].filter(Boolean).join(', ');
  function paintRow(row) {
    const r = row.node; r.replaceChildren(); r.className = 'res ' + (row.state || 'wait'); const c = row.found?.[row.at];
    const pic = el('div', 'pic ' + (c ? c.kind : ''), r); if (c?.thumb) { const i = el('img', '', pic); i.src = c.thumb; i.alt = ''; i.onerror = () => i.remove(); }
    const t = el('div', 'txt', r); el('div', 'raw', t).textContent = row.raw;
    if (!row.state) { el('div', 'sub', t).textContent = 'Looking'; return; }
    if (c) {
      el('div', 'ttl', t).textContent = c.title; el('div', 'sub', t).textContent = [ONEOF[c.kind], words(c), c.site].filter(Boolean).join(' / ');
      if (row.state === 'unsure') el('div', 'warn', t).textContent = 'Not a sure match. Check this one.';
      const use = el('input', '', r); use.type = 'checkbox'; use.checked = row.use; use.setAttribute('aria-label', 'Add ' + c.title); use.onchange = () => { row.use = use.checked; count(); };
    } else {
      const s = el('div', 'warn', t); s.textContent = row.state === 'ask' ? `${row.ask.site} wants you to answer something first.` : row.state === 'down' ? (navigator.onLine ? 'The site did not answer.' : 'No internet connection.') : 'Nothing found.';
      if (row.state === 'ask') { const b = el('button', 'line', t); b.textContent = `Open ${row.ask.site}`; b.onclick = () => { const u = row.ask.url; me.close(); openPanel(u); toast('Answer the question in the panel, then open List again and choose Find cards.'); }; }
    }
    const alt = el('div', 'alt', t); if ((row.found?.length || 0) > 1) { const s = el('select', '', alt); s.setAttribute('aria-label', 'Other matches'); row.found.forEach((x, i) => { const o = el('option', '', s); o.value = i; o.textContent = `${x.title}${words(x) ? ', ' + words(x) : ''} (${ONEOF[x.kind]})`; }); s.value = row.at; s.onchange = () => { row.at = +s.value; row.state = 'ok'; row.use = true; paintRow(row); count(); }; }
    if (!row.url) { const k = el('select', 'kind', alt); k.setAttribute('aria-label', 'Look for'); for (const x in ONEOF) { const o = el('option', '', k); o.value = x; o.textContent = ONEOF[x]; } k.value = c?.kind || row.kind || 'movie'; const again = async () => { row.kind = k.value; row.state = ''; row.found = []; paintRow(row); count(); await find(row); if (me.on && rows.includes(row)) { paintRow(row); count(); } }; k.onchange = again; if (!c) { const b = el('button', 'line', alt); b.textContent = 'Try again'; b.onclick = again; } }
  }
  function count() { const n = rows.filter((r) => r.use && r.found?.[r.at]).length, left = rows.filter((r) => !r.state).length; ui.add.textContent = left ? `Looking, ${rows.length - left} of ${rows.length}` : n === 1 ? 'Add 1 card' : `Add ${n} cards`; ui.add.disabled = !!left || !n; dress(ui.add); ui.foot.hidden = !rows.length; }
  async function start() {
    const id = ++run; rows = me.read(ui.text.value, set.kind); ui.out.replaceChildren(); if (!rows.length) { ui.foot.hidden = true; el('p', 'dim', ui.out).textContent = 'Write or paste at least one title, one on each line.'; return; }
    for (const r of rows) { r.node = el('div', '', ui.out); paintRow(r); } count(); const todo = [...rows];
    const work = async () => { for (let r; (r = todo.shift()) && id === run; ) { try { await find(r); } catch { r.state = 'down'; r.found = []; } if (id !== run) return; if (me.on) { paintRow(r); count(); } await new Promise((q) => setTimeout(q, 120)); } };
    await Promise.all([work(), work(), work()]);
  }
  function lay(list, x, y, W) { let cx = x, cy = y, high = 0; const gap = 18 * (list[0].grow || 1); for (const i of list) { const b = box(i); if (cx > x && cx + b.w > x + W) { cx = x; cy += high + gap; high = 0; } i.x = cx; i.y = cy; cx += b.w + gap; high = Math.max(high, b.h); } }
  async function add() {
    const name = board, pick = rows.filter((r) => r.use && r.found?.[r.at]), grow = clamp(0.55 / cam.z, 1, 6); if (!pick.length) return;
    const made = pick.map((r) => { const c = r.found[r.at], mus = c.kind === 'song' || c.kind === 'album', it = { id: uid(), type: 'link', url: c.url, host: hostOf(c.url), title: c.title, x: 0, y: 0, fmt: FMT, busy: true }; if (c.by && c.kind !== 'movie') it.by = c.by; if (c.year) it.year = String(c.year); if (c.kind === 'movie') it.film = true; if (c.kind === 'book') it.book = true; if (mus) { it.sound = true; it.music = SERVICE[musicId(c.url)?.split(':')[0]] || c.site; it.clip = musicId(c.url) || ''; } if (c.kind === 'youtube') it.clip = videoId(c.url) || ''; if (r.stars) it.stars = r.stars; it.w = ((c.kind === 'movie' || c.kind === 'book') ? 230 : mus ? 200 : CARD_W) * grow; return it; });
    const thumbs = new Map(made.map((it, i) => [it.id, pick[i].found[pick[i].at].thumb])), wide = Math.max(Math.sqrt(made.reduce((s, i) => s + i.w * i.w * 1.5, 0) * 1.7), made[0].w), at = freeSpot(wide, Math.max(300, wide * 0.6));
    made.forEach((i) => { i.x = at.x; i.y = at.y; }); items.push(...made); sel = new Set(); render(); const tidyUp = () => { made.forEach((i) => { i.grow = grow; }); lay(made, at.x, at.y, wide); made.forEach((i) => { delete i.grow; place(i); }); }; tidyUp(); commit(); me.close(); frame(made, 60, 1.2); toast(made.length === 1 ? 'Making the card.' : `Making ${made.length} cards.`);
    const where = new Map(made.map((i) => [i.id, i.x + ',' + i.y])), todo = [...made], walls = []; let done = 0;
    const work = async () => { for (let m; (m = todo.shift()) && name === board; ) {
      const it = get(m.id); if (!it) continue; delete it.busy; if ((await fillCard(it, null, { quiet: true, hint: it.by })) === 'check') walls.push(m.id); if (name !== board) return; done++;
      const cur = get(m.id), th = thumbs.get(m.id); if (cur && !cur.poster && !cur.image && th) { try { const s = (await hb.media.url(name, th, cur.url)).src; if (name === board && get(m.id)) { get(m.id)[cur.film || cur.book ? 'poster' : 'image'] = s; amend(); } } catch {} }
      if (todo.length) toast(`Making cards, ${done} of ${made.length}.`);
    } };
    await Promise.all([work(), work()]); if (name !== board) return;
    const now = made.map((m) => get(m.id)).filter(Boolean); if (!now.length) return; await new Promise((r) => setTimeout(r, 150));
    if (now.every((i) => where.get(i.id) === i.x + ',' + i.y)) { now.forEach((i) => { i.grow = grow; }); lay(now, at.x, at.y, wide); now.forEach((i) => { delete i.grow; place(i); }); amend(); if (!sel.size && !drag) frame(now, 60, 1.2); }
    const shut = walls.map(get).filter((i) => i && !i.poster && !i.image && !i.busy); // the site wants to see a person: ask once, the rest follows by itself
    if (shut.length) { for (const i of shut) { i.waiting = true; i.text = 'Waiting for you to answer the check from this site.'; } amend(); return passCheck(shut[0]); }
    const bare = now.filter((i) => !i.poster && !i.image).length; toast((now.length === 1 ? 'The card is ready.' : `${now.length} cards are ready.`) + (bare ? ` ${bare} ${bare === 1 ? 'has' : 'have'} no picture yet and will be tried again later.` : ''));
  }
  function build() {
    const p = $('list'); p.replaceChildren(); ui = {};
    const h = el('header', '', p); el('h2', '', h).textContent = 'Cards from a list'; const x = el('button', '', h); x.title = 'Close'; x.setAttribute('aria-label', 'Close'); x.innerHTML = '<svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8"/></svg>'; x.onclick = me.close;
    const body = el('div', 'body', p); ui.text = el('textarea', '', body); ui.text.spellcheck = false; ui.text.setAttribute('aria-label', 'Your list'); ui.text.placeholder = 'One title on each line. For example:\n\nFilms\nParasite (2019) 4.5/5\nStalker\n\nBooks\nDune by Frank Herbert\n\nMusic\nRadiohead - Weird Fishes'; ui.text.value = me.text || ''; ui.text.oninput = () => { me.text = ui.text.value; }; ui.text.onkeydown = (e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); start(); } if (e.key === 'Escape') { e.stopPropagation(); me.close(); } };
    const pick = (label, k, opts) => { const l = el('label', '', body); el('span', '', l).textContent = label; const s = el('select', '', l); for (const o in opts) { const q = el('option', '', s); q.value = o; q.textContent = opts[o]; } s.value = set[k]; s.onchange = () => { set[k] = s.value; hb.settings.set({ list: { books: set.books, music: set.music } }); }; };
    pick('These are', 'kind', TYPES); pick('Books from', 'books', { goodreads: 'Goodreads', hardcover: 'Hardcover' }); pick('Music from', 'music', { deezer: 'Deezer', spotify: 'Spotify' });
    const go = el('button', 'go', body); go.textContent = 'Find cards'; dress(go); go.onclick = start; ui.out = el('div', 'out', body); ui.foot = el('footer', '', p); ui.add = el('button', 'go', ui.foot); ui.add.onclick = add; for (const r of rows) { ui.out.append(r.node = el('div', '', ui.out)); paintRow(r); } count();
  }
  me.song = async (ways, secs, only) => { // the same recording on Deezer or Spotify, or nothing
    if (!set) { const s = (await hb.settings.get()).list || {}; set = { kind: 'auto', books: s.books === 'hardcover' ? 'hardcover' : 'goodreads', music: s.music || (apps.spotify && !apps.deezer ? 'spotify' : 'deezer') }; }
    const row = { text: [ways[0].by, ways[0].title].filter(Boolean).join(' '), ways }, own = set.music, sure = ways[0].by ? 0.8 : 0.9;
    for (const m of [own, own === 'deezer' ? 'spotify' : 'deezer']) {
      let l = []; set.music = m; try { l = await lookUp(row, 'song'); } catch (e) { if (!navigator.onLine) throw e; } finally { set.music = own; }
      for (const c of l) if (secs && c.secs) { const d = Math.abs(secs - c.secs); c.s += d < 4 ? 0.06 : d > 20 ? -0.15 : 0; }
      const best = l.filter((c) => c.kind === 'song').sort((a, b) => b.s - a.s)[0]; if (best && best.s >= sure) return best;
    }
    return null;
  };
  me.open = async () => { if (me.on) return; if (Photo.on) Photo.close(); if (!$('tray').hidden) toggleTray(false); if (!$('panel').hidden) closePanel(); Temps.close(); me.on = true; const s = (await hb.settings.get()).list || {}; set = set || { kind: 'auto', books: s.books === 'hardcover' ? 'hardcover' : 'goodreads', music: s.music === 'spotify' ? 'spotify' : 'deezer' }; if (!me.on) return; $('list').hidden = false; $('listBtn').setAttribute('aria-pressed', true); build(); ui.text.focus(); };
  me.close = () => { if (!me.on) return; me.on = false; $('list').hidden = true; $('listBtn').setAttribute('aria-pressed', false); };
  me.rows = () => rows; me.find = start; me.grade = grade; me.forget = () => { rows = []; run++; };
  return me;
})();
