'use strict';
/* Page templates: text, stickers already in place, and empty spots that take the picture or card you drop on them.
   Everything is laid out in page pixels (a page is 1240 by 1640) and becomes ordinary items you can move and change. */
const T = (text, x, y, size, o = {}) => ({ type: 'note', text, x, y, size, tone: 'none', ...o }), Big = (text, x, y, size, o = {}) => T(text, x, y, size, { big: true, ...o });
const Spot = (text, x, y, w, h, o = {}) => ({ type: 'note', slot: true, text, x, y, w, h, size: 30, tone: 'none', ...o }), St = (f, x, y, w, rot = 0, o = {}) => ({ f, x, y, w, rot, ...o }), Ink = (draw, x, y, w, h) => ({ draw, x, y, w, h });
const TEMPLATES = {
  about: ['About me', 'A photo, a few facts and your favorites', () => [
    Big('About me', 104, 318, 118), St('sparkles-gold', 660, 322, 84, 8), Spot('Your photo', 116, 510, 330, 392), St('tape-stripes', 196, 488, 176, -4),
    T('My name is', 500, 508, 40), T('I live in', 500, 578, 40), T('People know me for', 500, 648, 40), T('I could talk for hours about', 500, 718, 40), T('Right now I am', 500, 788, 40), T('Next I want to', 500, 858, 40),
    Big('Favorites', 116, 960, 76), St('heart-doodle', 420, 968, 62, 10), Spot('Film', 120, 1082, 212, 318), Spot('Book', 366, 1082, 212, 318), Spot('Song', 612, 1082, 214, 281), St('underline', 116, 1036, 236, -1),
    T('3 facts about me', 866, 1084, 42), T('1.\n\n2.\n\n3.', 866, 1150, 42), St('favorite', 1020, 940, 122, 9)]],
  month: ['This month', 'Three photos and four small questions', () => [
    Spot('Photo', 112, 352, 316, 384), Spot('Photo', 462, 386, 316, 384), Spot('Photo', 812, 352, 316, 384), St('tape-gold', 190, 330, 170, -5), St('tape-dots', 540, 364, 170, 4), St('tape-kraft', 890, 330, 170, -3),
    Big('Best day', 116, 830, 66), St('sparkles-gold', 380, 822, 66, 8), T('It was the day when', 116, 916, 40, { w: 470 }), Big('New to me', 660, 830, 66), St('label-inspo', 960, 838, 150, 5), T('I tried', 660, 916, 40, { w: 440 }),
    Big('Grateful for', 116, 1160, 66), St('heart-doodle', 480, 1164, 60, -8), T('1.\n2.\n3.', 116, 1246, 42), Big('Next month', 660, 1160, 66), St('arrow-curl', 980, 1150, 92, 10), T('I want to', 660, 1246, 40, { w: 440 })]],
  films: ['Films I watched', 'Six posters, with room for a line each', () => [
    Big('Films I watched', 104, 318, 92), St('clapper', 930, 300, 150, 9),
    ...[0, 1, 2, 3, 4, 5].flatMap((i) => { const x = 122 + (i % 3) * 346, y = 470 + (i / 3 | 0) * 500; return [Spot('Film', x, y, 266, 399), T('I thought', x, y + 408, 34, { w: 290 })]; }),
    St('ticket-cream', 730, 326, 176, -9)]],
  books: ['Reading list', 'What you read, read now and want next', () => [
    Big('Reading list', 104, 318, 104), St('book-stack', 840, 304, 190, 4), Spot('Reading now', 118, 480, 300, 450), T('Page', 456, 486, 40), T('I like it because', 456, 560, 40, { w: 620 }), T('Best line so far', 456, 760, 40, { w: 620 }), St('page-turner', 930, 840, 170, 8),
    Big('Finished', 118, 990, 62), Spot('Book', 120, 1086, 190, 285), Spot('Book', 336, 1086, 190, 285), Spot('Book', 552, 1086, 190, 285), Big('Next up', 800, 990, 62), T('-\n\n-\n\n-\n\n-', 804, 1086, 42), St('must-read', 980, 1290, 146, -8)]],
  music: ['My soundtrack', 'Songs of the month', () => [
    Big('My soundtrack', 104, 318, 98), St('vinyl', 900, 300, 190), Spot('Song', 118, 500, 250, 328), Spot('Song', 402, 500, 250, 328), Spot('Song', 118, 868, 250, 328), Spot('Song', 402, 868, 250, 328),
    Big('On repeat', 720, 540, 62), T('and why', 724, 626, 40, { w: 390 }), St('on-repeat', 960, 700, 150, 7), Big('Stuck in my head', 720, 890, 54), T('that one part', 724, 966, 40, { w: 390 }), St('cassette', 730, 1130, 220, -7), T('Heard it first', 122, 1244, 40, { w: 520 }), St('turn-it-up', 990, 1190, 140, 9)]],
  top: ['Top 5', 'Your five best, biggest first', () => [
    Big('My top 5', 104, 318, 112), St('crown', 640, 316, 130, 10), Spot('Number 1', 118, 500, 400, 600), Spot('Number 2', 570, 500, 256, 384), Spot('Number 3', 872, 500, 256, 384), Spot('Number 4', 570, 966, 190, 285), Spot('Number 5', 810, 966, 190, 285),
    Big('1', 122, 1116, 104), Big('2', 574, 886, 62), Big('3', 876, 886, 62), Big('4', 574, 1252, 58), Big('5', 814, 1252, 58), St('five-stars', 220, 1132, 270, -4), T('Number 1 wins because', 122, 1264, 42, { w: 420 }), St('best-year', 1000, 1230, 140, 8)]],
  calendar: ['Calendar', 'The days of this month, ready to write on', () => [
    Ink('calendar', 100, 340, 1040, 860), Big('Do not forget', 118, 1230, 58), T('-\n-\n-', 122, 1310, 42), St('pin-red', 420, 1216, 46, 8), Big('Looking forward to', 640, 1230, 52), T('-\n-', 644, 1310, 42), St('sparkles-gold', 1060, 1216, 70, 8)]],
  tracker: ['Habits and mood', 'Six habits and a mood line for each day', () => [
    Big('Habits', 104, 318, 92), St('label-todo', 420, 344, 176, 4), ...['Read', 'Write', 'Walk', 'Water', 'Sleep well', 'Make something'].map((t, i) => T(t, 108, 474 + i * 58, 34)), Ink('habits', 370, 424, 770, 400),
    Big('Mood', 104, 890, 92), St('label-mood', 380, 916, 176, -4), T('great\n\ngood\n\nso so\n\ntired\n\nlow', 108, 1028, 34), Ink('mood', 250, 1020, 890, 430)]],
  trip: ['A little trip', 'Photos, tickets and what to remember', () => [
    St('junk-map', 90, 330, 460, -3), Big('A little trip', 560, 344, 92), T('Where', 566, 490, 42), T('With', 566, 566, 42), T('When', 566, 642, 42), St('postmark', 960, 470, 170, 9), Spot('Photo', 130, 400, 330, 401), St('paper-clip', 236, 362, 44, 6),
    Spot('Photo', 640, 790, 440, 351), St('tape-gingham', 770, 768, 190, 3), St('junk-letter', 116, 880, 420, -5), Big('We ate', 120, 1230, 58), T('and it was', 124, 1306, 40, { w: 400 }), Big('Never forget', 640, 1200, 58), T('how', 644, 1276, 40, { w: 440 }), St('ticket-blue', 890, 1370, 220, -6)]],
  mind: ['Mind map', 'You in the middle, everything else around', () => [
    Big('Me', 566, 812, 130, { id: 'c' }), ...[['Hobbies', 150, 420], ['Places', 840, 420], ['People', 120, 860], ['Dreams', 930, 860], ['Values', 170, 1270], ['Little joys', 800, 1270]].map(([t, x, y]) => Big(t, x, y, 62, { from: 'c' })),
    ...[[150, 510], [840, 510], [120, 950], [930, 950], [170, 1360], [800, 1360]].map(([x, y]) => T('...', x + 6, y, 40)), St('circle-scribble', 474, 782, 320, 4), St('heart-doodle', 420, 420, 66, -8), St('sparkles-gold', 1070, 1264, 74, 8), St('spark', 380, 1270, 74, 6)]],
  questions: ['Questions', 'Fun ones to answer by hand', () => [
    Big('Questions', 104, 318, 104), St('bubble', 640, 300, 150, 7), ...['What made you laugh today?', 'Which film could you watch forever?', 'What smells like home?', 'What would you tell yourself at ten?', 'What are you proud of this year?'].flatMap((q, i) => [T(q, 118, 484 + i * 200, 46, { tone: ['yellow', 'white', 'blue', 'white', 'green'][i] }), T('...', 130, 570 + i * 200, 42, { w: 960 })]), St('label-idea', 900, 1330, 190, 6)]],
  junk: ['Junk collage', 'Torn paper, stamps and flowers around two photos', () => [
    St('junk-book', 86, 332, 520, -4), St('junk-kraft', 520, 372, 600, 3), St('junk-floral', 720, 700, 420, 5), St('junk-music', 80, 1010, 560, -3), St('junk-rose', 560, 1140, 480, 4), St('junk-lace', 560, 640, 560, 2), Spot('Photo', 150, 430, 400, 486), Spot('Photo', 650, 760, 380, 303), St('junk-pin', 250, 398, 200, -5), St('tape-kraft', 760, 736, 180, 4),
    Big('Things I kept', 600, 430, 78), T('and why', 610, 540, 42, { w: 420 }), St('junk-daisy', 990, 1010, 170, 12), St('junk-stamps', 120, 1230, 330, -6), St('junk-number', 510, 1080, 190, 7), St('junk-button-red', 1046, 612, 70), St('junk-button-wood', 108, 940, 60), T('Write on me', 690, 1270, 46), St('junk-butterfly', 850, 1390, 170, -10)]],
};
/* drawings that belong to a template: a calendar with the right days, and grids to color in */
function inkSvg(kind, w, h, page, pen) {
  const rule = `stroke="${pen}" stroke-width="2.2" stroke-linecap="round" fill="none"`, wob = (n) => Math.sin(n * 12.9898) * 1.6; let s = '';
  const text = (t, x, y, z, o = '') => `<text x="${x}" y="${y}" font-size="${z}" ${o}>${t}</text>`, line = (x1, y1, x2, y2, o = '') => `<path d="M${x1 + wob(x1 + y1)} ${y1 + wob(x2)}Q${(x1 + x2) / 2 + wob(y2 + 3)} ${(y1 + y2) / 2 + wob(x1 + 7)} ${x2 + wob(y1 + 1)} ${y2 + wob(x2 + y2)}" ${rule} ${o}/>`;
  const now = new Date(), year = page === null || !byYear() ? now.getFullYear() : page, month = page === null || byYear() ? now.getMonth() : page, days = new Date(year, month + 1, 0).getDate();
  if (kind === 'calendar') {
    const start = (new Date(year, month, 1).getDay() + 6) % 7, rows = Math.ceil((start + days) / 7), cw = w / 7, top = 62, ch = (h - top - 6) / rows;
    ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].forEach((d, i) => { s += text(d, i * cw + 12, 42, 36); });
    for (let r = 0; r <= rows; r++) s += line(4, top + r * ch, w - 4, top + r * ch); for (let c = 0; c <= 7; c++) s += line(Math.max(4, Math.min(w - 4, c * cw)), top, Math.max(4, Math.min(w - 4, c * cw)), top + rows * ch);
    for (let d = 1; d <= days; d++) { const i = start + d - 1; s += text(d, (i % 7) * cw + 14, top + Math.floor(i / 7) * ch + 38, 34, 'opacity=".85"'); }
  } else {
    const cols = days, x0 = 4, cw = (w - 8) / cols, top = 44, rows = kind === 'habits' ? 6 : 9, ch = (h - top - 6) / rows;
    for (let d = 1; d <= cols; d++) if (d % 2 || cols < 20) s += text(d, x0 + (d - 0.5) * cw, 32, 20, 'text-anchor="middle" opacity=".8"');
    if (kind === 'habits') for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) s += `<rect x="${(x0 + c * cw + 3 + wob(r * 7 + c) * 0.5).toFixed(1)}" y="${(top + r * ch + ch / 2 - cw / 2 + 2 + wob(c * 3 + r) * 0.5).toFixed(1)}" width="${(cw - 5).toFixed(1)}" height="${(cw - 5).toFixed(1)}" rx="3" stroke="${pen}" stroke-width="1.8" fill="none"/>`;
    else { for (let r = 0; r < rows; r += 2) s += line(x0, top + (r + 0.5) * ch, w - 4, top + (r + 0.5) * ch, 'stroke-dasharray="2 9" opacity=".6"'); for (let c = 0; c <= cols; c++) s += `<path d="M${x0 + c * cw} ${top}V${h - 8}" stroke="${pen}" stroke-width="1" opacity=".22"/>`; }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w * 2}" height="${h * 2}" viewBox="0 0 ${w} ${h}"><style>FONT text{font-family:Hand;fill:${pen}}</style>${s}</svg>`;
}
async function useTemplate(key) {
  const name = board, onPaper = paper?.kind === 'journal'; let k, ox, oy, n = null;
  if (onPaper) { const c = centre(); n = clamp(first() + Math.floor((c.x - paper.x) / (PAGE.w * paper.k)), ...LAST()); const p = pageAt(n); k = paper.k; ox = p.x; oy = p.y; }
  else { k = clamp((view.clientHeight - 90) / 1300 / cam.z, 0.3, 8); const s = freeSpot(PAGE.w * k, 1200 * k); ox = s.x; oy = s.y - 300 * k; }
  const old = onPaper ? items.filter((i) => pageOf(i) === n) : [], made = [], ids = new Map(), dark = onPaper ? paperTone() === 'dark' : !/mid|light/.test(surround) || !!paper, pen = dark ? '#ece6d4' : '#2f3a66';
  if (old.length) { const wall = Math.max(...old.map((i) => box(i).y + box(i).h)); if (wall > oy + 340 * k) return toast(`${pageName(n)} already has something on it. Go to an empty page first, or clear this one.`); }
  for (const t of TEMPLATES[key][2]()) {
    const at = { id: uid(), x: ox + t.x * k, y: oy + t.y * k, tp: 1 };
    if (t.f) { const s = STICKERS.find((q) => q[0] === t.f); if (!s) continue; const src = (await hb.media.sticker(name, t.f)).src, w = t.w * k; made.push({ ...at, type: 'image', sticker: true, src, title: s[1], w, h: (w * s[5]) / s[4], rot: t.rot }); }
    else if (t.draw) { const src = (await hb.media.ink(name, inkSvg(t.draw, t.w, t.h, n, pen), FACES[faceOf()][1].toLowerCase())).src; made.push({ ...at, type: 'image', sticker: true, ink: true, src, title: TEMPLATES[key][0], w: t.w * k, h: t.h * k, rot: 0 }); }
    else { const { id, from, x, y, ...rest } = t, it = { ...at, ...rest, size: t.size * k }; if (t.w) it.w = t.w * k; if (t.h) it.h = t.h * k; if (!t.slot && !t.big && t.tone === 'none') { it.x -= 0.85 * it.size; it.y -= 0.34 * it.size; } if (id) ids.set(id, it); if (from) (ids.get(from).to = ids.get(from).to || []).push({ id: it.id, tone: 'blue' }); made.push(it); }
    if (name !== board) return;
  }
  made.sort((a, b) => rankOf(a) - rankOf(b)); items.push(...made); sel = new Set(); commit(); if (onPaper) flyBox(pageAt(n)); else frame(made, 40, 2);
  toast(made.some((i) => i.slot) ? 'Drag a film, song or picture onto a dashed spot to fill it. Double-click any text to change it.' : 'Double-click any text to change it.');
}
const rankOf = (i) => (i.slot ? 1 : i.sticker && /^junk-(?!pin|button|daisy|butterfly|stamps|number)/.test(baseName(i.src).replace('sticker-', '')) ? 0 : i.type === 'note' ? 2 : 3); // paper underneath, then spots, then words, then small stickers
/* a spot takes what lands on it */
const spotAt = (p) => { for (let i = items.length - 1; i >= 0; i--) { const o = items[i]; if (!o.slot) continue; const b = box(o); if (p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h) return o; } return null; };
function seat(it, spot) {
  if (!it || !spot || !items.includes(spot) || it.sticker || it.type === 'note') return false; const s = box(spot), b = box(it), f = Math.min(s.w / b.w, s.h / b.h);
  it.w = b.w * f; if (it.type !== 'link' || it.live) it.h = b.h * f; it.x = s.x + (s.w - b.w * f) / 2; it.y = s.y + (s.h - b.h * f) / 2; it.tp = 1;
  items = items.filter((i) => i !== it); items.splice(items.indexOf(spot), 1, it); return true;
}
const afterDrop = (p, work) => { const spot = spotAt(p), had = new Set(items.map((i) => i.id)); return Promise.resolve(work).then(() => { if (!spot || !items.includes(spot)) return; const it = items.find((i) => !had.has(i.id)); if (seat(it, spot)) { sel = new Set([it.id]); amend(); } }); };
/* ---------- the panel ---------- */
const Temps = { on: false };
Temps.close = () => { if (!Temps.on) return; Temps.on = false; $('temps').hidden = true; $('tempBtn').setAttribute('aria-pressed', false); };
Temps.open = () => {
  if (Temps.on) return; if (Photo.on) Photo.close(); List.close(); if (!$('tray').hidden) toggleTray(false); if (!$('panel').hidden) closePanel(); Temps.on = true; $('temps').hidden = false; $('tempBtn').setAttribute('aria-pressed', true);
  const p = $('temps'); if (p.children.length) return; const h = el('header', '', p); el('h2', '', h).textContent = 'Page templates'; const x = el('button', '', h); x.title = 'Close'; x.setAttribute('aria-label', 'Close'); x.innerHTML = '<svg viewBox="0 0 12 12"><path d="M2 2l8 8M10 2l-8 8"/></svg>'; x.onclick = Temps.close;
  const g = el('div', 'grid', p); for (const k in TEMPLATES) { const b = el('button', '', g), i = el('img', '', b); i.src = `templates/${k}.webp`; i.alt = ''; i.draggable = false; el('b', '', b).textContent = TEMPLATES[k][0]; el('span', '', b).textContent = TEMPLATES[k][1]; b.onclick = () => useTemplate(k); }
  el('p', '', p).textContent = 'A template goes on the page in front of you.';
};
