const { app, BrowserWindow, ipcMain, session, shell, dialog, Menu, webContents } = require('electron');
const path = require('path');
const fs = require('fs');
const fsp = fs.promises;
const crypto = require('crypto');

const ROOT = process.env.HOVERBOARD_HOME || path.join(app.getPath('home'), 'Hoverboard');
const SETTINGS = path.join(ROOT, 'settings.json');
const LINK_OVER = 1024 ** 3; // files above 1 GB are linked, not copied
const WEB = 'persist:web';
let win;

if (process.env.HOVERBOARD_HOME) app.setPath('userData', path.join(ROOT, '.profile'));
if (!app.requestSingleInstanceLock()) app.quit();
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });

/* ---------- boards on disk: one folder each, board.json + assets ---------- */
const cleanName = (n) => String(n || '').replace(/[<>:"/\\|?*\x00-\x1f]/g, ' ').replace(/\s+/g, ' ').replace(/[. ]+$/, '').trim().slice(0, 80) || 'Untitled';
const boardDir = (name) => path.join(ROOT, cleanName(name));
const assetsDir = (name) => path.join(boardDir(name), 'assets');
const isWeb = (u) => /^https?:\/\//i.test(String(u));

function readJson(file, fallback) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return fallback; }
}
function writeJson(file, text) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = file + '.tmp';
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}
function listBoards() {
  fs.mkdirSync(ROOT, { recursive: true });
  return fs.readdirSync(ROOT, { withFileTypes: true })
    .filter((d) => d.isDirectory() && fs.existsSync(path.join(ROOT, d.name, 'board.json')))
    .map((d) => ({ name: d.name, at: fs.statSync(path.join(ROOT, d.name, 'board.json')).mtimeMs }))
    .sort((a, b) => b.at - a.at).map((b) => b.name);
}
function freeName(want) {
  const base = cleanName(want);
  let n = base, i = 2;
  while (fs.existsSync(path.join(ROOT, n))) n = `${base} ${i++}`;
  return n;
}
async function freeAsset(name, file) {
  await fsp.mkdir(assetsDir(name), { recursive: true });
  const ext = path.extname(file).toLowerCase();
  const stem = path.basename(file, path.extname(file)).replace(/[^\p{L}\p{N}._ -]/gu, '_').slice(0, 60) || 'file';
  return `${stem}-${crypto.randomBytes(3).toString('hex')}${ext}`;
}

// a small picture of every card, so a board still shows what was there when a file or a website is gone
const miniDir = (name) => path.join(boardDir(name), 'minis');
function miniList(name, ids) {
  const keep = [];
  try { for (const f of fs.readdirSync(miniDir(name))) { if (ids.has(f.replace(/-[^-]*$/, ''))) keep.push(f); else fs.unlinkSync(path.join(miniDir(name), f)); } } catch {}
  return keep;
}

