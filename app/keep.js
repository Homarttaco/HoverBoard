'use strict';
/* Every card keeps a small picture of itself in the board's "minis" folder. When a file or a website is gone, that picture stands in. */
const Keep = (() => {
  const me = {}, minis = new Map(), failed = new Set(), tried = new Set(); let timer = 0, going = false, again = false;
  const word = (s) => { let h = 5381; for (const c of s) h = (Math.imul(h, 33) ^ c.charCodeAt(0)) >>> 0; return h.toString(36); };
  const nameFor = (it) => `${it.id}-${word(JSON.stringify([it.type, it.src, it.image, it.poster, it.shot, it.title, it.by, it.bars, !!it.live, it.fmt]))}.jpg`;
  const wants = (it) => !it.sticker && it.type !== 'note' && !it.busy && !it.waiting && (it.type !== 'link' || !it.live || it.shot || it.image);
  const files = (it) => FILES.filter((k) => k !== 'avatar' && k !== 'audio' && it[k] && !(it.type === 'link' && k === 'src')).map((k) => it[k]);
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));
  me.file = (id) => (minis.has(id) ? fileUrl(dir.replace(/\\/g, '/') + '/minis/' + minis.get(id)) : '');
  me.open = (list) => { minis.clear(); failed.clear(); tried.clear(); for (const f of list || []) minis.set(f.replace(/-[^-]*$/, ''), f); me.soon(4000); };
  me.soon = (ms = 2500) => { clearTimeout(timer); timer = setTimeout(run, ms); };
  async function one(it) { // a picture of the card as it looks now
    const name = board, key = nameFor(it);
    for (const f of files(it)) if (!(await hb.media.exists(name, f))) { gone(it); return false; } // never replace a good picture with one of an empty card
    if (it.type === 'link' && !it.image && !it.poster && !it.shot && minis.has(it.id)) return false;
    const n = nodes.get(it.id); if (!n || name !== board) return false; const b = box(it), c = Photo.copyOf(it);
    const f = await hb.mini.make(name, it.id, key.slice(it.id.length + 1, -4), `<div style="position:relative;width:${b.w}px;height:${b.h}px;background:#2a2a2a;overflow:hidden">${c.outerHTML}</div>`, b.w, b.h);
    if (f && name === board) minis.set(it.id, f); return !!f;
  }
  async function run() {
    if (going) { again = true; return; } going = true; again = false; const name = board;
    try {
      for (const it of [...items]) {
        if (name !== board) break; if (!get(it.id) || !wants(it) || minis.get(it.id) === nameFor(it) || failed.has(nameFor(it))) continue;
        while ((drag || Photo.on || editing) && name === board) await pause(700);
        if (name !== board || !get(it.id)) continue;
        const key = nameFor(it); try { if (!(await one(it))) failed.add(key); } catch { failed.add(key); }
        await pause(60);
      }
      if (name === board) await refill();
    } finally { going = false; if (again) me.soon(500); }
  }
  /* Cards whose picture never arrived, or was deleted, ask their site once more when there is a connection. */
  const lacks = (it) => it.type === 'link' && !it.live && !it.busy && it.url && !it.was && !it.src && ((it.waiting && it.offline) || (!it.waiting && !it.poster && !it.image) || lostNow.has(it.id));
  const lostNow = new Set();
  async function refill() {
    const name = board;
    for (const it of [...items]) { if (!navigator.onLine || name !== board) return; const cur = get(it.id); if (!cur || !lacks(cur) || tried.has(it.id)) continue; tried.add(it.id); lostNow.delete(it.id); await fillCard(cur, null, { quiet: true }); await pause(400); }
  }
  function gone(it) { // show the small picture in place of what is missing
    const n = nodes.get(it.id); if (!n?.inner || it.sticker) return; const first = !lostNow.has(it.id); lostNow.add(it.id);
    const src = me.file(it.id); if (src && !n.inner.querySelector('.mini')) { n.root.classList.add('lost'); const i = el('img', 'mini'); i.draggable = false; i.alt = it.title || ''; i.onerror = () => { i.remove(); n.root.classList.remove('lost'); }; i.src = src; n.inner.prepend(i); }
    if (first && it.type === 'link' && !tried.has(it.id)) me.soon(3000);
  }
  me.gone = gone; me.lost = (id) => lostNow.has(id);
  me.check = async () => { // from the board menu
    const name = board; toast('Checking the saved pictures.'); failed.clear(); tried.clear(); clearTimeout(timer); while (going) await pause(200); await run(); if (name !== board) return;
    const all = items.filter((i) => !i.sticker && i.type !== 'note' && !i.busy), no = all.filter((i) => !minis.has(i.id)); if (no.length) select(no.map((i) => i.id));
    toast(!all.length ? 'There are no cards on this board yet.' : no.length ? `${all.length - no.length} of ${all.length} cards have a saved picture. The others are selected now: their site gave no picture.` : all.length === 1 ? 'The card on this board has a saved picture.' : `All ${all.length} cards have a saved picture.`);
  };
  me.minis = minis; me.nameFor = nameFor;
  addEventListener('online', () => { tried.clear(); me.soon(2500); });
  /* Is a web video still there? Asked once, while its preview starts. */
  const known = new Map();
  me.alive = (clip) => {
    const [k, id] = clip.split(':'); if (k !== 'yt' && k !== 'vi') return Promise.resolve(true); if (known.has(clip)) return known.get(clip);
    const page = k === 'yt' ? 'https://www.youtube.com/watch?v=' + id : 'https://vimeo.com/' + id;
    const p = hb.find.json((k === 'yt' ? 'https://www.youtube.com/oembed?format=json&url=' : 'https://vimeo.com/api/oembed.json?url=') + encodeURIComponent(page)).then((r) => { const ok = !(r.status === 0 || r.status >= 500 || [400, 401, 403, 404, 410].includes(r.status)); if (!ok) setTimeout(() => known.delete(clip), 60000); return ok; }, () => true);
    known.set(clip, p); return p;
  };
  return me;
})();
