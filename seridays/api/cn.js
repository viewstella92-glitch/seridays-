// SeriDays: Chinese series ranked by popularity in China (table seridays_cn_heat), matched to TMDB.
const DB = 'https://ailjqgahjjnlhlabooip.supabase.co/rest/v1/seridays_cn_heat';
const ANON = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFpbGpxZ2FoampubGhsYWJvb2lwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA4NDE2MDQsImV4cCI6MjEwNjQxNzYwNH0.Azqdxw-ZxBt8MScsHVtq-us1sRbZsoRY4qIYBRZWkMY'; // public read-only key, same as shim.js
const norm = t => String(t || '').normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
const day = n => new Date(Date.now() + 7 * 36e5 + n * 864e5).toISOString().slice(0, 10);

function pick(row, results) {
  const k = norm(row.title);
  return (results || []).filter(x => {
    if (norm(x.original_name) !== k && norm(x.name) !== k) return false;
    if (x.original_language !== 'zh' && !(x.origin_country || []).includes('CN')) return false;
    const d = x.first_air_date || '';
    return row.kind === 'soon' ? !d || d > day(-3) : !!d && d > day(-200) && d <= day(1);
  }).sort((a, b) => (b.poster_path ? 1 : 0) - (a.poster_path ? 1 : 0) || b.popularity - a.popularity)[0] || null;
}

module.exports = async (req, res) => {
  const key = process.env.TMDB_KEY;
  if (!key) { res.status(503).json({ error: 'TMDB_KEY not set' }); return; }
  const headers = { accept: 'application/json' };
  if (key.length > 40) headers.Authorization = 'Bearer ' + key;
  const tmdb = async (p, q) => {
    const s = new URLSearchParams({ language: 'th-TH', ...q });
    if (key.length <= 40) s.set('api_key', key);
    const r = await fetch('https://api.themoviedb.org/3' + p + '?' + s, { headers });
    if (!r.ok) throw new Error('tmdb ' + r.status);
    return r.json();
  };
  try {
    const r = await fetch(DB + '?select=*', { headers: { apikey: ANON, Authorization: 'Bearer ' + ANON } });
    if (!r.ok) throw new Error('db ' + r.status);
    const rows = await r.json(), miss = [];
    let failed = 0;
    const out = await Promise.all(rows.map(async row => {
      try {
        let show;
        if (row.tmdb_id) {
          show = await tmdb('/tv/' + row.tmdb_id, {});
          show.genre_ids = (show.genres || []).map(g => g.id);
        } else show = pick(row, (await tmdb('/search/tv', { query: row.title })).results);
        if (!show) { miss.push(row.title); return null; }
        if (show.name === show.original_name) {
          try { show.name = (await tmdb('/tv/' + show.id, { language: 'en-US' })).name || show.name; } catch (e) { failed++; }
        }
        const f = ['id', 'name', 'original_name', 'original_language', 'origin_country', 'genre_ids', 'poster_path', 'backdrop_path', 'first_air_date', 'overview', 'vote_average', 'popularity'];
        return { ...Object.fromEntries(f.map(k => [k, show[k]])), kind: row.kind, cn: { rank: row.rank, hd: row.heat_date, book: row.book_wan == null ? null : Number(row.book_wan), bs: row.book_src, bd: row.book_date } };
      } catch (e) { failed++; return null; }
    }));
    const list = k => {
      const L = out.filter(x => x && x.kind === k);
      return { heat: L.filter(x => x.cn.rank).sort((a, b) => a.cn.rank - b.cn.rank), book: L.filter(x => x.cn.book).sort((a, b) => b.cn.book - a.cn.book) };
    };
    res.setHeader('Cache-Control', failed ? 'no-store' : 's-maxage=1800, stale-while-revalidate=86400');
    res.status(200).json({ date: rows.map(x => x.heat_date || '').sort().pop() || '', air: list('air'), soon: list('soon'), miss, failed });
  } catch (e) {
    res.setHeader('Cache-Control', 'no-store');
    res.status(502).json({ error: 'upstream failed' });
  }
};
module.exports.pick = pick;
