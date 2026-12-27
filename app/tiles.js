// Runs beside web pages in its own world. Finds the film, video or song behind a tile so it can be dragged to the board.
const { ipcRenderer } = require('electron');
const kindOf = (href) => {
  let u; try { u = new URL(href, location.href); } catch { return null; }
  const h = u.hostname.replace(/^(www|m|music)\./, ''), p = u.pathname; let m;
  if (h === 'letterboxd.com' && (m = p.match(/^\/(?:[\w-]+\/)?film\/([\w-]+)/))) return { rank: 1, key: m[1], url: `https://letterboxd.com/film/${m[1]}/` };
  if (h === 'goodreads.com' && (m = p.match(/^\/(?:[a-z]{2}\/)?book\/show\/(\d+)[\w.-]*/))) return { rank: 1, key: m[1], url: 'https://www.goodreads.com' + m[0] };
  if (h === 'hardcover.app' && (m = p.match(/^\/books\/([\w%.-]+)/))) return { rank: 1, key: m[1], url: 'https://hardcover.app/books/' + m[1] };
  if (h === 'openlibrary.org' && (m = p.match(/^\/(works|books)\/(OL\w+)/))) return { rank: 1, key: m[2], url: `https://openlibrary.org/${m[1]}/${m[2]}` };
  if (h === 'youtube.com') {
    const v = u.searchParams.get('v'), l = u.searchParams.get('list');
    if (p === '/watch' && v) return { rank: 1, key: v, url: 'https://www.youtube.com/watch?v=' + v };
    if ((m = p.match(/^\/shorts\/([\w-]{11})/))) return { rank: 1, key: m[1], url: 'https://www.youtube.com/watch?v=' + m[1] };
    if (p === '/playlist' && l) return { rank: 2, key: l, url: 'https://www.youtube.com/playlist?list=' + l };
  }
  const RANK = { track: 1, episode: 1, playlist: 2, album: 2, show: 3, podcast: 3, artist: 4 };
  if (h === 'open.spotify.com' && (m = p.match(/^\/(?:intl-[a-z-]+\/)?(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]{22})/))) return { rank: RANK[m[1]], key: m[2], url: `https://open.spotify.com/${m[1]}/${m[2]}` };
  if (h === 'deezer.com' && (m = p.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(track|album|playlist|artist|show|podcast|episode)\/(\d+)/i))) return { rank: RANK[m[1]], key: m[1] + m[2], url: `https://www.deezer.com/${m[1]}/${m[2]}` };
  return null;
};
function find(start) { // the closest ancestor that points at exactly one thing
  for (let n = start, i = 0; n instanceof Element && n !== document.body && i < 14; n = n.parentElement, i++) {
    const as = [...(n.matches('a[href]') ? [n] : []), ...[...n.querySelectorAll('a[href]')].slice(0, 60)];
    const hits = new Map(); for (const a of as) { const k = kindOf(a.getAttribute('href')); if (k) hits.set(k.key, k); }
    if (!hits.size) continue;
    const top = Math.min(...[...hits.values()].map((k) => k.rank)), best = [...hits.values()].filter((k) => k.rank === top);
    return best.length === 1 ? { url: best[0].url, tile: n } : null;
  }
  return null;
}
const picture = (n) => { const i = n.matches?.('img') ? n : n.querySelector?.('img'); return i?.currentSrc || i?.src || ''; };
function words(n) { for (let i = 0; n && n !== document.body && i < 8; n = n.parentElement, i++) { const t = (n.innerText || '').trim().split('\n')[0].trim(); if (t) return t.slice(0, 120); } return ''; }
const second = (f) => { // the line under a song's title is its artist
  if (!f || !/spotify|deezer/.test(f.url)) return '';
  const l = (f.tile.innerText || '').split('\n').map((x) => x.trim()).filter((x) => x.length > 1);
  return l.length > 1 && l.length < 6 ? l[1].slice(0, 120) : '';
};
globalThis.hbAt = (x, y) => find(document.elementFromPoint(x, y))?.url || '';

// some sites switch dragging off or use it for themselves: turn it on for the pressed tile only
let undo = null;
addEventListener('mousedown', (e) => {
  undo?.(); undo = null;
  if (e.button || !(e.target instanceof Element) || e.target.closest('input,textarea,select,[contenteditable],video,[role=slider]')) return;
  if (!find(e.target) && !/dzcdn\.net/.test(picture(e.target))) return;
  const t = e.target.closest('a,img') || e.target, had = t.getAttribute('draggable'), css = t.style.getPropertyValue('-webkit-user-drag');
  t.setAttribute('draggable', 'true'); t.style.setProperty('-webkit-user-drag', 'element', 'important');
  undo = () => { had === null ? t.removeAttribute('draggable') : t.setAttribute('draggable', had); css ? t.style.setProperty('-webkit-user-drag', css) : t.style.removeProperty('-webkit-user-drag'); };
}, true);
for (const ev of ['mouseup', 'dragend']) addEventListener(ev, () => { undo?.(); undo = null; }, true);
addEventListener('dragstart', (e) => {
  const t = e.target instanceof Element ? e.target : e.target?.parentElement; if (!t || !e.dataTransfer) return;
  const f = find(t), img = picture(t) || (f && picture(f.tile));
  if (!f && !/dzcdn\.net/.test(img || '')) return;
  e.stopImmediatePropagation();
  const d = e.dataTransfer; d.clearData(); d.effectAllowed = 'all';
  if (f) { d.setData('text/uri-list', f.url); d.setData('text/plain', f.url); }
  d.setData('application/x-hoverboard', JSON.stringify({ url: f?.url || '', img, text: t.getAttribute('alt') || words(t), by: second(f) }));
  hide();
}, true);

// one-click way in, for when dragging is awkward
let host = null, pill = null, now = '', by = '';
function hide() { if (host) host.style.display = 'none'; now = ''; }
addEventListener('mouseover', (e) => {
  if (e.target === host) return;
  const f = e.target instanceof Element ? find(e.target) : null, i = f && (f.tile.matches('img') ? f.tile : [...f.tile.querySelectorAll('img')].find((x) => x.offsetWidth > 60));
  if (!f || !(i || f.tile.offsetWidth > 60)) return hide();
  if (!host) {
    host = document.createElement('div'); const r = host.attachShadow({ mode: 'closed' });
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;display:none';
    pill = document.createElement('button'); pill.textContent = 'Add to board';
    pill.style.cssText = 'all:initial;font:600 12px system-ui,sans-serif;color:#161616;background:#f3c52f;padding:5px 9px;border-radius:4px;box-shadow:0 1px 5px rgba(0,0,0,.5)';
    pill.addEventListener('click', (ev) => { ev.preventDefault(); ev.stopPropagation(); if (ev.isTrusted && now) { ipcRenderer.sendToHost('hb-add', now, by); pill.textContent = 'Added'; setTimeout(() => { pill.textContent = 'Add to board'; }, 1200); } });
    r.append(pill);
  }
  if (!host.isConnected) document.documentElement.append(host);
  const b = (i || f.tile).getBoundingClientRect(); now = f.url; by = second(f);
  host.style.left = Math.max(4, b.left + 6) + 'px'; host.style.top = Math.max(4, b.top + 6) + 'px'; host.style.display = 'block';
}, true);
addEventListener('scroll', hide, true);
