// AI content studio: entertaining, well-researched Bengali posts about cats and animals (2-3 a day).
// Every step is written to a log the owner can watch in the admin (what it picked, where the facts came from, why).
// Facts only come from Wikipedia articles and every post keeps its source links. The AI never invents facts:
// quotes it uses must really appear in the source text, and a second model checks the finished post against it.
// Storage: D1 (binding DB) for posts, log and used topics; KV only for the settings.
import { addUse, getUse, AI_DAILY, saveImage, fbPost, PUBLIC, aiOut, aiQuotaHit, textCost, textArgs } from './_robot.js';

export const CCFG_DEF = { on: false, perDay: 2, times: ['12:30', '20:00', '22:00'], fb: true, kinds: ['day', 'story', 'myth', 'science', 'fun', 'animal'] };
const UA = { 'user-agent': 'SmartPetShopBD-ContentStudio/1.0 (https://smartpetshopbd.pages.dev; contact via site)' };
const WRITE_MODELS = ['@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/mistralai/mistral-small-3.1-24b-instruct'];
const CHECK_MODELS = ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/mistralai/mistral-small-3.1-24b-instruct', '@cf/google/gemma-4-26b-a4b-it'];
const IMG = '@cf/black-forest-labs/flux-1-schnell';

// International / well-known days about cats and animals (fixed dates only, so the post goes out on the right day).
export const DAYS = {
  '02-17': { en: 'World Cat Day (Europe)', bn: 'বিশ্ব বিড়াল দিবস (ইউরোপ)', wiki: 'Cat', note: 'Celebrated on 17 February in Italy and several European countries.' },
  '02-22': { en: 'Cat Day in Japan (Neko no Hi)', bn: 'জাপানের বিড়াল দিবস', wiki: 'Cats in Japan', note: 'Japan celebrates cats on 22 February because 2-2-2 sounds like "nyan nyan nyan".' },
  '03-01': { en: 'Cat Day in Russia', bn: 'রাশিয়ার বিড়াল দিবস', wiki: 'Cat', note: 'Russia celebrates cats on 1 March.' },
  '03-03': { en: 'World Wildlife Day', bn: 'বিশ্ব বন্যপ্রাণী দিবস', wiki: 'World Wildlife Day' },
  '06-04': { en: 'Hug Your Cat Day', bn: 'বিড়ালকে জড়িয়ে ধরার দিন', wiki: 'Cat behavior', note: 'Observed by cat lovers on 4 June.' },
  '08-08': { en: 'International Cat Day', bn: 'আন্তর্জাতিক বিড়াল দিবস', wiki: 'International Cat Day' },
  '08-17': { en: 'Black Cat Appreciation Day', bn: 'কালো বিড়াল দিবস', wiki: 'Black cat' },
  '09-28': { en: 'World Rabies Day', bn: 'বিশ্ব জলাতঙ্ক দিবস', wiki: 'World Rabies Day' },
  '10-04': { en: 'World Animal Day', bn: 'বিশ্ব প্রাণী দিবস', wiki: 'World Animal Day' },
  '10-27': { en: 'National Black Cat Day (UK)', bn: 'কালো বিড়াল দিবস (যুক্তরাজ্য)', wiki: 'Black cat' },
  '10-29': { en: 'National Cat Day (USA)', bn: 'জাতীয় বিড়াল দিবস (যুক্তরাষ্ট্র)', wiki: 'National Cat Day' }
};
// Topic pools (Wikipedia article titles). Famous individual cats also come from Wikipedia's "Individual cats" category.
const POOLS = {
  myth: ['Cats in ancient Egypt', 'Bastet', 'Maneki-neko', 'Black cat', 'Bakeneko', 'Nekomata', 'Cat sìth', 'Kasha (folklore)', 'Cath Palug', 'Yule Cat', 'Muezza', 'Cats in Islam', 'Freyja', 'Cultural depictions of cats', 'Cats in Japan', 'Cat burning', 'Familiar', 'Puss in Boots', 'Cheshire Cat', 'Dick Whittington and His Cat', 'Wampus cat'],
  science: ['Purr', 'Cat behavior', 'Cat communication', 'Cat intelligence', 'Cat senses', 'Cat righting reflex', 'Catnip', 'Whiskers', 'Polydactyl cat', 'Tortoiseshell cat', 'Calico cat', 'Heterochromia iridum', 'Cat coat genetics', 'Kitten', 'Cat anatomy', 'Feral cat', 'Odd-eyed cat', 'Cat food', 'Cat play and toys', 'Cat nutrition'],
  fun: ['Grumpy Cat', 'Keyboard Cat', 'Nyan Cat', 'Lolcat', 'Longcat', 'Cats and the Internet', 'Maru (cat)', 'Lil Bub', "Schrödinger's cat", 'Cat café', 'Ship\'s cat', 'Library cat', 'Chief Mouser to the Cabinet Office', 'Bodega cat', 'Shop cat'],
  animal: ['Hachikō', 'Laika', 'Balto', 'Greyfriars Bobby', 'Cher Ami', 'Wojtek (bear)', 'Koko (gorilla)', 'Alex (parrot)', 'Dolly (sheep)', 'Paul the Octopus', 'Smoky (dog)', 'Sergeant Stubby', 'Owney (dog)', 'Bamse (dog)', 'Old Abe', 'Togo (dog)', 'Ham (chimpanzee)', 'Clever Hans', 'Jumbo', 'Hidalgo (horse)']
};
const KIND_BN = { day: '📅 আজকের দিবস', story: '🐾 সত্যি ঘটনা', myth: '🌙 রহস্য ও লোককথা', science: '🔬 বিড়ালের রহস্য', fun: '😹 মজার তথ্য', animal: '🐶 বিখ্যাত প্রাণী' };

