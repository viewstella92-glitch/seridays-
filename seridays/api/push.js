// SeriDays: new-episode push notifications. Called every 15 min by Supabase pg_cron (?k=CRON_SECRET),
// or with ?test=<endpoint> to send a test notification to one registered device.
const webpush = require('web-push');
const SB = 'https://ailjqgahjjnlhlabooip.supabase.co/rest/v1/';
const AK = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFpbGpxZ2FoampubGhsYWJvb2lwIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA4NDE2MDQsImV4cCI6MjEwNjQxNzYwNH0.Azqdxw-ZxBt8MScsHVtq-us1sRbZsoRY4qIYBRZWkMY';
const H = { apikey: AK, Authorization: 'Bearer ' + AK, 'Content-Type': 'application/json' };
const sb = async (path, opt = {}) => { const r = await fetch(SB + path, { ...opt, headers: { ...H, ...(opt.headers || {}) } }); if (!r.ok) throw new Error('sb ' + r.status + ' ' + (await r.text()).slice(0, 120)); const t = await r.text(); return t ? JSON.parse(t) : null; };
const j = async (u, o) => { const r = await fetch(u, o); if (!r.ok) throw new Error(u.split('?')[0] + ' ' + r.status); return r.json(); };
const BKK = 7 * 3600e3;

async function nextAir(src) {
  // returns {at: ms epoch, ep: number} or null
  if (src.p === 'tmdb') {
    const [t, n] = String(src.id).split('/'); if (t !== 'tv') return null;
    const k = process.env.TMDB_KEY, auth = k.length > 40 ? { headers: { Authorization: 'Bearer ' + k } } : null;
    const s = await j('https://api.themoviedb.org/3/tv/' + n + (auth ? '' : '?api_key=' + k), auth || undefined);
    const N = s.next_episode_to_air; if (!N || !N.air_date) return null;
    // TMDB gives a date only: assume 18:00 Bangkok
    return { at: Date.parse(N.air_date + 'T18:00:00+07:00'), ep: N.episode_number, se: N.season_number };
  }
  if (src.p === 'tvmaze') {
    const s = await j('https://api.tvmaze.com/shows/' + src.id + '?embed=nextepisode');
    const N = s._embedded && s._embedded.nextepisode; if (!N) return null;
    return { at: N.airstamp ? Date.parse(N.airstamp) : Date.parse(N.airdate + 'T18:00:00+07:00'), ep: N.number, se: N.season };
  }
  if (src.p === 'anilist') {
    const r = await j('https://graphql.anilist.co', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify({ query: 'query($id:Int){Media(id:$id){nextAiringEpisode{airingAt episode}}}', variables: { id: Number(src.id) } }) });
    const N = r.data.Media.nextAiringEpisode; if (!N) return null;
    return { at: N.airingAt * 1000, ep: N.episode };
  }
  return null;
}

async function sendAll(subs, payload) {
  let ok = 0;
  await Promise.all(subs.map(async s => {
    try { await webpush.sendNotification(s.sub, JSON.stringify(payload), { TTL: 6 * 3600 }); ok++; }
    catch (e) { if (e.statusCode === 404 || e.statusCode === 410) { try { await sb('seridays_push?endpoint=eq.' + encodeURIComponent(s.endpoint), { method: 'DELETE' }); } catch (x) {} } }
  }));
  return ok;
}

module.exports = async (req, res) => {
  const u = new URL(req.url, 'http://x');
  webpush.setVapidDetails('mailto:noreply@seridays.app', process.env.VAPID_PUBLIC, process.env.VAPID_PRIVATE);
  try {
    const test = u.searchParams.get('test');
    if (test) {
      const subs = await sb('seridays_push?select=endpoint,sub&endpoint=eq.' + encodeURIComponent(test));
      if (!subs.length) { res.status(404).json({ error: 'device not registered' }); return; }
      const ok = await sendAll(subs, { title: '🔔 SeriDays', body: 'แจ้งเตือนใช้งานได้แล้ว! ตอนใหม่ออกเมื่อไหร่จะเด้งบอกตรงนี้', url: '/' });
      res.status(200).json({ sent: ok }); return;
    }
    if (u.searchParams.get('k') !== process.env.CRON_SECRET) { res.status(401).json({ error: 'unauthorized' }); return; }
    const now = Date.now();
    const [docs, sched, subs] = await Promise.all([
      sb('seridays_docs?select=id,data&id=like.s_*'),
      sb('seridays_push_sched?select=*'),
      sb('seridays_push?select=endpoint,sub'),
    ]);
    const S = Object.fromEntries((sched || []).map(x => [x.id, x]));
    const shows = (docs || []).map(r => ({ id: r.id, d: (r.data || {}).d || {} }))
      .filter(x => x.d.src && x.d.kind !== 'movie' && ['Watching', 'Waiting', 'Planned', 'Paused'].includes(x.d.status || 'Watching'));
    const out = { shows: shows.length, refreshed: 0, sent: [] };
    // 1) send for episodes that aired in the last 24h and were not sent yet
    if (subs && subs.length) {
      for (const x of shows) {
        const c = S[x.id]; if (!c || !c.next_at || !c.ep) continue;
        const at = Date.parse(c.next_at); if (at > now || now - at > 24 * 3600e3) continue;
        const k = x.id + '|' + c.ep + '|' + c.next_at.slice(0, 10);
        try { await sb('seridays_push_sent', { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ k }) }); } catch (e) { continue; } // already sent
        const ok = await sendAll(subs, { title: '🔴 ' + x.d.title, body: 'ตอนที่ ' + c.ep + ' มาแล้ว! แตะเพื่อเปิดดู', url: '/?open=' + encodeURIComponent(String(x.d.id || x.id.slice(2))), tag: x.id });
        out.sent.push({ id: x.id, ep: c.ep, ok });
      }
    }
    // 2) refresh next-air cache (each show at most every 6h, max 20 per run)
    const stale = shows.filter(x => { const c = S[x.id]; return !c || !c.checked_at || now - Date.parse(c.checked_at) > 6 * 3600e3 || (c.next_at && Date.parse(c.next_at) <= now); }).slice(0, 20);
    await Promise.all(stale.map(async x => {
      try {
        const n = await nextAir(x.d.src);
        const row = { id: x.id, next_at: n ? new Date(n.at).toISOString() : null, ep: n ? n.ep : null, checked_at: new Date().toISOString() };
        await sb('seridays_push_sched?on_conflict=id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates' }, body: JSON.stringify(row) });
        S[x.id] = row; out.refreshed++;
      } catch (e) {}
    }));
    res.status(200).json(out);
  } catch (e) { res.status(500).json({ error: e.message }); }
};
