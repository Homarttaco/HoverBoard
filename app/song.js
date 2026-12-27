'use strict';
/* Music files. A dropped song plays from its own file at once, then turns into its Deezer or Spotify card when it is found there. */
const tidySong = (t) => String(t || '').replace(/_/g, ' ').replace(/\s*[([][^)\]]*\b(official|video|audio|lyrics?|visuali[sz]er|remaster(?:ed)?|explicit|clean|hd|hq|4k|\d{3} ?kbps|feat\.?|ft\.?|with|prod\.?)\b[^)\]]*[)\]]/gi, '').replace(/\s+[-–]\s+(?:\d{4}\s+)?(?:remaster(?:ed)?|mono|stereo|single version|radio edit)\b.*$/i, '').replace(/\s+(?:feat\.?|ft\.?)\s+.*$/i, '').replace(/\s+/g, ' ').trim();
function songWays(file, tag) { // the ways to read a song's name, from its tags first and its file name after
  const ways = [], put = (title, by = '') => { title = tidySong(title); by = by.replace(/\s+/g, ' ').trim(); if (title && !ways.some((w) => w.title === title && w.by === by)) ways.push(by ? { title, by } : { title, by: '' }); };
  const main = (a) => a.split(/\s*(?:;|\/|,|\bfeat\.?|\bft\.?|\s&\s|\sx\s)\s*/i)[0];
  if (tag.title && !/^(track|piste|titel|audio)\s*\d*$/i.test(tag.title)) { if (tag.by && !/^(unknown|various|artiste inconnu)/i.test(tag.by)) { put(tag.title, tag.by); put(tag.title, main(tag.by)); } else { const d = tidySong(tag.title).split(/\s+[-–—]\s+/); if (d.length === 2) { put(d[1], d[0]); put(d[0], d[1]); } else put(tag.title); } if (ways.length) return ways; }
  const bare = tidySong(baseName(file).replace(/\.\w+$/, '')).replace(/^\(?(?:0\d{1,2}|\d{1,3}(?=[-.]\d{1,2}\b|\)|\s*[-–.]))\)?(?:[-.]\d{1,2}\b)?\s*(?:[-–.)]\s*)?/, ''), d = bare.split(/\s+[-–—]\s+/);
  if (d.length >= 2) { const l = d.filter((x) => !/^\d{1,3}$/.test(x)); put(l.at(-1), l[0]); put(l[0], l.at(-1)); }
  put(bare); put(bare.replace(/^\d{1,2}\s+(?=\D)/, '')); return ways; // "12 Hello" may be track 12, but "99 Luftballons" is a name
}
async function songItem(file, src) { // the card for the file itself
  const name = board; try { src = src || (await hb.media.copy(name, file)).src; } catch { return null; }
  const tag = await hb.media.song(name, src).catch(() => ({})), w = songWays(file, tag)[0];
  const it = { id: uid(), type: 'link', fmt: FMT, music: 'Music file', sound: true, audio: src, file: baseName(file), host: '', title: (tag.title || w?.title || baseName(file)).slice(0, 200), w: 200, h: 262 };
  if (tag.by || w?.by) it.by = tag.by || w.by; for (const k of ['image', 'date', 'secs']) if (tag[k]) it[k] = tag[k]; delete it.h; return it;
}
async function matchSongs(ids, asked) {
  const name = board, todo = [...ids], got = {}; let none = 0, done = 0;
  if (!navigator.onLine) return toast(ids.length === 1 ? 'No internet connection, so this song plays from your file. Select it and choose Find online later.' : 'No internet connection, so these songs play from your files. Select them and choose Find online later.');
  toast(ids.length === 1 ? 'Looking for this song on Deezer and Spotify.' : `Looking for ${ids.length} songs on Deezer and Spotify.`);
  const work = async () => { for (let id; (id = todo.shift()) && name === board; ) {
    const it = get(id); if (!it?.audio) continue; let c = null;
    try { c = await List.song(songWays(it.file || it.audio, { title: it.title, by: it.by }), it.secs); } catch {}
    const cur = get(id); if (name !== board || !cur?.audio) continue; done++;
    if (!c) { none++; continue; }
    if (playing?.id === id) hush();
    const { was, to, ...own } = cur; cur.was = own; delete cur.audio; delete cur.file; delete cur.secs; Object.assign(cur, { url: c.url, host: hostOf(c.url), clip: musicId(c.url) || '', music: SERVICE[musicId(c.url)?.split(':')[0]] || c.site, title: c.title, by: c.by || cur.by });
    got[c.site] = (got[c.site] || 0) + 1; await fillCard(cur, null, { quiet: true, hint: cur.by });
    const now = get(id); if (now && !now.image && c.thumb) { try { const s = (await hb.media.url(name, c.thumb, c.url)).src; if (name === board && get(id)) { get(id).image = s; amend(); } } catch {} }
    if (ids.length > 3 && todo.length) toast(`Looking for songs, ${done} of ${ids.length}.`);
  } };
  await Promise.all([work(), work(), work()]); if (name !== board) return; drawTools();
  const found = Object.entries(got), n = ids.length;
  if (!found.length) return toast(n === 1 ? `This song was not found online, so it plays from your own file${asked ? '' : '. It is copied into the board'}.` : 'None of these songs was found online, so they play from your own files.');
  toast(n === 1 ? `Found on ${found[0][0]}. If it is the wrong song, choose Back to my file.` : `Found ${found.map(([s, k]) => `${k} on ${s}`).join(' and ')}.${none ? ` ${none} ${none === 1 ? 'was' : 'were'} not found and ${none === 1 ? 'plays' : 'play'} from your own ${none === 1 ? 'file' : 'files'}.` : ''}`);
}
/* one song at a time, straight from the file */
let playing = null;
function hush() { if (!playing) return; const p = playing; playing = null; p.a.pause(); p.a.removeAttribute('src'); p.a.load(); p.cover.classList.remove('live'); }
function playFile(it, n, cover, button) {
  const bar = el('b', 'prog', cover); let wait = 0, kept = false;
  const start = () => {
    clearTimeout(wait); if (playing?.id === it.id) return; hush(); const a = new Audio(fileUrl(it.audio)), me = playing = { id: it.id, a, cover }; cover.classList.add('live');
    a.ontimeupdate = () => { if (a.duration) bar.style.width = (a.currentTime / a.duration) * 100 + '%'; };
    a.onended = () => { if (playing === me) hush(); bar.style.width = '0'; kept = false; };
    a.onerror = async () => { if (playing !== me) return; hush(); kept = false; toast((await hb.media.exists(board, it.audio)) ? `${it.file || 'This file'} uses a format that cannot play here. Choose Find online, or convert it to MP3.` : `${it.file || 'This file'} is missing from the board folder.`); };
    a.play().catch(() => {});
  };
  n.root.onpointerenter = () => { if (!drag && get(it.id)?.sound && !playing) wait = setTimeout(start, 350); };
  n.root.onpointerleave = () => { clearTimeout(wait); if (!kept && playing?.id === it.id) hush(); };
  button.onclick = () => { if (playing?.id === it.id && kept) { kept = false; hush(); } else { kept = true; start(); } }; // clicked: keeps playing until clicked again
}