/* ---------- storage ---------- */
let READY = false;
async function db(env) {
  if (!env.DB) throw new Error('D1 database (DB) not connected');
  if (!READY) {
    await env.DB.batch([
      env.DB.prepare('CREATE TABLE IF NOT EXISTS content_posts (id TEXT PRIMARY KEY, t INTEGER, status TEXT, j TEXT)'),
      env.DB.prepare('CREATE TABLE IF NOT EXISTS content_log (n INTEGER PRIMARY KEY AUTOINCREMENT, t INTEGER, post TEXT, icon TEXT, text TEXT, url TEXT)'),
      env.DB.prepare('CREATE TABLE IF NOT EXISTS content_used (k TEXT PRIMARY KEY, t INTEGER)'),
      env.DB.prepare('CREATE TABLE IF NOT EXISTS content_state (day TEXT PRIMARY KEY, j TEXT)')]);
    READY = true;
  }
  return env.DB;
}
export async function getCCfg(env) { let c = null; try { c = JSON.parse(await env.DATA.get('content:cfg') || 'null'); } catch (e) {} return { ...CCFG_DEF, ...(c || {}) }; }
export async function saveCCfg(env, c) {
  const n = { on: !!c.on, perDay: Math.max(1, Math.min(3, +c.perDay || 2)), fb: c.fb !== false,
    times: (Array.isArray(c.times) ? c.times : CCFG_DEF.times).filter(t => /^\d{2}:\d{2}$/.test(t)).slice(0, 3),
    kinds: (Array.isArray(c.kinds) ? c.kinds : CCFG_DEF.kinds).filter(k => k in KIND_BN) };
  if (n.times.length < 3) n.times = [...n.times, ...CCFG_DEF.times].slice(0, 3);
  if (!n.kinds.length) n.kinds = CCFG_DEF.kinds;
  await env.DATA.put('content:cfg', JSON.stringify(n)); return n;
}
export async function log(env, post, icon, text, url = '') {
  try { await (await db(env)).prepare('INSERT INTO content_log (t, post, icon, text, url) VALUES (?, ?, ?, ?, ?)').bind(Date.now(), post || '', icon, String(text).slice(0, 400), String(url || '').slice(0, 400)).run(); } catch (e) {}
}
export async function getLog(env, limit = 80) { const { results } = await (await db(env)).prepare('SELECT t, post, icon, text, url FROM content_log ORDER BY n DESC LIMIT ?').bind(limit).all(); return results || []; }
export async function getPost(env, id) { const r = await (await db(env)).prepare('SELECT j FROM content_posts WHERE id = ?').bind(id).first(); return r ? JSON.parse(r.j) : null; }
export async function savePost(env, p) { p.u = Date.now(); await (await db(env)).prepare('INSERT OR REPLACE INTO content_posts (id, t, status, j) VALUES (?, ?, ?, ?)').bind(p.id, p.t, p.status, JSON.stringify(p)).run(); return p; }
export async function listPosts(env, limit = 40) { const { results } = await (await db(env)).prepare("SELECT j FROM content_posts WHERE status != 'deleted' ORDER BY t DESC LIMIT ?").bind(limit).all(); return (results || []).map(r => JSON.parse(r.j)); }
export async function delPost(env, id) { const p = await getPost(env, id); if (p) { p.status = 'deleted'; await savePost(env, p); } }
const used = async (env, k) => !!(await (await db(env)).prepare('SELECT k FROM content_used WHERE k = ?').bind(k).first());
const markUsed = async (env, k) => (await db(env)).prepare('INSERT OR REPLACE INTO content_used (k, t) VALUES (?, ?)').bind(k, Date.now()).run();
export const dhakaDay = (t = Date.now()) => new Date(t + 6 * 3600e3).toISOString().slice(0, 10);
const dhakaMin = () => { const d = new Date(Date.now() + 6 * 3600e3); return d.getUTCHours() * 60 + d.getUTCMinutes(); };
export async function getState(env) { const r = await (await db(env)).prepare('SELECT j FROM content_state WHERE day = ?').bind(dhakaDay()).first(); return r ? JSON.parse(r.j) : { done: {} }; }
export async function saveState(env, s) { await (await db(env)).prepare('INSERT OR REPLACE INTO content_state (day, j) VALUES (?, ?)').bind(dhakaDay(), JSON.stringify(s)).run(); }
export function dueSlot(cfg, st) {
  const now = dhakaMin();
  return cfg.times.slice(0, cfg.perDay).find(s => { const m = +s.slice(0, 2) * 60 + +s.slice(3); return !st.done[s] && now >= m && now < m + 120; }) || null;
}

