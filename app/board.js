'use strict';
const $ = (s) => document.getElementById(s);
const el = (tag, cls, parent) => { const n = document.createElement(tag); if (cls) n.className = cls; if (parent) parent.append(n); return n; };
const view = $('view'), world = $('world'), tools = $('tools');
const uid = () => Math.random().toString(36).slice(2, 10);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const VIDEO = /\.(mp4|m4v|mov|webm|mkv|ogv|avi)$/i, IMAGE = /\.(png|jpe?g|gif|webp|avif|bmp|svg)$/i, HTML = /\.html?$/i, AUDIO = /\.(mp3|flac|m4a|wav|og[ga]|opus|aac|wma|aiff?)$/i;
const TONES = { yellow: 'Yellow tape', white: 'White tape', red: 'Red tape', blue: 'Blue tape', green: 'Green tape', none: 'No tape' };
const TOP = 46; // the see-through bar lies over the board
const CARD_W = 340, FMT = 2, BARS = [0, 1.85, 2.39];

let board = '', dir = '', items = [], cam = { x: 0, y: 0, z: 1 }, sel = new Set();
let undo = [], redo = [], last = '[]', clip = [], lastTone = 'yellow', before = null, mouse = null;
const awake = new Set(); // live pages that are really loaded; the others show their saved picture
const baseW = (it) => ((it.film || it.book) && it.poster ? 230 : it.music ? 200 : CARD_W); // a card's natural width; text scales from it
function modern(it) { // cards from before the poster and cover formats keep roughly their old height
  if (it.type === 'link' && !it.busy && !it.waiting && it.fmt !== FMT) {
    const k = baseW(it) / CARD_W; if (it.live) it.cardW = (it.cardW || CARD_W) * k; else it.w *= k;
    it.fmt = FMT;
  }
  return it;
}
const nodes = new Map(); // id -> { root, inner, sig, video }

