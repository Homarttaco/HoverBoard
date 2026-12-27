const ready = new Map(); // address -> loaded and decoded
const load = (u) => { if (!ready.has(u)) { const i = new Image(); i.decoding = 'sync'; i.src = u; ready.set(u, i.decode().then(() => i, () => { ready.delete(u); })); } return ready.get(u); };
async function draw(html, w, scale) {
  const r = document.getElementById('r');
  const t = document.createElement('div'); t.innerHTML = html; // loaded away from the sheet first, so nothing is painted before its picture is there
  await document.fonts.ready;
  await Promise.all([...t.querySelectorAll('img')].map((i) => { i.decoding = 'sync'; i.loading = 'eager'; return i.decode().catch(() => {}); }));
  r.style.width = w + 'px'; r.style.transform = `scale(${scale})`; r.replaceChildren(...t.childNodes);
  const urls = new Set(); // papers, folds and masks come from the style sheet
  for (const e of r.querySelectorAll('*')) for (const q of [null, '::before', '::after']) { const c = getComputedStyle(e, q); if (q && c.content === 'none') continue; for (const m of `${c.backgroundImage} ${c.maskImage} ${c.borderImageSource}`.matchAll(/url\("([^"]+)"\)/g)) urls.add(m[1]); }
  await Promise.all([...urls].map(load)); await document.fonts.ready;
  for (const v of r.querySelectorAll('video')) await new Promise((ok, no) => {
    v.onerror = () => no(new Error('video')); setTimeout(ok, 8000);
    v.onloadeddata = () => { v.onseeked = ok; v.currentTime = +v.dataset.t; };
  });
  await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(ok, 200))));
}
