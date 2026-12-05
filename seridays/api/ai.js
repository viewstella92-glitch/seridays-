// AI recommendations: Google Gemini if GEMINI_API_KEY is set, otherwise Vercel AI Gateway (AI_GATEWAY_API_KEY or the deployment's OIDC token)
const MODEL = process.env.AI_MODEL || 'anthropic/claude-haiku-5.5';

function token(req) {
  return process.env.AI_GATEWAY_API_KEY || req.headers['x-vercel-oidc-token'] || process.env.VERCEL_OIDC_TOKEN || '';
}

async function gemini(system, user, max, mo, tc) {
  const m = mo || process.env.GEMINI_MODEL || 'gemini-flash-latest';
  const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + m + ':generateContent', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: { temperature: 0.9, maxOutputTokens: Math.max(max || 2500, 6000), ...(tc ? { thinkingConfig: tc } : {}) } })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j.error && j.error.message) || ('gemini ' + r.status));
  const parts = (((j.candidates || [])[0] || {}).content || {}).parts || [];
  return parts.filter(p => !p.thought).map(p => p.text || '').join('');
}

async function chat(req, system, user, max) {
  if (process.env.GEMINI_API_KEY) return gemini(system, user, max);
  const r = await fetch('https://ai-gateway.vercel.sh/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token(req) },
    body: JSON.stringify({ model: MODEL, max_tokens: max || 2500, temperature: 0.9,
      messages: [{ role: 'system', content: system }, { role: 'user', content: user }] })
  });
  const j = await r.json().catch(() => ({}));
  const er = Array.isArray(j) ? (j[0] || {}).error : j.error;
  if (!r.ok) throw new Error((er && (er.message || er.type)) || ('gateway ' + r.status));
  return (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
}

const cut = (a, n) => (Array.isArray(a) ? a : []).slice(0, n).map(x => String(x).slice(0, 140));

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  try {
    const ref = String(req.headers.origin || req.headers.referer || '');
    if (req.method === 'POST' && ref && !/seridays[\w-]*\.vercel\.app|localhost/.test(ref)) return res.status(403).json({ error: 'forbidden' });
    if (req.method === 'GET' && req.query && req.query.bench) {
      const out = [];
      const cfgs = [['gemini-flash-lite-latest', { thinkingBudget: 0 }], ['gemini-flash-lite-latest', { thinkingLevel: 'low' }], ['gemini-3.1-flash-lite', null], ['gemini-flash-latest', { thinkingLevel: 'low' }], ['gemini-3.8-flash', { thinkingLevel: 'low' }]];
      await Promise.all(cfgs.map(async ([mo, tc]) => { const t0 = Date.now(); try { const t = await gemini('You recommend TV shows. Output only JSON {"items":[{"t":"title","why":"thai reason"}]}', 'I loved Solo Leveling and Love Between Fairy and Devil. Give 10 recommendations.', 2500, mo, tc); out.push({ mo, tc, ms: Date.now() - t0, n: (t.match(/"t"/g) || []).length }); } catch (e) { out.push({ mo, tc, ms: Date.now() - t0, err: String(e.message).slice(0, 120) }); } }));
      return res.status(200).json(out);
    }
    if (req.method === 'GET') {
      const t = await chat(req, 'Reply with one word.', 'ping', 10);
      return res.status(200).json({ ok: true, via: process.env.GEMINI_API_KEY ? 'gemini' : 'gateway', t });
    }
    let b = req.body;
    if (typeof b === 'string') { try { b = JSON.parse(b); } catch (e) { b = {}; } }
    b = b || {};
    const lib = (Array.isArray(b.lib) ? b.lib : []).slice(0, 120).map(x => String(x).slice(0, 90));
    const n = Math.min(Math.max(Number(b.n) || 10, 3), 15);
    const today = new Date().toISOString().slice(0, 10);
    const system = `You are a sharp, taste-aware TV/anime recommender for a Thai viewer. Today is ${today}.
Viewer taste (stated): mostly watches NEW or CURRENTLY AIRING, trending anime, Chinese dramas and Korean dramas; Western shows sometimes if they're really fun; does NOT watch Thai dramas (never recommend Thai shows). Also likes catching must-see older titles that match their taste.
Rules:
- Infer finer taste (genres, tone, tropes) from their library: titles they rated high (★4-5) or finished matter most; dropped (Dropped) or low-rated titles and the "not interested" list show what to avoid — avoid similar ones too.
- Never recommend anything in the library, not-interested, or already-shown lists (match across languages/alt titles).
- Mix: ~60% recent (prefer titles from the LIVE list when given) (aired within the last ~18 months or airing now/upcoming), ~40% older gems. Mostly anime / C-drama / K-drama, at most 1-2 Western. Mostly TV series; a movie only if exceptional.
- Only real titles that exist. Use the official English (or romanized) title that TMDB would use.
- "why": one short, specific Thai sentence (<= 90 chars) tying it to their taste, e.g. referencing a show they liked. Natural casual Thai.
Output ONLY JSON: {"items":[{"t":"English title","o":"original title","k":"tv"|"movie","y":year,"c":"KR|CN|JP|US|...","why":"..."}]}`;
    const user = `Library (title | status | my rating):
${lib.join('\n') || '(empty)'}

${Array.isArray(b.fresh) && b.fresh.length ? 'LIVE list of titles that are new / airing now / upcoming and trending right now (from TMDB today — your own knowledge may be outdated, so pick the "recent" share mainly from here, choosing ones that fit my taste; for these use the original/English title as written):\n' + cut(b.fresh, 80).join('\n') + '\n\n' : ''}Not interested (avoid these and similar): ${cut(b.nope, 150).join('; ') || '-'}
Already WATCHED by me outside the app (never recommend these; use them as extra taste signal): ${cut(b.watched, 150).join('; ') || '-'}
Already shown (don't repeat): ${cut(b.seen, 200).join('; ') || '-'}
${b.mood ? 'Right now I am in the mood for: ' + String(b.mood).slice(0, 120) + '\n' : ''}Give ${n} recommendations.`;
    const t = await chat(req, system, user, 2500);
    const m = t.match(/\{[\s\S]*\}/);
    let items = [];
    try { items = (JSON.parse(m ? m[0] : t).items || []); } catch (e) { items = []; }
    items = items.filter(x => x && x.t).slice(0, n).map(x => ({
      t: String(x.t).slice(0, 120), o: String(x.o || '').slice(0, 120), k: x.k === 'movie' ? 'movie' : 'tv',
      y: Number(x.y) || null, c: String(x.c || '').slice(0, 4), why: String(x.why || '').slice(0, 160)
    }));
    res.status(200).json({ items });
  } catch (e) {
    res.status(500).json({ error: String(e.message || e) });
  }
};
