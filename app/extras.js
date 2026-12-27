'use strict';
/* Backgrounds and stickers. Loaded before board.js, used after it. */

/* ---------- backgrounds: kept with each board as { kind, x, y } ---------- */
const PAPERS = { journal: 'Journal by month', years: 'Journal by year', junk: 'Junk journal', blueprint: 'Blueprint', stars: 'Night sky' };
const TINTS = { // name and swatch; the first is the usual one
  journal: { cream: ['Cream', '#f2e7d5'], white: ['White', '#f9f8f6'], kraft: ['Brown paper', '#c4a078'], grey: ['Dark grey', '#3a3d42'], night: ['Dark blue', '#1e2a3e'], black: ['Black', '#1a1b1e'], junk: ['Junk journal', '#b48a5a'] },
  blueprint: { blue: ['Blue', '#1c4c8c'], navy: ['Dark blue', '#0f2850'], grey: ['Dark grey', '#33373c'], black: ['Black', '#141619'], green: ['Dark green', '#123a34'], wine: ['Dark red', '#4a1a24'] },
};
const paperTone = () => (paper.kind === 'journal' ? (/grey|night|black/.test(paper.tint) ? 'dark' : 'light') : paper.kind === 'stars' ? 'dark' : 'grey'); // which text and line colors read well on it
const lastTint = {};
const FACES = { brush: ['Brush', 'Mansalva', 45], graphic: ['Graphic', 'Patrick', 52], marker: ['Marker', 'Reenie', 68] }; // lettering: name, handwriting font, its size on the ruled lines
let lastFace = 'brush';
const faceOf = () => (paper?.face in FACES ? paper.face : lastFace);
function faceButtons(into, done) { // each one written in its own fonts
  const g = el('div', 'faces', into);
  for (const k in FACES) {
    const b = el('button', '', g); b.dataset.face = k; b.title = FACES[k][0] + ' lettering'; b.setAttribute('aria-label', b.title); b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', k === faceOf());
    el('b', '', b).textContent = byYear() ? new Date().getFullYear() : 'December'; el('i', '', b).textContent = 'my notes';
    b.onclick = () => { paper.face = lastFace = k; applyTone(); save(); hb.settings.set({ face: k }); for (const o of g.children) o.setAttribute('aria-checked', o === b); done?.(); };
  }
  return g;
}
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const PAGE = { w: 1240, h: 1640, left: 110, top: 330 }, SIZES = { 1: 'Small', 2: 'Medium', 4: 'Large', 8: 'Huge' }; // left and top: where a page's writing area starts
let paper = null, book = null, lastSize = 4;
const PATTERNS = { squares: 'Squares', lines: 'Lines', dots: 'Dots', off: 'Plain' }; // what is printed on the pages
const patOf = () => (paper?.pat in PATTERNS ? paper.pat : paper?.bare ? 'off' : 'lines');
const looksOf = (n) => `c${((n % 3) + 3) % 3} j${((n % 6) + 6) % 6}`; // which folds a page has, and which collage in a junk journal
function applyTone() {
  document.body.classList.remove(...Object.keys(SURROUND)); document.body.classList.add(paper ? paperTone() : surround);
  const d = document.body.dataset; delete d.bg; delete d.tint; delete d.lines; delete d.face; delete d.flat;
  d.face = faceOf();
  if (!paper) return;
  d.bg = paper.kind; if (paper.tint) d.tint = paper.tint; if (paper.kind === 'journal') { d.face = faceOf(); d.lines = patOf(); if (paper.flat) d.flat = 1; }
}
/* A page goes by its number: 0 to 11 for the months, or the year itself. The first is the page that starts at paper.x.
   The journal by year has no end: only the years in view are drawn. */