/* ---------- paths ---------- */
function fileUrl(src) {
  const p = (/^assets\//.test(src) ? dir + '/' + src : src).replace(/\\/g, '/');
  const enc = (s) => s.split('/').map(encodeURIComponent).join('/');
  if (p.startsWith('//')) return 'file:' + enc(p);
  const drive = p.match(/^([a-z]:)(\/.*)$/i);
  return drive ? 'file:///' + drive[1] + enc(drive[2]) : 'file://' + enc(p);
}
const baseName = (p) => String(p).split(/[\\/]/).pop();
const get = (id) => items.find((i) => i.id === id);
const picked = () => items.filter((i) => sel.has(i.id));

/* ---------- saving and undo ---------- */
let saveTimer = 0;
function settled(i) { // a card still being read is kept as it stands, never left out
  if (!i.busy) return i;
  const { busy, ...c } = i;
  return c.title ? c : { ...c, waiting: true, title: c.host, text: 'This card was not finished. Select it and choose Try again.' };
}
const payload = () => JSON.stringify({ items: items.map(settled), view: cam, ...(paper ? { paper } : {}) }, null, 1);
const save = () => { clearTimeout(saveTimer); saveTimer = setTimeout(() => { saveTimer = 0; if (board) hb.boards.save(board, payload()); }, 400); Keep.soon(); };
const saveNow = () => { clearTimeout(saveTimer); saveTimer = 0; if (board) hb.boards.saveSync(board, payload()); };
addEventListener('beforeunload', saveNow);
const snap = () => JSON.stringify(items.map(settled).map(({ t, ...r }) => r));
function commit() {
  pruneGroups();
  for (const i of items) if (i.to) { const left = i.to.filter((t) => get(t.id)); if (!left.length) delete i.to; else if (left.length < i.to.length) i.to = left; } // lines go with the item they led to
  const now = snap();
  if (now !== last) { undo.push(last); if (undo.length > 100) undo.shift(); redo = []; last = now; }
  render(); save();
}
function amend() { last = snap(); render(); save(); } // background results that are not a step of their own
function travel(from, to) {
  if (!from.length) return;
  to.push(last); last = from.pop();
  const times = new Map(items.map((i) => [i.id, i.t]));
  items = JSON.parse(last).map((i) => ({ ...i, t: times.get(i.id) }));
  sel = new Set([...sel].filter(get));
  render(); save();
}

/* ---------- drawing items ---------- */
const lazy = new IntersectionObserver((es) => { for (const e of es) if (e.isIntersecting) { lazy.unobserve(e.target); e.target._load?.(); } }, { root: view, rootMargin: '600px' });

function signature(it) { // what forces an item to be rebuilt
  const { x, y, w, h, t, size, tone, bars, keep, sound, text, fav, stars, to, rot, flip, g, offline, ...rest } = it;
  const on = it.live && awake.has(it.id);
  if (on) delete rest.shot;
  return JSON.stringify([rest, it.type === 'link' ? text : 0, on]);
}
function render() {
  const seen = new Set();
  items.forEach((it, i) => {
    seen.add(it.id);
    let n = nodes.get(it.id);
    const sig = signature(it);
    if (!n || n.sig !== sig) {
      const old = n;
      n = build(it); n.sig = sig; nodes.set(it.id, n);
      if (old) { sizes.unobserve(old.root); old.root.replaceWith(n.root); } else world.append(n.root);
      sizes.observe(n.root);
    }
    n.root.style.zIndex = i + 1;
    place(it, n);
  });
  for (const [id, n] of nodes) if (!seen.has(id)) { sizes.unobserve(n.root); n.root.remove(); nodes.delete(id); }
  $('empty').hidden = items.length > 0 || paper?.kind === 'journal';
  if (filter && [...sel].some((id) => get(id) && hiddenBy(get(id)))) filter = null; // something new was just added that the filter would hide
  paintFilter(); drawLines(); paintSel();
}
function place(it, n = nodes.get(it.id)) {
  const s = n.root.style;
  s.transform = `translate(${it.x}px,${it.y}px)`;
  if (it.type === 'note') {
    const d = n.inner;
    s.width = s.height = '';
    d.style.fontSize = it.size + 'px';
    d.style.width = it.w ? it.w + 'px' : '';
    d.classList.toggle('wrap', !!it.w);
    d.dataset.tone = it.tone; d.classList.toggle('big', !!it.big); d.style.height = it.slot ? it.h + 'px' : '';
    if (!d.classList.contains('edit') && n.txt.textContent !== it.text) n.txt.textContent = it.text;
  } else if (it.type === 'link' && !it.live) {
    s.width = it.w + 'px'; s.height = '';
    n.inner.style.fontSize = (it.w / baseW(it)) * 13.5 + 'px';
  } else { s.width = it.w + 'px'; s.height = it.h + 'px'; }
  if (it.type === 'video' || it.type === 'image') {
    const pct = it.bars ? Math.max(0, (1 - it.w / it.h / it.bars) / 2) * 100 : 0;
    n.inner.classList.toggle('bars', pct > 0);
    n.inner.style.setProperty('--bar', pct + '%');
  }
  if (it.sticker) { n.inner.style.transform = `rotate(${it.rot || 0}deg)${it.flip ? ' scaleX(-1)' : ''}`; return; }
  if (it.type !== 'note') { // golden frame and stars scale with the card
    const kind = n.inner.classList[0];
    s.setProperty('--u', (it.w / (it.type === 'link' ? baseW(it) : 230)) * 13.5 + 'px');
    s.setProperty('--r', { pcard: 0.45, song: 0.55, vcard: 0.9 }[kind] || 0);
    n.root.classList.toggle('fav', !!it.fav);
    n.rate?.(it.stars || 0);
  }
  if (n.video) { n.video.muted = !it.sound; if (it.keep && n.video.paused) n.play?.(); }
}
function box(it) {
  const r = nodes.get(it.id)?.root;
  return { x: it.x, y: it.y, w: r?.offsetWidth || it.w || 1, h: r?.offsetHeight || it.h || 1 };
}

function build(it) {
  const root = el('div', 'item'); root.dataset.id = it.id;
  const n = { root, inner: null };
  if (it.type === 'video') buildVideo(it, n);
  else if (it.type === 'image') buildImage(it, n);
  else if (it.type === 'note') buildNote(it, n);
  else if (it.live) buildLive(it, n);
  else buildCard(it, n);
  if (canRate(it) && !it.busy) buildStars(it, n);
  return n;
}
const starWords = (v) => (v ? `Your rating: ${v} out of 5` : 'Not rated');
function buildStars(it, n) {
  const d = el('div', 'stars', n.inner), on = el('i', '', d);
  let val = 0;
  const show = (v) => { on.style.width = v * 20 + '%'; };
  const at = (e) => { const r = on.parentElement.getBoundingClientRect(), pad = (r.width * 0.45) / 7.65; return clamp(Math.ceil(((e.clientX - r.left - pad) / (r.width - pad * 2)) * 10) / 2, 0.5, 5); };
  n.rate = (v) => { val = v; show(v); d.title = starWords(v) + (v ? '. Click the same star again to clear it.' : ''); d.setAttribute('aria-label', starWords(v)); };
  d.onpointermove = (e) => show(at(e));
  d.onpointerleave = () => show(val);
  d.onclick = (e) => { const v = at(e), cur = get(it.id); if (!cur) return; cur.stars = v === cur.stars ? 0 : v; commit(); };
}
function fault(it, inner, broken) {
  if (inner.querySelector('.fault')) return;
  Keep.gone(it);
  const f = el('div', 'fault', inner);
  const name = baseName(it.src);
  if (broken) { f.textContent = `${name} uses a format that cannot play here. Convert it to MP4 (H.264) and drop it in again.`; return; }
  el('div', '', f).textContent = `${name} has moved or been deleted.`;
  const b = el('button', '', f); b.textContent = 'Find file';
  b.onclick = async () => { const p = await hb.media.locate(it.src); if (p) { const cur = get(it.id); cur.src = p; commit(); keepCopy(cur); } };
}
function buildVideo(it, n) {
  const d = n.inner = el('div', 'media', n.root); d.style.cssText = 'position:relative;height:100%';
  const v = n.video = el('video', '', d);
  v.loop = true; v.muted = !it.sound; v.preload = 'metadata'; v.playsInline = true;
  const s = el('div', 'scrub', d); el('i', '', s); const bar = el('b', '', s);
  const cur = () => get(it.id) || it;
  let over = false, scrubbing = false;
  n.play = () => { d._load?.(); v.play().catch(() => {}); };
  const tick = () => { if (v.duration) bar.style.width = (v.currentTime / v.duration) * 100 + '%'; if (!v.paused || scrubbing) requestAnimationFrame(tick); };
  v.onplay = tick; v.onseeked = tick;
  v.onloadedmetadata = () => { if (!v.videoWidth) return fault(cur(), d, true); v.currentTime = Math.min(it.t || 0.001, v.duration || 0); };
  v.onerror = async () => { if (v.getAttribute('src')) fault(cur(), d, await hb.media.exists(board, it.src)); };
  n.root.onpointerenter = () => { over = true; if (!drag) n.play(); };
  n.root.onpointerleave = () => { over = false; if (cur().keep || scrubbing) return; v.pause(); cur().t = +v.currentTime.toFixed(2); save(); };
  s.onpointerdown = (e) => {
    if (e.button) return;
    e.stopPropagation(); s.setPointerCapture(e.pointerId); scrubbing = true; v.pause(); tick();
    const to = (ev) => { const r = s.getBoundingClientRect(); if (v.duration) v.currentTime = clamp((ev.clientX - r.left) / r.width, 0, 0.999) * v.duration; };
    to(e); s.onpointermove = to;
    s.onpointerup = s.onpointercancel = () => { s.onpointermove = s.onpointerup = s.onpointercancel = null; scrubbing = false; cur().t = +v.currentTime.toFixed(2); save(); if (over || cur().keep) v.play().catch(() => {}); };
  };
  d._load = () => { d._load = null; v.src = fileUrl(it.src); if (cur().keep) v.play().catch(() => {}); };
  lazy.observe(d);
}
function buildImage(it, n) {
  const d = n.inner = el('div', 'media', n.root); d.style.cssText = 'position:relative;height:100%;background:none';
  const i = el('img', '', d); i.draggable = false; i.decoding = 'async';
  i.onerror = () => fault(get(it.id) || it, d, false);
  d._load = () => { d._load = null; i.src = fileUrl(it.src); };
  lazy.observe(d);
}
function buildNote(it, n) {
  const d = n.inner = el('div', it.slot ? 'note slot' : 'note', n.root); d.style.position = 'relative';
  el('div', 'tape', d);
  n.txt = el('div', 'txt', d); n.txt.textContent = it.text; n.txt.spellcheck = false;
}
function pic(cls, src, parent) { const i = el('img', cls, parent); i.draggable = false; i.src = fileUrl(src); i.onerror = () => { const r = i.closest('.item'), it = r && get(r.dataset.id); i.remove(); if (it && cls !== 'face') Keep.gone(it); }; return i; }
function buildPoster(it, n) { // only the poster; the words come up on hover
  const c = n.inner = el('article', 'pcard', n.root);
  pic('', it.poster, c);
  const o = el('div', 'over', c), tr = el('div', 'tr', o), f = el('div', 'info', o);
  el('div', 't', f).textContent = it.title;
  const a = [yearOf(it), it.director || it.by].filter(Boolean).join(', ');
  if (a) el('div', 'm', f).textContent = a;
  if (it.rating) el('div', 'm', f).textContent = `${it.rating} on ${{ 'letterboxd.com': 'Letterboxd', 'goodreads.com': 'Goodreads', 'hardcover.app': 'Hardcover' }[it.host] || it.host}`;
  if (it.text) el('div', 'd', f).textContent = it.text;
  if (it.clip) hoverClip(it, n, tr); else tr.remove();
}
function buildSong(it, n) {
  const c = n.inner = el('article', 'song', n.root), cover = el('div', 'cover', c);
  if (it.image) pic('', it.image, cover);
  const p = el('button', 'play', cover); p.setAttribute('aria-label', 'Play ' + it.title); if (!it.image) cover.classList.add('blank');
  el('div', 't', c).textContent = it.title;
  const m = el('div', 'm', c); if (it.explicit) { const e = el('span', 'e', m); e.textContent = 'E'; e.title = 'Explicit'; }
  m.append(it.by || it.music);
  if (it.audio) playFile(it, n, cover, p); else hoverClip(it, n, cover, p);
}
const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const clock = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}` : Math.floor(s / 60)) + ':' + String(Math.floor(s % 60)).padStart(2, '0');
function ago(date) {
  const d = (Date.now() - new Date(date)) / 864e5; if (!(d >= 0)) return '';
  if (d < 1) return 'today';
  for (const [n, u] of [[365, 'y'], [30.4, 'mo'], [7, 'w'], [1, 'd']]) if (d >= n) return `${Math.floor(d / n)}${u} ago`;
}
function buildClip(it, n) {
  const c = n.inner = el('article', 'vcard', n.root), s = el('div', 'thumb', c);
  if (it.image) pic('', it.image, s);
  if (it.secs) el('div', 'len', s).textContent = clock(it.secs);
  const b = el('div', 'body', c); if (it.avatar) pic('face', it.avatar, b);
  const f = el('div', 'info', b); el('div', 't', f).textContent = it.title;
  const m = el('div', 'm', f); el('span', '', m).textContent = it.by || it.host;
  if (it.views) { const v = el('span', 'v', m); v.textContent = compact.format(it.views); v.title = 'Views when the card was made'; }
  if (it.date && ago(it.date)) el('span', '', m).textContent = ago(it.date);
  hoverClip(it, n, s);
}
function buildCard(it, n) {
  if (!it.busy && !it.waiting) {
    if ((it.film || it.book) && it.poster) return buildPoster(it, n);
    if (it.music) return buildSong(it, n);
    if (it.clip && !it.film) return buildClip(it, n);
  }
  const c = n.inner = el('article', 'card' + (it.film ? ' film' : '') + (it.music ? ' music' : '') + (it.busy ? ' busy' : ''), n.root);
  if (it.busy || it.image || it.clip) {
    const s = el('div', 'shot', c);
    if (it.image) pic('', it.image, s);
    if (it.clip) { el('div', 'has', s); hoverClip(it, n, s); }
  }
  const b = el('div', 'body', c);
  if (it.poster) pic('poster', it.poster, b);
  const f = el('div', 'info', b);
  el('div', 't', f).textContent = it.title || (it.busy ? 'Reading page' : it.host);
  if (it.film) {
    const a = [it.year, it.director].filter(Boolean).join(', ');
    if (a) el('div', 'm', f).textContent = a;
    if (it.rating) el('div', 'm', f).textContent = `${it.rating} on ${it.host === 'letterboxd.com' ? 'Letterboxd' : it.host}`;
  } else if (it.music) {
    if (it.by) el('div', 'm', f).textContent = it.by;
    el('div', 'm', f).textContent = it.music;
  } else el('div', 'm', f).textContent = it.host;
  if (it.text) el('div', 'd', f).textContent = it.text;
}
function hoverClip(it, n, shot, button) { // trailers, web videos and songs play inside the card
  const [kind, id, key] = it.clip.split(':');
  const song = kind === 'sp' || kind === 'dz';
  let frame = null, wait = 0;
  const stop = () => { clearTimeout(wait); frame?.remove(); frame = null; };
  const start = (now) => {
    if (drag || frame || !navigator.onLine) return; // offline: the picture stays
    const loud = !!get(it.id)?.sound;
    if (song && !loud && now !== true) return;
    clearTimeout(wait);
    wait = setTimeout(() => {
      if (song) {
        frame = el('webview'); frame.setAttribute('partition', 'persist:web');
        frame.src = kind === 'dz' ? `https://widget.deezer.com/widget/dark/${id}/${key}?autoplay=true&tracklist=false`
          : new URL(`player.html#spotify:${id}:${key}`, location.href).href;
        const f = frame, show = () => f.classList.add('on'); // the cover stays whole until the player is ready
        if (kind === 'dz') f.addEventListener('did-stop-loading', show);
        else { f.addEventListener('page-title-updated', (e) => { if (e.title === 'player ready') show(); }); f.addEventListener('did-navigate', (e) => { if (/^https/.test(e.url)) f.addEventListener('did-stop-loading', show); }); }
        shot.append(frame); return;
      }
      const mute = loud ? 0 : 1, list = kind === 'yl';
      frame = el('iframe', '', shot); frame.allow = 'autoplay; encrypted-media';
      frame.src = kind === 'vi' ? `https://player.vimeo.com/video/${id}?autoplay=1&muted=${mute}&loop=1&controls=0&title=0&byline=0&portrait=0`
        : `https://www.youtube.com/embed/${list ? 'videoseries' : id}?autoplay=1&mute=${mute}&controls=0&loop=1&${list ? 'list' : 'playlist'}=${id}&playsinline=1&rel=0&disablekb=1&fs=0&iv_load_policy=3`;
      const f = frame; Keep.alive(it.clip).then((ok) => { if (ok || frame !== f) return; stop(); shot.title = 'This video cannot be reached right now, so the saved picture stays.'; });
    }, now === true ? 0 : it.film ? 700 : song ? 350 : 180);
  };
  n.root.onpointerenter = () => start();
  if (button) button.onclick = () => (navigator.onLine ? start(true) : toast('No internet connection, so this cannot play now.'));
  n.root.onpointerleave = stop;
}
function buildLive(it, n) {
  const d = n.inner = el('div', 'live', n.root); d.style.height = '100%';
  const strip = el('div', 'strip', d); el('span', '', strip).textContent = it.title || it.host || baseName(it.src || '');
  if (!it.src && !awake.has(it.id)) { // saved picture: works offline and does not bother the site
    const s = el('div', 'saved', d), shot = it.shot || it.image;
    if (shot) pic('', shot, s);
    const b = el('button', '', s); b.textContent = 'Load page';
    b.onclick = () => { if (!navigator.onLine) return toast('No internet connection, so this stays on the saved picture.'); awake.add(it.id); render(); select([it.id]); };
    return;
  }
  d._load = () => {
    d._load = null;
    const w = n.web = el('webview', '', d);
    w.setAttribute('partition', it.src ? 'persist:local' : 'persist:web');
    w.setAttribute('allowpopups', '');
    w.src = it.src ? fileUrl(it.src) : it.url;
    if (it.src) return;
    wire(w);
    let code = 0; w.addEventListener('did-navigate', (e) => { code = e.httpResponseCode; });
    w.addEventListener('did-stop-loading', () => setTimeout(async () => {
      if (code < 400) return keepShot(it.id);
      let check = true; try { check = (await pageState(w)).check; } catch {}
      if (check || !w.isConnected || !(it.shot || it.image)) return; // the site answers with an error page: keep showing what was there
      awake.delete(it.id); render(); toast(`${it.host} has a problem right now, so the card shows its saved picture.`);
    }, 1200));
    w.addEventListener('did-fail-load', (e) => {
      if (!e.isMainFrame || e.errorCode === -3) return;
      awake.delete(it.id); render(); toast(`${it.host} did not load, so the card shows its saved picture.`);
    });
  };
  lazy.observe(d);
}
async function pageState(w) { // is this the page, or a check in front of it?
  const html = await w.executeJavaScript('document.documentElement.outerHTML');
  return { html, url: w.getURL(), check: isCheck(html, w.getURL()) };
}
async function keepShot(id) {
  const name = board, w = nodes.get(id)?.web; if (!w?.isConnected) return;
  try {
    if ((await pageState(w)).check) return;
    const r = await hb.page.capture(name, w.getWebContentsId());
    const it = get(id); if (name !== board || !it || !r) return;
    it.shot = r.src; amend();
  } catch {}
}

