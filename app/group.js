'use strict';
/* Groups: items that share it.g are picked, moved, resized and copied as one. */
const mates = (it) => (it?.g ? items.filter((o) => o.g === it.g) : it ? [it] : []);
const whole = (ids) => [...new Set(ids.flatMap((id) => mates(get(id)).map((i) => i.id)))];
const isMain = (i) => !i.sticker && i.type !== 'note';
const bundled = (i) => !!i.g && mates(i).filter(isMain).length !== 1; // several cards placed on purpose: sorting leaves them alone
const oneGroup = () => { const s = picked(); return s.length > 1 && s[0].g && s.every((i) => i.g === s[0].g) ? s[0].g : null; };
function groupSel() {
  const s = picked().filter((i) => !i.busy), all = new Set([...s, ...holdRiders(s).map((h) => h.s)]); if (all.size < 2) return toast('Select two or more items first: hold Shift and click them, or draw a box around them.');
  const g = uid(); for (const i of all) i.g = g; sel = new Set([...all].map((i) => i.id)); commit();
}
function ungroupSel() { const s = picked().filter((i) => i.g); if (!s.length) return; const gs = new Set(s.map((i) => i.g)); for (const i of items) if (gs.has(i.g)) delete i.g; commit(); }
function pruneGroups() { const n = {}; for (const i of items) if (i.g) n[i.g] = (n[i.g] || 0) + 1; for (const i of items) if (i.g && n[i.g] < 2) delete i.g; }
/* Stickers and notes grouped with a single card follow it when the board is sorted. */
function groupHolds(list) {
  const on = new Set(list), out = [];
  for (const h of list) { if (!h.g || !isMain(h) || bundled(h)) continue; const b = box(h); for (const s of mates(h)) if (s !== h) { const q = box(s); out.push(s.sticker ? { s, h, fx: (q.x + q.w / 2 - b.x) / b.w, fy: (q.y + q.h / 2 - b.y) / b.h, k: s.w / b.w, a: s.h / s.w } : { s, h, nx: (s.x - b.x) / b.w, ny: (s.y - b.y) / b.h, size: s.size / b.w, nw: s.w ? s.w / b.w : 0 }); } }
  return out.filter((q) => on.has(q.h));
}
function holdAll(list) { const g = groupHolds(list), have = new Set(g.map((q) => q.s)); return [...g, ...holdRiders(list).filter((q) => !have.has(q.s))]; }
/* the frame around a picked group, with one corner to resize it */
const gbox = document.createElement('div'); gbox.id = 'gbox'; gbox.innerHTML = '<div class="h se" id="gsize"></div>';
function placeBox() {
  const g = oneGroup(), b = g && picked().length === items.filter((i) => i.g === g).length ? bounds(picked()) : null;
  if (!b) return gbox.remove(); if (gbox.parentNode !== world) world.append(gbox);
  gbox.style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`;
}
const holdSize = () => ({ b: bounds(picked()), from: picked().map((i) => [i, { ...i }]), held: holdRiders(picked()) });
function scaleGroup(d, wx, wy) {
  const { b, from } = d, k = Math.max(0.05, (b.w + (wx + (wy * b.w) / b.h) / 2) / b.w, 30 / b.w);
  for (const [i, o] of from) { i.x = b.x + (o.x - b.x) * k; i.y = b.y + (o.y - b.y) * k; for (const q of ['w', 'h', 'size']) if (o[q]) i[q] = o[q] * k; place(i); }
  seatRiders(d.held); drawLines(); placeTools();
}
