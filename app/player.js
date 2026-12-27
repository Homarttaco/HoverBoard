// Spotify's own embed player, started through its published iFrame API.
const uri = location.hash.slice(1), [, kind, id] = uri.split(':');
const plain = () => location.replace(`https://open.spotify.com/embed/${kind}/${id}`);
window.onSpotifyIframeApiReady = (api) => api.createController(document.getElementById('p'), { uri, width: '100%', height: 152 }, (c) => {
  let started = false;
  const go = () => { if (!started) { started = true; c.play(); } };
  c.addListener('ready', () => { document.title = 'player ready'; go(); });
});
const s = document.createElement('script');
s.src = 'https://open.spotify.com/embed/iframe-api/v1'; s.onerror = plain;
document.body.append(s);