/* ---------- camera ---------- */
function applyCam() {
  world.style.transform = `translate(${cam.x}px,${cam.y}px) scale(${cam.z})`;
  world.style.setProperty('--inv', 1 / cam.z);
  $('zoomLabel').textContent = Math.round(cam.z * 100) + '%';
  paintPaper(); placeTools(); placeDot();
}
const toWorld = (cx, cy) => { const r = view.getBoundingClientRect(); return { x: (cx - r.left - cam.x) / cam.z, y: (cy - r.top - cam.y) / cam.z }; };
const centre = () => { const r = view.getBoundingClientRect(); return toWorld(r.left + r.width / 2, r.top + (r.height + TOP) / 2); };
const spot = () => (mouse && document.querySelector('#view:hover') ? toWorld(mouse.x, mouse.y) : centre());
function bounds(list) {
  const b = list.map(box); if (!b.length) return null;
  const x = Math.min(...b.map((r) => r.x)), y = Math.min(...b.map((r) => r.y));
  return { x, y, w: Math.max(...b.map((r) => r.x + r.w)) - x, h: Math.max(...b.map((r) => r.y + r.h)) - y };
}
let glide = 0;
function flyTo(t) {
  cancelAnimationFrame(glide);
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { cam = t; applyCam(); save(); return; }
  const a = { ...cam }, t0 = performance.now();
  const step = (now) => {
    const k = clamp((now - t0) / 220, 0, 1), e = 1 - (1 - k) ** 3;
    cam = { x: a.x + (t.x - a.x) * e, y: a.y + (t.y - a.y) * e, z: a.z + (t.z - a.z) * e }; applyCam();
    if (k < 1) glide = requestAnimationFrame(step); else save();
  };
  glide = requestAnimationFrame(step);
}
function frame(list, pad = 60, max = 1.5) {
  const b = bounds(list); if (!b) return flyTo({ x: 0, y: 0, z: 1 });
  const W = view.clientWidth, H = view.clientHeight - TOP;
  const z = clamp(Math.min((W - pad * 2) / b.w, (H - pad * 2) / b.h), 0.008, max);
  flyTo({ z, x: (W - b.w * z) / 2 - b.x * z, y: TOP + (H - b.h * z) / 2 - b.y * z });
}
view.addEventListener('wheel', (e) => {
  if (e.target.closest('#tools')) return;
  e.preventDefault(); cancelAnimationFrame(glide); before = null;
  const r = view.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
  const z = clamp(cam.z * Math.exp(-clamp(e.deltaY, -240, 240) * (e.ctrlKey ? 0.01 : 0.0016)), 0.008, 12);
  cam = { z, x: mx - ((mx - cam.x) * z) / cam.z, y: my - ((my - cam.y) * z) / cam.z };
  applyCam(); save();
}, { passive: false });

/* ---------- lines between items ----------
   A line is kept on the item it starts from: to: [{ id, tone, arrow }]. Undo, saving and copying then follow by themselves. */
const LINES = { blue: 'Blue line', white: 'White line', yellow: 'Yellow line', red: 'Red line', green: 'Green line' };
const svgEl = (tag, attrs, parent) => { const n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) n.setAttribute(k, attrs[k]); parent?.append(n); return n; };
const lines = svgEl('svg', { id: 'lines', width: 1, height: 1 });
lines.innerHTML = '<defs><marker id="tip" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0.6L10 5L0 9.4z" fill="context-stroke" stroke="none"/></marker></defs>';
const lineSet = svgEl('g', {}, lines), draft = svgEl('path', { class: 'ln draft' }, lines);
const dot = $('dot'), sizes = new ResizeObserver(() => { drawLines(); placeTools(); placeDot(); });
let line = null, lastLine = 'blue', dotFor = null, dotTimer = 0;
function curve(a, b) { // leave from the side that faces the other item
  const ax = a.x + a.w / 2, ay = a.y + a.h / 2, bx = b.x + b.w / 2, by = b.y + b.h / 2;
  const gx = Math.abs(bx - ax) - (a.w + b.w) / 2, gy = Math.abs(by - ay) - (a.h + b.h) / 2;
  if (gx >= gy) {
    const s = bx >= ax ? 1 : -1, x1 = ax + (s * a.w) / 2, x2 = bx - (s * b.w) / 2, k = clamp(Math.abs(x2 - x1) * 0.5, 24, 260) * s;
    return `M${x1} ${ay}C${x1 + k} ${ay} ${x2 - k} ${by} ${x2} ${by}`;
  }
  const s = by >= ay ? 1 : -1, y1 = ay + (s * a.h) / 2, y2 = by - (s * b.h) / 2, k = clamp(Math.abs(y2 - y1) * 0.5, 24, 260) * s;
  return `M${ax} ${y1}C${ax} ${y1 + k} ${bx} ${y2 - k} ${bx} ${y2}`;
}
const isLine = (f, t) => line && line.from === f && line.to === t;
function drawLines() {
  if (!lines.isConnected) world.prepend(lines);
  const old = new Map([...lineSet.children].map((g) => [g.dataset.key, g]));
  for (const i of items) for (const t of i.to || []) {
    const o = get(t.id); if (!o || !nodes.get(o.id) || !nodes.get(i.id)) continue;
    const key = i.id + '>' + t.id; let g = old.get(key); old.delete(key);
    if (!g) { g = svgEl('g', { class: 'line' }, lineSet); g.dataset.key = key; g.dataset.from = i.id; g.dataset.to = t.id; svgEl('path', { class: 'hit' }, g); svgEl('path', { class: 'ln' }, g); }
    const d = curve(box(i), box(o)); for (const p of g.children) p.setAttribute('d', d);
    g.dataset.tone = t.tone; g.classList.toggle('on', !!isLine(i.id, t.id));
    if (t.arrow) g.lastChild.setAttribute('marker-end', 'url(#tip)'); else g.lastChild.removeAttribute('marker-end');
  }
  for (const g of old.values()) g.remove();
}
const lineData = () => line && get(line.from)?.to?.find((t) => t.id === line.to);
function changeLine(fn) { const i = get(line.from); i.to = i.to.map((t) => (t.id === line.to ? { ...t, ...fn(t) } : t)); commit(); }
function cutLine() { const i = get(line.from); i.to = i.to.filter((t) => t.id !== line.to); line = null; commit(); }
function pickLine(g) { select([]); line = { from: g.dataset.from, to: g.dataset.to }; drawLines(); drawTools(); }
function connect(from, id) {
  let made = 0;
  for (const f of from) {
    const a = get(f), b = get(id); if (!a || !b || f === id) continue;
    if (a.to?.some((t) => t.id === id) || b.to?.some((t) => t.id === f)) continue; // already joined
    a.to = [...(a.to || []), { id, tone: lastLine }]; made++;
  }
  return made;
}
function placeDot() {
  const it = dotFor && get(dotFor); dot.hidden = !it || !!editing || (!!drag && drag.mode !== 'link');
  if (dot.hidden) return;
  const b = box(it), low = it.type === 'note' && sel.size === 1 && sel.has(it.id); // a selected note has its width handle on the right
  dot.style.left = (b.x + (low ? b.w / 2 : b.w)) * cam.z + cam.x + 'px';
  dot.style.top = (b.y + (low ? b.h : b.h / 2)) * cam.z + cam.y + 'px';
}
function hoverDot(t) {
  if (t === dot) return clearTimeout(dotTimer);
  let id = t.closest?.('#view .item')?.dataset.id;
  if (id && get(id)?.sticker) id = cardUnder(get(id))?.id;
  if (id && !get(id)?.busy) { clearTimeout(dotTimer); dotTimer = 0; if (id !== dotFor || dot.hidden) { dotFor = id; placeDot(); } }
  else if (dotFor && !dotTimer) dotTimer = setTimeout(() => { dotTimer = 0; dotFor = null; placeDot(); }, 280);
}
const aimAt = (e) => { let id = document.elementFromPoint(e.clientX, e.clientY)?.closest('#view .item')?.dataset.id; if (id && get(id)?.sticker) id = cardUnder(get(id))?.id; return id && !drag.from.includes(id) ? id : null; };
function aim(id) { for (const [k, n] of nodes) n.root.classList.toggle('aim', k === id); }
function dragLine(e) {
  const p = toWorld(e.clientX, e.clientY); drag.to = aimAt(e); aim(drag.to);
  const end = drag.to ? box(get(drag.to)) : { ...p, w: 0, h: 0 };
  draft.dataset.tone = lastLine; draft.setAttribute('d', drag.from.map((f) => curve(box(get(f)), end)).join(''));
}
function dropLine(d, e) {
  draft.removeAttribute('d'); aim(null); dotFor = null; placeDot();
  if (!d.on || e.type === 'pointercancel') return;
  if (d.to) { if (connect(d.from, d.to)) commit(); return; }
  const over = document.elementFromPoint(e.clientX, e.clientY); if (!over?.closest('#view') || over.closest('.item')) return;
  const p = toWorld(e.clientX, e.clientY), size = 24 / clamp(cam.z, 0.25, 2); // let go on empty space: a new note at the end of the line
  const note = { id: uid(), type: 'note', text: '', size, tone: lastTone, x: p.x, y: p.y - size * 0.98 };
  items.push(note); connect(d.from, note.id); render(); select([note.id]); startEdit(note);
}

/* ---------- selecting, moving, resizing ---------- */
let drag = null, space = false;
function paintSel() {
  for (const [id, n] of nodes) {
    const on = sel.has(id); n.root.classList.toggle('sel', on);
    const want = on && sel.size === 1;
    if (want && !n.hs) {
      const it = get(id); n.hs = [el('div', 'h se', n.root)];
      if (it.type === 'note') n.hs.push(el('div', 'h e', n.root));
      if (it.sticker) n.hs.push(el('div', 'h r', n.root));
    } else if (!want && n.hs) { n.hs.forEach((h) => h.remove()); n.hs = null; }
  }
  drawTools();
}
function select(ids) {
  line = null;
  const was = sel; sel = new Set(ids); paintSel();
  for (const id of was) if (!sel.has(id) && awake.has(id)) keepShot(id); // keep the part you scrolled to
}

