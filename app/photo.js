'use strict';
/* Photo mode: the journal's pages, printed into a photo of a real open notebook.
   A photo is kept with its marks: the outline of the two pages, and what is in front of them (fingers). */
const Photo = (() => {
  const host = $('photo'), hyp = Math.hypot;
  const SHAPES = { photo: ['Original', 0], post: ['Post 4:5', 4 / 5], square: ['Square', 1], story: ['Story 9:16', 9 / 16] };
  const EDGES = { at: ['a', 's'], tb: ['s', 'b'], bc: ['b', 'c'], cu: ['c', 'u'], ud: ['u', 'd'], da: ['d', 'a'], su: ['s', 'u'] }; // a b c d: outer corners from top left; s u: top and bottom of the fold
  const me = { on: false };
  let list = [], cur = null, pages = null, look = null, ui = {}, job = 0, mode = 'view', editor = null;
  const usual = () => ({ left: 0, right: 1, layout: '', tint: '', title: true, hand: true, frame: 'polaroid', film: 40, tape: true, stars: true, shape: 'photo', bright: 0, warm: 0, cam: null });

  /* ---------- drawing the journal pages ---------- */
  const PW = 1240, GAP = 40, TAPES = ['tape-stripes', 'tape-gold', 'tape-kraft', 'tape-stars'];
  const hash = (s, n = 0) => { let h = 2166136261 ^ n; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const onPage = (n) => { const p = pageAt(n); return items.filter((i) => { const b = box(i), x = b.x + b.w / 2, y = b.y + b.h / 2; return !i.busy && (!i.slot || me.slots) && x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.h; }); };
  function copyOf(it) { // the item as it looks on the board, without its buttons
    const n = nodes.get(it.id).root.cloneNode(true);
    for (const q of n.querySelectorAll('.stars,.scrub,.play,.over,.has,.fault,button,iframe,webview,.h')) q.remove();
    n.classList.remove('sel', 'aim', 'off'); n.removeAttribute('data-id'); n.style.transform = 'none'; n.style.zIndex = '';
    const lost = !!n.querySelector('.mini'); // its file is gone: the small picture stands in
    if (it.type === 'image' && !lost) n.querySelector('img').src = fileUrl(it.src);
    if (it.type === 'video' && !lost) { const v = el('video'); v.muted = true; v.setAttribute('muted', ''); v.setAttribute('preload', 'auto'); v.setAttribute('src', fileUrl(it.src)); v.setAttribute('data-t', nodes.get(it.id).video?.currentTime || it.t || 0.001); n.querySelector('video').replaceWith(v); }
    if (it.live && !n.querySelector('.saved')) { const s = el('div', 'saved', n.firstChild), src = it.shot || it.image; if (src) el('img', '', s).src = fileUrl(src); }
    if (it.sticker) n.querySelector('.media').style.transform = nodes.get(it.id).inner.style.transform;
    return n;
  }
  const FRAMES = { none: 'None', border: 'White', polaroid: 'Polaroid', instax: 'Instax' };
  const isPic = (it) => (it.type === 'image' && !it.sticker && !it.was) || it.type === 'video'; // your own pictures, not film, book or music cards
  function frameOf(it, a) { // real print sizes in millimeters: [paper width, height, picture left, top, width, height]
    if (!isPic(it)) return null; if (look.frame === 'polaroid') return [88, 107, 4.5, 6.4, 79, 79];
    if (look.frame === 'instax') return a < 0.86 ? [54, 86, 4, 7, 46, 62] : a > 1.18 ? [108, 86, 4.5, 7, 99, 62] : [72, 86, 5, 7, 62, 62]; return null;
  }
  const shapeOfItem = (it, b) => { const f = frameOf(it, b.w / b.h); return f ? f[0] / f[1] : b.w / b.h; };
  const pen = document.createElement('canvas').getContext('2d');
  function wrapNote(text, size, max) { // how big a handwritten note gets
    pen.font = `400 ${size}px ${FACES[faceOf()][1]}, cursive`; let lines = 0, w = 0;
    for (const p of text.split('\n')) { let now = ''; lines++; for (const word of p.split(/\s+/)) { const t = now ? now + ' ' + word : word; if (now && pen.measureText(t).width > max) { lines++; now = word; } else now = t; w = Math.max(w, Math.min(max, pen.measureText(now).width)); } }
    return { w: Math.ceil(w) + 6, h: Math.ceil(lines * 63) };
  }
  function asOnBoard(all, area, n) { // the page as it is, scaled until it fills the writing area
    if (all.some((i) => i.tp)) { const p = pageAt(n), f = 1 / paper.k; return { used: 1, spots: new Map(all.map((i) => { const b = box(i); return [i.id, { x: (b.x - p.x) * f, y: (b.y - p.y) * f, w: b.w * f, h: b.h * f, f, r: 0, true: 1 }]; })) }; } // a template stays exactly as it was laid out
    const bs = all.map(box), x = Math.min(...bs.map((b) => b.x)), y = Math.min(...bs.map((b) => b.y)), w = Math.max(...bs.map((b) => b.x + b.w)) - x, h = Math.max(...bs.map((b) => b.y + b.h)) - y;
    const f = Math.min(area.w / w, area.h / h, (area.w * 0.62) / Math.max(...all.map((i, k) => (i.sticker ? 1 : bs[k].w))));
    const ox = area.x + (area.w - w * f) / 2, oy = area.y + Math.min((area.h - h * f) / 2, area.h * 0.12);
    const used = all.reduce((s, i, k) => s + (i.sticker ? 0 : bs[k].w * bs[k].h * f * f), 0) / (area.w * area.h);
    return { used, spots: new Map(all.map((i, k) => [i.id, { x: ox + (bs[k].x - x) * f, y: oy + (bs[k].y - y) * f, w: bs[k].w * f, h: bs[k].h * f, f, r: 0 }])) };
  }
  function near(all, main) { // a sticker just beside a card belongs to it as well
    return all.filter((s) => s.sticker && !main.includes(cardUnder(s))).flatMap((s) => {
      const b = box(s), x = b.x + b.w / 2, y = b.y + b.h / 2; let best = null, d = Math.max(b.w, b.h) * 0.8;
      for (const h of main) { const q = box(h), v = hyp(Math.max(q.x - x, 0, x - q.x - q.w), Math.max(q.y - y, 0, y - q.y - q.h)); if (v < d) { d = v; best = { s, h, fx: clamp((x - q.x) / q.w, 0.02, 0.98), fy: clamp((y - q.y) / q.h, 0.02, 0.98), k: b.w / q.w }; } }
      return best || [];
    });
  }
  function filled(all, area) { // rows of cards that fill the page, in reading order
    const sets = new Map(); for (const i of all) if (i.g) sets.set(i.g, [...(sets.get(i.g) || []), i]); // a group keeps its own arrangement and is placed as one
    for (const [g, l] of sets) if (l.length < 2) sets.delete(g); const loose = all.filter((i) => !sets.has(i.g));
    const main = loose.filter((i) => !i.sticker), held = [...holdRiders(main).filter((q) => loose.includes(q.s)), ...near(loose, main)], ride = new Set(held.map((q) => q.s));
    const size = FACES[faceOf()][2], gap = 44, cells = main.map((it) => { const b = box(it); if (it.type !== 'note') return { it, b, a: shapeOfItem(it, b) }; const m = look.hand ? wrapNote(it.text, size, clamp(150 + it.text.length * 3.2, 230, 460)) : { w: Math.min(b.w * (46 / it.size), 480), h: b.h * (46 / it.size) }; return { it, b, note: m }; });
    for (const l of sets.values()) { const b = bounds(l); cells.push({ it: l[0], b, a: b.w / b.h, l }); }
    const line = Math.max(1, cells.reduce((s, c) => s + c.b.h, 0) / Math.max(1, cells.length)) * 0.6;
    cells.sort((p, q) => { const d = p.b.y + p.b.h / 2 - q.b.y - q.b.h / 2; return Math.abs(d) > line ? d : p.b.x - q.b.x; });
    let best = null; const weight = (c) => (c.note ? c.note.w / 330 : c.a);
    for (let n = 1; n <= Math.min(7, cells.length); n++) {
      const sum = cells.reduce((s, c) => s + weight(c), 0), rows = [[]]; let got = 0;
      for (const c of cells) { if (rows.at(-1).length && got + weight(c) / 2 > (sum / n) * rows.length && rows.length < n) rows.push([]); rows.at(-1).push(c); got += weight(c); }
      const hs = rows.map((r) => { const a = r.reduce((s, c) => s + (c.note ? 0 : c.a), 0), nw = r.reduce((s, c) => s + (c.note ? c.note.w : 0), 0), nh = Math.max(0, ...r.map((c) => (c.note ? c.note.h : 0))); return a ? { h: Math.min(area.h * 0.62, r.length < 2 && cells.length > 1 ? (area.w * 0.82) / a : 1e9, Math.max(90, (area.w - gap * (r.length - 1) - nw) / a)), nh } : { h: nh, nh }; });
      const tall = hs.reduce((s, q) => s + Math.max(q.h, q.nh), 0) + gap * (rows.length - 1), k = Math.min(1, (area.h - gap * (rows.length - 1)) / (tall - gap * (rows.length - 1)));
      const used = rows.reduce((s, r, i) => s + r.reduce((t, c) => t + (c.note ? c.note.w * c.note.h * 0.8 : c.a * hs[i].h * hs[i].h) * k * k, 0), 0);
      if (!best || used > best.used * 1.02) best = { rows, hs, k, used, tall };
    }
    const spots = new Map(); if (best) {
      const { rows, hs, k } = best, room = area.h - rows.reduce((s, r, i) => s + Math.max(hs[i].h, hs[i].nh) * k, 0), space = rows.length > 1 ? Math.min(gap * 2.2, room / (rows.length - 1)) : 0;
      let y = area.y + Math.max(0, room - space * (rows.length - 1)) * 0.3;
      rows.forEach((r, i) => {
        const h = hs[i].h * k, row = Math.max(h, hs[i].nh * k), ws = r.map((c) => (c.note ? c.note.w * k : c.a * h)), left = area.w - ws.reduce((s, w) => s + w, 0), g = r.length > 1 ? Math.min(left / (r.length - 1), gap * 2) : 0;
        let x = area.x + (left - g * (r.length - 1)) / 2;
        r.forEach((c, j) => {
          const ch = c.note ? c.note.h * k : h, b = c.b, t = (hash(c.it.id) - 0.5) * (c.note ? 2 : 4.4);
          if (c.l) { const f = ws[j] / b.w, y0 = y + (row - ch) / 2; for (const i of c.l) { const q = box(i); spots.set(i.id, { x: x + (q.x - b.x) * f, y: y0 + (q.y - b.y) * f, w: q.w * f, h: q.h * f, f, r: 0 }); } }
          else spots.set(c.it.id, { x, y: y + (row - ch) / 2 + (hash(c.it.id, 3) - 0.5) * Math.min(18, row - ch + 8), w: ws[j], h: ch, f: ws[j] / b.w, r: t, size: c.note ? size * k : 0, max: c.note ? c.note.w * k : 0 });
          x += ws[j] + g;
        }); y += row + space;
      });
    }
    for (const { s, h, fx: gx, fy: gy, k } of held) { const q = spots.get(h.id); if (!q) continue; const fx = clamp(gx, 0.05, 0.95), fy = clamp(gy, 0.06, 0.84), w = clamp(k * q.w, 60, 260), b = box(s), hh = (w * b.h) / b.w; spots.set(s.id, { x: q.x + fx * q.w - w / 2, y: q.y + fy * q.h - hh / 2, w, h: hh, f: w / b.w, r: 0 }); }
    const free = loose.filter((i) => i.sticker && !ride.has(i)), pb = bounds(all);
    for (const s of free) { const b = box(s), w = clamp((b.w / b.h > 2 ? 230 : 130), 60, 260), hh = (w * b.h) / b.w; spots.set(s.id, { x: clamp(area.x + ((b.x + b.w / 2 - pb.x) / pb.w) * area.w - w / 2, 40, PW - 40 - w), y: clamp(area.y + ((b.y + b.h / 2 - pb.y) / pb.h) * area.h - hh / 2, 60, area.y + area.h - hh + 30), w, h: hh, f: w / b.w, r: 0 }); }
    return { spots };
  }
  const areaOf = (H) => { const m = (look.tint || paper.tint) === 'junk' ? 44 : 0; return { x: 104 + m, y: look.title ? 330 : 120 + m, w: PW - 208 - m * 2, h: H - (look.title ? 480 : 260) - m }; };
  const over = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)) / (a.w * a.h);
  const covers = (it, all, spots) => all.some((o) => o !== it && !o.sticker && o.type !== 'note' && over(spots.get(it.id), spots.get(o.id)) > 0.08); // handwriting on top of a picture cannot be read
  function better(H) { // pages that would come out small, sparse or tangled are laid out again, unless you choose
    return [look.left, look.right].some((m) => { const all = m < 0 ? [] : onPage(m); if (!all.length) return false; const { used, spots } = asOnBoard(all, areaOf(H), m); if (all.some((i) => i.tp)) return false; return used < 0.34 || (look.hand && all.some((i) => i.type === 'note' && covers(i, all, spots))); });
  }
  function pageHtml(month, H, right, fill) {
    const tint = look.tint || paper.tint, x0 = right ? PW + GAP : 0;
    let h = `<div class="pg${tint === 'junk' ? ' j' + ((((month < 0 ? right + 2 : month) % 6) + 6) % 6) : ''}" data-bg="journal" data-face="${faceOf()}" data-tint="${tint}" style="left:${x0}px;width:${PW}px;height:${H}px">`;
    if (tint !== 'junk' && patOf() !== 'off') h += `<div class="rules ${patOf()}"></div>`; if (tint !== 'junk' && !paper.flat) h += `<div class="cr c${(((month < 0 ? right + 1 : month) % 3) + 3) % 3}"></div>`;
    if (month >= 0) {
      if (look.title) h += `<h2>${pageName(month)}</h2>` + (byYear() ? '' : `<span class="folio" style="${right ? 'right' : 'left'}:104px">${month + 1}</span>`);
      const all = onPage(month), area = areaOf(H);
      if (all.length) {
        const { spots } = fill && !all.some((i) => i.tp) ? filled(all, area) : asOnBoard(all, area, month), mid = (q) => ({ x: q.x, y: q.y, w: q.w, h: q.h });
        let ink = '';
        for (const i of all) for (const t of i.to || []) { const p = spots.get(i.id), q = spots.get(t.id); if (p && q) ink += `<path data-tone="${t.tone}" d="${curve(mid(p), mid(q))}"${t.arrow ? ' marker-end="url(#ptip)"' : ''}/>`; }
        if (ink) h += `<svg class="ink" width="${PW}" height="${H}"><defs><marker id="ptip" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path class="tip" d="M0 .6L10 5L0 9.4"/></marker></defs>${ink}</svg>`;
        for (const it of all) h += itemHtml(it, spots.get(it.id), it.type === 'note' && !it.tp && covers(it, all, spots));
      }
    }
    return h + '</div>';
  }
  function itemHtml(it, q, label) {
    const b = box(it), n = copyOf(it), pr = !it.sticker && it.type !== 'note' && !(isPic(it) && look.frame === 'none'), turn = q.r || (pr ? (hash(it.id) - 0.5) * 2.2 : 0);
    const cx = q.x + q.w / 2, cy = q.y + q.h / 2;
    if (it.slot) return `<div class="sl" style="left:${q.x}px;top:${q.y}px;width:${q.w}px;height:${q.h}px">${esc(it.text)}</div>`;
    if (it.type === 'note' && it.tone !== 'none' && it.tp) label = true;
    if (it.type === 'note' && (look.hand || it.big) && !label) {
      const size = q.size || (it.big ? it.size * q.f * ({ graphic: 0.74, marker: 0.92 }[faceOf()] || 1) : it.size * q.f * 1.28 * (FACES[faceOf()][2] / 58)), max = q.max || (it.w ? it.w * q.f - (q.true ? 1.7 * it.size * q.f : 0) : 0);
      if (q.true) return `<div class="hw bd${it.big ? ' big' : ''}" data-tone="${it.tone}" style="left:${q.x + (it.big ? 0 : 0.85 * it.size * q.f)}px;top:${q.y + (it.big ? 0 : 0.34 * it.size * q.f)}px;font-size:${size}px;${max ? `width:${Math.ceil(max) + 2}px;white-space:pre-wrap;` : ''}">${esc(it.text)}</div>`;
      return `<div class="hw${it.big ? ' big' : ''}" data-tone="${it.tone}" style="left:${cx}px;top:${cy}px;font-size:${size}px;${max ? `width:${Math.ceil(max) + 4}px;white-space:pre-wrap;` : ''}transform:translate(-50%,-50%) rotate(${turn - 0.6}deg)">${esc(it.text)}</div>`;
    }
    const pictures = isPic(it), kind = it.ink ? ' inked' : it.sticker ? ' stick' : pr ? (pictures ? ' print' : ' cut') : '', fr = pr && frameOf(it, b.w / b.h);
    if (fr) { // the same area as the picture had, in the shape of the print
      const [W, H, x, y, w, h] = fr, oh = Math.sqrt((q.w * q.h) / (W / H)), ow = (oh * W) / H; q = { ...q, w: ow, h: oh };
      var s = `<div class="fw ${look.frame}" style="left:${cx - ow / 2}px;top:${cy - oh / 2}px;width:${ow}px;height:${oh}px;--u:${ow / W}px;transform:rotate(${turn}deg)"><i></i><i></i><div class="fr"><div class="im" style="left:${(x / W) * 100}%;top:${(y / H) * 100}%;width:${(w / W) * 100}%;height:${(h / H) * 100}%">${n.querySelector('.media').outerHTML}</div></div></div>`;
    } else s = `<div class="pi${kind}" style="left:${cx - b.w / 2}px;top:${cy - b.h / 2}px;width:${b.w}px;height:${b.h}px;--f:${1 / q.f}px;transform:rotate(${turn}deg) scale(${q.f})">${n.outerHTML}</div>`;
    const out = pr && pictures && !fr ? 15 : 0;
    if (look.tape && pr && q.w > 120) {
      const k = hash(it.id, 7), w = clamp(q.w * 0.44, 110, 260), side = q.w > 420 && k > 0.5, t = TAPES[(hash(it.id, 5) * TAPES.length) | 0];
      s += `<img class="tp" src="stickers/${t}.webp" style="left:${cx}px;top:${cy}px;width:${w}px;transform:translate(-50%,-50%) rotate(${turn}deg) translate(${side ? -q.w / 2 + 14 : (k - 0.25) * q.w * 0.16}px,${-q.h / 2 - out}px) rotate(${side ? -38 : (hash(it.id, 9) - 0.5) * 12}deg)">`;
    }
    if (look.stars && it.stars && canRate(it)) { const u = clamp(q.w * 0.12, 26, 44); s += `<span class="st" style="left:${cx}px;top:${cy}px;font-size:${u}px;width:${Math.ceil(it.stars) * u}px;--on:${it.stars * u}px;transform:translate(-50%,-50%) rotate(${turn}deg) translate(0,${q.h / 2 + out + u * 0.12}px)"><i></i></span>`; }
    return s;
  }
  async function drawPages() { // both pages in one picture, side by side
    const id = ++job, H = Math.round(PW / cur.aspect), w = PW * 2 + GAP;
    await document.fonts.load(`400 58px ${FACES[faceOf()][1]}`);
    const fill = look.layout ? look.layout === 'fill' : better(H), html = pageHtml(look.left, H, false, fill) + pageHtml(look.right, H, true, fill); me.auto = fill ? 'fill' : 'board'; showLayout();
    busy(true);
    try {
      const r = await hb.photo.pages(html, w, H, 1.1);
      if (id !== job || !me.on) return;
      const c = document.createElement('canvas'), px = new Uint8ClampedArray(r.bytes.buffer, r.bytes.byteOffset, r.bytes.byteLength).slice(); c.width = r.w; c.height = r.h;
      for (let i = 0; i < px.length; i += 4) { const t = px[i]; px[i] = px[i + 2]; px[i + 2] = t; px[i + 3] = 255; }
      c.getContext('2d').putImageData(new ImageData(px, r.w, r.h), 0, 0); pages = c; shades.clear(); paint();
    } catch { if (id === job && me.on) say('The pages could not be drawn. Try again.'); } finally { if (id === job) busy(false); }
  }

  /* ---------- shape of the paper ---------- */
  function spline(p) { // smooth line through points, read by distance along it
    const n = p.length, d = [0]; for (let i = 1; i < n; i++) d.push(d[i - 1] + Math.sqrt(Math.max(1e-6, hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])))); // square root spacing keeps it from swinging out between close dots
    const end = (a, b) => [a[0] * 2 - b[0], a[1] * 2 - b[1]], P = [end(p[0], p[1]), ...p, end(p[n - 1], p[n - 2])], D = [2 * d[0] - d[1], ...d, 2 * d[n - 1] - d[n - 2]], mix = (a, b, ta, tb, t) => { const k = (t - ta) / (tb - ta); return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k]; };
    const at = (t) => { let i = 1; while (i < n - 1 && t > D[i + 1]) i++; const [a, b, c, e] = [D[i - 1], D[i], D[i + 1], D[i + 2]], x = mix(P[i - 1], P[i], a, b, t), y = mix(P[i], P[i + 1], b, c, t), z = mix(P[i + 1], P[i + 2], c, e, t); return mix(mix(x, y, a, c, t), mix(y, z, b, e, t), b, c, t); };
    const N = 96, pts = [], len = [0]; for (let i = 0; i <= N; i++) { pts.push(at((d[n - 1] * i) / N)); if (i) len.push(len[i - 1] + hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); }
    const f = (t) => { const s = clamp(t, 0, 1) * len[N]; let i = 1; while (i < N && len[i] < s) i++; const k = (s - len[i - 1]) / (len[i] - len[i - 1] || 1); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; };
    f.len = len[N]; return f;
  }
  const back = (f) => { const g = (t) => f(1 - t); g.len = f.len; return g; };
  function edges(setup, W, H) { const o = {}; for (const e in EDGES) { const [p, q] = EDGES[e]; o[e] = spline([setup.pts[p], ...(setup.mid[e] || []), setup.pts[q]].map(([x, y]) => [x * W, y * H])); } return o; }
  function flat(q) { // where a point of a flat sheet lands when seen at an angle (q: four corners, clockwise)
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3, a = x1 - x2, b = x3 - x2, c = y1 - y2, d = y3 - y2, D = a * d - b * c || 1e-9;
    const g = (sx * d - b * sy) / D, h = (a * sy - sx * c) / D;
    return (u, v) => { const w = g * u + h * v + 1; return [((x1 - x0 + g * x1) * u + (x3 - x0 + h * x3) * v + x0) / w, ((y1 - y0 + g * y1) * u + (y3 - y0 + h * y3) * v + y0) / w]; };
  }
  function sheet(T, B, L, R) { // top, bottom, left and right edge -> point on the bent page
    const c = [T(0), T(1), B(1), B(0)], F = flat(c), along = (f, p) => { const a = f(0), b = f(1), l = hyp(b[0] - a[0], b[1] - a[1]) || 1; return hyp(p[0] - a[0], p[1] - a[1]) / l; };
    const off = (f, u, v) => { const p = F(u, v), q = f(along(f, p)); return [q[0] - p[0], q[1] - p[1]]; };
    return (u, v) => { const U = clamp(u, 0, 1), V = clamp(v, 0, 1), p = F(u, v), t = off(T, U, 0), b = off(B, U, 1), l = off(L, 0, V), r = off(R, 1, V); return [0, 1].map((k) => p[k] + (1 - V) * t[k] + V * b[k] + (1 - U) * l[k] + U * r[k]); };
  }
  function outline(E, round) { // both pages as one path, with rounded outer corners
    const g = new Path2D(), r = round * Math.min(E.at.len, E.da.len), parts = [['at', 1, 0], ['tb', 0, 1], ['bc', 1, 1], ['cu', 1, 0], ['ud', 0, 1], ['da', 1, 1]]; let first = true;
    const corner = { tb: 1, bc: 1, ud: 1, da: 1 };
    for (const [e, s, z] of parts) { const f = E[e], a = s ? Math.min(0.45, r / f.len) : 0, b = z ? Math.min(0.45, r / f.len) : 0; for (let i = 0; i <= 64; i++) { const p = f(a + ((1 - a - b) * i) / 64); if (first) g.moveTo(...p); else g.lineTo(...p); first = false; } if (corner[e] && r) { const n = { tb: 'bc', bc: 'cu', ud: 'da', da: 'at' }[e], c = f(1), q = E[n](Math.min(0.45, r / E[n].len)); g.quadraticCurveTo(c[0], c[1], q[0], q[1]); } }
    g.closePath(); return g;
  }
  const board2 = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return [c, c.getContext('2d', { willReadFrequently: true })]; };

  /* ---------- one photo at one size: which point of the page every pixel shows ---------- */
  function lay(W, H) {
    const { setup } = cur, E = edges(setup, W, H), xs = [], ys = []; for (const e in E) for (let i = 0; i <= 32; i++) { const p = E[e](i / 32); xs.push(p[0]); ys.push(p[1]); }
    const X = Math.max(0, Math.floor(Math.min(...xs)) - 3), Y = Math.max(0, Math.floor(Math.min(...ys)) - 3), w = Math.min(W, Math.ceil(Math.max(...xs)) + 3) - X, h = Math.min(H, Math.ceil(Math.max(...ys)) + 3) - Y;
    const u = new Float32Array(w * h).fill(-9), v = new Float32Array(w * h); // u: 0 to 1 on the left page, 1 to 2 on the right
    const L = sheet(E.at, back(E.ud), back(E.da), E.su), R = sheet(E.tb, back(E.cu), E.su, E.bc), nu = 44, nv = 52, o = 0.05;
    for (const [S, add] of [[L, 0], [R, 1]]) {
      const G = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const a = -o + ((1 + 2 * o) * i) / nu, b = -o + ((1 + 2 * o) * j) / nv, p = S(a, b); G.push([p[0] - X, p[1] - Y, a, b]); }
      const tri = (p, q, r) => {
        const D = (q[0] - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (q[1] - p[1]); if (Math.abs(D) < 1e-6) return;
        const x0 = Math.max(0, Math.floor(Math.min(p[0], q[0], r[0]))), x1 = Math.min(w - 1, Math.ceil(Math.max(p[0], q[0], r[0]))), y0 = Math.max(0, Math.floor(Math.min(p[1], q[1], r[1]))), y1 = Math.min(h - 1, Math.ceil(Math.max(p[1], q[1], r[1])));
        for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const b = ((x + 0.5 - p[0]) * (r[1] - p[1]) - (r[0] - p[0]) * (y + 0.5 - p[1])) / D, c = ((q[0] - p[0]) * (y + 0.5 - p[1]) - (x + 0.5 - p[0]) * (q[1] - p[1])) / D; if (b < -1e-4 || c < -1e-4 || b + c > 1.0001) continue; const a = p[2] + b * (q[2] - p[2]) + c * (r[2] - p[2]); if (add ? a < 0 : a > 1) continue; const k = y * w + x; u[k] = a + add; v[k] = p[3] + b * (q[3] - p[3]) + c * (r[3] - p[3]); }
      };
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; tri(G[k], G[k + 1], G[k + nu + 2]); tri(G[k], G[k + nu + 2], G[k + nu + 1]); }
    }
    const [mc, mg] = board2(w, h); mg.translate(-X, -Y); mg.fillStyle = '#000'; mg.fill(outline(E, setup.round || 0)); const m = mg.getImageData(0, 0, w, h).data, a = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) a[i] = u[i] < -8 ? 0 : m[i * 4 + 3];
    return { W, H, X, Y, w, h, u, v, a, E, wide: Math.max(E.at.len, E.tb.len, E.ud.len, E.cu.len) };
  }
  function frontAt(l) { const [, g] = board2(l.w, l.h); if (cur.front) { g.imageSmoothingQuality = 'high'; g.drawImage(cur.front, -l.X, -l.Y, l.W, l.H); } const d = g.getImageData(0, 0, l.w, l.h).data, o = new Uint8Array(l.w * l.h); for (let i = 0; i < o.length; i++) o[i] = d[i * 4 + 3]; return o; }

  /* ---------- how the light falls on the paper ---------- */
  function blur(src, w, h, r) { // three quick passes, close to a soft lens
    let a = src, b = new Float32Array(w * h); r = Math.max(1, Math.round(r));
    for (let n = 0; n < 3; n++) {
      for (let y = 0; y < h; y++) { let s = 0; const o = y * w; for (let x = -r; x <= r; x++) s += a[o + clamp(x, 0, w - 1)]; for (let x = 0; x < w; x++) { b[o + x] = s / (2 * r + 1); s += a[o + Math.min(w - 1, x + r + 1)] - a[o + Math.max(0, x - r)]; } }
      const c = new Float32Array(w * h);
      for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += b[clamp(y, 0, h - 1) * w + x]; for (let y = 0; y < h; y++) { c[y * w + x] = s / (2 * r + 1); s += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x]; } }
      a = c;
    }
    return a;
  }
  function light() { // measured once per photo, on a small copy
    const k = Math.min(1, 520 / Math.max(cur.w, cur.h)), W = Math.round(cur.w * k), H = Math.round(cur.h * k), l = lay(W, H), [, g] = board2(W, H); g.imageSmoothingQuality = 'high'; g.drawImage(cur.photo, 0, 0, W, H);
    const d = g.getImageData(l.X, l.Y, l.w, l.h).data, f = frontAt(l), n = l.w * l.h, lum = new Float32Array(n), ok = new Uint8Array(n), all = [];
    for (let i = 0; i < n; i++) { lum[i] = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114) / 255; ok[i] = l.a[i] > 250 && f[i] < 6 ? 1 : 0; if (ok[i]) all.push(lum[i]); }
    all.sort((a, b) => a - b); const top = all[(all.length * 0.9) | 0] || 0.8, mean = [0, 0, 0]; let c = 0;
    for (let i = 0; i < n; i++) if (ok[i] && lum[i] > top * 0.93) { for (let q = 0; q < 3; q++) mean[q] += d[i * 4 + q] / 255; c++; }
    const white = mean.map((m) => (c ? m / c : 0.8));
    // small sharp marks mean there is already something on the pages
    const val = new Float32Array(n), wt = new Float32Array(n); for (let i = 0; i < n; i++) { wt[i] = ok[i]; val[i] = ok[i] ? lum[i] : 0; }
    const bv = blur(val, l.w, l.h, 3), bw = blur(wt, l.w, l.h, 3); let rough = 0, seen = 0; for (let i = 0; i < n; i++) if (ok[i] && bw[i] > 0.97) { const u = l.u[i] % 1; if (u < 0.05 || u > 0.95) continue; seen++; if (Math.abs(lum[i] - bv[i] / bw[i]) > 0.05 * top) rough++; }
    // the brightest paper close by, for pages that are written on
    const r = Math.max(3, Math.round(l.wide * 0.026)), mx = (src, dx, dy) => { const o = new Float32Array(n); for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) { let m = 0; for (let t = -r; t <= r; t++) { const X = x + t * dx, Y = y + t * dy; if (X >= 0 && Y >= 0 && X < l.w && Y < l.h) { const q = src[Y * l.w + X]; if (q > m) m = q; } } o[y * l.w + x] = m; } return o; };
    const pk = mx(mx(val, 1, 0), 0, 1), num = new Float32Array(n), den = new Float32Array(n); for (let i = 0; i < n; i++) { const g = pk[i] > top * 0.62 && l.a[i] > 128 ? 1 : 0; den[i] = g; num[i] = g * pk[i]; }
    const br = l.wide * 0.05, bn = blur(num, l.w, l.h, br), bd = blur(den, l.w, l.h, br), map = new Float32Array(n); for (let i = 0; i < n; i++) map[i] = bd[i] > 0.02 ? bn[i] / bd[i] : top;
    return { white, top, busy: rough / Math.max(1, seen), map, l };
  }
  const shades = new Map(), lays = new Map();
  function scene(W, H) { // everything that only changes with the photo or its marks
    const key = W + 'x' + H; let s = lays.get(key); if (s) return s;
    const l = lay(W, H), [c, g] = board2(W, H); g.imageSmoothingQuality = 'high'; g.drawImage(cur.photo, 0, 0, W, H);
    const f = frontAt(l), q = cur.light || (cur.light = light()), empty = cur.setup.empty, n = l.w * l.h, lum = q.white[0] * 0.299 + q.white[1] * 0.587 + q.white[2] * 0.114;
    const lift = clamp((0.86 / lum) ** 0.5, 1, 1.4); let shade = null, tint;
    if (empty) tint = q.white.map((w) => (lift / 0.965 / 255) * (lum / w) ** 0.55); // the photo's own paper is the light: shadows, folds and grain all stay
    else {
      tint = q.white.map((w) => ((lift * 0.96) / 0.965) * (w / lum) ** 0.6); shade = new Float32Array(n); const k = q.l.W / W;
      const fg = new Float32Array(n); for (let i = 0; i < n; i++) fg[i] = f[i] / 255; const near = blur(fg, l.w, l.h, l.wide * 0.012), far = blur(fg, l.w, l.h, l.wide * 0.034), dx = Math.round(l.wide * 0.012);
      for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) {
        const i = y * l.w + x; if (!l.a[i]) continue;
        const X = clamp((x + l.X + 0.5) * k - q.l.X - 0.5, 0, q.l.w - 1.001), Y = clamp((y + l.Y + 0.5) * k - q.l.Y - 0.5, 0, q.l.h - 1.001), x0 = X | 0, y0 = Y | 0, a = X - x0, b = Y - y0, m = q.map, j = y0 * q.l.w + x0;
        let s = (m[j] * (1 - a) + m[j + 1] * a) * (1 - b) + (m[j + q.l.w] * (1 - a) + m[j + q.l.w + 1] * a) * b;
        const e = Math.abs(l.u[i] - 1), out = Math.min(l.u[i], 2 - l.u[i]); s *= 1 - 0.3 * Math.exp(-e / 0.024) - 0.1 * Math.exp(-e / 0.09); s *= 1 - 0.05 * Math.exp(-Math.max(0, out) / 0.02); // the fold and the outer edges
        const nx = Math.max(0, x - dx), ny = Math.max(0, y - dx); s *= 1 - 0.3 * near[ny * l.w + nx] - 0.13 * far[i]; shade[i] = s;
      }
    }
    s = { l, c, g, f, shade, tint, base: g.getImageData(l.X, l.Y, l.w, l.h) }; lays.set(key, s); if (lays.size > 3) lays.delete(lays.keys().next().value); return s;
  }
  async function compose(W, H) { // the photo with the pages in it
    const s = scene(W, H), { l, base, f, shade, tint } = s, key = Math.round(l.wide);
    let t = shades.get(key);
    if (!t) { // the drawn pages, brought to about the size they are seen at
      const k = Math.min(1, (l.wide * 1.3) / (pages.width * (PW / (PW * 2 + GAP)))), [c, g] = board2(pages.width * k, pages.height * k); let from = pages;
      if (k < 1) from = await createImageBitmap(pages, { resizeWidth: c.width, resizeHeight: c.height, resizeQuality: 'high' });
      g.drawImage(from, 0, 0); t = { w: c.width, h: c.height, d: g.getImageData(0, 0, c.width, c.height).data }; shades.set(key, t); if (shades.size > 3) shades.delete(shades.keys().next().value);
    }
    const src = base.data, out = new ImageData(new Uint8ClampedArray(src), l.w, l.h), o = out.data, d = t.d, pw = (t.w * PW) / (PW * 2 + GAP), rx = (t.w * (PW + GAP)) / (PW * 2 + GAP), n = l.w * l.h; let seed = 9;
    for (let i = 0; i < n; i++) {
      const A = (l.a[i] / 255) * (1 - f[i] / 255); if (A < 0.004) continue;
      const U = l.u[i], right = U >= 1, X = clamp(right ? U - 1 : U, 0, 0.9999) * (pw - 1.01) + (right ? rx : 0), Y = clamp(l.v[i], 0, 0.9999) * (t.h - 1.01), x0 = X | 0, y0 = Y | 0, a = X - x0, b = Y - y0, j = (y0 * t.w + x0) * 4, r = t.w * 4, q = i * 4;
      let grain = 0; if (shade) { seed = (seed * 1664525 + 1013904223) >>> 0; grain = (seed / 4294967296 - 0.5) * 7; }
      for (let c = 0; c < 3; c++) {
        const v = (d[j + c] * (1 - a) + d[j + 4 + c] * a) * (1 - b) + (d[j + r + c] * (1 - a) + d[j + r + 4 + c] * a) * b;
        const z = v * tint[c] * (shade ? shade[i] : src[q + c]) + grain; o[q + c] = src[q + c] * (1 - A) + z * A;
      }
    }
    s.g.putImageData(out, l.X, l.Y); return s.c;
  }

  /* ---------- the picture: crop, tone, size ---------- */
  function framing() { // the part of the photo that is shown, in photo pixels
    const r = SHAPES[look.shape][1], W = cur.w, H = cur.h; if (!r) return { x: 0, y: 0, w: W, h: H };
    if (!look.cam) { const l = lay(400, Math.round((400 * H) / W)), k = W / 400, bw = l.w * k, w0 = Math.max(Math.min(W, H * r), Math.min(W, bw * 1.1), Math.min(H, l.h * k * 1.1) * r); look.cam = { w: w0 / W, x: (l.X + l.w / 2) / 400, y: ((l.Y + l.h / 2) * k) / H }; }
    const c = look.cam, max = Math.max(1, (H * r) / W); c.w = clamp(c.w, 0.15, max); const w = c.w * W, h = w / r;
    const keep = (p, s, S) => (s >= S ? S / 2 : clamp(p, s / 2, S - s / 2)); const x = keep(c.x * W, w, W), y = keep(c.y * H, h, H); c.x = x / W; c.y = y / H; return { x: x - w / 2, y: y - h / 2, w, h };
  }
  const tone = () => { const b = look.bright / 100, w = look.warm / 100; return { on: !!(b || w), f: [1 + 0.1 * w, 1 + 0.01 * w, 1 - 0.13 * w], g: 2 ** (-b * 0.7) }; };
  async function shoot(long) { // the finished picture, with its longest side this long
    const f = framing(), r = f.w / f.h, w = Math.round(r >= 1 ? long : long * r), h = Math.round(r >= 1 ? long / r : long), k = w / f.w, W = Math.round(cur.w * k), H = Math.round(cur.h * k);
    const full = Math.min(1, 4200 / Math.max(W, H)), img = await compose(Math.round(W * full), Math.round(H * full)), [c, g] = board2(w, h); g.imageSmoothingQuality = 'high';
    if (f.w > cur.w + 1 || f.h > cur.h + 1) { const z = Math.max(w / cur.w, h / cur.h) * 1.15, [s, q] = board2(w / 12, h / 12); q.filter = `blur(${Math.max(2, w / 260)}px) brightness(.72)`; q.drawImage(cur.photo, (w - cur.w * z) / 24, (h - cur.h * z) / 24, (cur.w * z) / 12, (cur.h * z) / 12); q.filter = 'none'; g.filter = `blur(${w / 90}px)`; g.drawImage(s, -w * 0.04, -h * 0.04, w * 1.08, h * 1.08); g.filter = 'none'; }
    g.drawImage(img, -f.x * k, -f.y * k, cur.w * k, cur.h * k);
    const t = tone(); if (look.film > 0) film(g, c, w, h, look.film / 100); if (t.on) { const lut = t.f.map((m) => Uint8ClampedArray.from({ length: 256 }, (_, i) => 255 * Math.min(1, (i / 255) ** t.g * m))), d = g.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) { p[i] = lut[0][p[i]]; p[i + 1] = lut[1][p[i + 1]]; p[i + 2] = lut[2][p[i + 2]]; } g.putImageData(d, 0, 0); }
    return c;
  }
  function film(g, c, w, h, f) { // what a small camera adds: glow around the lights, softer blacks, darker corners, grain
    const [s, q] = board2(w / 6, h / 6); q.filter = `brightness(.82) contrast(2.6) blur(${Math.max(1, w / 420)}px)`; q.drawImage(c, 0, 0, s.width, s.height); g.save(); g.globalCompositeOperation = 'screen'; g.globalAlpha = 0.17 * f; g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, w, h); g.restore();
    const d = g.getImageData(0, 0, w, h), p = d.data, cu = [0, 1, 2].map((k) => Float32Array.from({ length: 256 }, (_, i) => { let v = i / 255; v = v * (1 - 0.075 * f) + f * (0.05 + 0.03 * v * v * (3 - 2 * v)) - 0.03 * f * Math.sin(v * 6.283); return 255 * (v + f * (k === 0 ? 0.012 * v : k === 2 ? 0.022 * (1 - v) - 0.014 * v : 0.003 * v)); }));
    const N = 256, noise = new Float32Array(N * N); let sd = 7; for (let i = 0; i < noise.length; i++) { let a = 0; for (let k = 0; k < 3; k++) { sd = (sd * 1664525 + 1013904223) >>> 0; a += sd / 4294967296 - 0.5; } noise[i] = a; }
    const size = Math.max(1, w / 1500), cx = w / 2, cy = h / 2, R = Math.hypot(cx, cy), at = (x, y) => noise[(y % N) * N + (x % N)];
    for (let y = 0; y < h; y++) { const dy = (y - cy) / R, gy = y / size, y0 = gy | 0, fy = gy - y0, sh = (y0 >> 8) * 91, sh2 = ((y0 + 1) >> 8) * 91; for (let x = 0; x < w; x++) { const i = (y * w + x) * 4, dx = (x - cx) / R, r2 = dx * dx + dy * dy, vg = 1 - 0.42 * f * r2 * r2 * 1.6 - 0.1 * f * r2, gx = x / size, x0 = gx | 0, fx = gx - x0, n = (at(x0 + sh, y0) * (1 - fx) + at(x0 + 1 + sh, y0) * fx) * (1 - fy) + (at(x0 + sh2, y0 + 1) * (1 - fx) + at(x0 + 1 + sh2, y0 + 1) * fx) * fy, l = p[i + 1] / 255, e = n * f * (22 - 13 * l * l); p[i] = cu[0][p[i]] * vg + e; p[i + 1] = cu[1][p[i + 1]] * vg + e; p[i + 2] = cu[2][p[i + 2]] * vg + e; } }
    g.putImageData(d, 0, 0);
  }
  let painting = false, again = false;
  async function paint() {
    if (!me.on || !cur || !pages || mode !== 'view') return; if (painting) { again = true; return; }
    painting = true;
    try {
      const st = ui.stage, W = st.clientWidth - 48, H = st.clientHeight - 48, f = framing(), z = Math.min(W / f.w, H / f.h), px = Math.min(devicePixelRatio || 1, 1.5);
      const c = await shoot(Math.min(1500, Math.max(f.w, f.h) * z * px)); if (!me.on || mode !== 'view') return;
      const v = ui.pic; v.width = c.width; v.height = c.height; v.style.width = f.w * z + 'px'; v.style.height = f.h * z + 'px'; v.getContext('2d').drawImage(c, 0, 0); v.hidden = false; ui.zoom = z;
    } finally { painting = false; if (again) { again = false; paint(); } }
  }
  async function keep() {
    if (!pages) return; busy(true, 'Making the picture');
    try {
      const f = framing(), long = SHAPES[look.shape][1] ? 2160 : clamp(Math.max(cur.w, cur.h), 2160, 3200), c = await shoot(look.shape === 'square' ? 2048 : long);
      const b = await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.94)), file = await hb.photo.out(`${board} ${[look.left, look.right].filter((m) => m >= 0).map(pageName).join(' ')}`.trim(), new Uint8Array(await b.arrayBuffer()));
      if (file) say(`Saved ${baseName(file)}, ${c.width} by ${c.height}.`, ['Show in folder', () => hb.photo.show(file)]);
    } catch { say('The picture could not be saved. Try another folder.'); } finally { busy(false); }
  }

  /* ---------- photos ---------- */
  async function decode(bytes) { return createImageBitmap(new Blob([bytes])); }
  async function pick(id) {
    const r = await hb.photo.read(id); if (!r.photo) { say('That photo is missing from its folder.'); return; }
    const photo = await decode(r.photo), front = r.front ? await decode(r.front) : null; if (!me.on) return;
    lays.clear(); shades.clear(); cur = { id, own: id.startsWith('own-'), photo, w: photo.width, h: photo.height, front, setup: r.setup, light: null };
    look.cam = null; store.id = id; ui.shelf && mark();
    if (!cur.setup) { edit(); return; }
    leaveEdit(); shapeOf(); panel(); remember(); await drawPages();
  }
  function shapeOf() { const E = edges(cur.setup, cur.w, cur.h); cur.aspect = clamp((E.at.len + E.tb.len + E.ud.len + E.cu.len) / (E.da.len + E.bc.len + 2 * E.su.len), 0.62, 0.76); }
  async function addPhoto(file) {
    if (!file) return;
    if (/\.(heic|heif)$/i.test(file)) return say('This is an iPhone HEIC photo, which cannot be opened here. Save it as JPG first, then add it.');
    busy(true, 'Opening the photo');
    try {
      const r = await hb.photo.file(file); let img; try { img = await decode(r.photo); } catch { return say('That file could not be opened as a photo. Use a JPG or PNG.'); }
      const k = Math.min(1, 3200 / Math.max(img.width, img.height)), [c, g] = board2(img.width * k, img.height * k); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, c.width, c.height);
      const b = await new Promise((q) => c.toBlob(q, 'image/jpeg', 0.95)), id = await hb.photo.create(new Uint8Array(await b.arrayBuffer()));
      if (good(r.setup)) await hb.photo.save(id, r.setup, r.front);
      await shelf(); await pick(id);
    } catch { say('That photo could not be added.'); } finally { busy(false); }
  }
  const good = (s) => !!s?.pts && Object.keys(EDGES).every((e) => EDGES[e].every((p) => Array.isArray(s.pts[p]) && s.pts[p].every(Number.isFinite))) && Object.values(s.mid || {}).every((m) => Array.isArray(m) && m.every((p) => p.every(Number.isFinite)));
  async function shelf() { list = await hb.photo.list(); if (ui.shelf) fillShelf(); }

  /* ---------- finding the pages and the fingers ---------- */
  function guess() { // the biggest bright, plain area near the middle is most likely the paper
    const k = 240 / Math.max(cur.w, cur.h), W = Math.round(cur.w * k), H = Math.round(cur.h * k), [, g] = board2(W, H); g.drawImage(cur.photo, 0, 0, W, H); const d = g.getImageData(0, 0, W, H).data, n = W * H, lum = [];
    for (let i = 0; i < n; i++) lum.push(d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114);
    const hi = [...lum].sort((a, b) => a - b)[(n * 0.96) | 0]; let quad = [[0.2, 0.25], [0.8, 0.25], [0.8, 0.75], [0.2, 0.75]], score = 0.045;
    for (const cut of [0.6, 0.68, 0.76, 0.84, 0.9]) for (const plain of [0.14, 0.3]) { // several tries: the one whose area looks most like four straight sides wins
      const m = new Uint8Array(n), id = new Int32Array(n); for (let i = 0; i < n; i++) { const r = d[i * 4], q = d[i * 4 + 1], b = d[i * 4 + 2], t = Math.max(r, q, b); m[i] = lum[i] > hi * cut && (t - Math.min(r, q, b)) / t < plain ? 1 : 0; }
      let c = 0; for (let i = 0; i < n; i++) if (m[i] && !id[i]) {
        c++; const st = [i], all = []; id[i] = c; while (st.length) { const p = st.pop(), x = p % W; all.push(p); for (const q of [x && p - 1, x < W - 1 && p + 1, p - W, p + W]) if (q > 0 && q < n && m[q] && !id[q]) { id[q] = c; st.push(q); } } if (all.length < n * 0.05) continue;
        const far = (f) => { let b = 0, z = -1e9; for (const p of all) { const v = f(p % W, (p / W) | 0); if (v > z) { z = v; b = p; } } return [((b % W) + 0.5) / W, (((b / W) | 0) + 0.5) / H]; }, t = [far((x, y) => -x - y), far((x, y) => x - y), far((x, y) => x + y), far((x, y) => y - x)];
        const A = Math.abs(t.reduce((z, p, k) => { const r = t[(k + 1) % 4]; return z + (p[0] * r[1] - r[0] * p[1]); }, 0)) / 2 || 1; let inside = 0; const turn = (p, a, b) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) >= 0;
        for (const p of all) { const q = [((p % W) + 0.5) / W, (((p / W) | 0) + 0.5) / H]; if (t.every((a, k) => turn(q, a, t[(k + 1) % 4]))) inside++; }
        const cx = (t[0][0] + t[1][0] + t[2][0] + t[3][0]) / 4, cy = (t[0][1] + t[1][1] + t[2][1] + t[3][1]) / 4, side = (k) => hyp((t[k][0] - t[(k + 1) % 4][0]) * W, (t[k][1] - t[(k + 1) % 4][1]) * H), even = Math.min(side(0), side(2)) / Math.max(side(0), side(2)) * Math.min(side(1), side(3)) / Math.max(side(1), side(3));
        const v = Math.min(1, inside / n / A) * (inside / all.length) ** 2 * Math.sqrt(A) * even * (1 - 0.8 * hyp(cx - 0.5, cy - 0.5)); if (v > score) { score = v; quad = t; }
      }
    }
    const [a, b, q, e] = quad;
    const mid = (p, r, t = 0.5) => [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t], s = mid(a, b), u = mid(e, q);
    return { v: 1, pts: { a, b, c: q, d: e, s, u }, mid: { at: [mid(a, s)], tb: [mid(s, b)], cu: [mid(q, u)], ud: [mid(u, e)] }, round: 0.02, empty: true };
  }
  const maskSize = () => { const k = Math.min(1, 1600 / Math.max(cur.w, cur.h)); return [Math.round(cur.w * k), Math.round(cur.h * k)]; };
  function fingers() { // skin that reaches onto the pages from outside, judged against the color of the paper
    const k = Math.min(1, 560 / Math.max(cur.w, cur.h)), W = Math.round(cur.w * k), H = Math.round(cur.h * k); cur.front = null; const { white } = light(), l = lay(W, H), [, g] = board2(W, H); g.imageSmoothingQuality = 'high'; g.drawImage(cur.photo, 0, 0, W, H);
    const d = g.getImageData(0, 0, W, H).data, n = W * H, skin = new Uint8Array(n), on = new Uint8Array(n);
    for (let y = 0; y < l.h; y++) for (let x = 0; x < l.w; x++) on[(y + l.Y) * W + x + l.X] = l.a[y * l.w + x] > 127 ? 1 : 0;
    for (let i = 0; i < n; i++) { const r = d[i * 4] / 255 / white[0], q = d[i * 4 + 1] / 255 / white[1], b = d[i * 4 + 2] / 255 / white[2]; skin[i] = r > 0.16 && r / b > 1.3 && r / q > 1.1 && q > b * 0.93 && q / r > 0.42 ? 1 : 0; }
    const s = [], seen = new Uint8Array(n); for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x; if (skin[i] && !on[i] && (on[i - 1] || on[i + 1] || on[i - W] || on[i + W])) { seen[i] = 1; s.push(i); } }
    while (s.length) { const p = s.pop(); for (const q of [p - 1, p + 1, p - W, p + W]) if (q > 0 && q < n && skin[q] && !seen[q]) { seen[q] = 1; s.push(q); } }
    const grow = (a, r, v) => { const o = new Uint8Array(n); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let hit = 0; for (let j = -r; j <= r && !hit; j++) for (let t = -r; t <= r; t++) { const X = x + t, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H && a[Y * W + X] === v) { hit = 1; break; } } o[y * W + x] = hit ? v : 1 - v; } return o; };
    let a = grow(grow(grow(grow(seen, 2, 1), 2, 0), 2, 0), 2, 1); // close small holes, drop thin rims
    const hole = new Uint8Array(n), z = []; for (let i = 0; i < n; i++) if ((i < W || i >= n - W || i % W === 0 || i % W === W - 1) && !a[i]) { hole[i] = 1; z.push(i); } while (z.length) { const p = z.pop(), x = p % W; for (const q of [x && p - 1, x < W - 1 && p + 1, p - W, p + W]) if (q > 0 && q < n && !a[q] && !hole[q]) { hole[q] = 1; z.push(q); } }
    const [c, q] = board2(W, H), o = q.createImageData(W, H); for (let i = 0; i < n; i++) o.data[i * 4 + 3] = a[i] || !hole[i] ? 255 : 0; q.putImageData(o, 0, 0);
    const [mw, mh] = maskSize(), [big, bg] = board2(mw, mh); bg.imageSmoothingQuality = 'high'; bg.filter = `blur(${mw / W / 2}px)`; bg.drawImage(c, 0, 0, mw, mh); bg.filter = 'none'; hug(big, 0, 0, mw, mh); dust(big); return big;
  }
  function dust(c) { // drop specks that are not part of a hand
    const g = c.getContext('2d', { willReadFrequently: true }), W = c.width, H = c.height, m = g.getImageData(0, 0, W, H), d = m.data, n = W * H, id = new Int32Array(n), parts = [];
    for (let i = 0; i < n; i++) if (d[i * 4 + 3] > 60 && !id[i]) { const k = parts.push([]), st = [i], all = parts[k - 1]; id[i] = k; while (st.length) { const p = st.pop(), x = p % W; all.push(p); for (const q of [x && p - 1, x < W - 1 && p + 1, p - W, p + W]) if (q > 0 && q < n && d[q * 4 + 3] > 60 && !id[q]) { id[q] = k; st.push(q); } } }
    const big = Math.max(0, ...parts.map((a) => a.length)); for (const a of parts) if (a.length < big * 0.02) for (const p of a) { d[p * 4 + 3] = 0; id[p] = 0; }
    for (let i = 0; i < n; i++) if (d[i * 4 + 3] && !id[i]) { let near = 0; const x = i % W, y = (i / W) | 0; for (let j = -2; j <= 2 && !near; j++) for (let t = -2; t <= 2; t++) if (x + t >= 0 && x + t < W && y + j >= 0 && y + j < H && id[(y + j) * W + x + t]) { near = 1; break; } if (!near) d[i * 4 + 3] = 0; }
    g.putImageData(m, 0, 0);
  }
  function hug(c, X, Y, w, h) { // make a rough mask follow the real edge between finger and paper
    X = Math.max(0, Math.floor(X)); Y = Math.max(0, Math.floor(Y)); w = Math.min(c.width - X, Math.ceil(w)); h = Math.min(c.height - Y, Math.ceil(h)); if (w < 8 || h < 8) return;
    const g = c.getContext('2d', { willReadFrequently: true }), m = g.getImageData(X, Y, w, h), [, pg] = board2(w, h); pg.imageSmoothingQuality = 'high'; pg.drawImage(cur.photo, -X, -Y, c.width, c.height); const d = pg.getImageData(0, 0, w, h).data, n = w * h, p = new Float32Array(n), fg = [0, 0, 0, 0], bk = [0, 0, 0, 0];
    for (let i = 0; i < n; i++) { p[i] = m.data[i * 4 + 3] / 255; const t = p[i] > 0.9 ? fg : p[i] < 0.1 ? bk : null; if (t) { for (let q = 0; q < 3; q++) t[q] += d[i * 4 + q]; t[3]++; } }
    if (fg[3] < 20 || bk[3] < 20) return;
    const v = [0, 1, 2].map((q) => fg[q] / fg[3] - bk[q] / bk[3]), L = hyp(...v) || 1, I = new Float32Array(n), r = Math.max(3, c.width / 260); for (let i = 0; i < n; i++) I[i] = (d[i * 4] * v[0] + d[i * 4 + 1] * v[1] + d[i * 4 + 2] * v[2]) / L / 255;
    const mul = (a, b) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) o[i] = a[i] * b[i]; return o; }, B = (a) => blur(a, w, h, r / 1.7);
    const mi = B(I), mp = B(p), ip = B(mul(I, p)), ii = B(mul(I, I)), a = new Float32Array(n), b = new Float32Array(n); for (let i = 0; i < n; i++) { a[i] = (ip[i] - mi[i] * mp[i]) / (ii[i] - mi[i] * mi[i] + 0.0009); b[i] = mp[i] - a[i] * mi[i]; }
    const A = B(a), C = B(b); for (let i = 0; i < n; i++) { const t = Math.max(clamp((A[i] * I[i] + C[i] - 0.22) / 0.56, 0, 1) * clamp((mp[i] - 0.1) / 0.15, 0, 1), clamp((mp[i] - 0.9) / 0.1, 0, 1)); m.data[i * 4] = m.data[i * 4 + 1] = m.data[i * 4 + 2] = 0; m.data[i * 4 + 3] = 255 * t; } g.putImageData(m, X, Y);
  }

  /* ---------- marking a new photo ---------- */
  function edit() {
    mode = 'edit'; job++; busy(false); const fresh = !cur.setup, setup = cur.setup ? structuredClone(cur.setup) : guess();
    editor = { setup, was: cur.setup, wasFront: cur.front, fresh, step: 'pages', brush: 'add', size: 0.035 }; cur.setup = setup; ui.pic.hidden = true; ui.mark.hidden = false; panel(); layMark();
  }
  function leaveEdit() { mode = 'view'; editor = null; ui.mark.hidden = true; ui.lens.hidden = true; }
  function layMark() { // photo with the outline over it
    if (!editor) return; const st = ui.stage, z = Math.min((st.clientWidth - 48) / cur.w, (st.clientHeight - 48) / cur.h), W = Math.round(cur.w * z), H = Math.round(cur.h * z), m = ui.mark; m.style.width = W + 'px'; m.style.height = H + 'px'; editor.W = W; editor.H = H;
    const [c, g] = [ui.base, ui.base.getContext('2d')], px = devicePixelRatio || 1; c.width = W * px; c.height = H * px; g.imageSmoothingQuality = 'high'; g.drawImage(cur.photo, 0, 0, c.width, c.height); drawFront(); drawMarks();
  }
  function drawFront() { const c = ui.over, g = c.getContext('2d'); c.width = ui.base.width; c.height = ui.base.height; if (editor.step !== 'front' || !cur.front) return; g.drawImage(cur.front, 0, 0, c.width, c.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgb(255 60 60 / .55)'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'source-over'; }
  function drawMarks() {
    const { setup, W, H, step } = editor, s = ui.svg; s.replaceChildren(); s.setAttribute('viewBox', `0 0 ${W} ${H}`); const E = edges(setup, W, H);
    for (const e in EDGES) { const p = []; for (let i = 0; i <= 48; i++) p.push(E[e](i / 48).map((v) => v.toFixed(1)).join(' ')); const d = 'M' + p.join('L'); if (step === 'pages') { svgEl('path', { class: 'under', d }, s); const h = svgEl('path', { class: 'grab', d }, s); h.dataset.e = e; } svgEl('path', { class: 'rim', d }, s); }
    if (step !== 'pages') return;
    for (const e in EDGES) (setup.mid[e] || []).forEach((p, i) => { const c = svgEl('circle', { class: 'bend', cx: p[0] * W, cy: p[1] * H, r: 6 }, s); c.dataset.e = e; c.dataset.i = i; });
    for (const k in setup.pts) { const c = svgEl('circle', { class: 'corner', cx: setup.pts[k][0] * W, cy: setup.pts[k][1] * H, r: 9 }, s); c.dataset.p = k; }
  }
  function lens(x, y) { // a close look at the spot being marked
    const c = ui.lens, g = c.getContext('2d'), S = 180, k = 4, { W, H } = editor; c.width = c.height = S; c.hidden = false; g.fillStyle = '#111'; g.fillRect(0, 0, S, S); g.imageSmoothingQuality = 'high'; g.save(); g.translate(S / 2 - x * W * k, S / 2 - y * H * k); g.drawImage(cur.photo, 0, 0, W * k, H * k); const E = edges(editor.setup, W * k, H * k); g.lineWidth = 1.5; g.strokeStyle = '#2f8cff'; g.beginPath(); for (const e in E) for (let i = 0; i <= 64; i++) { const p = E[e](i / 64); if (i) g.lineTo(...p); else g.moveTo(...p); } g.stroke(); g.restore(); g.strokeStyle = '#fff'; g.beginPath(); g.arc(S / 2, S / 2, 5, 0, 7); g.stroke();
    const st = ui.stage.getBoundingClientRect(), m = ui.mark.getBoundingClientRect(), left = m.left + x * W - st.left < st.width / 2; c.style.left = left ? 'auto' : '16px'; c.style.right = left ? '16px' : 'auto';
  }
  function markDown(e) {
    if (e.button || !editor) return; const r = ui.mark.getBoundingClientRect(), at = (v) => [clamp((v.clientX - r.left) / r.width, 0, 1), clamp((v.clientY - r.top) / r.height, 0, 1)], t = e.target, { setup } = editor; let move, up = () => {};
    if (editor.step === 'front') {
      const [mw, mh] = maskSize(); if (!cur.front || !cur.front.getContext) { const [c, g] = board2(mw, mh); if (cur.front) g.drawImage(cur.front, 0, 0, mw, mh); cur.front = c; }
      const g = cur.front.getContext('2d', { willReadFrequently: true }), R = editor.size * mw * 0.5; let last = null; const b = [1, 1, 0, 0];
      move = (v) => { const p = at(v), q = last || p; g.globalCompositeOperation = editor.brush === 'add' ? 'source-over' : 'destination-out'; g.strokeStyle = '#000'; g.lineCap = 'round'; g.lineWidth = R * 2; g.beginPath(); g.moveTo(q[0] * mw, q[1] * mh); g.lineTo(p[0] * mw + 0.01, p[1] * mh); g.stroke(); g.globalCompositeOperation = 'source-over'; last = p; b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); drawFront(); };
      up = () => { const q = R * 2.2; hug(cur.front, b[0] * mw - q, b[1] * mh - q, (b[2] - b[0]) * mw + q * 2, (b[3] - b[1]) * mh + q * 2); editor.painted = true; drawFront(); };
      move(e);
    } else {
      let hold = null; const p = at(e);
      if (t.dataset.p) hold = setup.pts[t.dataset.p]; else if (t.dataset.i) hold = setup.mid[t.dataset.e][+t.dataset.i];
      else if (t.dataset.e) { const E = edges(setup, 1, 1)[t.dataset.e], m = setup.mid[t.dataset.e] || (setup.mid[t.dataset.e] = []), near = (q) => { let b = 0, z = 9; for (let i = 0; i <= 96; i++) { const c = E(i / 96), v = hyp(c[0] - q[0], c[1] - q[1]); if (v < z) { z = v; b = i; } } return b; }; hold = p; const n = near(p); let i = 0; while (i < m.length && near(m[i]) < n) i++; m.splice(i, 0, hold); }
      if (!hold) return; const off = [hold[0] - p[0], hold[1] - p[1]], key = t.dataset.p, from = key && structuredClone(setup), touch = key && Object.keys(EDGES).filter((q) => EDGES[q].includes(key));
      move = (v) => { const q = at(v); hold[0] = clamp(q[0] + off[0], 0, 1); hold[1] = clamp(q[1] + off[1], 0, 1);
        if (key) for (const q2 of touch) { const [A, B] = EDGES[q2], a0 = from.pts[A], b0 = from.pts[B], a1 = setup.pts[A], b1 = setup.pts[B]; (from.mid[q2] || []).forEach((m, i) => { const L = hyp(b0[0] - a0[0], b0[1] - a0[1]) || 1, f = clamp(((m[0] - a0[0]) * (b0[0] - a0[0]) + (m[1] - a0[1]) * (b0[1] - a0[1])) / L / L, 0, 1); setup.mid[q2][i] = [m[0] + (a1[0] - a0[0]) * (1 - f) + (b1[0] - b0[0]) * f, m[1] + (a1[1] - a0[1]) * (1 - f) + (b1[1] - b0[1]) * f]; }); } // bends follow their corner
        drawMarks(); lens(...hold); };
      up = () => { ui.lens.hidden = true; editor.moved = true; }; move(e);
    }
    e.preventDefault(); const m = ui.mark; m.setPointerCapture(e.pointerId); m.onpointermove = (v) => { brushRing(v); move(v); }; m.onpointerup = m.onpointercancel = () => { m.onpointerup = m.onpointercancel = null; m.onpointermove = brushRing; up(); };
  }
  function brushRing(e) { const b = ui.ring; b.hidden = !editor || editor.step !== 'front'; if (b.hidden) return; const r = ui.mark.getBoundingClientRect(), d = editor.size * r.width; b.style.cssText = `left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px;width:${d}px;height:${d}px`; }
  function toFront() { cur.setup = editor.setup; if (!cur.front || (editor.fresh && !editor.painted)) cur.front = fingers(); if (editor.fresh) { cur.light = null; const q = cur.light = light(); editor.setup.empty = q.busy < 0.03; } editor.step = 'front'; panel(); layMark(); }
  async function done() {
    cur.setup = editor.setup; cur.light = null; lays.clear(); shades.clear(); look.cam = null; let png = null; if (!cur.front) cur.front = fingers();
    { const [mw, mh] = maskSize(), [c, g] = board2(mw, mh); g.drawImage(cur.front, 0, 0, mw, mh); png = new Uint8Array(await (await new Promise((r) => c.toBlob(r, 'image/png'))).arrayBuffer()); }
    try { await hb.photo.save(cur.id, cur.setup, png); } catch { say('The marks could not be saved, so they are kept only until you close Photo.'); }
    leaveEdit(); shapeOf(); panel(); remember(); await shelf(); await drawPages();
  }
  async function cancel() { if (editor.fresh) { const id = cur.id; leaveEdit(); cur = null; await hb.photo.remove(id).catch(() => {}); await shelf(); return pick(list[0].id); } cur.setup = editor.was; cur.front = editor.wasFront; leaveEdit(); panel(); paint(); }

  /* ---------- the screen ---------- */
  let store = {}, sayTimer = 0;
  const remember = () => { const { cam, left, right, ...l } = look; hb.settings.set({ photo: { id: store.id, look: l } }); };
  function say(t, act) { const b = ui.say; b.replaceChildren(t); if (act) { const a = el('button', '', b); a.textContent = act[0]; a.onclick = act[1]; } b.hidden = false; clearTimeout(sayTimer); sayTimer = setTimeout(() => { b.hidden = true; }, act ? 12000 : 7000); }
  function busy(on, t = 'Drawing the pages') { if (ui.busy) { ui.busy.hidden = !on; ui.busy.textContent = t; } }
  function mark() { for (const b of ui.shelf.children) if (b.dataset.id) b.setAttribute('aria-pressed', b.dataset.id === cur?.id); }
  function fillShelf() {
    const s = ui.shelf; s.replaceChildren();
    for (const p of list) { const b = el('button', 'ph', s); b.dataset.id = p.id; b.title = p.own ? 'Your photo' : 'Desk in the morning'; b.setAttribute('aria-label', b.title); const i = el('img', '', b); i.src = fileUrl(p.dir + '/photo.jpg'); i.alt = ''; i.loading = 'lazy'; b.onclick = () => pick(p.id); }
    const a = el('button', 'ph add', s); a.textContent = 'Add photo'; dress(a); a.onclick = async () => addPhoto(await hb.photo.pick()); mark();
  }
  const choices = () => { if (!byYear()) return MONTHS.entries(); const now = [look.left, look.right].filter((n) => n >= 0), s = new Set([...usedPages().keys(), ...now]); for (const n of now.length ? now : [first()]) for (let d = -4; d <= 4; d++) if (isPage(n + d)) s.add(n + d); return [...s].sort((a, b) => a - b).map((n) => [n, String(n)]); };
  const group = (t, into = ui.side) => { const g = el('section', '', into); if (t) el('h3', '', g).textContent = t; return g; };
  function segment(into, opts, now, fn) { const r = el('div', 'seg', into); for (const k in opts) { const b = el('button', '', r); b.textContent = opts[k]; if (/^(Paint|Erase)$/.test(opts[k])) dress(b); b.setAttribute('aria-pressed', k === now); b.onclick = () => { for (const o of r.children) o.setAttribute('aria-pressed', o === b); fn(k); }; } return r; }
  function check(into, t, on, fn) { const l = el('label', 'chk', into), i = el('input', '', l); i.type = 'checkbox'; i.checked = on; el('span', '', l).textContent = t; i.onchange = () => fn(i.checked); return i; }
  function slide(into, t, min, max, v, fn, zero) { const l = el('label', 'sld', into); el('span', '', l).textContent = t; const i = el('input', '', l); i.type = 'range'; i.min = min; i.max = max; i.step = (max - min) / 200; i.value = v; i.oninput = () => fn(+i.value); if (zero !== undefined) i.ondblclick = () => { i.value = zero; fn(zero); }; return i; }
  const redraw = () => { remember(); drawPages(); }, retouch = () => { remember(); paint(); };
  function panel() {
    const s = ui.side; s.replaceChildren(); ui.shelf = null; if (mode === 'edit') return editPanel();
    const p = group('Photo'); ui.shelf = el('div', 'shelf', p); fillShelf();
    if (cur?.own) { const r = el('div', 'two', p), a = el('button', 'line', r), b = el('button', 'line', r); a.textContent = 'Change marks'; dress(a); a.onclick = edit; b.textContent = 'Delete photo'; dress(b); b.onclick = async () => { const id = cur.id; await hb.photo.remove(id).catch(() => {}); await shelf(); await pick(list[0].id); }; }
    const m = group('Pages'), t = el('div', 'turn', m), step = (d) => { const now = look.left >= 0 ? look.left : look.right >= 0 ? look.right : first(), n = first() + clamp(Math.floor((now - first()) / 2) + d, ...spreads()) * 2; look.left = n; look.right = n + 1; panel(); drawPages(); };
    const pv = el('button', 'arr', t); pv.setAttribute('aria-label', byYear() ? 'Previous two years' : 'Previous two months'); pv.innerHTML = '<svg viewBox="0 0 12 12"><path d="M8 1L3 6l5 5"/></svg>'; pv.onclick = () => step(-1);
    for (const k of ['left', 'right']) { const q = el('select', '', t); q.setAttribute('aria-label', k === 'left' ? 'Left page' : 'Right page'); for (const [i, n] of [...choices(), [-1, 'Empty page']]) { const o = el('option', '', q); o.value = i; o.textContent = n; } q.value = look[k]; q.onchange = () => { look[k] = +q.value; drawPages(); }; }
    const nx = el('button', 'arr', t); nx.setAttribute('aria-label', byYear() ? 'Next two years' : 'Next two months'); nx.innerHTML = '<svg viewBox="0 0 12 12"><path d="M4 1l5 5-5 5"/></svg>'; nx.onclick = () => step(1);
    ui.lay = segment(m, { board: 'As on the board', fill: 'Fill the pages' }, look.layout, (k) => { look.layout = k; redraw(); });
    const l = group('Look'); faceButtons(l, redraw); const sw = el('div', 'tints', l), now = look.tint || paper.tint; for (const k in TINTS.journal) { const b = el('button', '', sw); b.style.background = TINTS.journal[k][1]; b.title = TINTS.journal[k][0]; b.setAttribute('aria-label', b.title + ' paper'); b.setAttribute('aria-pressed', k === now); b.onclick = () => { look.tint = k; for (const o of sw.children) o.setAttribute('aria-pressed', o === b); panel(); redraw(); }; if (k === 'junk') b.classList.add('sw-junk'); }
    if (now !== 'junk') segment(l, PATTERNS, patOf(), (k) => { paper.pat = k; delete paper.bare; applyTone(); save(); redraw(); }); const g = el('div', 'checks', l); for (const [k, n] of [['hand', 'Handwritten notes'], ['tape', 'Washi tape'], ['stars', 'Your stars'], ['title', byYear() ? 'Year' : 'Month name']]) check(g, n, look[k], (on) => { look[k] = on; redraw(); });
    if (now !== 'junk') check(g, 'Folds', !paper.flat, (on) => { paper.flat = !on; applyTone(); save(); redraw(); });
    const fm = group('Picture frames'); segment(fm, FRAMES, look.frame, (k) => { look.frame = k; redraw(); }).title = 'For your own pictures and video stills';
    const f = group('Picture'); segment(f, Object.fromEntries(Object.entries(SHAPES).map(([k, v]) => [k, v[0]])), look.shape, (k) => { look.shape = k; look.cam = null; ui.hint.hidden = k === 'photo'; retouch(); });
    slide(f, 'Film look', 0, 100, look.film, (v) => { look.film = v; retouch(); }, 40); slide(f, 'Brightness', -50, 50, look.bright, (v) => { look.bright = v; retouch(); }, 0); slide(f, 'Warmth', -50, 50, look.warm, (v) => { look.warm = v; retouch(); }, 0);
    const o = el('footer', '', s), b = el('button', 'go', o); b.textContent = 'Save picture'; dress(b); b.onclick = keep; ui.hint.textContent = 'Drag to move the picture. Scroll to come closer.'; ui.hint.hidden = look.shape === 'photo'; showLayout();
  }
  const showLayout = () => { if (ui.lay && !look.layout && me.auto) { const [a, b] = ui.lay.children; a.setAttribute('aria-pressed', me.auto === 'board'); b.setAttribute('aria-pressed', me.auto === 'fill'); } };
  function editPanel() {
    const { step, setup } = editor; ui.hint.hidden = true;
    if (step === 'pages') {
      const g = group('Mark the two pages'); for (const t of ['Drag the six white dots to the corners of the pages and to both ends of the fold.', 'Drag the blue dots until the lines follow the edges. Click a line to add a dot, and double-click a dot to remove it.']) el('p', '', g).textContent = t;
      slide(g, 'Rounded corners', 0, 0.25, setup.round, (v) => { setup.round = v; roundPreview(); }); roundPreview();
      if (editor.fresh) el('p', 'dim', g).textContent = 'Empty pages give the best result, because the real paper, folds and shadows stay in the picture.';
    } else {
      const g = group('Fingers in front of the pages'); for (const t of ['Everything shown in red stays in front of your pages. Paint over a finger that was missed, and erase what should not be red.']) el('p', '', g).textContent = t;
      segment(g, { add: 'Paint', cut: 'Erase' }, editor.brush, (k) => { editor.brush = k; }); slide(g, 'Brush size', 0.008, 0.12, editor.size, (v) => { editor.size = v; });
      const r = el('div', 'two', g), a = el('button', 'line', r), b = el('button', 'line', r); a.textContent = 'Find fingers again'; a.onclick = () => { cur.front = fingers(); drawFront(); }; b.textContent = 'Clear'; b.onclick = () => { cur.front = board2(...maskSize())[0]; drawFront(); };
      const h = group('Paper'); check(h, 'The pages in this photo are empty', setup.empty, (on) => { setup.empty = on; }); el('p', 'dim', h).textContent = 'Turn this off when there is writing or pictures on them, so nothing shines through.';
    }
    const o = el('footer', '', ui.side), c = el('button', 'line', o), b = el('button', 'go', o); c.textContent = step === 'pages' ? 'Cancel' : 'Back'; c.onclick = step === 'pages' ? cancel : () => { editor.step = 'pages'; panel(); layMark(); }; b.textContent = step === 'pages' ? 'Next' : 'Done'; b.onclick = step === 'pages' ? toFront : done;
  }
  function roundPreview() { if (!editor.W) return; const g = ui.over.getContext('2d'), k = ui.over.width / editor.W; g.clearRect(0, 0, ui.over.width, ui.over.height); g.save(); g.scale(k, k); g.fillStyle = 'rgb(47 140 255 / .2)'; g.fill(outline(edges(editor.setup, editor.W, editor.H), editor.setup.round)); g.restore(); }
  function build() {
    host.replaceChildren(); ui = {}; const st = ui.stage = el('div', 'stage', host); ui.pic = el('canvas', 'pic', st); ui.pic.hidden = true;
    const m = ui.mark = el('div', 'mark', st); m.hidden = true; ui.base = el('canvas', '', m); ui.over = el('canvas', '', m); ui.svg = svgEl('svg', {}, m); ui.ring = el('div', 'ring', m); ui.ring.hidden = true;
    ui.lens = el('canvas', 'lens', st); ui.lens.hidden = true; ui.busy = el('div', 'busy', st); ui.busy.hidden = true; ui.busy.setAttribute('role', 'status'); ui.hint = el('div', 'hint', st); ui.hint.hidden = true; ui.say = el('div', 'say', st); ui.say.hidden = true; ui.say.setAttribute('role', 'status');
    ui.side = el('aside', '', host);
    m.onpointerdown = markDown; m.onpointermove = brushRing; m.onpointerleave = () => { ui.ring.hidden = true; }; m.ondblclick = (e) => { const t = e.target; if (editor?.step !== 'pages') return; if (t.dataset.i) { editor.setup.mid[t.dataset.e].splice(+t.dataset.i, 1); drawMarks(); } };
    ui.pic.onpointerdown = (e) => { if (e.button || look.shape === 'photo') return; ui.pic.setPointerCapture(e.pointerId); let x = e.clientX, y = e.clientY; ui.pic.onpointermove = (v) => { look.cam.x -= (v.clientX - x) / ui.zoom / cur.w; look.cam.y -= (v.clientY - y) / ui.zoom / cur.h; x = v.clientX; y = v.clientY; paint(); }; ui.pic.onpointerup = ui.pic.onpointercancel = () => { ui.pic.onpointermove = null; }; };
    st.addEventListener('wheel', (e) => { e.preventDefault(); if (mode !== 'view' || !look.cam) return; look.cam.w *= Math.exp(clamp(e.deltaY, -240, 240) * 0.0012); paint(); }, { passive: false });
    st.ondragover = (e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }; st.ondrop = (e) => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f && mode === 'view') addPhoto(hb.pathFor(f)); };
  }
  async function open() {
    if (me.on) return; endEdit(); closeMenu(); toggleTray(false); List.close(); Temps.close(); if (!$('panel').hidden) closePanel();
    me.on = true; document.body.classList.add('shooting'); $('photoBtn').setAttribute('aria-pressed', true); host.hidden = false; build();
    if (paper?.kind !== 'journal') { const d = el('div', 'none', ui.stage); el('h1', '', d).textContent = 'Photo uses your journal pages'; el('p', '', d).textContent = 'This board has another background. Switch it to the journal and its cards land on the January page.'; const b = el('button', '', d); b.textContent = 'Use the journal background'; b.onclick = () => { setPaper('journal'); host.hidden = false; close(); open(); }; ui.side.hidden = true; return; }
    const s = await hb.settings.get(); if (!me.on) return; store = s.photo || {}; look = { ...usual(), ...(store.look || {}) }; if (!(look.frame in FRAMES)) look.frame = 'polaroid'; if (!(look.shape in SHAPES)) look.shape = 'photo'; if (!(look.tint in TINTS.journal)) look.tint = '';
    const n = nearSpread(), full = (k) => onPage(first() + k * 2).length + onPage(first() + k * 2 + 1).length, best = full(n) ? n : (byYear() ? [...new Set([...usedPages().keys()].map((y) => Math.floor((y - first()) / 2)))] : [0, 1, 2, 3, 4, 5]).reduce((a, k) => (full(k) > full(a) ? k : a), n); look.left = first() + best * 2; look.right = look.left + 1;
    await shelf(); if (!me.on) return; if (!list.length) { say('No photos were found. Add one of your own.'); panel(); return; }
    await pick((list.find((p) => p.id === store.id && (p.setup || !p.own)) || list[0]).id); showLayout();
  }
  function close() { if (!me.on) return; const lost = editor?.fresh && cur?.id; me.on = false; job++; mode = 'view'; editor = null; host.hidden = true; host.replaceChildren(); document.body.classList.remove('shooting'); $('photoBtn').setAttribute('aria-pressed', false); cur = pages = null; ui = {}; me.auto = ''; lays.clear(); shades.clear(); if (lost) hb.photo.remove(lost).catch(() => {}); }
  me.key = (e) => { if (e.key !== 'Escape') return; e.preventDefault(); if (editor) return editor.step === 'front' ? void ((editor.step = 'pages'), panel(), layMark()) : void cancel(); close(); };
  me.copyOf = copyOf; me.open = open; me.close = close; me.add = addPhoto; me.shoot = shoot; me.debug = () => ({ cur, look, editor, pages, ui, list, mode });
  $('photoBtn').onclick = () => (me.on ? close() : open());
  for (const b of document.querySelectorAll('#bar button')) if (!['photoBtn', 'pinBtn', 'helpBtn', 'fitBtn'].includes(b.id)) b.addEventListener('click', () => close(), true); // the other tools work on the board
  addEventListener('resize', () => { if (me.on) { if (editor) layMark(); else paint(); } });
  return me;
})();
