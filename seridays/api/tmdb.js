// SeriDays: small TMDB proxy so the API key stays on the server (Vercel env var TMDB_KEY).
const OK = /^\/(search\/(multi|tv|movie)|tv\/\d+(\/season\/\d+)?|movie\/\d+)$/;
const PASS = ['query', 'language', 'page', 'include_adult', 'append_to_response', 'include_video_language'];

module.exports = async (req, res) => {
  const key = process.env.TMDB_KEY;
  if (!key) { res.status(503).json({ error: 'TMDB_KEY not set' }); return; }
  const u = new URL(req.url, 'http://x');
  const p = u.searchParams.get('p') || '';
  if (!OK.test(p)) { res.status(400).json({ error: 'bad path' }); return; }
  const q = new URLSearchParams();
  PASS.forEach(k => { const v = u.searchParams.get(k); if (v != null) q.set(k, v); });
  const headers = { accept: 'application/json' };
  if (key.length > 40) headers.Authorization = 'Bearer ' + key; else q.set('api_key', key);
  try {
    const r = await fetch('https://api.themoviedb.org/3' + p + '?' + q, { headers });
    res.setHeader('Cache-Control', 's-maxage=21600, stale-while-revalidate=86400');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(r.status).send(await r.text());
  } catch (e) {
    res.status(502).json({ error: 'upstream failed' });
  }
};