const byYear = () => paper?.by === 'year', first = () => (byYear() ? paper.from : 0), LAST = () => (byYear() ? [1000, 2999] : [0, 11]);
const pageName = (n) => (byYear() ? String(n) : MONTHS[n]), isPage = (n) => n >= LAST()[0] && n <= LAST()[1];
const pageOf = (it) => { const b = box(it), y = b.y + b.h / 2; if (y < paper.y || y > paper.y + PAGE.h * paper.k) return null; const n = first() + Math.floor((b.x + b.w / 2 - paper.x) / (PAGE.w * paper.k)); return isPage(n) ? n : null; };
function usedPages() { const m = new Map(); for (const i of items) { if (i.sticker) continue; const n = pageOf(i); if (n !== null) m.set(n, (m.get(n) || 0) + 1); } return new Map([...m].sort((a, b) => a[0] - b[0])); }
const pageAt = (n, k = paper.k) => ({ x: paper.x + (n - first()) * PAGE.w * k, y: paper.y, w: PAGE.w * k, h: PAGE.h * k });
const spreadAt = (n) => ({ ...pageAt(first() + n * 2), w: PAGE.w * 2 * paper.k });
function drawPaper() {
  if (paper && TINTS[paper.kind] && !(paper.tint in TINTS[paper.kind])) paper.tint = Object.keys(TINTS[paper.kind])[0];
  applyTone(); book?.remove(); book = null;
  if (byYear()) {
    const k = paper.k; book = document.createElement('div'); book.id = 'book'; book.className = 'years'; book.style.cssText = `top:${paper.y}px;height:${PAGE.h * k}px;--k:${k};--line:${Math.round(63 * Math.sqrt(k))}px`; world.prepend(book);
  } else if (paper?.kind === 'journal') { // twelve joined pages in one long strip
    const k = paper.k; book = document.createElement('div'); book.id = 'book';
    book.style.cssText = `left:${paper.x}px;top:${paper.y}px;width:${PAGE.w * k * 12}px;height:${PAGE.h * k}px;--k:${k};--line:${Math.round(63 * Math.sqrt(k))}px`;
    MONTHS.forEach((m, n) => {
      const p = el('div', `page ${n % 2 ? 'right' : 'left'} ${looksOf(n)}`, book); p.style.left = n * PAGE.w * k + 'px';
      el('h2', '', p).textContent = m; el('span', 'folio', p).textContent = n + 1;
    });
    world.prepend(book);
  }
  paintPaper();
}
function paintPaper() { // patterns stay glued to the board while it moves and zooms
  if (!paper) return;
  let step = 40, tile = 512; while (step * cam.z < 11) step *= 5; while (tile * cam.z < 330) tile *= 2; while (tile * cam.z > 1000) tile /= 2;
  const s = view.style;
  s.setProperty('--x', cam.x + 'px'); s.setProperty('--y', cam.y + 'px'); s.setProperty('--z', cam.z);
  if (byYear() && book) drawYears();
  book?.classList.toggle('far', 63 * Math.sqrt(paper.k) * cam.z < 6); // too far out to draw single lines
  s.setProperty('--s', step * cam.z + 'px'); s.setProperty('--t', tile * cam.z + 'px');
}
function drawYears() { // the pages in view and one more on each side
  const W = PAGE.w * paper.k, at = (sx) => first() + Math.floor(((sx - cam.x) / cam.z - paper.x) / W), a = clamp(at(0) - 1, ...LAST()), z = clamp(at(view.clientWidth || 1440) + 1, ...LAST());
  if (book.dataset.span === a + ' ' + z) return; book.dataset.span = a + ' ' + z;
  const x0 = (a - first()) * W, have = new Map([...book.children].map((p) => [+p.dataset.n, p])), tile = 1024 * paper.k;
  book.style.left = paper.x + x0 + 'px'; book.style.width = (z - a + 1) * W + 'px'; book.style.backgroundPositionX = -(((x0 % tile) + tile) % tile) + 'px'; // the paper itself stays still
  for (let n = a; n <= z; n++) {
    let p = have.get(n); have.delete(n);
    if (!p) { p = el('div', `page ${(n - first()) % 2 ? 'right' : 'left'} ${looksOf(n)}`, book); p.dataset.n = n; el('h2', '', p).textContent = n; }
    p.style.left = (n - a) * W + 'px';
  }
  for (const p of have.values()) p.remove();
}
function flyBox(b, pad = 40, max = 1.2) {
  const W = view.clientWidth, H = view.clientHeight - TOP, z = clamp(Math.min((W - pad * 2) / b.w, (H - pad * 2) / b.h), 0.008, max);
  flyTo({ z, x: (W - b.w * z) / 2 - b.x * z, y: TOP + (H - b.h * z) / 2 - b.y * z });
}
function setPaper(kind) {
  if (kind === 'junk') { // the journal, on pages glued together from old paper
    lastTint.journal = 'junk'; if (paper?.kind === 'journal') { paper.tint = 'junk'; drawPaper(); save(); return; } kind = 'journal';
  } else if (/journal|years/.test(kind || '')) { if (lastTint.journal === 'junk') delete lastTint.journal; if (paper?.tint === 'junk') { paper.tint = 'cream'; drawPaper(); save(); } }
  const years = kind === 'years'; if (years) kind = 'journal';
  if (!kind) paper = null;
  else if (kind === 'journal' && paper?.kind === kind) {
    if (byYear() === years) return;
    const { other, ...now } = paper, look = { tint: now.tint, face: now.face, bare: now.bare, pat: now.pat, flat: now.flat }; // the other journal keeps its place, for when you come back to it
    if (other) paper = { ...other, ...look, other: now };
    else { paper = null; const b = bounds(items), c = centre(), k = now.k; paper = { ...now, fit: {}, other: now, x: b ? b.x - (PAGE.left + (years ? PAGE.w : 0)) * k : c.x - PAGE.w * k, y: b ? b.y - (PAGE.top + 12) * k : c.y - (PAGE.h * k) / 2 }; if (years) { paper.by = 'year'; paper.from = new Date().getFullYear() - 1; } else { delete paper.by; delete paper.from; } }
  }
  else if (paper?.kind !== kind) {
    const b = kind === 'journal' && bounds(items), c = centre(); // what is on the board already lands on the January page
    const k = lastSize;
    paper = kind !== 'journal' ? { kind, tint: lastTint[kind] } : { kind, k, tint: lastTint[kind], pat: 'squares', face: lastFace, ...(years ? { by: 'year', from: new Date().getFullYear() - 1 } : {}), x: b ? b.x - (PAGE.left + (years ? PAGE.w : 0)) * k : c.x - PAGE.w * k, y: b ? b.y - (PAGE.top + 12) * k : c.y - (PAGE.h * k) / 2 };
  }
  drawPaper(); $('empty').hidden = items.length > 0 || paper?.kind === 'journal'; save();
  if (kind === 'journal') { const used = [...usedPages().keys()]; flyBox(items.length ? pageAt(years ? used.at(-1) ?? new Date().getFullYear() : used[0] ?? 0) : spreadAt(0)); }
}
function moveMonths(pageOf, from, to) { // everything keeps its distance from the start of its own month's writing area
  const held = holdRiders(items.filter((i) => !i.sticker)), ride = new Set(held.map((h) => h.s));
  for (const i of items) {
    if (ride.has(i)) continue;
    const b = box(i), n = pageOf(b.x + b.w / 2, b.y + b.h / 2); if (n === null) continue;
    const a = from(n), z = to(n); i.x += z.x - a.x; i.y += z.y - a.y;
  }
  items.forEach((i) => place(i)); seatRiders(held);
}
function sizeJournal(k) {
  const o = { ...paper }, now = nearSpread(), held = holdRiders(items.filter((i) => !i.sticker)), ride = new Set(held.map((h) => h.s)), groups = new Map();
  const start = (q, n) => ({ x: q.x + (n * PAGE.w + PAGE.left) * q.k, y: q.y + PAGE.top * q.k });
  for (const i of items) {
    const b = box(i), n = Math.floor((b.x + b.w / 2 - o.x) / (PAGE.w * o.k)), cy = b.y + b.h / 2;
    if (!ride.has(i) && isPage(n + first()) && cy > o.y && cy < o.y + PAGE.h * o.k) groups.set(n, [...(groups.get(n) || []), i]);
  }
  paper = { ...o, k, x: o.x + PAGE.left * (o.k - k), y: o.y + PAGE.top * (o.k - k), fit: {} }; // January's writing area stays where it is
  for (const [n, list] of groups) { // a month that no longer fits its page shrinks as a whole, and grows back with the page
    const a = start(o, n), z = start(paper, n), was = o.fit?.[n] || 1, b = bounds(list);
    const wide = Math.max(1, b.x + b.w - a.x) / was, high = Math.max(1, b.y + b.h - a.y) / was;
    const fit = Math.min(1, ((PAGE.w - PAGE.left * 1.6) * k) / wide, ((PAGE.h - PAGE.top - 130) * k) / high), g = fit / was;
    if (fit < 1) paper.fit[n] = +fit.toFixed(5);
    for (const i of list) { i.x = z.x + (i.x - a.x) * g; i.y = z.y + (i.y - a.y) * g; for (const q of ['w', 'h', 'size']) if (i[q]) i[q] *= g; place(i); }
  }
  seatRiders(held);
  lastSize = k; undo = []; redo = []; last = snap(); drawPaper(); render(); save(); flyBox(spreadAt(now));
}
function joinBooks() { // 1.7 drew six separate books: bring those boards over once
  const o = { ...paper }, k = 4, W = 2 * 1240 + 280, H = 1640 + 280;
  paper = { ...o, k, x: o.x - PAGE.left * (k - 1), y: o.y - PAGE.top * (k - 1) };
  const spread = (x, y) => { const c = Math.floor((x - o.x) / W), q = Math.floor((y - o.y) / H); return c >= 0 && c < 3 && q >= 0 && q < 2 ? q * 3 + c : null; };
  const old = (n) => ({ x: o.x + ((n >> 1) % 3) * W + (n % 2) * 1240 + PAGE.left, y: o.y + Math.floor((n >> 1) / 3) * H + PAGE.top });
  moveMonths((x, y) => { const g = spread(x, y); return g ? g * 2 + (x > o.x + (g % 3) * W + 1240 ? 1 : 0) : null; }, old, (n) => ({ x: paper.x + (n * PAGE.w + PAGE.left) * k, y: paper.y + PAGE.top * k })); // what was on the first book stays put: January is now wider than that whole book
  last = snap(); drawPaper(); render(); save();
}
function nearSpread() { const c = centre(); if (byYear()) return clamp(Math.round((c.x - paper.x) / (PAGE.w * paper.k) / 2 - 0.5), ...spreads()); let best = 0, d = Infinity; for (let n = 0; n < 6; n++) { const s = spreadAt(n), k = Math.hypot(s.x + s.w / 2 - c.x, s.y + s.h / 2 - c.y); if (k < d) { d = k; best = n; } } return best; }
const spreads = () => LAST().map((n) => Math.floor((n - first()) / 2)); // the lowest and highest pair of pages
function turnPage(by) { flyBox(spreadAt(clamp(nearSpread() + by, ...spreads()))); }
function goMonth(m) { flyBox(pageAt(m)); }
function paperMenu() {
  if (!$('menu').hidden && $('menu').dataset.of === 'paper') return closeMenu();
  openMenu($('bgBtn'), (m) => {
    const g = el('div', 'papers', m);
    for (const k of [null, ...Object.keys(PAPERS)]) {
      const b = el('button', '', g); b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', (byYear() ? 'years' : paper?.tint === 'junk' ? 'junk' : paper?.kind || null) === k);
      const i = el('i', k ? 'pv-' + k : 'pv-plain', b); if (k === 'journal') i.textContent = 'May'; if (k === 'years') i.textContent = new Date().getFullYear(); el('span', '', b).textContent = k ? PAPERS[k] : 'Plain';
      b.onclick = () => { closeMenu(); setPaper(k); };
    }
    if (TINTS[paper?.kind]) {
      const row = el('div', 'row', m), set = TINTS[paper.kind]; el('span', '', row).textContent = 'Color';
      for (const k in set) {
        const b = el('button', '', row); b.style.background = set[k][1]; if (k === 'junk') b.classList.add('sw-junk'); b.title = set[k][0]; b.setAttribute('aria-label', set[k][0]); b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', k === paper.tint);
        b.onclick = () => { paper.tint = lastTint[paper.kind] = k; applyTone(); save(); for (const o of row.querySelectorAll('button')) o.setAttribute('aria-checked', o === b); };
      }
    }
    if (paper?.kind === 'journal') {
      if (paper.tint !== 'junk') {
        el('p', '', m).textContent = 'Pages'; const t = el('div', 'sizes', m);
        for (const k in PATTERNS) { const b = el('button', '', t); b.textContent = PATTERNS[k]; b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', k === patOf()); b.onclick = () => { paper.pat = k; delete paper.bare; applyTone(); save(); for (const o of t.children) o.setAttribute('aria-checked', o === b); }; }
        const l = el('button', '', m); const say = () => { l.textContent = paper.flat ? 'Add folds and creases' : 'Smooth out the folds'; }; say(); dress(l); l.onclick = () => { paper.flat = !paper.flat; applyTone(); save(); say(); dress(l); };
      }
      el('p', '', m).textContent = 'Lettering'; faceButtons(m);
      el('p', '', m).textContent = 'Page size'; const z = el('div', 'sizes', m);
      for (const k in SIZES) { const b = el('button', '', z); b.textContent = SIZES[k]; b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', +k === paper.k); b.onclick = () => { closeMenu(); if (+k !== paper.k) sizeJournal(+k); }; }
      if (byYear()) {
        const y = el('label', 'year', m); el('span', '', y).textContent = 'Go to a year'; const f = el('input', '', y); f.inputMode = 'numeric'; f.maxLength = 4; f.placeholder = new Date().getFullYear();
        f.onkeydown = (e) => { if (e.key !== 'Enter') return; const v = +f.value; if (!/^\d{4}$/.test(f.value) || !isPage(v)) return toast('Type a year with four digits, such as 1982.'); closeMenu(); goMonth(v); };
        const used = [...usedPages()], now = new Date().getFullYear(), r = el('div', 'months yearset', m); for (const [n, c] of used.length ? used.slice(-24) : [now - 1, now, now + 1].map((v) => [v, 0])) { const b = el('button', '', r); b.textContent = n; b.title = c ? `${c} ${c === 1 ? 'item' : 'items'}` : 'Empty'; b.onclick = () => { closeMenu(); goMonth(n); }; }
        const s = el('button', '', m); s.textContent = 'Put cards on their release year'; s.setAttribute('role', 'menuitem'); dress(s); s.onclick = () => { closeMenu(); arrangeOnYears(); }; return;
      }
      el('p', '', m).textContent = 'Go to a month'; const r = el('div', 'months', m);
      MONTHS.forEach((n, i) => { const b = el('button', '', r); b.textContent = n.slice(0, 3); b.title = n; b.onclick = () => { closeMenu(); goMonth(i); }; });
    }
    if (!paper) {
      const row = el('div', 'row', m); el('span', '', row).textContent = 'Plain color';
      for (const k in SURROUND) {
        const b = el('button', '', row); b.style.background = SURROUND[k][1]; b.title = SURROUND[k][0]; b.setAttribute('aria-label', SURROUND[k][0]); b.setAttribute('role', 'menuitemradio'); b.setAttribute('aria-checked', k === surround);
        b.onclick = () => { setSurround(k); hb.settings.set({ surround: k }); for (const o of row.querySelectorAll('button')) o.setAttribute('aria-checked', o === b); };
      }
    }
  });
  $('menu').dataset.of = 'paper';
}

/* ---------- stickers ---------- */
const PACKS = { junk: 'Junk journal', film: 'Film', music: 'Music', books: 'Books', journal: 'Journal', faces: 'Faces', nature: 'Nature', food: 'Food', travel: 'Travel', fun: 'Fun', things: 'Things' };
let pack = 'film';
const plain = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function findStickers(q) {
  const words = plain(q).split(/\s+/).filter(Boolean); if (!words.length) return STICKERS.filter((s) => s[2] === pack);
  const rank = (s) => { // whole words first, then names that start that way, then anything related
    const n = ' ' + plain(s[1]).replace(/[^a-z0-9]+/g, ' ') + ' ', k = n + plain(s[3]).replace(/[^a-z0-9]+/g, ' ') + ' ', has = (t, end) => words.every((w) => t.includes(' ' + w + end));
    return has(n, ' ') ? 4 : has(k, ' ') ? 3 : has(n, '') ? 2 : has(k, '') ? 1 : 0;
  };
  return STICKERS.map((s) => [rank(s), s]).filter((r) => r[0]).sort((a, b) => b[0] - a[0]).map((r) => r[1]);
}
function fillTray() {
  const g = $('trayGrid'), q = $('trayFind').value, list = findStickers(q); g.replaceChildren(); g.scrollTop = 0;
  for (const b of $('packs').children) b.setAttribute('aria-pressed', !q.trim() && b.dataset.k === pack);
  for (const [f, name, , , w, h] of list) {
    const b = el('button', w / h > 2.4 ? 'wide' : '', g); b.title = name; b.setAttribute('aria-label', name); b.draggable = true;
    const i = el('img', '', b); i.loading = 'lazy'; i.src = `stickers/${f}.webp`; i.alt = ''; i.draggable = false;
    b.ondragstart = (e) => { e.dataTransfer.effectAllowed = 'copy'; e.dataTransfer.setData('application/x-hoverboard', JSON.stringify({ sticker: f })); e.dataTransfer.setDragImage(i, i.offsetWidth / 2, i.offsetHeight / 2); };
    b.onclick = () => { const c = centre(), r = () => (Math.random() - 0.5) * 160 / cam.z; addSticker(f, { x: c.x + r(), y: c.y + r() }); };
  }
  if (!list.length) el('p', '', g).textContent = 'No sticker matches that. Try a simpler word, such as moon or chat.';
}
function toggleTray(on = $('tray').hidden) {
  $('tray').hidden = !on; $('stickBtn').setAttribute('aria-pressed', on);
  if (!on) return;
  if (!$('panel').hidden) closePanel(); List.close(); Temps.close();
  if (!$('packs').children.length) for (const k in PACKS) { const b = el('button', '', $('packs')); b.dataset.k = k; b.textContent = PACKS[k]; b.onclick = () => { pack = k; $('trayFind').value = ''; fillTray(); }; }
  if (!$('trayGrid').children.length) fillTray();
}
async function addSticker(f, p) {
  const s = STICKERS.find((x) => x[0] === f); if (!s) return;
  const name = board, r = await hb.media.sticker(name, f); if (name !== board) return;
  const long = (f.startsWith('e-') ? 84 : /^(pin|paper-clip)/.test(f) ? 62 : 145) / clamp(cam.z, 0.3, 1.6), k = long / Math.max(s[4], s[5]);
  const it = { id: uid(), type: 'image', sticker: true, src: r.src, title: s[1], w: s[4] * k, h: s[5] * k, rot: Math.round((Math.random() - 0.5) * (s[4] / s[5] > 2.4 ? 7 : 16)) };
  it.x = p.x - it.w / 2; it.y = p.y - it.h / 2;
  items.push(it); sel = new Set([it.id]); commit();
}
/* A sticker rides on whatever is under its middle, so it moves, scales and gets sorted along with it. */
function cardUnder(st) {
  const b = box(st), cx = b.x + b.w / 2, cy = b.y + b.h / 2;
  for (let i = items.indexOf(st) - 1; i >= 0; i--) { const o = items[i]; if (o.sticker || o.busy || !nodes.get(o.id)) continue; const q = box(o); if (cx > q.x && cx < q.x + q.w && cy > q.y && cy < q.y + q.h) return o; }
  return null;
}
function holdRiders(list) {
  const on = new Set(list), out = [];
  for (const s of items) {
    if (!s.sticker || on.has(s)) continue;
    const h = cardUnder(s); if (!h || !on.has(h)) continue;
    const b = box(h); out.push({ s, h, fx: (s.x + s.w / 2 - b.x) / b.w, fy: (s.y + s.h / 2 - b.y) / b.h, k: s.w / b.w, a: s.h / s.w });
  }
  return out;
}
function seatRiders(held) { for (const { s, h, fx, fy, k, a, nx, ny, size, nw } of held) { const b = box(h); if (size) { s.size = size * b.w; if (nw) s.w = nw * b.w; s.x = b.x + nx * b.w; s.y = b.y + ny * b.h; if (nodes.get(s.id)) place(s); continue; } s.w = k * b.w; s.h = s.w * a; s.x = b.x + fx * b.w - s.w / 2; s.y = b.y + fy * b.h - s.h / 2; if (nodes.get(s.id)) place(s); } }