view.addEventListener('pointerdown', (e) => {
  if (e.target.closest('#tools,.fault button,.saved button,.play,.stars')) return;
  const joint = e.target.closest('.line');
  closeMenu(); mouse = { x: e.clientX, y: e.clientY };
  const root = e.target.closest('.item'), it = root && get(root.dataset.id);
  if (it && nodes.get(it.id).inner.classList.contains('edit')) return;
  endEdit(); view.focus({ preventScroll: true });
  if (e.button === 1 || e.button === 2 || space) drag = { mode: 'pan', cx: cam.x, cy: cam.y };
  else if (e.button) return;
  else if (e.target === dot) { if (!get(dotFor)) return; drag = { mode: 'link', from: sel.has(dotFor) ? [...sel] : [dotFor] }; }
  else if (joint) { e.preventDefault(); return pickLine(joint); }
  else if (e.target.id === 'gsize') drag = { mode: 'scale', ...holdSize() };
  else if (e.target.classList.contains('r') && it?.sticker) drag = { mode: 'turn', it };
  else if (e.target.classList.contains('h')) drag = { held: holdRiders([it]), mode: e.target.classList.contains('e') ? 'width' : 'size', it, from: { ...it, ...box(it) } };
  else if (it) {
    let single = null;
    const set = e.altKey ? [it.id] : whole([it.id]);
    if (e.shiftKey || e.ctrlKey) { const off = sel.has(it.id); for (const id of set) off ? sel.delete(id) : sel.add(id); paintSel(); if (off) return; }
    else if (e.altKey ? sel.size !== 1 || !sel.has(it.id) : !sel.has(it.id)) select(set); else single = set;
    drag = { mode: 'move', single, held: holdRiders(picked()), from: picked().map((i) => [i, i.x, i.y]) };
  } else { drag = { mode: 'marquee', keep: e.shiftKey ? [...sel] : [] }; if (!e.shiftKey) select([]); }
  drag.x = e.clientX; drag.y = e.clientY; drag.id = e.pointerId;
  e.preventDefault(); view.setPointerCapture(e.pointerId);
});
addEventListener('pointermove', (e) => {
  mouse = { x: e.clientX, y: e.clientY };
  if (!drag) hoverDot(e.target);
  if (!drag || drag.id !== e.pointerId) return;
  const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
  if (!drag.on) { if (Math.hypot(dx, dy) < 4) return; drag.on = true; placeDot(); document.body.classList.add('busy'); if (drag.mode === 'pan') view.classList.add('panning'); }
  const wx = dx / cam.z, wy = dy / cam.z;
  if (drag.mode === 'pan') { cancelAnimationFrame(glide); cam.x = drag.cx + dx; cam.y = drag.cy + dy; applyCam(); }
  else if (drag.mode === 'move') { for (const [i, x, y] of drag.from) { i.x = x + wx; i.y = y + wy; place(i); } seatRiders(drag.held); drawLines(); placeTools(); }
  else if (drag.mode === 'turn') {
    const b = box(drag.it), c = toWorld(e.clientX, e.clientY); let a = (Math.atan2(c.y - b.y - b.h / 2, c.x - b.x - b.w / 2) * 180) / Math.PI + 90;
    a = e.shiftKey ? Math.round(a / 15) * 15 : Math.abs(a - Math.round(a / 90) * 90) < 3 ? Math.round(a / 90) * 90 : Math.round(a);
    drag.it.rot = a > 180 ? a - 360 : a; place(drag.it);
  }
  else if (drag.mode === 'scale') scaleGroup(drag, wx, wy);
  else if (drag.mode === 'link') dragLine(e);
  else if (drag.mode === 'width') { drag.it.w = Math.max(drag.it.size * 3, drag.from.w + wx); place(drag.it); drawLines(); placeTools(); }
  else if (drag.mode === 'size') {
    const { it, from } = drag;
    if (it.live) { it.w = Math.max(240, from.w + wx); it.h = Math.max(160, from.h + wy); }
    else {
      const k = Math.max(0.05, 24 / from.w, (from.w + (wx + (wy * from.w) / from.h) / 2) / from.w);
      if (it.type === 'note') { it.size = clamp(from.size * k, 6, 600); if (it.w) it.w = from.w * (it.size / from.size); if (it.h) it.h = from.h * (it.size / from.size); }
      else { it.w = from.w * k; if (it.type !== 'link') it.h = from.h * k; }
    }
    place(it); seatRiders(drag.held); drawLines(); placeTools();
  } else {
    const r = view.getBoundingClientRect(), m = $('marquee');
    const x = Math.min(e.clientX, drag.x), y = Math.min(e.clientY, drag.y), w = Math.abs(dx), h = Math.abs(dy);
    m.hidden = false; m.style.cssText = `left:${x - r.left}px;top:${y - r.top}px;width:${w}px;height:${h}px`;
    const a = toWorld(x, y), b = toWorld(x + w, y + h);
    const hit = items.filter((i) => { const q = box(i); return q.x < b.x && q.x + q.w > a.x && q.y < b.y && q.y + q.h > a.y; }).map((i) => i.id);
    select([...drag.keep, ...whole(hit)]);
  }
});
function drop(e) {
  if (!drag || drag.id !== e.pointerId) return;
  const d = drag; drag = null;
  document.body.classList.remove('busy'); view.classList.remove('panning'); $('marquee').hidden = true;
  if (d.mode === 'link') return dropLine(d, e);
  if (d.on && d.mode === 'pan') save(); else if (d.on && d.mode !== 'marquee') { if (d.mode === 'move' && d.from.length === 1 && d.from[0][0].type !== 'note') { const i = d.from[0][0], b = box(i), s = spotAt({ x: b.x + b.w / 2, y: b.y + b.h / 2 }) || spotAt(toWorld(e.clientX, e.clientY)); if (s) seat(i, s); } commit(); } else if (d.single) select(d.single);
}
addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
view.addEventListener('contextmenu', (e) => e.preventDefault());
view.addEventListener('dblclick', (e) => {
  if (e.target.closest('#tools,.fault,.saved button,.play,.stars,.scrub,.h,.line,#dot')) return;
  const it = get(e.target.closest('.item')?.dataset.id);
  if (!it) return newNote(toWorld(e.clientX, e.clientY));
  if (it.sticker) return;
  if (it.slot) return hb.media.pick().then((f) => { if (f.length) { const b = box(it); return afterDrop({ x: b.x + b.w / 2, y: b.y + b.h / 2 }, addPaths(f.slice(0, 1), b)); } });
  if (it.type === 'note') return startEdit(it);
  if (before) { flyTo(before); before = null; } else { const was = { ...cam }; frame([it], 24, 12); before = was; }
});

/* ---------- notes ---------- */
let editing = null;
function newNote(p) {
  const it = { id: uid(), type: 'note', text: '', size: 28 / clamp(cam.z, 0.1, 4), tone: lastTone, x: p.x, y: p.y };
  items.push(it); render(); select([it.id]); startEdit(it);
}
function startEdit(it) {
  endEdit(); editing = it.id; placeDot();
  const n = nodes.get(it.id); n.inner.classList.add('edit');
  n.txt.contentEditable = 'plaintext-only'; n.txt.focus();
  getSelection().selectAllChildren(n.txt);
  n.txt.oninput = placeTools;
}
function endEdit() {
  if (!editing) return;
  const n = nodes.get(editing), it = get(editing); editing = null;
  if (!n || !it) return;
  n.txt.contentEditable = 'false'; n.inner.classList.remove('edit'); n.txt.blur(); getSelection().removeAllRanges();
  const said = n.txt.innerText.replace(/\n+$/, '');
  if (it.head && said !== it.text) delete it.head; // a heading you rewrite is yours to keep
  it.text = said;
  if (!it.text.trim()) { items = items.filter((i) => i !== it); sel.delete(it.id); }
  commit();
}

