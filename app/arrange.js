'use strict';
/* What each item is, and three ways of laying a board out by it. Loaded before board.js, used after it. */
const KINDS = { movie: 'Movies', book: 'Books', youtube: 'YouTube', music: 'Music', video: 'Clips', picture: 'Pictures', site: 'Websites' };
const ONE = { movie: 'Movie', book: 'Book', youtube: 'YouTube', music: 'Music', video: 'Clip', picture: 'Picture', site: 'Website' };
const RATED = new Set(['movie', 'book', 'youtube', 'music']);
function kindOf(it) {
  if (it.type === 'note') return 'note';
  if (it.sticker) return 'sticker';
  if (it.kind) return it.kind;
  if (it.film) return 'movie';
  if (it.book) return 'book';
  if (it.music) return 'music';
  if (/^y[tl]:/.test(it.clip || '')) return 'youtube';
  if (it.type === 'video' || it.clip) return 'video';
  if (it.type === 'image') return it.was ? kindOf(it.was) : 'picture';
  return 'site';
}
const canRate = (it) => it.type !== 'note' && !it.sticker && !it.live && (RATED.has(kindOf(it)) || !!it.film);
const dateOf = (it) => String(it.when || it.date || it.year || (it.was ? dateOf(it.was) : '') || '');
const yearOf = (it) => (dateOf(it).match(/^\d{4}/) || [''])[0];
const score = (it) => (it.stars || 0) + (it.fav ? 0.6 : 0);
const nameOf = (it) => String(it.title || it.was?.title || it.src || '').toLowerCase();

/* ---------- show only one type ---------- */
let filter = null;
const hiddenBy = (it) => !!filter && it.sticker ? !cardUnder(it) || hiddenBy(cardUnder(it)) : !!filter && kindOf(it) !== filter && !(it.type === 'note' && it.head === filter);
function paintFilter() {
  for (const it of items) nodes.get(it.id)?.root.classList.toggle('dim', hiddenBy(it));
  const b = $('arrangeBtn'); b.querySelector('span').textContent = filter ? `Arrange, showing ${KINDS[filter]}` : 'Arrange'; b.setAttribute('aria-pressed', !!filter);
}
function setFilter(k) { filter = k; if (k) select([...sel].filter((id) => !hiddenBy(get(id)))); paintFilter(); }

/* ---------- layout helpers ---------- */
const GAP = 18;
function fitHeight(it, h) { // same shape, new height; live pages keep the size they were given
  if (it.live) return;
  const b = box(it), w = (b.w / b.h) * h;
  it.w = w; if (it.type !== 'link') it.h = h;
  place(it);
}
function heading(text, x, y, head) {
  const n = { id: uid(), type: 'note', head, text, size: 26, tone: 'white', x, y };
  items.push(n); return n;
}
function takeScope() { // the selection when there is one, otherwise the whole board
  const part = sel.size > 1, pool = part ? picked() : [...items], held = holdAll(items.filter((i) => !i.sticker)), ride = new Set(held.map((h) => h.s));
  const old = new Set(pool.filter((i) => i.head).map((i) => i.id)); // headings from the last time
  items = items.filter((i) => !old.has(i.id));
  const list = pool.filter((i) => !old.has(i.id) && !i.busy && !ride.has(i)), b = bounds(pool.filter((i) => nodes.get(i.id))) || { x: 0, y: 0 };
  return { part, list, held, at: { x: b.x, y: b.y } };
}
function finish(scope, done, msg) {
  render();
  const mine = new Set(done.map((i) => i.id)), rest = scope.list.filter((i) => !mine.has(i.id));
  const a = bounds(done), r = bounds(rest); // notes and anything not sorted stay put unless they would be covered
  if (r && r.x < a.x + a.w && r.x + r.w > a.x && r.y < a.y + a.h && r.y + r.h > a.y) {
    const dx = a.x - r.x, dy = a.y + a.h + 90 - r.y; for (const i of rest) { i.x += dx; i.y += dy; }
  }
  seatRiders(scope.held.filter((h) => items.includes(h.h)));
  sel = new Set(scope.part ? done.map((i) => i.id) : []);
  commit(); before = null; frame(done, 50, 1.2); toast(msg + ' Ctrl+Z puts it back.');
}
const widthFor = (list) => { // a block about as wide as a screen
  const area = list.reduce((n, i) => { const b = box(i); return n + (b.w + GAP) * (b.h + GAP); }, 0);
  return Math.max(Math.sqrt(area * 1.9), ...list.map((i) => box(i).w));
};