ipcMain.handle('boards:list', () => listBoards());
ipcMain.handle('boards:create', (_e, want) => {
  const name = freeName(want);
  writeJson(path.join(ROOT, name, 'board.json'), JSON.stringify({ items: [], view: null }));
  return name;
});
ipcMain.handle('boards:open', (_e, name) => {
  const file = path.join(boardDir(name), 'board.json');
  let data;
  try { data = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (err) {
    // never overwrite a board that exists but cannot be read
    if (fs.existsSync(file)) fs.copyFileSync(file, file + '.damaged');
    return { dir: boardDir(name), data: { items: [], view: null }, damaged: fs.existsSync(file) };
  }
  // files that were deleted from the board go to the recycle bin on the next open
  const used = new Set();
  for (const top of data.items || []) for (const it of [top, top.was || {}]) for (const k of ['src', 'image', 'poster', 'shot', 'avatar', 'audio']) if (it[k]) used.add(path.basename(it[k]));
  try {
    for (const f of fs.readdirSync(assetsDir(name))) if (!used.has(f)) shell.trashItem(path.join(assetsDir(name), f)).catch(() => {});
  } catch {}
  return { dir: boardDir(name), data, minis: miniList(name, new Set((data.items || []).map((i) => i.id))) };
});
ipcMain.handle('boards:save', (_e, name, text) => writeJson(path.join(boardDir(name), 'board.json'), text));
ipcMain.on('boards:saveSync', (e, name, text) => {
  try { writeJson(path.join(boardDir(name), 'board.json'), text); } catch {}
  e.returnValue = true;
});
ipcMain.handle('boards:rename', async (_e, from, to) => {
  if (cleanName(to) === cleanName(from)) return cleanName(from);
  const sameButCase = cleanName(to).toLowerCase() === cleanName(from).toLowerCase();
  const name = sameButCase ? cleanName(to) : freeName(to);
  for (let i = 0; ; i++) { // Windows refuses while a clip is still being closed
    try { await fsp.rename(boardDir(from), path.join(ROOT, name)); break; } catch (e) { if (i >= 8) throw e; await new Promise((r) => setTimeout(r, 250)); }
  }
  return name;
});
ipcMain.handle('boards:remove', async (_e, name) => {
  const { response } = await dialog.showMessageBox(win, {
    type: 'question', buttons: ['Move to recycle bin', 'Cancel'], defaultId: 1, cancelId: 1,
    message: `Delete the board "${name}"?`, detail: 'The board and the files copied into it go to the recycle bin.',
  });
  if (response !== 0) return false;
  await shell.trashItem(boardDir(name));
  return true;
});
ipcMain.handle('boards:folder', (_e, name) => shell.openPath(boardDir(name)));

/* ---------- settings ---------- */
ipcMain.handle('settings:get', () => readJson(SETTINGS, {}));
ipcMain.handle('settings:set', (_e, patch) => writeJson(SETTINGS, JSON.stringify({ ...readJson(SETTINGS, {}), ...patch })));
ipcMain.handle('win:pin', (_e, on) => win.setAlwaysOnTop(!!on));

/* ---------- bringing media in ---------- */
ipcMain.handle('media:pick', async () => {
  const r = await dialog.showOpenDialog(win, {
    properties: ['openFile', 'multiSelections'],
    filters: [
      { name: 'Videos, pictures, music and web pages', extensions: ['mp3', 'flac', 'm4a', 'wav', 'ogg', 'opus', 'aac', 'wma', 'aiff', 'aif', 'mp4', 'm4v', 'mov', 'webm', 'mkv', 'ogv', 'gif', 'png', 'jpg', 'jpeg', 'webp', 'avif', 'bmp', 'svg', 'html', 'htm'] },
      { name: 'All files', extensions: ['*'] },
    ],
  });
  return r.filePaths;
});
ipcMain.handle('media:exists', (_e, name, src) => fs.existsSync(path.resolve(boardDir(name), src)));
ipcMain.handle('media:locate', async (_e, was) => {
  const r = await dialog.showOpenDialog(win, { title: `Find ${path.basename(was || '')}`, properties: ['openFile'] });
  return r.filePaths[0] || null;
});
ipcMain.handle('media:copy', async (_e, name, file) => {
  const st = await fsp.stat(file);
  if (!st.isFile()) throw new Error('Not a file');
  if (st.size > LINK_OVER) return { src: file, linked: true };
  const asset = await freeAsset(name, file);
  await fsp.copyFile(file, path.join(assetsDir(name), asset));
  return { src: 'assets/' + asset };
});
ipcMain.handle('media:song', async (_e, name, src) => { // what a music file says about itself; its cover goes into the board
  const { parseFile, selectCover } = require('./tags.js'), out = { title: '', by: '', album: '', date: '', secs: 0, image: '' };
  let m; try { m = await parseFile(path.resolve(boardDir(name), src), { duration: true }); } catch { return out; }
  const c = m.common, tidy = (t) => String(t || '').replace(/\0/g, '').replace(/\s+/g, ' ').trim().slice(0, 200), art = selectCover(c.picture);
  Object.assign(out, { title: tidy(c.title), by: tidy(c.artist || (c.artists || []).join(', ') || c.albumartist), album: tidy(c.album), date: (String(c.date || c.year || '').match(/^[12]\d{3}(-\d\d-\d\d)?/) || [''])[0], secs: Math.round(m.format.duration || 0) });
  const ext = art && { 'image/jpeg': 'jpg', 'image/jpg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[String(art.format).toLowerCase()];
  if (ext && art.data.length < 30e6) { const asset = await freeAsset(name, 'cover.' + ext); await fsp.writeFile(path.join(assetsDir(name), asset), art.data); out.image = 'assets/' + asset; }
  return out;
});
ipcMain.handle('media:ink', async (_e, name, svg, font) => { // a drawing with its handwriting inside, so it looks the same everywhere
  if (!/^(mansalva|patrick|reenie)$/.test(font) || !/^<svg /.test(svg) || /<script|href=/i.test(svg)) throw new Error('Not a drawing');
  const f = (await fsp.readFile(path.join(__dirname, 'fonts', font + '.woff2'))).toString('base64'), asset = await freeAsset(name, 'drawing.svg');
  await fsp.writeFile(path.join(assetsDir(name), asset), svg.replace('FONT', `@font-face{font-family:Hand;src:url(data:font/woff2;base64,${f})}`)); return { src: 'assets/' + asset };
});
ipcMain.handle('media:sticker', async (_e, name, f) => { // one copy per board, shared by every use of that sticker
  if (!/^[a-z0-9-]+$/.test(f)) throw new Error('No such sticker');
  await fsp.mkdir(assetsDir(name), { recursive: true });
  const asset = `sticker-${f}.webp`, to = path.join(assetsDir(name), asset);
  if (!fs.existsSync(to)) await fsp.copyFile(path.join(__dirname, 'stickers', f + '.webp'), to);
  return { src: 'assets/' + asset };
});
ipcMain.handle('media:bytes', async (_e, name, bytes, ext) => {
  const asset = await freeAsset(name, 'pasted.' + String(ext).replace(/[^a-z0-9]/gi, ''));
  await fsp.writeFile(path.join(assetsDir(name), asset), Buffer.from(bytes));
  return { src: 'assets/' + asset };
});
const EXT = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'image/svg+xml': 'svg', 'image/bmp': 'bmp', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov' };
ipcMain.handle('media:url', async (_e, name, url, referer) => {
  if (!isWeb(url)) throw new Error('Unsupported address');
  // only the site's name may be sent to another site: Chromium blocks the request if the full page address is given
  const headers = isWeb(referer) ? { Referer: new URL(referer).origin + '/' } : {};
  let res = await web().fetch(url, { headers, signal: AbortSignal.timeout(60000) }).catch(() => null);
  if (!res?.ok) res = await web().fetch(url, { signal: AbortSignal.timeout(60000) });
  const ext = EXT[(res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase()];
  if (!res.ok || !ext) throw new Error('Could not download');
  let stem = 'web';
  try { stem = decodeURIComponent(path.posix.basename(new URL(url).pathname)).replace(/\.\w+$/, '') || 'web'; } catch {}
  const asset = await freeAsset(name, `${stem}.${ext}`);
  await fsp.writeFile(path.join(assetsDir(name), asset), Buffer.from(await res.arrayBuffer()));
  return { src: 'assets/' + asset, kind: ext === 'mp4' || ext === 'webm' || ext === 'mov' ? 'video' : 'image' };
});

/* ---------- reading web pages for preview cards ---------- */
const web = () => session.fromPartition(WEB);

async function loadHidden(url, wantShot) {
  const w = new BrowserWindow({
    show: false, width: 1280, height: 800,
    webPreferences: { partition: WEB, offscreen: true, sandbox: true, contextIsolation: true },
  });
  let code = 0; w.webContents.on('did-navigate', (_e, _u, c) => { code = c; });
  w.webContents.setAudioMuted(true);
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  try {
    await Promise.race([
      w.loadURL(url).catch((e) => { if (e.code !== 'ERR_ABORTED') throw e; }),
      new Promise((r) => setTimeout(r, 20000)),
    ]);
    await new Promise((r) => setTimeout(r, 1500));
    if (!code) throw new Error('No answer');
    const html = await w.webContents.executeJavaScript('document.documentElement.outerHTML');
    const shot = wantShot ? (await w.webContents.capturePage()).toJPEG(86) : null;
    return { html, code, url: w.webContents.getURL(), shot: shot && shot.length ? shot : null };
  } finally { w.destroy(); }
}
ipcMain.handle('page:read', async (_e, url, quick) => {
  if (!isWeb(url)) throw new Error('Unsupported address');
  try {
    const res = await web().fetch(url, { headers: { Accept: 'text/html,*/*' }, signal: AbortSignal.timeout(12000) });
    const type = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    if (/challenge/i.test(res.headers.get('cf-mitigated') || '')) { res.body?.cancel(); return { check: true }; }
    if (res.ok && EXT[type]) { res.body?.cancel(); return { file: true }; }
    if (res.ok && type.includes('html')) {
      const html = await res.text();
      if (quick || /og:title/i.test(html)) return { html, url: res.url || url };
    }
  } catch {}
  if (quick) throw new Error('No preview');
  return loadHidden(url, true);
});
ipcMain.handle('page:shot', async (_e, url) => {
  if (!isWeb(url)) throw new Error('Unsupported address');
  return (await loadHidden(url, true)).shot;
});
// a picture of a loaded live page
ipcMain.handle('page:capture', async (_e, name, id) => {
  const wc = webContents.fromId(id);
  if (!wc || wc.getType() !== 'webview') return null;
  const img = await wc.capturePage();
  if (img.isEmpty()) return null;
  const asset = await freeAsset(name, 'page.jpg');
  await fsp.writeFile(path.join(assetsDir(name), asset), img.toJPEG(90));
  return { src: 'assets/' + asset };
});
// a hidden window paints big pictures a moment late, so it is photographed until two shots in a row are the same
async function still(wc) {
  let last = await wc.capturePage(), was = last.toBitmap();
  for (let n = 0, same = 0; n < 12 && same < 2; n++) {
    wc.invalidate(); await new Promise((q) => setTimeout(q, 60));
    const img = await wc.capturePage(), now = img.toBitmap();
    same = now.equals(was) ? same + 1 : 0; last = img; was = now;
  }
  return last;
}
// a sharp picture of a card or a video frame, drawn away from the screen
ipcMain.handle('media:render', async (_e, name, html, w, h, scale) => {
  const W = Math.min(8000, Math.max(1, Math.round(w * scale))), H = Math.min(8000, Math.max(1, Math.round(h * scale)));
  const v = new BrowserWindow({ show: false, frame: false, width: W, height: H, useContentSize: true, enableLargerThanScreen: true, webPreferences: { offscreen: { deviceScaleFactor: 1 }, sandbox: true, contextIsolation: true } });
  try {
    await v.loadFile(path.join(__dirname, 'shot.html'));
    v.setContentSize(W, H);
    await v.webContents.executeJavaScript(`draw(${JSON.stringify(html)}, ${+w}, ${+scale})`);
    const img = (await still(v.webContents)).crop({ x: 0, y: 0, width: W, height: H });
    if (img.isEmpty()) throw new Error('Nothing drawn');
    const asset = await freeAsset(name, 'picture.png');
    await fsp.writeFile(path.join(assetsDir(name), asset), img.toPNG());
    return { src: 'assets/' + asset, w: W, h: H };
  } finally { v.destroy(); }
});
/* ---------- photo mode: photos of an open notebook, each with its marks ---------- */
const PHOTOS = path.join(ROOT, 'Photo backgrounds'), BUILTIN = path.join(__dirname, 'photos');
const photoDir = (id) => { if (!/^[a-z0-9-]+$/.test(id)) throw new Error('No such photo'); return path.join(id.startsWith('own-') ? PHOTOS : BUILTIN, id); };
const bytesOf = (f) => { try { return fs.readFileSync(f); } catch { return null; } };
ipcMain.handle('photo:list', () => {
  const read = (root, own) => { try { return fs.readdirSync(root).filter((d) => /^[a-z0-9-]+$/.test(d) && d.startsWith('own-') === own && fs.existsSync(path.join(root, d, 'photo.jpg'))).map((id) => ({ id, own, dir: path.join(root, id), setup: readJson(path.join(root, id, 'setup.json'), null) })); } catch { return []; } };
  return [...read(BUILTIN, false), ...read(PHOTOS, true)];
});
ipcMain.handle('photo:pick', async () => {
  const r = await dialog.showOpenDialog(win, { title: 'Choose a photo of an open notebook', properties: ['openFile'], filters: [{ name: 'Photos', extensions: ['jpg', 'jpeg', 'png', 'webp', 'avif', 'bmp', 'hbphoto'] }, { name: 'All files', extensions: ['*'] }] });
  return r.filePaths[0] || null;
});
ipcMain.handle('photo:file', async (_e, file) => { // a photo, or a photo that already has its marks
  if ((await fsp.stat(file)).size > 200 * 1024 ** 2) throw new Error('Too big');
  if (!/\.hbphoto$/i.test(file)) return { photo: await fsp.readFile(file) };
  const j = JSON.parse(await fsp.readFile(file, 'utf8'));
  return { photo: Buffer.from(j.photo, 'base64'), front: j.front ? Buffer.from(j.front, 'base64') : null, setup: j.setup };
});
ipcMain.handle('photo:create', async (_e, jpg) => {
  const id = `own-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`;
  await fsp.mkdir(photoDir(id), { recursive: true });
  await fsp.writeFile(path.join(photoDir(id), 'photo.jpg'), Buffer.from(jpg));
  return id;
});
ipcMain.handle('photo:read', (_e, id) => ({ photo: bytesOf(path.join(photoDir(id), 'photo.jpg')), front: bytesOf(path.join(photoDir(id), 'front.png')), setup: readJson(path.join(photoDir(id), 'setup.json'), null) }));
ipcMain.handle('photo:save', async (_e, id, setup, front) => {
  if (!id.startsWith('own-')) throw new Error('This photo cannot be changed');
  if (front) await fsp.writeFile(path.join(photoDir(id), 'front.png'), Buffer.from(front));
  writeJson(path.join(photoDir(id), 'setup.json'), JSON.stringify(setup, null, 1));
});
ipcMain.handle('photo:remove', (_e, id) => { if (id.startsWith('own-')) return shell.trashItem(photoDir(id)); });
let desk = null, deskTimer = 0, deskQueue = Promise.resolve(); // the hidden sheet the pages are drawn on
const clearDesk = () => { clearTimeout(deskTimer); if (desk && !desk.isDestroyed()) desk.destroy(); desk = null; };
async function drawSheet(html, w, h, scale) {
  clearTimeout(deskTimer);
  const W = Math.min(8000, Math.round(w * scale)), H = Math.min(8000, Math.round(h * scale));
  try {
    if (!desk || desk.isDestroyed()) {
      desk = new BrowserWindow({ show: false, frame: false, width: W, height: H, useContentSize: true, enableLargerThanScreen: true, webPreferences: { offscreen: { deviceScaleFactor: 1 }, sandbox: true, contextIsolation: true } });
      await desk.loadFile(path.join(__dirname, 'shot.html'));
    }
    desk.setContentSize(W, H);
    await desk.webContents.executeJavaScript(`draw(${JSON.stringify(html)}, ${+w}, ${+scale})`);
    const all = await still(desk.webContents), got = all.getSize(), fit = Math.min(got.width / W, got.height / H);
    if (all.isEmpty()) throw new Error('Nothing drawn');
    if (fit < 0.995 && scale > 0.2) return await drawSheet(html, w, h, scale * fit * 0.99); // the system gave a smaller sheet, so draw smaller instead of cutting off
    return all.crop({ x: 0, y: 0, width: W, height: H });
  } catch (e) { clearDesk(); throw e; } finally { deskTimer = setTimeout(clearDesk, 30000); }
}
const onSheet = (...a) => { const r = deskQueue.then(() => drawSheet(...a)); deskQueue = r.catch(() => {}); return r; };
ipcMain.handle('photo:pages', async (_e, ...a) => { const img = await onSheet(...a), size = img.getSize(); return { bytes: img.toBitmap(), w: size.width, h: size.height }; });
ipcMain.handle('mini:make', async (_e, name, id, key, html, w, h) => {
  if (!/^[\w-]+$/.test(id) || !/^\w+$/.test(key)) throw new Error('Bad name');
  const jpg = (await onSheet(html, w, h, 420 / Math.max(w, h))).toJPEG(82), file = `${id}-${key}.jpg`;
  if (!fs.existsSync(path.join(boardDir(name), 'board.json'))) return null; // renamed or deleted meanwhile
  await fsp.mkdir(miniDir(name), { recursive: true }); await fsp.writeFile(path.join(miniDir(name), file), jpg);
  for (const f of await fsp.readdir(miniDir(name))) if (f !== file && f.replace(/-[^-]*$/, '') === id) await fsp.unlink(path.join(miniDir(name), f)).catch(() => {});
  return file;
});

/* ---------- looking titles up for a text list ---------- */
const LOOKUP = /^https:\/\/(letterboxd\.com\/s\/autocompletefilm|www\.goodreads\.com\/book\/auto_complete|openlibrary\.org\/search\.json|www\.wikidata\.org\/w\/api\.php|api\.deezer\.com\/search\/|www\.youtube\.com\/oembed|vimeo\.com\/api\/oembed)/;
ipcMain.handle('find:json', async (_e, url) => {
  if (!LOOKUP.test(url)) throw new Error('Unsupported address');
  let res; try { res = await web().fetch(url, { headers: { Accept: 'application/json,*/*' }, signal: AbortSignal.timeout(12000) }); } catch { return { status: 0 }; }
  const text = await res.text().catch(() => ''), check = /challenge/i.test(res.headers.get('cf-mitigated') || '') || /_cf_chl_opt|<title>\s*Just a moment/i.test(text);
  let json = null; try { json = JSON.parse(text); } catch {}
  return { status: res.status, check, json: res.ok ? json : null };
});
ipcMain.handle('find:links', async (_e, url, part) => { // sites whose search only works as a real page
  if (!/^https:\/\/(hardcover\.app\/search|open\.spotify\.com\/search\/)/.test(url) || !/^\/\w+\/$/.test(part)) throw new Error('Unsupported address');
  const w = new BrowserWindow({ show: false, width: 1280, height: 1000, webPreferences: { partition: WEB, offscreen: true, sandbox: true, contextIsolation: true } });
  w.webContents.setAudioMuted(true); w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  const look = `(() => { const out = [], seen = new Set(); for (const a of document.querySelectorAll('a[href*="${part}"]')) { const u = a.href.split(/[?#]/)[0]; if (seen.has(u)) { const o = out.find((x) => x.url === u); if (o && !o.title) o.title = a.innerText.trim().split('\\n')[0]; continue; } seen.add(u); const row = a.closest('[role=row],li,article') || a.parentElement.parentElement || a, img = a.querySelector('img') || row.querySelector('img'); out.push({ url: u, title: a.innerText.trim().split('\\n')[0] || (img && img.alt) || '', by: [...row.querySelectorAll('a[href*="/artist/"],a[href*="/authors/"]')].map((x) => x.innerText.trim()).filter(Boolean).slice(0, 2).join(', '), thumb: img ? img.currentSrc || img.src : '' }); if (out.length > 9) break; } return { out, html: out.length ? '' : document.documentElement.outerHTML.slice(0, 60000), at: location.href }; })()`;
  try {
    w.loadURL(url).catch(() => {}); let r = { out: [], html: '', at: url };
    for (let i = 0; i < 24; i++) { await new Promise((q) => setTimeout(q, 500)); if (w.webContents.isLoadingMainFrame()) continue; try { r = await w.webContents.executeJavaScript(look); } catch {} if (r.out.length > 1 || (r.out.length && i > 8)) break; }
    return r;
  } finally { w.destroy(); }
});
ipcMain.handle('photo:out', async (_e, name, bytes) => {
  const last = readJson(SETTINGS, {}).photoFolder, dir = last && fs.existsSync(last) ? last : app.getPath('pictures');
  let file = path.join(dir, cleanName(name) + '.jpg'); for (let i = 2; fs.existsSync(file); i++) file = path.join(dir, `${cleanName(name)} ${i}.jpg`);
  const r = await dialog.showSaveDialog(win, { title: 'Save picture', defaultPath: file, filters: [{ name: 'JPEG picture', extensions: ['jpg'] }] });
  if (!r.filePath) return null;
  await fsp.writeFile(r.filePath, Buffer.from(bytes));
  writeJson(SETTINGS, JSON.stringify({ ...readJson(SETTINGS, {}), photoFolder: path.dirname(r.filePath) }));
  return r.filePath;
});
ipcMain.handle('photo:show', (_e, file) => shell.showItemInFolder(file));
ipcMain.handle('page:json', async (_e, url) => {
  if (!/^https:\/\/(www\.youtube\.com\/oembed|vimeo\.com\/api|open\.spotify\.com\/oembed|api\.deezer\.com\/)/.test(url)) throw new Error('Unsupported address');
  const res = await web().fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error('No answer');
  return res.json();
});
ipcMain.handle('page:external', (_e, url) => { if (isWeb(url)) return shell.openExternal(new URL(url).href); });
const handles = (scheme) => { try { return !!app.getApplicationNameForProtocol(scheme + '://'); } catch { return false; } };
ipcMain.handle('page:apps', () => ({ spotify: handles('spotify'), deezer: handles('deezer') }));
ipcMain.handle('page:app', (_e, id) => {
  const m = String(id).match(/^(sp|dz):([a-z]+):([A-Za-z0-9]+)$/); if (!m) return;
  shell.openExternal(m[1] === 'sp' ? `spotify:${m[2]}:${m[3]}` : `deezer://www.deezer.com/${m[2]}/${m[3]}`);
});

/* ---------- embedded pages stay locked down ---------- */
app.on('web-contents-created', (_e, wc) => {
  wc.on('will-attach-webview', (_ev, prefs, params) => {
    if (/\/player\.html#spotify:|^https:\/\/widget\.deezer\.com\//.test(params.src)) prefs.autoplayPolicy = 'no-user-gesture-required';
    delete prefs.preload;
    prefs.nodeIntegration = false;
    prefs.contextIsolation = true;
    prefs.sandbox = true;
    // lets film, video and song tiles be dragged or added with one click; shares nothing with the page
    if (/^https?:/.test(params.src) && !/^https:\/\/widget\.deezer\.com\//.test(params.src)) prefs.preload = path.join(__dirname, 'tiles.js');
  });
  if (wc.getType() !== 'webview') return;
  wc.setWindowOpenHandler(({ url }) => {
    let host = ''; try { host = new URL(url).hostname; } catch {}
    if (/^(accounts\.google\.com|accounts\.spotify\.com|account\.deezer\.com|appleid\.apple\.com|www\.facebook\.com)$/.test(host)) // sign-in windows report back to the page that opened them
      return { action: 'allow', overrideBrowserWindowOptions: { width: 520, height: 720, parent: win, autoHideMenuBar: true, webPreferences: { nodeIntegration: false, contextIsolation: true, sandbox: true } } };
    if (isWeb(url)) wc.loadURL(url).catch(() => {});
    return { action: 'deny' };
  });
  wc.on('context-menu', async (_ev, p) => {
    let tile = ''; try { tile = await wc.executeJavaScriptInIsolatedWorld(999, [{ code: `globalThis.hbAt ? hbAt(${+p.x}, ${+p.y}) : ''` }]); } catch {}
    const send = (what, url) => win.webContents.send('web:add', what, url, wc.getURL());
    const items = [];
    if (isWeb(tile)) items.push({ label: 'Add to board', click: () => send('link', tile) });
    if (p.mediaType === 'image' && isWeb(p.srcURL)) items.push({ label: 'Add picture to board', click: () => send('image', p.srcURL) });
    if (isWeb(p.linkURL) && !tile) items.push({ label: 'Add link to board', click: () => send('link', p.linkURL) });
    items.push({ label: 'Add this page to board', click: () => send('link', wc.getURL()) });
    if (p.selectionText) items.push({ type: 'separator' }, { role: 'copy' });
    if (p.isEditable) items.push({ type: 'separator' }, { role: 'paste' });
    Menu.buildFromTemplate(items).popup({ window: win });
  });
});

app.whenReady().then(() => {
  Menu.setApplicationMenu(null);
  const ua = session.defaultSession.getUserAgent().replace(/\s(Electron|hoverboard)\/\S+/gi, '');
  web().setUserAgent(ua);
  // write "you passed" cookies to disk straight away, so a site does not ask again after a restart
  let flush = 0;
  web().cookies.on('changed', () => { clearTimeout(flush); flush = setTimeout(() => web().cookies.flushStore().catch(() => {}), 1500); });
  for (const s of [web(), session.defaultSession]) s.setPermissionRequestHandler((_wc, perm, cb) => cb(perm === 'fullscreen'));
  // YouTube asks desktop apps to say who is embedding the player
  web().webRequest.onBeforeSendHeaders(
    { urls: ['https://www.youtube.com/embed/*', 'https://player.vimeo.com/video/*'] },
    (d, cb) => cb({ requestHeaders: { ...d.requestHeaders, Referer: 'https://com.hoverboard.desktop/' } }),
  );

  const s = readJson(SETTINGS, {});
  win = new BrowserWindow({
    width: 1440, height: 900, minWidth: 720, minHeight: 480, ...(s.bounds || {}),
    backgroundColor: '#4d4d4d', title: 'Hoverboard', show: false,
    ...(process.platform === 'linux' ? { icon: path.join(__dirname, 'icon.png') } : {}),
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: 'rgba(0,0,0,0)', symbolColor: '#f2f2f2', height: 45 },
    webPreferences: {
      partition: WEB, // cards share the sign-ins made in the side panel
      preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: false,
      webviewTag: true, autoplayPolicy: 'no-user-gesture-required', backgroundThrottling: true,
    },
  });
  if (s.maximized) win.maximize();
  win.once('ready-to-show', () => win.show());
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.webContents.setWindowOpenHandler(({ url }) => { if (isWeb(url)) shell.openExternal(url); return { action: 'deny' }; });
  win.on('close', () => {
    web().cookies.flushStore().catch(() => {});
    try { writeJson(SETTINGS, JSON.stringify({ ...readJson(SETTINGS, {}), bounds: win.getNormalBounds(), maximized: win.isMaximized() })); } catch {}
  });
  win.on('closed', clearDesk);
  win.loadFile(path.join(__dirname, 'index.html'));
});
app.on('window-all-closed', () => app.quit());
