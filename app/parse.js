/* Turns a web page's HTML into the few facts a preview card needs. */
function videoId(url) {
  let u; try { u = new URL(url); } catch { return null; }
  const h = u.hostname.replace(/^(www|m|music)\./, '');
  let m;
  if (h === 'youtu.be') m = u.pathname.match(/^\/([\w-]{11})/);
  else if (h === 'youtube.com' || h === 'youtube-nocookie.com') m = u.pathname === '/watch' ? [0, u.searchParams.get('v')] : u.pathname.match(/^\/(?:embed|shorts|live)\/([\w-]{11})/);
  if (m && /^[\w-]{11}$/.test(m[1] || '')) return 'yt:' + m[1];
  if (!m && h === 'youtube.com' && u.pathname === '/playlist' && /^[\w-]{10,}$/.test(u.searchParams.get('list') || '')) return 'yl:' + u.searchParams.get('list');
  if (h === 'vimeo.com' || h === 'player.vimeo.com') { m = u.pathname.match(/\/(\d{6,})(?:\/|$)/); if (m) return 'vi:' + m[1]; }
  return null;
}

/* Spotify and Deezer links, in any of their language versions. */
function musicId(url) {
  let u; try { u = new URL(url); } catch { return null; }
  const h = u.hostname.replace(/^www\./, '');
  let m;
  if (h === 'open.spotify.com' && (m = u.pathname.match(/^\/(?:intl-[a-z-]+\/)?(?:embed\/)?(track|album|playlist|artist|episode|show)\/([A-Za-z0-9]{22})\/?$/))) return `sp:${m[1]}:${m[2]}`;
  if (h === 'deezer.com' && (m = u.pathname.match(/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(track|album|playlist|artist|show|podcast|episode)\/(\d+)\/?$/i))) return `dz:${m[1] === 'show' ? 'podcast' : m[1]}:${m[2]}`;
  return null;
}