/* ---------- bar above the selection ---------- */
function btn(label, fn, opt = {}) {
  const b = el('button', opt.cls || '', tools); b.textContent = opt.icon ? '' : label;
  if (opt.icon) { b.title = label; b.setAttribute('aria-label', label); el('i', '', b).textContent = opt.icon === true ? '' : opt.icon; }
  if (opt.on !== undefined) b.setAttribute('aria-pressed', !!opt.on);
  if (!opt.icon) dress(b);
  b.onpointerdown = (e) => e.preventDefault();
  b.onclick = fn; return b;
}
const change = (list, fn) => { list.forEach(fn); commit(); };
function drawTools() {
  tools.replaceChildren();
  const s = picked().filter((i) => !i.busy);
  if (s.length || !lineData()) line = null;
  tools.hidden = !s.length && !line;
  if (line) {
    const now = lineData();
    for (const t in LINES) btn(LINES[t], () => { lastLine = t; changeLine(() => ({ tone: t })); }, { cls: 'sw ln-sw', icon: true, on: now.tone === t }).style.setProperty('--c', `var(--line-${t})`);
    el('hr', '', tools);
    btn('Arrow', () => changeLine((t) => ({ arrow: !t.arrow })), { on: !!now.arrow });
    btn('Delete', cutLine);
    return placeTools();
  }
  if (!s.length) return;
  const all = (t) => s.every((i) => t.includes(i.sticker ? 'sticker' : i.type)), one = s.length === 1 ? s[0] : null;
  if (all(['note'])) {
    for (const t in TONES) { const b = btn(TONES[t], () => { lastTone = t; change(s, (i) => { i.tone = t; }); }, { cls: 'sw' + (t === 'none' ? ' none' : ''), icon: t === 'none' ? 'A' : true, on: s.every((i) => i.tone === t) }); b.style.setProperty('--c', `var(--tape-${t})`); }
    el('hr', '', tools);
  }
  if (all(['sticker'])) {
    groupTools(s);
    btn('Flip', () => change(s, (i) => { i.flip = !i.flip; }));
    btn('Straighten', () => change(s, (i) => { i.rot = 0; }));
    btn('Bring to front', () => restack(true));
    btn('Delete', removeSel);
    return placeTools();
  }
  if (all(['link', 'image', 'video'])) { const on = s.every((i) => i.fav); btn('Favorite', () => change(s, (i) => { i.fav = !on; }), { on }).title = 'Golden border'; }
  if (all(['video']) || (one?.type === 'link' && (one.clip || one.audio) && !one.live)) { const on = s.every((i) => i.sound); btn('Sound', () => change(s, (i) => { i.sound = !on; }), { on }); }
  if (all(['video'])) {
    const on = s.every((i) => i.keep);
    btn('Keep playing', () => { change(s, (i) => { i.keep = !on; }); if (on) s.forEach((i) => nodes.get(i.id).video.pause()); }, { on });
  }
  if (all(['video', 'image'])) {
    const cur = s[0].bars || 0;
    btn(cur ? `Letterbox ${cur}` : 'Letterbox', () => { const nx = BARS[(BARS.indexOf(cur) + 1) % BARS.length]; change(s, (i) => { i.bars = nx; }); }, { on: !!cur }).title = 'Black bars: off, 1.85, 2.39';
  }
  if (one?.type === 'video') btn('Save frame', () => saveFrame(one)).title = 'Put this frame on the board as a picture';
  if (one?.waiting) btn('Try again', () => passCheck(one));
  if (s.length && s.every((i) => i.audio)) btn(s.length > 1 ? 'Find these online' : 'Find online', () => matchSongs(s.map((i) => i.id), true)).title = 'Look for the song on Deezer or Spotify';
  if (one?.type === 'link' && !one.src && !one.audio) btn('Live page', () => toggleLive(one), { on: !!one.live });
  const pages = s.filter((i) => i.type === 'link');
  if (pages.length) btn(pages.length > 1 ? `Make ${pages.length} pictures` : 'Make picture', () => makePictures(pages)).title = 'Turn into a plain picture that needs no internet';
  const cards = pages.filter((i) => !i.live && !i.src && !i.waiting && !i.audio);
  if (cards.length) btn('Refresh', async () => { for (const i of cards) if (get(i.id)) await fillCard(get(i.id)); }).title = 'Read the page again';
  if (one?.was) btn(one.was.audio ? 'Back to my file' : 'Back to card', () => backToCard(one));
  if (one?.url && !one.src?.match(HTML)) {
    const who = (one.clip || one.was?.clip || '').split(':')[0], app = { sp: 'spotify', dz: 'deezer' }[who];
    if (app && apps[app]) btn(`Open in ${SERVICE[who]}`, () => hb.page.app(musicId(one.url)));
    btn('Open in browser', () => hb.page.external(one.url));
  }
  groupTools(s); if (s.length > 1) btn('Tidy up', tidy).title = 'Line the selection up in rows (Ctrl+Shift+T)';
  if (all(['link', 'image', 'video'])) { const ks = new Set(s.map(kindOf)), b = btn(ks.size === 1 ? `Type: ${ONE[[...ks][0]]}` : 'Type', () => typeMenu(b, s)); b.id = 'typeBtn'; b.title = 'Movie, book, YouTube, music or picture, and the release year'; }
  btn('Delete', removeSel);
  placeTools();
}
function groupTools(s) {
  if (s.length > 1 && !oneGroup()) btn('Group', groupSel).title = 'Keep these together (Ctrl+G)';
  if (s.some((i) => i.g)) btn('Ungroup', ungroupSel).title = 'Take the group apart (Ctrl+Shift+G)';
}
function toggleLive(it) {
  if (it.live) { awake.delete(it.id); it.live = false; it.w = it.cardW || baseW(it); delete it.h; }
  else { it.cardW = it.w; it.live = true; awake.add(it.id); it.w = Math.max(it.w, 820); it.h = 620; }
  commit();
}
/* ---------- turning things into pictures that need no internet ---------- */
async function makePictures(list) {
  const name = board; let failed = 0;
  for (const it of list) {
    try {
      const n = nodes.get(it.id); let r, w = it.w, x = it.x, y = it.y, h;
      if (it.live) {
        r = n.web ? await hb.page.capture(name, n.web.getWebContentsId()) : it.shot || it.image ? { src: it.shot || it.image } : null;
        if (!r) throw 0;
        const d = await measure(r.src, 'image'); if (!d) throw 0; h = (w * d.h) / d.w;
      } else {
        const c = n.inner.cloneNode(true); c.querySelector('.has')?.remove(); c.querySelector('.stars')?.remove(); c.querySelector('iframe,webview')?.remove(); c.style.fontSize = '13.5px';
        const b = box(it); h = b.h;
        r = await hb.media.render(name, c.outerHTML, baseW(it), Math.round((b.h * baseW(it)) / b.w), it.w > 400 ? 4 : 3);
      }
      if (name !== board) return;
      const i = items.indexOf(it); if (i < 0) continue;
      const was = { ...it }; awake.delete(it.id);
      items[i] = { id: it.id, type: 'image', src: r.src, x, y, w, h, title: it.title, was };
      for (const k of ['url', 'film', 'fav', 'stars', 'to', 'when']) if (it[k]) items[i][k] = it[k];
      if (RATED.has(kindOf(it))) items[i].kind = kindOf(it);
    } catch { failed++; }
  }
  commit();
  if (failed) toast(failed === 1 ? 'One card could not be made into a picture. Load its page first, then try again.' : `${failed} cards could not be made into pictures. Load their pages first, then try again.`);
}
function backToCard(it) { const i = items.indexOf(it); items[i] = modern({ ...it.was, x: it.x, y: it.y, fav: it.fav, stars: it.stars, to: it.to, when: it.when }); commit(); }
function beside(it) { // first free side of a clip, else the nearest gap
  const g = 16, b = items.map(box);
  for (const [x, y] of [[it.x, it.y + it.h + g], [it.x + it.w + g, it.y], [it.x - it.w - g, it.y], [it.x, it.y - it.h - g]])
    if (!b.some((q) => q.x < x + it.w && q.x + q.w > x && q.y < y + it.h && q.y + q.h > y)) return { x, y };
  return freeSpot(it.w, it.h);
}
async function saveFrame(it) {
  const v = nodes.get(it.id).video, name = board; if (!v?.videoWidth) return;
  try {
    const src = fileUrl(it.src).replace(/&/g, '&amp;').replace(/"/g, '&quot;');
    const r = await hb.media.render(name, `<video muted preload="auto" src="${src}" data-t="${v.currentTime}" style="display:block;width:${v.videoWidth}px;height:${v.videoHeight}px"></video>`, v.videoWidth, v.videoHeight, 1);
    if (name !== board) return;
    const pic = { id: uid(), type: 'image', src: r.src, ...beside(it), w: it.w, h: it.h, bars: it.bars };
    items.push(pic); sel = new Set([pic.id]); commit();
  } catch { toast('That frame could not be saved.'); }
}

function placeTools() {
  placeBox();
  if (tools.hidden) return;
  let b = bounds(picked());
  if (line) { // sit over the middle of the line
    const p = [...lineSet.children].find((g) => isLine(g.dataset.from, g.dataset.to))?.lastChild; if (!p) return;
    const m = p.getPointAtLength(p.getTotalLength() / 2); b = { x: m.x, y: m.y, w: 0, h: 0 };
  }
  if (!b) return;
  const w = tools.offsetWidth, h = tools.offsetHeight, W = view.clientWidth, H = view.clientHeight;
  const x = b.x * cam.z + cam.x, y = b.y * cam.z + cam.y, bot = y + b.h * cam.z;
  const up = sel.size === 1 && picked()[0]?.sticker ? 44 : 10; // room for the turning handle
  let ty = y - h - up; if (ty < TOP + 8) ty = bot + 10 + h < H - 8 ? bot + 10 : TOP + 8;
  tools.style.left = clamp(x + (b.w * cam.z - w) / 2, 8, Math.max(8, W - w - 8)) + 'px';
  tools.style.top = clamp(ty, TOP + 8, H - h - 8) + 'px';
}

/* ---------- actions ---------- */
function removeSel() { if (line) return cutLine(); items = items.filter((i) => !sel.has(i.id)); sel.clear(); commit(); }
function copies(list, dx, dy) { // lines between copied items are copied too
  const ids = new Map(list.map((i) => [i.id, uid()])), gs = new Map();
  return list.map((i) => {
    const c = { ...i, id: ids.get(i.id), x: i.x + dx, y: i.y + dy }, to = (i.to || []).filter((t) => ids.has(t.id)).map((t) => ({ ...t, id: ids.get(t.id) }));
    if (to.length) c.to = to; else delete c.to;
    if (c.g) { if (!gs.has(c.g)) gs.set(c.g, uid()); c.g = gs.get(c.g); }
    return c;
  });
}
function addCopies(list) { items.push(...list); sel = new Set(list.map((i) => i.id)); commit(); }
function restack(front) {
  const s = picked(), r = items.filter((i) => !sel.has(i.id));
  items = front ? [...r, ...s] : [...s, ...r]; commit();
}
function tidy() { // equal-height rows, in reading order
  const one = oneGroup(), cards = picked().filter((i) => !i.sticker && (one || !bundled(i))), held = one ? holdRiders(cards) : holdAll(cards), ride = new Set(held.map((h) => h.s)), s = cards.filter((i) => !ride.has(i)); if (s.length < 2) return;
  const b = bounds(s), gap = 16, boxes = new Map(s.map((i) => [i, box(i)]));
  const media = s.filter((i) => i.type === 'video' || i.type === 'image').sort((p, q) => p.y - q.y || p.x - q.x);
  const rest = s.filter((i) => !media.includes(i)).sort((p, q) => p.y - q.y || p.x - q.x);
  const hs = media.map((i) => i.h).sort((p, q) => p - q), H = hs[hs.length >> 1] || 0;
  const area = s.reduce((n, i) => { const q = boxes.get(i); const k = media.includes(i) ? H / q.h : 1; return n + (q.w * k + gap) * (q.h * k + gap); }, 0);
  const widest = Math.max(...s.map((i) => { const q = boxes.get(i); return media.includes(i) ? (q.w * H) / q.h : q.w; }));
  const W = Math.max(Math.sqrt(area * 1.7), widest);
  let x = b.x, y = b.y, rowH = 0;
  const put = (i, w, h) => { if (x > b.x && x + w > b.x + W) { x = b.x; y += rowH + gap; rowH = 0; } i.x = x; i.y = y; x += w + gap; rowH = Math.max(rowH, h); };
  for (const i of media) { i.w *= H / i.h; i.h = H; put(i, i.w, i.h); }
  if (media.length && rest.length) { x = b.x; y += rowH + gap; rowH = 0; }
  for (const i of rest) { const q = boxes.get(i); put(i, q.w, q.h); }
  s.forEach((i) => place(i)); seatRiders(held); commit();
}
let toastTimer = 0;
function toast(msg) { const t = $('toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 6000); }

/* ---------- adding files ---------- */
function measure(src, kind) {
  return new Promise((res) => {
    const m = document.createElement(kind === 'video' ? 'video' : 'img');
    const done = (w, h) => { clearTimeout(t); m.onerror = m.onload = m.onloadedmetadata = null; if (kind === 'video') { m.removeAttribute('src'); m.load(); } res(w && h ? { w, h } : null); };
    const t = setTimeout(() => done(), 15000);
    m.onerror = () => done(); m.onload = () => done(m.naturalWidth, m.naturalHeight); m.onloadedmetadata = () => done(m.videoWidth, m.videoHeight);
    if (kind === 'video') { m.preload = 'metadata'; m.muted = true; }
    m.src = fileUrl(src);
  });
}
async function mediaItem(src, kind) {
  const d = (await measure(src, kind)) || { w: 16, h: 9 };
  const w = d.w >= d.h ? 420 : (260 * d.w) / d.h * 1.2;
  return { id: uid(), type: kind, src, w, h: (w * d.h) / d.w };
}
function scatter(list, p) { // lay new items out in rows from the drop point
  const perRow = Math.ceil(Math.sqrt(list.length * 1.2)); let x = p.x, y = p.y, h = 0;
  list.forEach((i, k) => { if (k && k % perRow === 0) { x = p.x; y += h + 16; h = 0; } i.x = x; i.y = y; x += i.w + 16; h = Math.max(h, i.h || 300); });
}
async function keepCopy(it) { // copy into the board folder so the board survives a tidy-up of Downloads
  if (/^assets\//.test(it.src)) return;
  const name = board, from = it.src;
  try {
    const r = await hb.media.copy(name, from);
    if (r.linked) return toast(`${baseName(from)} is over 1 GB, so it stays where it is. Moving that file will break the preview.`);
    if (name !== board) return;
    const node = nodes.get(it.id);
    // undo steps must point at the copy too
    const a = JSON.stringify(from), b = JSON.stringify(r.src), swap = (s) => s.split(`"src":${a}`).join(`"src":${b}`);
    undo = undo.map(swap); redo = redo.map(swap); last = swap(last);
    for (const i of items) if (i.src === from && (i.id === it.id)) { i.src = r.src; if (node && !node.inner.querySelector('.fault')) node.sig = signature(i); }
    last = snap(); render(); save();
  } catch { toast(`${baseName(from)} could not be copied into the board, so it plays from where it is now.`); }
}
async function addPaths(paths, p) {
  const made = [], skipped = [], name = board, songs = [];
  for (const f of paths) {
    if (AUDIO.test(f)) { const it = await songItem(f); if (it) { made.push(it); songs.push(it.id); } else skipped.push(baseName(f)); continue; }
    if (VIDEO.test(f)) made.push(await mediaItem(f, 'video'));
    else if (IMAGE.test(f)) made.push(await mediaItem(f, 'image'));
    else if (HTML.test(f)) made.push({ id: uid(), type: 'link', live: true, src: f, title: baseName(f), w: 820, h: 620 });
    else skipped.push(baseName(f));
  }
  if (name !== board) return;
  if (made.length) {
    scatter(made, p); items.push(...made); sel = new Set(made.map((i) => i.id)); commit();
    // web pages stay linked, since they usually depend on files beside them
    for (const i of made) if (i.type !== 'link') await keepCopy(i);
    if (songs.length) matchSongs(songs);
  }
  if (skipped.length) toast(`Not added: ${skipped.join(', ')}. Hoverboard takes videos, pictures, music and web pages.`);
}
async function addBytes(file, p) {
  if (/^audio\//.test(file.type) || AUDIO.test(file.name)) {
    const r = await hb.media.bytes(board, new Uint8Array(await file.arrayBuffer()), (file.name.match(/\.(\w+)$/) || [0, 'mp3'])[1]), it = await songItem(file.name, r.src);
    scatter([it], p); items.push(it); sel = new Set([it.id]); commit(); return matchSongs([it.id]);
  }
  const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg').replace('svg+xml', 'svg');
  const r = await hb.media.bytes(board, new Uint8Array(await file.arrayBuffer()), ext);
  const it = await mediaItem(r.src, file.type.startsWith('video') ? 'video' : 'image');
  scatter([it], p); items.push(it); sel = new Set([it.id]); commit();
}
async function addWebFile(url, p, referer) {
  const name = board, r = await hb.media.url(name, url, referer);
  if (name !== board) return;
  const it = await mediaItem(r.src, r.kind);
  scatter([it], p); items.push(it); sel = new Set([it.id]); commit();
}

/* ---------- adding links ---------- */
async function addLink(url, p, ready, hint) {
  let host = ''; try { host = new URL(url).hostname.replace(/^www\./, ''); } catch { return; }
  const it = { id: uid(), type: 'link', busy: true, url, host, x: p.x, y: p.y, w: CARD_W };
  items.push(it); render();
  await fillCard(it, ready, { hint });
}
const SERVICE = { sp: 'Spotify', dz: 'Deezer' }, NAMES = { album: 'Album', playlist: 'Playlist', artist: 'Artist', podcast: 'Podcast', show: 'Podcast', episode: 'Episode' };
async function readMusic(id, url, hint) {
  const [who, kind, key] = id.split(':');
  const d = { url, host: hostOf(url), music: SERVICE[who], clip: id, sound: true, title: '', by: '', image: '' };
  if (who === 'dz') {
    const j = await hb.page.json(`https://api.deezer.com/${kind}/${key}`);
    if (j.error) throw new Error('Not found');
    d.title = j.title || j.name; d.by = j.artist?.name || j.podcast?.title || '';
    if (kind === 'playlist' && j.nb_tracks) d.by = `${j.nb_tracks} tracks` + (j.fans ? `, ${j.fans.toLocaleString('en')} fans` : '');
    d.explicit = !!j.explicit_lyrics;
    d.date = (String(j.release_date || j.album?.release_date || '').match(/^[12]\d{3}-\d\d-\d\d/) || [''])[0];
    d.image = j.album?.cover_xl || j.cover_xl || j.picture_xl || j.album?.cover_big || j.picture_big || '';
  } else {
    const page = `https://open.spotify.com/${kind}/${key}`;
    const j = await hb.page.json('https://open.spotify.com/oembed?url=' + encodeURIComponent(page));
    d.title = j.title; d.image = j.thumbnail_url;
    d.big = String(j.thumbnail_url || '').replace('00001e02', '0000b273'); // the same cover, larger
    if (kind === 'track' || kind === 'album' || kind === 'episode') {
      try { Object.assign(d, parseSpotify((await hb.page.read(`https://open.spotify.com/embed/${kind}/${key}`, true)).html)); } catch {}
      if (!d.by) try { d.by = parsePage((await hb.page.read(page, true)).html, page).text.split(' · ')[0].slice(0, 120); } catch {}
    }
  }
  if (!d.by) d.by = hint || NAMES[kind] || '';
  return d;
}
async function fillCard(it, ready, { hint = '', quiet = false } = {}) {
  if (/^https:\/\/hardcover\.app\/books\//.test(knownLink(it.url))) it.url = knownLink(it.url); // from a book's Prompts or Reviews tab to the book
  const name = board, { id, url, host } = it;
  const old = it.title && !it.waiting ? JSON.parse(JSON.stringify(it)) : null; // a refresh never loses what is there
  it.busy = true; render();
  let d;
  try {
    const vid = videoId(url), song = musicId(url);
    if (song) d = await readMusic(song, url, hint);
    else if (ready) d = parsePage(ready.html, ready.url);
    else if (vid) {
      const j = await hb.page.json((vid.startsWith('yt') ? 'https://www.youtube.com/oembed?format=json&url=' : 'https://vimeo.com/api/oembed.json?url=') + encodeURIComponent(url));
      d = { url, host, title: j.title, text: '', image: j.thumbnail_url, clip: vid, by: j.author_name || '', secs: j.duration || 0, date: (j.upload_date || '').replace(' ', 'T') };
      if (vid.startsWith('yt:')) {
        d.big = `https://i.ytimg.com/vi/${vid.slice(3)}/maxresdefault.jpg`;
        try { Object.assign(d, parseVideo((await hb.page.read('https://www.youtube.com/watch?v=' + vid.slice(3), true)).html, vid.slice(3))); } catch {}
      }
    } else {
      const r = await hb.page.read(url);
      if (old && r.code >= 400 && !isCheck(r.html || '', r.url || url)) throw new Error('Site problem'); // an error page never replaces a card
      if (r.file) { const p = { x: it.x, y: it.y }; items = items.filter((i) => i.id !== id); render(); return await addWebFile(url, p); }
      if (r.check || isCheck(r.html, r.url)) { // the site wants to see a person: hand it over once, in the open
        const cur = get(id); if (name !== board || !cur) return;
        if (quiet && old) { items[items.indexOf(cur)] = old; render(); return 'check'; }
        delete cur.busy; Object.assign(cur, { waiting: true, title: old?.title || host, text: 'Waiting for you to answer the check from this site.' });
        if (quiet) return amend();
        commit(); return passCheck(cur);
      }
      const real = r.url && r.url !== url && (musicId(r.url) || videoId(r.url)); // share links that lead to a song or video
      if (real) { it.url = r.url; it.host = hostOf(r.url); return await fillCard(it, null, { hint, quiet }); }
      d = parsePage(r.html, r.url || url); d.bytes = r.shot;
    }
  } catch {
    if (old) { const i = items.findIndex((x) => x.id === id); if (name === board && i >= 0) { items[i] = old; render(); if (!quiet) toast(`${host} could not be read just now, so the card stays as it was.`); } return; }
    d = { url, host, title: host, text: navigator.onLine ? 'This site did not share a preview. Open it in Films and web, then choose Add this page to board.' : 'No internet connection. Select this card and choose Try again later.', clip: videoId(url) || '', waiting: !navigator.onLine, offline: !navigator.onLine }; }
  const store = async (u) => { try { return (await hb.media.url(name, u, d.url)).src; } catch { return ''; } };
  const best = async (...urls) => { for (const u of urls) { const s = u && (await store(u)); if (s) return s; } return ''; };
  const [image, poster, avatar] = await Promise.all([best(d.big, d.image), best(/ltrbxd\.com\/resized\//.test(d.poster || '') && d.poster.replace(/-0-\d+-0-\d+-crop/, '-0-1000-0-1500-crop'), d.poster, d.poster2), best(d.avatar)]);
  d.image = image; d.poster = poster; d.avatar = avatar; delete d.big; delete d.poster2;
  if (!d.image && d.clip?.startsWith('yt:') && navigator.onLine) d.image = await store(`https://i.ytimg.com/vi/${d.clip.slice(3)}/hqdefault.jpg`);
  if (!d.image && !d.waiting && !d.clip) { // no picture offered by the site, so use a snapshot of the page itself
    try { const s = d.bytes || (ready ? null : await hb.page.shot(d.url)); if (s) d.image = (await hb.media.bytes(name, s, 'jpg')).src; } catch {}
  }
  if (name !== board) return;
  delete d.bytes;
  const cur = get(id); if (!cur) return;
  delete cur.busy; delete cur.waiting; delete cur.text; delete cur.offline;
  const muted = old && cur.sound === undefined;
  if (d.clip && /pasted-/.test(cur.image || '')) delete cur.image; // a page snapshot is never a cover
  for (const k in d) if (d[k]) cur[k] = d[k];
  if (old) { if (muted) delete cur.sound; else cur.sound = old.sound; }
  if (cur.fmt !== FMT) { cur.fmt = FMT; cur.w = baseW(cur); }
  if (quiet) return amend();
  sel = new Set([id]); commit();
}
async function heal() { // earlier versions could not fetch some covers and kept a snapshot of the page instead
  const name = board;
  for (const it of [...items]) {
    if (it.type !== 'link' || it.live || it.busy || it.waiting || it.film || !it.clip || !/pasted-/.test(it.image || '')) continue;
    if (!navigator.onLine || name !== board) return;
    if (get(it.id)) await fillCard(get(it.id), null, { quiet: true });
  }
}

/* A site's "are you human" or cookie question is the person's to answer. Show it once, then finish the cards waiting on it. */
let asking = null;
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^(www|consent)\./, ''); } catch { return ''; } };
function passCheck(it) {
  if (!navigator.onLine) return toast('No internet connection yet.');
  if (asking && get(asking)?.waiting && !$('panel').hidden && asking !== it.id) return; // it gets its turn after the current one
  asking = it.id; openPanel(it.url);
  toast(`${it.host} may ask you to confirm something first. Answer it in the panel and the card fills in by itself.`);
}
async function panelReady() {
  const it = asking && get(asking); if (!it?.waiting || !site) return;
  let st; try { st = await pageState(site); } catch { return; }
  if (st.check || !site || asking !== it.id) return;
  const short = it.host === 'boxd.it', same = hostOf(st.url) === hostOf(it.url);
  const path = (u) => new URL(u).pathname.replace(/\/$/, '');
  if (!short && !(same && path(st.url) === path(it.url))) return;
  asking = null; await fillCard(it, st);
  const next = items.find((i) => i.waiting && !i.busy && i.host === it.host);
  if (next) { asking = next.id; openPanel(next.url); }
}

/* ---------- drag in, paste, copy ---------- */
const allowed = (a) => (/copy|all|uninit/i.test(a) ? 'copy' : /link/i.test(a) ? 'link' : 'move'); // a site may allow only one kind, and the wrong one cancels the drop
view.addEventListener('dragover', (e) => { e.preventDefault(); e.dataTransfer.dropEffect = allowed(e.dataTransfer.effectAllowed); view.classList.add('drop'); });
view.addEventListener('dragleave', (e) => { if (!view.contains(e.relatedTarget)) view.classList.remove('drop'); });
addEventListener('dragover', (e) => e.preventDefault()); addEventListener('drop', (e) => e.preventDefault());
view.addEventListener('drop', (e) => { e.preventDefault(); view.classList.remove('drop'); mouse = { x: e.clientX, y: e.clientY }; const at = toWorld(e.clientX, e.clientY); afterDrop(at, take(e.dataTransfer, at)); });
async function take(data, p) {
  // read everything first: the transfer empties after the event
  const files = [...data.files], uri = data.getData('text/uri-list'), html = data.getData('text/html'), text = data.getData('text/plain').trim();
  const link = (uri.split(/\r?\n/).find((l) => l && l[0] !== '#') || '').trim();
  const doc = html ? new DOMParser().parseFromString(html, 'text/html') : null, imgs = doc ? [...doc.querySelectorAll('img[src^="http"]')] : [];
  let own = {}; try { own = JSON.parse(data.getData('application/x-hoverboard') || '{}'); } catch {}
  const img = imgs.length === 1 ? imgs[0].getAttribute('src') : '';
  const paths = files.map((f) => hb.pathFor(f)).filter(Boolean);
  if (own.sticker) return addSticker(String(own.sticker), p);
  try {
    if (!paths.length) { // a film, video or song wins over the picture that stands for it
      const all = [own.url, link, ...text.split(/\s+/).slice(0, 5), ...(doc ? [...doc.querySelectorAll('a[href]')].slice(0, 20).map((a) => a.getAttribute('href')) : []), img].map(knownLink).filter(Boolean);
      if (all.length) return await addLink(all[0], p, null, own.by);
      const found = await findDeezer(own.img || img || link, own.text || imgs[0]?.getAttribute('alt') || '');
      if (found) return await addLink(found, p);
    }
    if (img && !paths.length) { try { return await addWebFile(img, p, link); } catch { if (!files.length) throw 0; } }
    if (paths.length) return await addPaths(paths, p);
    if (files.length) { for (const f of files) if (/^(image|video|audio)\//.test(f.type)) await addBytes(f, p); return; }
    const url = link || text;
    if (/^https?:\/\/\S+$/i.test(url)) return await addLink(url, p);
    if (/^(www\.|letterboxd\.com|boxd\.it|youtu\.be|youtube\.com|open\.spotify\.com|deezer\.com|link\.deezer\.com|hardcover\.app|goodreads\.com)\S+$/i.test(text)) return await addLink('https://' + text, p);
    if (text) { const it = { id: uid(), type: 'note', text: text.slice(0, 5000), size: 24, tone: lastTone, x: p.x, y: p.y }; if (text.length > 50) it.w = 420; items.push(it); sel = new Set([it.id]); commit(); }
  } catch { toast('That could not be added. Save the file first, then drop it in from its folder.'); }
}
async function findDeezer(img, words) { // a bare Deezer cover has no link, so look its name up and accept only the same picture
  const m = String(img || '').match(/^https?:\/\/[^/]*(?:dzcdn\.net|deezer\.com)\/images\/(cover|playlist|artist|talk|misc)\/([0-9a-f][0-9a-f-]{31,})/);
  if (!m || !words) return '';
  const kind = { cover: 'album', artist: 'artist', talk: 'podcast' }[m[1]] || 'playlist';
  try {
    const j = await hb.page.json(`https://api.deezer.com/search/${kind}?limit=50&q=${encodeURIComponent(words.slice(0, 120))}`);
    const hit = (j.data || []).find((x) => JSON.stringify(x).includes(m[2]));
    return hit ? `https://www.deezer.com/${kind}/${hit.id}` : '';
  } catch { return ''; }
}
const typing = (t) => t.closest?.('input,textarea,select,[contenteditable="plaintext-only"]');
const MARK = 'hoverboard:', FILES = ['src', 'image', 'poster', 'shot', 'avatar', 'audio'];
addEventListener('copy', (e) => {
  if (Photo.on || typing(e.target) || !sel.size) return;
  clip = picked().filter((i) => !i.busy).map((i) => { const c = { ...i }; delete c.was; for (const k of FILES) if (/^assets\//.test(c[k] || '')) c[k] = dir.replace(/\\/g, '/') + '/' + c[k]; return c; });
  clip.from = board; e.clipboardData.setData('text/plain', MARK + clip.length); e.preventDefault();
});
addEventListener('paste', (e) => {
  if (Photo.on || typing(e.target)) return;
  e.preventDefault();
  if (e.clipboardData.getData('text/plain').startsWith(MARK)) return clip.length ? pasteItems() : undefined;
  take(e.clipboardData, spot());
});
async function pasteItems() {
  const p = spot(), x = Math.min(...clip.map((i) => i.x)), y = Math.min(...clip.map((i) => i.y));
  const here = dir.replace(/\\/g, '/') + '/', list = copies(clip, p.x - x, p.y - y), name = board;
  for (const i of list) for (const k of FILES) {
    if (!i[k]) continue;
    if (i[k].startsWith(here)) i[k] = i[k].slice(here.length);
    else if (i.type !== 'link' || k !== 'src') { try { i[k] = (await hb.media.copy(name, i[k])).src; } catch {} }
  }
  if (name === board) addCopies(list);
}

/* ---------- keyboard ---------- */
addEventListener('keydown', (e) => {
  if (Photo.on) return Photo.key(e);
  if (e.key === 'Escape') {
    if (drag?.mode === 'link') { const d = drag; drag = null; document.body.classList.remove('busy'); return dropLine({ ...d, on: false }, e); }
    if (editing) return endEdit();
    if (!$('menu').hidden) return closeMenu();
    if (before) { flyTo(before); before = null; return; }
    return select([]);
  }
  if (typing(e.target) || $('help').open) return;
  const c = e.ctrlKey || e.metaKey, k = e.key.toLowerCase();
  if (e.code === 'Space') { if (e.target.tagName === 'BUTTON') return; space = true; view.classList.add('pan'); }
  else if (c && k === 'z') (e.shiftKey ? travel(redo, undo) : travel(undo, redo));
  else if (c && k === 'y') travel(redo, undo);
  else if (c && k === 'a') select(items.map((i) => i.id));
  else if (c && k === 'd') addCopies(copies(picked().filter((i) => !i.busy), 24, 24));
  else if (c && k === 'g') (e.shiftKey ? ungroupSel() : groupSel());
  else if (c && e.shiftKey && k === 't') tidy();
  else if (c && k === 'o') $('addFiles').click();
  else if (c && k === 'l') openPanel();
  else if (c) return;
  else if (k === 'delete' || k === 'backspace') removeSel();
  else if (k === 'f') frame(sel.size ? picked() : items);
  else if (k === 't') newNote(spot());
  else if (/^[0-5]$/.test(k) && picked().some(canRate)) change(picked().filter(canRate), (i) => { i.stars = +k; });
  else if ((k === 'pagedown' || k === 'pageup') && paper?.kind === 'journal') turnPage(k === 'pagedown' ? 1 : -1);
  else if (k === ']') restack(true);
  else if (k === '[') restack(false);
  else if (k.startsWith('arrow') && sel.size) {
    const d = (e.shiftKey ? 10 : 1) / cam.z; const held = holdRiders(picked()), move = picked(); move.forEach((i) => { i.x += k === 'arrowleft' ? -d : k === 'arrowright' ? d : 0; i.y += k === 'arrowup' ? -d : k === 'arrowdown' ? d : 0; place(i); }); seatRiders(held); commit();
  } else return;
  e.preventDefault();
});
addEventListener('keyup', (e) => { if (e.code === 'Space') { space = false; view.classList.remove('pan'); } });
addEventListener('blur', () => { space = false; view.classList.remove('pan'); });
addEventListener('resize', placeTools);

/* ---------- films and web panel ---------- */
let site = null;
function wire(w) { w.addEventListener('ipc-message', (e) => { if (e.channel === 'hb-add' && knownLink(e.args[0])) addLink(knownLink(e.args[0]), freeSpot(230, 345), null, String(e.args[1] || '').slice(0, 120)); }); }
const BOXD = 'https://letterboxd.com/films/';
let apps = {}; hb.page.apps().then((a) => { apps = a; });
const SITES = [ // name, host, start page, search
  ['Letterboxd', 'letterboxd.com', BOXD, (q) => `https://letterboxd.com/search/films/${q}/`],
  ['YouTube', 'youtube.com', 'https://www.youtube.com/', (q) => `https://www.youtube.com/results?search_query=${q}`],
  ['Spotify', 'spotify.com', 'https://open.spotify.com/', (q) => `https://open.spotify.com/search/${q}`],
  ['Deezer', 'deezer.com', 'https://www.deezer.com/', (q) => `https://www.deezer.com/search/${q}`],
  ['Hardcover', 'hardcover.app', 'https://hardcover.app/', (q) => `https://hardcover.app/search?q=${q}`],
  ['Goodreads', 'goodreads.com', 'https://www.goodreads.com/', (q) => `https://www.goodreads.com/search?q=${q}`],
];
let here = SITES[0];
function setPlace(p) { here = p; for (const b of $('sites').children) b.setAttribute('aria-pressed', b.textContent === p[0]); $('go').placeholder = `Search ${p[0]} or type an address`; }
for (const p of SITES) { const b = el('button', '', $('sites')); b.type = 'button'; b.textContent = p[0]; b.onclick = () => { setPlace(p); openPanel(p[2]); }; }
setPlace(here);
function openPanel(url) {
  if (!$('tray').hidden) toggleTray(false); List.close(); Temps.close();
  $('panel').hidden = false; $('panel').classList.remove('away'); try { site?.setAudioMuted(false); } catch {}
  $('webBtn').setAttribute('aria-pressed', true);
  if (!site) {
    site = el('webview'); site.setAttribute('partition', 'persist:web'); site.setAttribute('allowpopups', '');
    wire(site); site.src = url || BOXD;
    const sync = () => { const h = hostOf(site.getURL()), p = SITES.find((x) => h === x[1] || h.endsWith('.' + x[1])); if (p && p !== here) setPlace(p); if (document.activeElement !== $('go')) $('go').value = site.getURL(); $('back').disabled = !site.canGoBack(); $('fwd').disabled = !site.canGoForward(); };
    for (const ev of ['did-navigate', 'did-navigate-in-page', 'dom-ready']) site.addEventListener(ev, sync);
    site.addEventListener('did-stop-loading', () => setTimeout(panelReady, 300));
    site.addEventListener('did-fail-load', (e) => { if (e.isMainFrame && e.errorCode !== -3) toast('That page did not load. Check the address and your connection.'); });
    $('siteWrap').append(site);
  } else if (url) site.src = url;
  if (!url) { $('go').focus(); $('go').select(); }
}
function closePanel() { // hidden, not closed, so opening it again does not load the site again
  $('panel').classList.add('away'); $('panel').hidden = true; $('webBtn').setAttribute('aria-pressed', false);
  try { site?.setAudioMuted(true); } catch {}
}
$('webBtn').onclick = () => ($('panel').hidden ? openPanel() : closePanel());
$('closePanel').onclick = closePanel;
$('back').onclick = () => site?.goBack(); $('fwd').onclick = () => site?.goForward();
$('goForm').onsubmit = (e) => {
  e.preventDefault(); const q = $('go').value.trim(); if (!q) return;
  const address = /^https?:\/\//i.test(q) ? q : /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(q) ? 'https://' + q : null;
  $('go').blur(); openPanel(address || here[3](encodeURIComponent(q)));
};
function freeSpot(w = CARD_W, h = 400) { // nearest gap to the middle of the view
  const c = centre(), at = { x: c.x - w / 2, y: c.y - h / 2 }, b = items.map(box);
  for (let r = 0; r < 12; r++) for (let a = 0; a < (r ? 12 : 1); a++) {
    const x = at.x + Math.cos((a * Math.PI) / 6) * r * 190, y = at.y + Math.sin((a * Math.PI) / 6) * r * 190;
    if (!b.some((q) => q.x < x + w + 12 && q.x + q.w > x - 12 && q.y < y + h + 12 && q.y + q.h > y - 12)) return { x, y };
  }
  return at;
}
$('addPage').onclick = async () => {
  if (!site) return;
  const url = site.getURL(); if (!/^https?:/i.test(url)) return;
  const clean = knownLink(url); if (videoId(url) || musicId(url) || /^https:\/\/hardcover\.app\/books\//.test(clean)) return addLink(clean || url, freeSpot());
  let html = ''; try { html = await site.executeJavaScript('document.documentElement.outerHTML'); } catch {}
  if (html && isCheck(html, url)) return toast('Answer the question on this page first, then add it.');
  addLink(url, freeSpot(), html ? { html, url } : null);
};
hb.onWebAdd((what, url, from) => {
  if (what === 'image') addWebFile(url, freeSpot(420, 300), from).catch(() => toast('That picture could not be downloaded.'));
  else addLink(url, freeSpot());
});
$('grip').onpointerdown = (e) => {
  const g = $('grip'), w = $('panel').offsetWidth, x = e.clientX; g.setPointerCapture(e.pointerId); document.body.classList.add('busy');
  g.onpointermove = (m) => { $('panel').style.width = clamp(w + x - m.clientX, 340, innerWidth - 320) + 'px'; };
  g.onpointerup = g.onpointercancel = () => { g.onpointermove = null; document.body.classList.remove('busy'); placeTools(); };
};

/* ---------- top bar and board menu ---------- */
$('addFiles').onclick = async () => { const f = await hb.media.pick(); if (f.length) addPaths(f, freeSpot(420, 300)); };
$('arrangeBtn').onclick = arrangeMenu;
$('bgBtn').onclick = paperMenu;
$('stickBtn').onclick = () => toggleTray();
for (const b of document.querySelectorAll('[data-ic]')) icon(b.dataset.ic, b);
$('tempBtn').onclick = () => (Temps.on ? Temps.close() : Temps.open());
$('listBtn').onclick = () => (List.on ? List.close() : List.open());
$('trayClose').onclick = () => toggleTray(false);
$('trayFind').oninput = fillTray;
$('addNote').onclick = () => newNote(freeSpot(200, 60));
$('fitBtn').onclick = () => frame(items);
$('helpBtn').onclick = () => $('help').showModal();
$('pinBtn').onclick = () => { const on = $('pinBtn').getAttribute('aria-pressed') !== 'true'; $('pinBtn').setAttribute('aria-pressed', on); hb.pin(on); };
const SURROUND = { dark: ['Dark', '#1e1e1e'], grey: ['Grey', '#4d4d4d'], mid: ['Middle grey', '#777777'], light: ['Light', '#c9c9c9'] };
let surround = 'grey';
function setSurround(s) { surround = s; applyTone(); }

function closeMenu() { const m = $('menu'); if (m.contains(document.activeElement)) document.activeElement.blur(); m.hidden = true; m.dataset.of = ''; m.style.left = m.style.top = ''; $('boardBtn').setAttribute('aria-expanded', false); }
$('boardBtn').onclick = async () => {
  const m = $('menu'), mine = m.dataset.of === 'board'; if (!m.hidden) { closeMenu(); if (mine) return; }
  m.dataset.of = 'board'; endEdit(); const names = await hb.boards.list(); m.replaceChildren();
  const add = (label, fn) => { const b = el('button', '', m); b.textContent = label; b.setAttribute('role', 'menuitem'); b.onclick = () => { closeMenu(); fn(); }; return dress(b); };
  for (const n of names) add(n, () => n !== board && openBoard(n)).classList.toggle('on', n === board);
  el('hr', '', m);
  add('New board', async () => { await openBoard(await hb.boards.create('New board')); renameBoard(); });
  add('Rename board', renameBoard);
  add('Show board folder', () => hb.boards.folder(board));
  add('Check saved pictures', () => Keep.check());
  add('Delete board', async () => {
    const name = board; saveNow(); board = ''; clearWorld(); // let go of open files so Windows can move them
    let gone = false; try { gone = await hb.boards.remove(name); } catch { toast('The board could not be deleted. Close any program using its files and try again.'); }
    if (gone) await start(); else await openBoard(name, false);
  });
  m.hidden = false; $('boardBtn').setAttribute('aria-expanded', true); m.querySelector('button').focus();
};
addEventListener('pointerdown', (e) => { if (!e.target.closest('#menu,#boardBtn,#arrangeBtn,#typeBtn,#bgBtn')) closeMenu(); });
function renameBoard() {
  const m = $('menu'); m.replaceChildren(); const i = el('input', '', m); i.value = board; i.setAttribute('aria-label', 'Board name'); m.hidden = false; i.focus(); i.select();
  let over = false;
  const done = async (ok) => {
    if (over) return; over = true; closeMenu(); const to = i.value.trim();
    if (!ok || !to || to === board) return;
    // let go of open files first: Windows will not rename a folder in use
    const from = board; saveNow(); board = ''; clearWorld(); await new Promise((r) => setTimeout(r, 150));
    let name = from; try { name = await hb.boards.rename(from, to); } catch { toast('The board could not be renamed. Close any program using its files and try again.'); }
    await openBoard(name, false);
  };
  i.onkeydown = (e) => { if (e.key === 'Enter') done(true); if (e.key === 'Escape') { e.stopPropagation(); done(false); } }; i.onblur = () => done(true);
}
function clearWorld() { hush(); for (const n of nodes.values()) if (n.video) { n.video.removeAttribute('src'); n.video.load(); } nodes.clear(); sizes.disconnect(); line = null; filter = null; dotFor = null; placeDot(); lineSet.replaceChildren(); world.replaceChildren(); }
async function openBoard(name, flush = true) {
  if (flush && board) saveNow();
  const r = await hb.boards.open(name);
  clearWorld(); awake.clear(); asking = null; before = null; board = name; dir = r.dir; items = (r.data.items || []).map(modern); sel.clear(); undo = []; redo = []; last = snap();
  cam = r.data.view || { x: 0, y: 0, z: 1 };
  if (r.data.paper?.kind === 'mat') r.data.paper = { kind: 'blueprint', tint: 'green' }; // the cutting mat became the green blueprint
  paper = r.data.paper?.kind in PAPERS ? { ...r.data.paper } : null; const six = paper?.kind === 'journal' && !paper.k; if (six) paper.k = 1; lastSize = (!six && paper?.k) || 4; drawPaper();
  $('boardName').textContent = name; document.title = name + ' - Hoverboard';
  Keep.open(r.minis);
  if (r.damaged) toast('This board file was damaged. A copy was kept in its folder as board.json.damaged.');
  render(); applyCam(); if (six) { joinBooks(); flyBox(pageAt(0)); } hb.settings.set({ last: name }); heal();
}
async function start() {
  const s = await hb.settings.get(), names = await hb.boards.list();
  if (s.face in FACES) lastFace = s.face;
  if (s.surround in SURROUND) setSurround(s.surround);
  await openBoard(names.includes(s.last) ? s.last : names[0] || (await hb.boards.create('My first board')));
}
start();