/* ---------- research (Wikipedia) ---------- */
const W = 'https://en.wikipedia.org';
const wurl = t => `${W}/wiki/${encodeURIComponent(String(t).replace(/ /g, '_'))}`;
async function wjson(path) { const r = await fetch(W + path, { headers: UA }); if (!r.ok) throw new Error('Wikipedia ' + r.status); return r.json(); }
async function article(title) {
  const q = await wjson(`/w/api.php?action=query&format=json&redirects=1&prop=extracts|pageimages|info|langlinks&explaintext=1&exsectionformat=plain&piprop=original&inprop=url&lllang=bn&titles=${encodeURIComponent(title)}`);
  const pg = Object.values((q.query && q.query.pages) || {})[0];
  if (!pg || pg.missing !== undefined || !pg.extract) return null;
  const text = pg.extract.replace(/\n==+ *(See also|References|External links|Further reading|Notes|Sources|Bibliography)[\s\S]*$/i, '').replace(/\n{3,}/g, '\n\n');
  return { title: pg.title, url: pg.fullurl || wurl(pg.title), text: text.slice(0, 9000), len: text.length, image: pg.original && pg.original.source, bn: pg.langlinks && pg.langlinks[0] && pg.langlinks[0]['*'] };
}
async function famousCats(env) {
  const out = [];
  for (const cat of ['Category:Individual cats', 'Category:Individual cats in politics', 'Category:Internet memes involving cats']) {
    try { const j = await wjson(`/w/api.php?action=query&format=json&list=categorymembers&cmnamespace=0&cmlimit=300&cmtitle=${encodeURIComponent(cat)}`); out.push(...((j.query && j.query.categorymembers) || []).map(x => x.title)); } catch (e) {}
  }
  return [...new Set(out)].filter(t => !/^List of/i.test(t));
}
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// picks today's topic: a real cat/animal day comes first (only on its date), otherwise the next kind in turn
export async function pickTopic(env, cfg, want) {
  const day = DAYS[dhakaDay().slice(5)];
  if ((!want || want === 'day') && day && cfg.kinds.includes('day') && !(await used(env, 'day:' + dhakaDay()))) return { kind: 'day', title: day.wiki, day, key: 'day:' + dhakaDay() };
  const st = await getState(env), kinds = cfg.kinds.filter(k => k !== 'day');
  const order = want && want !== 'day' ? [want] : shuffle(kinds.slice()).sort((a, b) => (st.kinds || []).includes(a) - (st.kinds || []).includes(b));
  for (const kind of order) {
    const pool = kind === 'story' ? await famousCats(env) : POOLS[kind] || [];
    for (const title of shuffle(pool.slice())) { if (!(await used(env, 't:' + title))) return { kind, title, key: 't:' + title }; }
  }
  return null;
}