/* ---------- by type ---------- */
function arrangeByType() {
  const s = takeScope(), list = s.list.filter((i) => !bundled(i) && (i.type !== 'note' && !i.sticker));
  if (!list.length) { items = JSON.parse(last); render(); return toast('There is nothing to sort yet.'); }
  list.forEach((i) => fitHeight(i, 300));
  const W = widthFor(list) * 1.15, done = []; let x0 = s.at.x, y0 = s.at.y, shelf = 0;
  for (const k in KINDS) {
    const set = list.filter((i) => kindOf(i) === k).sort((a, b) => score(b) - score(a) || nameOf(a).localeCompare(nameOf(b)));
    if (!set.length) continue;
    const spots = []; let x = 0, y = 0, high = 0, wide = 150; // one group, laid out from its own corner
    for (const i of set) {
      const b = box(i); if (x && x + b.w > W) { x = 0; y += high + GAP; high = 0; }
      spots.push([x, y]); x += b.w + GAP; high = Math.max(high, b.h); wide = Math.max(wide, x - GAP);
    }
    if (x0 > s.at.x && x0 + wide > s.at.x + W) { x0 = s.at.x; y0 += shelf + 60; shelf = 0; } // small groups share a row
    done.push(heading(KINDS[k], x0, y0, k));
    set.forEach((i, n) => { i.x = x0 + spots[n][0]; i.y = y0 + 62 + spots[n][1]; done.push(i); });
    x0 += wide + 70; shelf = Math.max(shelf, 62 + y + high);
  }
  finish(s, done, 'Sorted by type.');
}

/* ---------- by rating: the best is largest and in the middle ---------- */
const SIZE = (it) => { const v = it.stars || 0; return (v >= 1 ? 0.5 + 0.3 * v : v ? 0.65 : 0.55) + (it.fav ? 0.3 : 0); }; // 5 stars is 2.0, 1 star 0.8, not rated 0.55
function arrangeByRating() {
  const s = takeScope(), list = s.list.filter((i) => !bundled(i) && (canRate(i) || (i.type !== 'note' && !i.sticker && !i.live && score(i) > 0)));
  if (!list.some((i) => score(i) > 0)) { items = JSON.parse(last).map((i) => ({ ...i, t: get(i.id)?.t })); render(); return toast('Rate something first: hover a film, song, video or book and click the stars.'); }
  const c = centre(), start = s.part ? s.at : { x: c.x, y: c.y };
  list.sort((a, b) => score(b) - score(a) || nameOf(a).localeCompare(nameOf(b)));
  for (const i of list) { const b = box(i); fitHeight(i, Math.sqrt((230 * 345 * SIZE(i) ** 2) / (b.w / b.h))); } // equal area, whatever the shape
  const put = [];
  for (const i of list) {
    const { w, h } = box(i); let best = null;
    const test = (x, y) => {
      if (put.some((q) => x < q.x + q.w + GAP - 0.01 && x + w + GAP - 0.01 > q.x && y < q.y + q.h + GAP - 0.01 && y + h + GAP - 0.01 > q.y)) return;
      const d = Math.hypot((x + w / 2) * 0.72, y + h / 2); if (!best || d < best.d) best = { x, y, d };
    };
    if (!put.length) best = { x: -w / 2, y: -h / 2 };
    for (const q of put) {
      const ys = [q.y, q.y + q.h - h, q.y + (q.h - h) / 2, clamp(-h / 2, q.y - h, q.y + q.h)], xs = [q.x, q.x + q.w - w, q.x + (q.w - w) / 2, clamp(-w / 2, q.x - w, q.x + q.w)];
      for (const y of ys) { test(q.x + q.w + GAP, y); test(q.x - w - GAP, y); }
      for (const x of xs) { test(x, q.y + q.h + GAP); test(x, q.y - h - GAP); }
    }
    put.push({ ...best, w, h });
  }
  const left = Math.min(...put.map((q) => q.x)), top = Math.min(...put.map((q) => q.y));
  const ox = s.part ? start.x - left : start.x, oy = s.part ? start.y - top : start.y;
  list.forEach((i, k) => { i.x = put[k].x + ox; i.y = put[k].y + oy; });
  finish(s, list, 'Sorted by your rating.');
}