/* The one thing on the other end of a link or picture that Hoverboard has a card for, as a clean address. */
function knownLink(u) {
  u = String(u || '').trim();
  const sp = u.match(/^spotify:(track|album|playlist|artist|episode|show):([A-Za-z0-9]{22})$/);
  if (sp) return `https://open.spotify.com/${sp[1]}/${sp[2]}`;
  if (!/^https?:\/\//i.test(u)) return '';
  const thumb = u.match(/^https?:\/\/i\d?\.ytimg\.com\/(?:vi|vi_webp|an_webp)\/([\w-]{11})\//);
  if (thumb) return 'https://www.youtube.com/watch?v=' + thumb[1];
  if (videoId(u) || musicId(u)) return u;
  const book = u.match(/^https?:\/\/(?:www\.)?goodreads\.com\/(?:[a-z]{2}\/)?book\/show\/[\w.-]+/i) || u.match(/^https?:\/\/(?:www\.)?openlibrary\.org\/(?:works|books)\/OL\w+/i);
  if (book) return book[0];
  const hard = u.match(/^https?:\/\/(?:www\.)?hardcover\.app\/books\/([\w%.-]+)/i); // any tab of a book leads to the book
  if (hard) return `https://hardcover.app/books/${hard[1]}`;
  const film = u.match(/^https?:\/\/(?:www\.)?letterboxd\.com\/(?:[\w-]+\/)?film\/([\w-]+)/i);
  if (film) return `https://letterboxd.com/film/${film[1]}/`;
  return /^https?:\/\/(boxd\.it|link\.deezer\.com|deezer\.page\.link|spotify\.link)\/\w/i.test(u) ? u : '';
}

/* Channel, length, views and age from a YouTube watch page. */
function parseVideo(html, id) {
  if (!html.includes(`"videoId":"${id}"`) && !html.includes('watch?v=' + id)) return {};
  const one = (re) => (html.match(re) || [])[1] || '';
  const pic = one(/"videoOwnerRenderer":\{"thumbnail":\{"thumbnails":\[\{"url":"([^"]+)"/).replace(/\\u0026/g, '&').replace(/=s\d+-/, '=s176-');
  return {
    secs: +one(/"lengthSeconds":"(\d+)"/) || 0, views: +one(/"viewCount":"(\d+)"/) || 0,
    date: one(/"(?:publishDate|uploadDate)":"(\d{4}-\d\d-\d\d[^"]*)"/), avatar: /^https:\/\//.test(pic) ? pic : '',
  };
}

/* Artist from Spotify's embed page: its data block first, then its visible links. */
function parseSpotify(html) {
  let e = null;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  try { e = JSON.parse(doc.getElementById('__NEXT_DATA__').textContent).props.pageProps.state.data.entity; } catch {}
  const names = (e?.artists || []).map((a) => a?.name).filter(Boolean);
  const links = [...new Set([...doc.querySelectorAll('a[href*="/artist/"]')].map((a) => a.textContent.trim()).filter(Boolean))].slice(0, 4);
  return { by: names.join(', ') || (typeof e?.subtitle === 'string' ? e.subtitle : '') || links.join(', '), explicit: !!e?.isExplicit, date: (String(e?.releaseDate?.isoString || '').match(/^\d{4}-\d\d-\d\d/) || [''])[0] };
}

/* A security check or cookie question standing in front of the real page. */
function isCheck(html, url) {
  let u = null; try { u = new URL(url); } catch {}
  if (u && /^consent\./.test(u.hostname)) return true;
  if (/_cf_chl_opt|cf-challenge-running|id="challenge-(form|running|error-text)"/.test(html)) return true;
  const t = (html.match(/<title[^>]*>([^<]*)/i) || [])[1] || '';
  return /^\s*(just a moment|attention required|security check|before you continue|verify(ing)? you are human|checking your browser|are you a robot)/i.test(t);
}

/* Hardcover has no book data for other apps to read, and its preview picture is not the cover, so take both from the page. */
function parseHardcover(doc, abs) {
  const own = (doc.querySelector('meta[property="og:title"]')?.content || '').replace(/\s+[-–|]\s+Hardcover.*$/i, '').trim().toLowerCase();
  const body = doc.body.cloneNode(true); for (const n of body.querySelectorAll('script,style,noscript,template')) n.remove();
  const said = body.textContent.replace(/\s+/g, ' ');
  const covers = [...body.querySelectorAll('img')].map((i) => {
    const small = abs(i.getAttribute('src') || (i.getAttribute('srcset') || '').split(/[\s,]/)[0] || i.getAttribute('data-src') || '');
    let full = ''; try { full = new URL(small).searchParams.get('url') || small; } catch {}
    const w = +(small.match(/[?&]width=(\d+)/) || [])[1], h = +(small.match(/[?&]height=(\d+)/) || [])[1];
    return { small, full, alt: (i.getAttribute('alt') || '').toLowerCase(), tall: w && h ? h > w * 1.15 : null };
  }).filter((c) => /^https:\/\/[\w-]+\.hardcover\.app\//.test(c.full) && !/\/static\/|avatar|\/users?\//i.test(c.full) && c.tall !== false);
  const c = covers.find((x) => own && x.alt.includes(own)) || covers.find((x) => x.tall) || covers[0];
  const who = []; for (const a of body.querySelectorAll('a[href*="/authors/"]')) { const t = a.textContent.replace(/\s+/g, ' ').trim(); if (t && !who.includes(t)) who.push(t); if (who.length) break; }
  const stars = said.match(/([0-5]\.\d)\d?[^\d]{0,40}?[\d,]+\s*ratings?/i) || said.match(/average\s*(?:rating)?[^\d]{0,12}([0-5]\.\d)/i);
  return {
    by: who[0] || '', year: (said.match(/([12]\d{3})\s*[•·|,]?\s*[\d,]+\s*pages/i) || [])[1] || '', rating: stars ? `${stars[1]} / 5` : '',
    poster: c ? c.full : '', poster2: c && c.small !== c.full ? c.small : '',
  };
}

function parsePage(html, url) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const meta = (...names) => {
    for (const n of names) {
      const v = doc.querySelector(`meta[property="${n}"],meta[name="${n}"]`)?.getAttribute('content')?.trim();
      if (v) return v;
    }
    return '';
  };
  const abs = (u) => { try { const r = new URL(u, url); return /^https?:$/.test(r.protocol) ? r.href : ''; } catch { return ''; } };
  const host = (() => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } })();
  const text = (s) => { const d = new DOMParser().parseFromString(String(s || ''), 'text/html'); return d.body.textContent.replace(/\s+/g, ' ').trim(); };
  const out = {
    url, host, film: false,
    title: meta('og:title', 'twitter:title') || doc.title.trim() || host,
    text: meta('og:description', 'twitter:description', 'description'),
    image: abs(meta('og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src')) || '',
    clip: videoId(url) || '',
  };
  if (!meta('og:image', 'twitter:image', 'og:image:secure_url')) out.image = '';

  let movie = null, book = null;
  for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const j = JSON.parse(s.textContent.replace(/\/\*\s*<!\[CDATA\[\s*\*\/|\/\*\s*\]\]>\s*\*\//g, ''));
      const all = [].concat(j, j['@graph'] || []);
      movie = all.find((o) => o && [].concat(o['@type']).some((t) => /^(Movie|TVSeries)$/.test(t))) || movie;
      book = all.find((o) => o && [].concat(o['@type']).includes('Book')) || book;
    } catch {}
  }
  const onBoxd = host === 'letterboxd.com' && /^\/film\//.test(new URL(url).pathname);
  const names = (v) => [].concat(v || []).map((p) => (typeof p === 'string' ? p : p?.name)).filter(Boolean).slice(0, 2).map(text).join(', ');
  const isBook = !movie && !onBoxd && (book || /^books?(\.book)?$/i.test(meta('og:type')) || /^https?:\/\/(?:www\.)?(?:goodreads\.com\/(?:[a-z]{2}\/)?book\/show|openlibrary\.org\/(?:works|books)|hardcover\.app\/books|babelio\.com\/livres)\//i.test(url));
  if (isBook) {
    book = book || {};
    out.book = true;
    if (book.name) out.title = text(book.name);
    const hard = host === 'hardcover.app' ? parseHardcover(doc, abs) : null;
    const by = !hard && out.title.match(/^(.*?)\s+(?:by|de)\s+([^|]+?)\s*(?:\|.*)?$/i);
    out.by = names(book.author) || (/^https?:/.test(meta('book:author', 'books:author')) ? '' : meta('book:author', 'books:author')) || (!book.name && by ? by[2] : '');
    if (!book.name && by) out.title = by[1];
    out.title = out.title.replace(/\s+[-–|]\s+(Goodreads|Open Library|Babelio|Hardcover).*$/i, '').trim();
    out.date = (String(book.datePublished || meta('book:release_date', 'books:release_date')).match(/^\d{4}(-\d\d(-\d\d)?)?/) || [''])[0];
    out.year = out.date.slice(0, 4) || (doc.body?.textContent.match(/First published (?:in )?(?:[A-Z][a-z]+ (?:\d{1,2}, )?)?([12]\d{3})/) || [])[1] || '';
    const r = book.aggregateRating; if (r?.ratingValue) out.rating = `${(+r.ratingValue).toFixed(1)} / ${r.bestRating || 5}`;
    const p = [].concat(book.image || [])[0];
    out.poster = (p && abs(typeof p === 'string' ? p : p.url || p.contentUrl)) || out.image;
    if (hard) Object.assign(out, hard);
  }
  if (movie || onBoxd) {
    movie = movie || {};
    out.film = true;
    const y = out.title.match(/\((\d{4})\)/);
    out.year = y ? y[1] : (String(movie.datePublished || movie.dateCreated || movie.releasedEvent?.[0]?.startDate || '').match(/\d{4}/) || [''])[0];
    out.date = (String(movie.datePublished || movie.releasedEvent?.[0]?.startDate || '').match(/^\d{4}-\d\d-\d\d/) || [''])[0];
    if (movie.name) out.title = text(movie.name);
    out.title = out.title.replace(/\s*\(\d{4}\).*$/, '').replace(/\s+[-–|•]\s+(Letterboxd|IMDb).*$/i, '').trim();
    out.director = names(movie.director) || (/direct/i.test(meta('twitter:label1')) ? meta('twitter:data1') : '');
    const r = movie.aggregateRating;
    if (r?.ratingValue) out.rating = `${(+r.ratingValue).toFixed(1)} / ${r.bestRating || (host.includes('imdb') ? 10 : 5)}`;
    else { const m = meta('twitter:data2').match(/([\d.]+) out of (\d+)/); if (m) out.rating = `${(+m[1]).toFixed(1)} / ${m[2]}`; }
    const p = [].concat(movie.image || [])[0];
    out.poster = p ? abs(typeof p === 'string' ? p : p.url) : '';
    const t = html.match(/(?:https?:)?\/\/(?:www\.)?youtube(?:-nocookie)?\.com\/(?:embed\/|watch\?v=)([\w-]{11})/);
    if (t) out.clip = 'yt:' + t[1];
  }
  out.title = text(out.title); out.text = text(out.text);
  return out;
}