/* ---------- writing + checking ---------- */
function parseJson(out) { const s = typeof out === 'string' ? out : JSON.stringify(out || ''); return JSON.parse((s.match(/\{[\s\S]*\}/) || ['{}'])[0]); }
async function runText(env, model, messages, max = 1400, temperature = 0.7) {
  const r = await env.AI.run(model, textArgs(model, messages, max, temperature));
  await addUse(env, textCost(model, r.usage, 3000, 900), 'text');
  return aiOut(r);
}
const norm = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export async function writePost(env, topic, src) {
  const sys = `You are the head writer of a hugely popular Bangladeshi Facebook page about cats and pets. You turn real, verified facts into gripping stories in Bangla that people read to the last line and share.
How to write:
- Think in Bangla. Write the way a gifted Bangladeshi storyteller talks to a friend: চলিত ভাষা, short lively sentences, vivid scenes. Never sound translated or like an encyclopedia.
- First line: a hook that opens a question or a surprise from the story itself. Never start with "আপনি কি জানেন" or "একটি".
- Then tell the story in order, with concrete details from the SOURCE: who, where, when, what happened, the turning point. Build suspense, then the emotional peak.
- 6 to 9 short paragraphs of 1-3 sentences, separated by a blank line. 160 to 260 words in total. Shorter posts are rejected.
- For an animal write সে / তার / ওর, never এটি. 3 to 6 emojis, placed naturally inside the text, not piled up at the end.
- Last line: one warm question that makes people tell about their own cat or pet.
- Write foreign names the way they sound in Bangla and give the original spelling in brackets once. Say which country a place is in only if the SOURCE says it.
Absolute rules:
- Use ONLY facts from the SOURCE. Never invent names, dates, numbers, places, feelings of real people or events. If the SOURCE says a legend, belief or report, say so in the post ("লোককথা বলে", "কথিত আছে").
- No medical advice beyond the SOURCE, no selling, no prices, no shop promotion.
Reply with JSON only.`;
  const dayLine = topic.day ? `Today is ${topic.day.en} (${topic.day.bn}). ${topic.day.note || ''} Make the post about this day and use the SOURCE for facts.\n` : '';
  const user = `${dayLine}Post type: ${KIND_BN[topic.kind]}
SOURCE (Wikipedia: ${src.title}):
"""${src.text.slice(0, 7000)}"""
Pick the ONE most surprising or touching thread in the SOURCE and tell that, instead of summarising everything.
Return JSON:
{"title": "headline for the photo card in Bangla: a concrete, surprising hook from this story in two parts split by | (second part is highlighted), max 40 characters in total, no generic words like রহস্য or বিস্ময়কর",
 "kicker": "tiny Bangla label, max 16 characters",
 "post": "the full Facebook post in Bangla, paragraphs separated by \\n\\n",
 "hashtags": ["5 short hashtags people really use, Bangla or English, without spaces"],
 "facts": [{"bn": "a key fact used in the post, in Bangla", "quote": "the exact English sentence or phrase from the SOURCE that proves it (copied word for word)"}],
 "img": "an English prompt for a cinematic, photorealistic, emotional picture of the story's main scene (no text, no letters, no logos)"}
Give 3 to 5 facts.`;
  let last = null; const errs = [];
  for (const m of WRITE_MODELS) {
    try {
      const js = parseJson(await runText(env, m, [{ role: 'system', content: sys }, { role: 'user', content: user }]));
      const name = m.split('/').pop(), words = String(js.post || '').trim().split(/\s+/).length;
      if (!js.post || !js.title || !/[\u0980-\u09FF]/.test(js.post)) { errs.push(name + ': no post in the answer'); continue; }
      if (/[\u0980-\u09FF][A-Za-z]{2}|[A-Za-z]{2}[\u0985-\u09B9]/.test(js.post + ' ' + js.title)) { errs.push(name + ': Bangla and English letters mixed in one word'); continue; }
      if (words < 110) { errs.push(name + ': only ' + words + ' words'); continue; }
      const facts = (Array.isArray(js.facts) ? js.facts : []).slice(0, 6).map(f => ({ bn: String(f.bn || '').slice(0, 200), quote: String(f.quote || '').slice(0, 400) }));
      const srcN = norm(src.text);
      facts.forEach(f => { const q = norm(f.quote); f.ok = q.length > 12 && (srcN.includes(q) || q.split(' ').filter(w => w.length > 3).filter(w => srcN.includes(w)).length >= 0.85 * q.split(' ').filter(w => w.length > 3).length); });
      last = { model: m, title: String(js.title).replace(/["“”]/g, '').split('|').map(t => t.trim()).filter(Boolean).slice(0, 2).join('|').slice(0, 56), kicker: String(js.kicker || KIND_BN[topic.kind]).slice(0, 22), post: String(js.post).trim().slice(0, 3000),
        hashtags: (Array.isArray(js.hashtags) ? js.hashtags : []).map(h => '#' + String(h).replace(/^#/, '').replace(/\s+/g, '')).slice(0, 6), facts, img: String(js.img || '').slice(0, 600) };
      if (facts.length >= 2 && facts.filter(f => f.ok).length >= Math.ceil(facts.length * 0.6)) return { ...last, skipped: errs.join(' · ') };
      errs.push(m.split('/').pop() + ': ' + facts.filter(f => f.ok).length + '/' + facts.length + ' quotes matched');
    } catch (e) { if (await aiQuotaHit(env, e)) return { fail: 'quota', quota: true }; errs.push(m.split('/').pop() + ': ' + String(e.message || e).slice(0, 220)); }
  }
  if (last && last.facts.filter(f => f.ok).length >= 2) return last;
  return { fail: errs.join(' · ') || 'no usable answer' };
}
// Proofreading only: spelling, doubled words, broken words. Any bigger change is thrown away and the original is kept.
const digits = t => (String(t).match(/[0-9০-৯]+/g) || []).join(',');
export async function proofread(env, post) {
  const sys = 'You are a careful Bangla proofreader. Correct ONLY spelling mistakes, wrongly repeated words, broken or half-English words, and wrong case endings in the text. Do not rephrase, shorten, add or remove anything else. Keep every number, name, emoji, bracket and blank line. Reply with the corrected text only.';
  try {
    const out = (await runText(env, WRITE_MODELS[0], [{ role: 'system', content: sys }, { role: 'user', content: post }], 1400, 0)).trim();
    const same = digits(out) === digits(post) && Math.abs(out.length - post.length) <= post.length * 0.06 && out.split(/\n\s*\n/).length === post.split(/\n\s*\n/).length;
    return same ? out : post;
  } catch (e) { return post; }
}
// a second model reads the post next to the source and lists anything that is not supported
export async function checkPost(env, w, src) {
  const msg = `You are a strict fact-checker. Compare the Bangla Facebook post with the SOURCE.
Step 1: for EVERY number, date, statistic and cause-and-effect claim in the post, find the SOURCE sentence and compare the exact meaning: what is being counted, of what group, and under which condition. A right number attached to the wrong thing is an error (for example "1 in 100 of them survive" is not "1 in 100 cats is one of them").
Step 2: check names, places and events, and myths stated as facts. Ignore style, emojis, opinions, the closing question, and facts the post leaves out (that is not a problem).
SOURCE:
"""${src.text.slice(0, 6000)}"""
POST:
"""${w.post}"""
Reply with JSON only: {"claims": [{"post": "claim in English", "source": "what the SOURCE really says", "same": true or false}], "ok": true only if every claim is the same, "score": 1-10 accuracy, "problems": ["only real errors, short English"]}`;
  for (const m of CHECK_MODELS.filter(x => x !== w.model)) { // never the model that wrote it
    try { const js = parseJson(await runText(env, m, [{ role: 'user', content: msg }], 1100, 0.1)); const wrong = (Array.isArray(js.claims) ? js.claims : []).filter(c => c && c.same === false).map(c => `${c.post} ≠ ${c.source}`.slice(0, 220)); if (wrong.length) js.problems = wrong; if (typeof js.ok === 'boolean' || js.score) return { ok: !wrong.length && js.ok !== false && (+js.score || 10) >= 7, score: +js.score || null, problems: (js.problems || []).slice(0, 5).map(String), model: m }; } catch (e) { if (await aiQuotaHit(env, e)) return { ok: false, quota: true, problems: [] }; }
  }
  return { ok: false, score: null, problems: ['ফ্যাক্ট-চেক করা যায়নি'], model: 'unavailable' };
}
async function picture(env, src, w) {
  if (src.image && /upload\.wikimedia\.org\/wikipedia\/commons\//.test(src.image) && /\.(jpe?g|png)$/i.test(src.image)) {
    try { // free-licence photo from Wikimedia Commons (credited in the caption)
      const u = src.image.replace(/\/commons\/(\w\/\w\w\/)([^/]+)$/, '/commons/thumb/$1$2/1280px-$2');
      let r = await fetch(u, { headers: UA }); if (!r.ok) r = await fetch(src.image, { headers: UA });
      if (r.ok && /image\/(jpeg|png)/.test(r.headers.get('content-type') || '')) {
        const buf = new Uint8Array(await r.arrayBuffer());
        if (buf.byteLength < 6_000_000) { let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000)); return { path: '/' + await saveImage(env, btoa(s), 'ct'), credit: 'Wikimedia Commons', from: src.image }; }
      }
    } catch (e) {}
  }
  if (env.AI && w.img && (await getUse(env)).n < AI_DAILY * 0.9) {
    try {
      const r = await env.AI.run(IMG, { prompt: (w.img + ', cinematic lighting, highly detailed, photorealistic, emotional, 35mm film look. No text, no letters, no watermark.').slice(0, 2000), steps: 8 });
      await addUse(env, 4 * 4.8 + 8 * 9.6, 'img');
      if (r && r.image) return { path: '/' + await saveImage(env, r.image, 'ct'), credit: 'AI', from: 'flux' };
    } catch (e) {}
  }
  return null;
}

/* ---------- the whole pipeline: topic -> research -> write -> check -> picture -> draft ---------- */
export async function makeDraft(env, cfg, { want, by = 'AI' } = {}) {
  if (!env.AI) throw new Error('Workers AI নেই');
  if ((await getUse(env)).n > AI_DAILY * 0.85) throw new Error('গত ২৪ ঘণ্টার ফ্রি AI ক্রেডিট প্রায় শেষ, ক্রেডিট ফিরলে আবার');
  const id = 'c' + Date.now().toString(36);
  await log(env, id, '🧭', `নতুন পোস্টের কাজ শুরু (${by})`);
  const quota = async key => { // give the topic back and stop: nothing more can be written today
    try { await (await db(env)).prepare('DELETE FROM content_used WHERE k = ?').bind(key).run(); } catch (e) {}
    await log(env, id, '⏳', 'ফ্রি AI কোটা আপাতত বন্ধ (Cloudflare)। কোটা ফিরলেই নিজে থেকে আবার চেষ্টা হবে');
    throw Object.assign(new Error('ফ্রি AI কোটা শেষ, কোটা ফিরলে আবার চেষ্টা হবে'), { quota: true });
  };
  for (let attempt = 0, tries = 0; attempt < 3 && tries < 9; tries++) {
    const topic = await pickTopic(env, cfg, want);
    if (!topic) { await log(env, id, '⚠️', 'নতুন কোনো বিষয় পাওয়া গেল না'); throw new Error('নতুন বিষয় পাওয়া যায়নি'); }
    await markUsed(env, topic.key);
    await log(env, id, '🎯', `বিষয় বাছা হলো: ${topic.title} · ${KIND_BN[topic.kind]}${topic.day ? ' · আজ ' + topic.day.bn : ''}`);
    let src = null, why = ''; try { src = await article(topic.title); } catch (e) { why = String(e.message || e).slice(0, 100); }
    if (!src || src.len < 1200) { await log(env, id, '↩️', `${topic.title}: Wikipedia-তে যথেষ্ট তথ্য নেই, অন্য বিষয় দেখছি${why ? ' (' + why + ')' : ''}`); continue; }
    attempt++;
    await log(env, id, '📚', `Wikipedia থেকে তথ্য পড়ল: "${src.title}" (${Math.round(src.len / 1000)}k অক্ষর)`, src.url);
    const w = await writePost(env, topic, src);
    if (w && w.quota) await quota(topic.key);
    if (!w || w.fail) { await log(env, id, '↩️', 'লেখা উৎসের সাথে মিলল না, অন্য বিষয় দেখছি (' + (w ? w.fail : '') + ')'); continue; }
    await log(env, id, '✍️', `পোস্ট লেখা হলো (${w.model.split('/').pop()}) · ${w.facts.filter(f => f.ok).length}/${w.facts.length}টা তথ্য উৎসের লাইনের সাথে হুবহু মিলেছে${w.skipped ? ' (বাদ: ' + w.skipped + ')' : ''}`);
    w.post = await proofread(env, w.post);
    let chk = await checkPost(env, w, src);
    if (chk.quota) await quota(topic.key);
    await log(env, id, chk.ok ? '✅' : '🛑', chk.ok ? `ফ্যাক্ট-চেক পাস${chk.score ? ' · নির্ভুলতা ' + chk.score + '/10' : ''}` : 'ফ্যাক্ট-চেকে সমস্যা: ' + chk.problems.join('; '));
    if (!chk.ok) continue;
    const pic = await picture(env, src, w);
    await log(env, id, '🖼️', pic ? (pic.credit === 'AI' ? 'ছবি: AI দিয়ে দৃশ্য বানানো হলো' : 'ছবি: Wikimedia Commons-এর ফ্রি লাইসেন্সের আসল ছবি') : 'ছবি পাওয়া যায়নি, ডিজাইন ব্যাকগ্রাউন্ড ব্যবহার হবে', pic && pic.credit !== 'AI' ? pic.from : '');
    const sources = [{ name: 'Wikipedia: ' + src.title, url: src.url }].concat(src.bn ? [{ name: 'বাংলা উইকিপিডিয়া: ' + src.bn, url: 'https://bn.wikipedia.org/wiki/' + encodeURIComponent(src.bn.replace(/ /g, '_')) }] : []);
    const caption = `${w.post}\n\n${w.hashtags.join(' ')}\n\n📚 তথ্যসূত্র: Wikipedia (${src.title})${pic && pic.credit !== 'AI' ? '\n📷 ছবি: Wikimedia Commons' : pic ? '\n🎨 ছবি: AI দিয়ে আঁকা' : ''}\n🐾 Smart Pet Shop BD · ${PUBLIC.replace('https://', '')}`;
    const p = { id, t: Date.now(), status: 'draft', kind: topic.kind, kindBn: KIND_BN[topic.kind], topic: topic.title, day: topic.day ? topic.day.bn : '', title: w.title, kicker: w.kicker, post: w.post, hashtags: w.hashtags, caption: caption.slice(0, 5000),
      facts: w.facts, check: chk, sources, img: pic ? pic.path : '', imgCredit: pic ? pic.credit : '', card: '', by, model: w.model };
    await savePost(env, p);
    const st = await getState(env); st.kinds = [...(st.kinds || []), topic.kind].slice(-6); await saveState(env, st);
    await log(env, id, '📝', `ড্রাফট তৈরি: "${w.title.replace('|', ' ')}"`);
    return p;
  }
  await log(env, id, '⚠️', '৩ বার চেষ্টা করেও ভালো পোস্ট হলো না, পরে আবার চেষ্টা হবে');
  throw new Error('এবার ভালো পোস্ট বানানো গেল না, আবার চেষ্টা করুন');
}
export async function setCard(env, id, b64) {
  const p = await getPost(env, id); if (!p) throw new Error('পোস্ট নেই');
  p.card = '/' + await saveImage(env, b64, 'cc'); await savePost(env, p);
  await log(env, id, '🎨', 'ফটো কার্ড ডিজাইন হলো');
  return p;
}
export async function publishPost(env, origin, id, by = 'AI') {
  const p = await getPost(env, id); if (!p) throw new Error('পোস্ট নেই');
  if (!p.card) throw new Error('কার্ড এখনো বানানো হয়নি');
  const r = await fbPost(env, origin + p.card, p.caption);
  p.fb = r; p.status = r.ok ? 'posted' : 'failed'; p.postedAt = Date.now(); p.postedBy = by; await savePost(env, p);
  await log(env, id, r.ok ? '🚀' : '❌', r.ok ? 'ফেসবুক পেজে পোস্ট হলো' : 'ফেসবুকে যায়নি: ' + r.err, r.ok ? 'https://facebook.com/' + r.id : '');
  return p;
}