/* ---------- by release date ---------- */
async function lookUpDates(list) { // cards made before dates were kept ask their service once
  const need = list.filter((i) => i.type === 'link' && !i.live && !i.waiting && !i.film && !i.book && i.clip && !dateOf(i) && !i.undated).map((i) => i.id);
  if (!need.length || !navigator.onLine) return;
  const name = board; toast(`Looking up ${need.length} release ${need.length === 1 ? 'date' : 'dates'}.`);
  const work = async () => { for (let id; (id = need.shift()) && name === board; ) { const i = get(id); if (!i || i.busy) continue; await fillCard(i, null, { quiet: true }); const n = get(id); if (n && !dateOf(n)) n.undated = true; } };
  await Promise.all([work(), work(), work(), work()]);
}
let looking = false;
async function arrangeByDate(newest) {
  if (looking) return;
  const name = board, pool = (sel.size > 1 ? picked() : items).filter((i) => i.type !== 'note' && !i.sticker && !i.busy);
  looking = true; try { await lookUpDates(pool); } finally { looking = false; }
  if (name !== board) return;
  const s = takeScope(), list = s.list.filter((i) => !bundled(i) && (i.type !== 'note' && !i.sticker && (dateOf(i) || RATED.has(kindOf(i)))));
  if (!list.some(dateOf)) { items = JSON.parse(last).map((i) => ({ ...i, t: get(i.id)?.t })); render(); return toast('None of these has a release date. Select one and use Type to give it a year.'); }
  const dir = newest ? -1 : 1;
  list.sort((a, b) => { const p = dateOf(a), q = dateOf(b); if (!p || !q) return p ? -1 : q ? 1 : nameOf(a).localeCompare(nameOf(b)); return yearOf(a) !== yearOf(b) ? (yearOf(a) < yearOf(b) ? -dir : dir) : (p < q ? -dir : p > q ? dir : nameOf(a).localeCompare(nameOf(b))); });
  list.forEach((i) => fitHeight(i, 300));
  const W = Math.max(widthFor(list), 900), done = []; let x = s.at.x, y = s.at.y, high = 0, year = null;
  for (const i of list) {
    const b = box(i), now = yearOf(i) || 'No date', fresh = now !== year;
    if (fresh && year !== null) x += 34;
    if (x > s.at.x && x + b.w > s.at.x + W) { x = s.at.x; y += 62 + high + 40; high = 0; }
    if (fresh) { done.push(heading(now, x, y, 'date')); year = now; }
    i.x = x; i.y = y + 62; x += Math.max(b.w, fresh ? 110 : 0) + GAP; high = Math.max(high, b.h); done.push(i);
  }
  finish(s, done, newest ? 'Sorted by release date, newest first.' : 'Sorted by release date, oldest first.');
}

/* ---------- onto the pages of the journal by year ---------- */
async function arrangeOnYears() {
  if (looking || !byYear()) return;
  const name = board, pool = (sel.size > 1 ? picked() : items).filter((i) => i.type !== 'note' && !i.sticker && !i.busy);
  looking = true; try { await lookUpDates(pool); } finally { looking = false; } if (name !== board || !byYear()) return;
  const s = takeScope(), list = s.list.filter((i) => !bundled(i) && (i.type !== 'note' && !i.sticker && !i.live && (dateOf(i) || RATED.has(kindOf(i))))), dated = list.filter((i) => isPage(+yearOf(i))), un = list.filter((i) => !dated.includes(i));
  if (!dated.length) { items = JSON.parse(last).map((i) => ({ ...i, t: get(i.id)?.t })); render(); return toast('None of these has a release year. Select one and use Type to give it a year.'); }
  const k = paper.k, sets = new Map(); for (const i of dated) sets.set(+yearOf(i), [...(sets.get(+yearOf(i)) || []), i]);
  const W = (PAGE.w - PAGE.left * 2) * k, H = (PAGE.h - PAGE.top - 190) * k, gap = 26 * k;
  for (const [y, set] of sets) {
    set.sort((a, b) => dateOf(a).localeCompare(dateOf(b)) || nameOf(a).localeCompare(nameOf(b))); const shape = set.map((i) => { const b = box(i); return b.w / b.h; }), at = { x: pageAt(y).x + PAGE.left * k, y: paper.y + (PAGE.top + 24) * k };
    let h = H * 0.31, rows; for (;; h *= 0.94) { rows = [[]]; let x = 0; shape.forEach((a, i) => { const w = Math.min(a * h, W); if (x && x + w > W) { rows.push([]); x = 0; } rows.at(-1).push(i); x += w + gap; }); if (rows.length * (h + gap) - gap <= H) break; } // smaller until the year fits on its page
    rows.forEach((r, n) => { let x = at.x; for (const i of r) { const it = set[i]; fitHeight(it, Math.min(h, W / shape[i])); it.x = x; it.y = at.y + n * (h + gap); x += box(it).w + gap; } });
  }
  let x = pageAt(new Date().getFullYear()).x + PAGE.left * k, y = paper.y - 60 * k; for (const i of un) { const b = box(i); i.x = x; i.y = y - b.h; x += b.w + gap; } // no year known: above the pages, by this year
  render(); seatRiders(s.held.filter((h) => items.includes(h.h))); sel = new Set(); commit(); before = null; const ys = [...sets.keys()].sort((a, b) => a - b); flyBox(pageAt(ys.at(-1)));
  toast((ys.length === 1 ? `Your cards are on ${ys[0]}.` : `Your cards are on ${ys.length} pages, from ${ys[0]} to ${ys.at(-1)}. Page Up and Page Down turn the pages.`) + (un.length ? ` ${un.length} without a year ${un.length === 1 ? 'is' : 'are'} above the pages.` : ''));
}

