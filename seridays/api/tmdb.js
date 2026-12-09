// SeriDays: small TMDB proxy so the API key stays on the server (Vercel env var TMDB_KEY).
const OK = /^\/(search\/(multi|tv|movie)|tv\/\d+(\/season\/\d+(\/episode\/\d+\/images)?)?|movie\/\d+|trending\/(all|tv|movie)\/(day|week)|discover\/(tv|movie)|watch\/providers\/(tv|movie))$/;
const PASS = ['query', 'language', 'page', 'include_adult', 'append_to_response', 'include_video_language', 'sort_by', 'with_origin_country', 'with_genres', 'without_genres', 'with_original_language', 'first_air_date.gte', 'first_air_date.lte', 'air_date.gte', 'air_date.lte', 'vote_average.gte', 'primary_release_date.gte', 'vote_count.gte', 'watch_region', 'region', 'with_release_type', 'release_date.gte', 'release_date.lte', 'with_watch_providers', 'with_watch_monetization_types', 'include_image_language'];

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
    res.setHeader('Cache-Control', !r.ok ? 'no-store' : u.searchParams.get('view')==='airing' ? 's-maxage=300' : 's-maxage=21600, stale-while-revalidate=86400');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.status(r.status).send(await r.text());
  } catch (e) {
    res.status(502).json({ error: 'upstream failed' });
  }
};