/* ---------- menus ---------- */
function openMenu(btn, fill) {
  const m = $('menu'); closeMenu(); m.replaceChildren(); endEdit();
  const add = (label, fn, on) => { const b = el('button', '', m); b.textContent = label; b.setAttribute('role', 'menuitem'); if (on) b.classList.add('on'); b.onclick = () => { closeMenu(); fn(); }; return dress(b); };
  const say = (t) => { el('p', '', m).textContent = t; };
  fill(m, add, say);
  m.hidden = false; const r = btn.getBoundingClientRect();
  m.style.left = clamp(r.left, 8, innerWidth - m.offsetWidth - 8) + 'px';
  m.style.top = clamp(r.bottom + 6, 8, Math.max(8, innerHeight - m.offsetHeight - 8)) + 'px';
  m.querySelector('button')?.focus();
}
function arrangeMenu() {
  if (!$('menu').hidden && $('menu').dataset.of === 'arrange') return closeMenu();
  const part = sel.size > 1;
  openMenu($('arrangeBtn'), (m, add, say) => {
    say(part ? `Arrange the ${sel.size} selected items` : 'Arrange the whole board');
    add('By type', arrangeByType);
    add('By your rating, best in the middle', arrangeByRating);
    if (byYear()) add('On the page of their release year', arrangeOnYears);
    add('By release date, newest first', () => arrangeByDate(true));
    add('By release date, oldest first', () => arrangeByDate(false));
    const count = {}; for (const i of items) if (i.type !== 'note' && !i.sticker) count[kindOf(i)] = (count[kindOf(i)] || 0) + 1;
    if (Object.keys(count).length) {
      el('hr', '', m); say('Show');
      add('Everything', () => setFilter(null), !filter);
      for (const k in KINDS) if (count[k]) add(`${KINDS[k]} (${count[k]})`, () => setFilter(k), filter === k);
    }
  });
  $('menu').dataset.of = 'arrange';
}
function typeMenu(btn, list) {
  const kinds = new Set(list.map((i) => i.kind || '')), own = kinds.size === 1 ? [...kinds][0] : null;
  openMenu(btn, (m, add, say) => {
    const auto = list.length === 1 ? ` (${ONE[kindOf({ ...list[0], kind: undefined })]})` : '';
    const set = (k) => change(list.map((i) => get(i.id)).filter(Boolean), (i) => { if (k) i.kind = k; else delete i.kind; });
    add('Automatic' + auto, () => set(''), own === '');
    for (const k of ['movie', 'book', 'youtube', 'music', 'picture']) add(ONE[k], () => set(k), own === k);
    el('hr', '', m);
    const row = el('label', 'year', m); el('span', '', row).textContent = 'Release year';
    const f = el('input', '', row); f.inputMode = 'numeric'; f.maxLength = 4; f.placeholder = 'Year';
    const ys = new Set(list.map(yearOf)); f.value = ys.size === 1 ? [...ys][0] : '';
    const was = f.value; let saved = false;
    const keep = () => {
      const v = f.value.trim(); if (saved || v === was) return; saved = true;
      if (v && !/^[12]\d{3}$/.test(v)) return toast('Type the year as four digits, such as 1982.');
      change(list.map((i) => get(i.id)).filter(Boolean), (i) => { if (v) i.when = v; else delete i.when; });
    };
    f.onkeydown = (e) => { if (e.key === 'Enter') { keep(); closeMenu(); } }; f.onblur = keep;
  });
}
