// Shared logic for the poster robot and the AI poster studio.
// KV keys: robot:cfg (settings), robot:state (today's slots, what was posted when), robot:posts (published posters),
//          sys:fb (Facebook Page id + token, never sent to the browser), ai:use:YYYY-MM-DD (daily AI usage),
//          ai:cuts (product cut-outs made by the AI background-removal model in a browser: pid -> { img, src, t }).
import { today, logActivity } from './_util.js';

export const GRAPH = 'https://graph.facebook.com/v25.0';
export const PUBLIC = 'https://smartpetshopbd.pages.dev'; // links in captions always point at the live shop
export const STYLE_KEYS = ['pro', 'promo', 'clean', 'blush', 'fresh', 'luxe', 'bold', 'magazine', 'neon'];
// styles of the earlier poster engine, kept so saved robot settings still work
export const OLD_STYLE = { studio: 'clean', noir: 'luxe', burst: 'bold', pastel: 'blush', split: 'magazine', aurora: 'neon' };
const fixStyles = a => [...new Set((a || []).map(s => OLD_STYLE[s] || s).filter(s => STYLE_KEYS.includes(s)))];
export const CFG_DEF = { on: true, perDay: 4, times: ['10:00', '13:30', '17:00', '20:30'], site: true, fb: true, aiText: true, aiBg: true, designer: true,
  styles: STYLE_KEYS.slice(), size: 'portrait', exclude: [], pin: [] };
// gemma-3-12b was retired by Cloudflare on 2026-05-30; Gemma 4 writes the best Bangla of the current models
export const TEXT_MODELS = ['@cf/google/gemma-4-26b-a4b-it', '@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/mistralai/mistral-small-3.1-24b-instruct'];
// newer models answer in the OpenAI format (choices[0].message.content) instead of { response }
export const aiOut = r => { const v = r && (r.response ?? (r.choices && r.choices[0] && (r.choices[0].message ? r.choices[0].message.content : r.choices[0].text)) ?? r.output_text ?? r.result); return typeof v === 'string' ? v : JSON.stringify(v ?? ''); };
const IMG_MODEL = '@cf/black-forest-labs/flux-1-schnell';
const IMG_PRO = '@cf/black-forest-labs/flux-2-klein-4b'; // FLUX.2 [klein]: far more realistic light and materials, still cheap (about 150 neurons a picture)
const JUDGE_MODELS = ['@cf/meta/llama-4-scout-17b-16e-instruct', '@cf/mistralai/mistral-small-3.1-24b-instruct'];
export const AI_DAILY = 9000; // Cloudflare gives 10,000 free neurons; stopping at 9,000 avoids its long block

const J = async (env, k, d) => { try { return JSON.parse(await env.DATA.get(k) || 'null') ?? d; } catch (e) { return d; } };
const P = (env, k, v) => env.DATA.put(k, JSON.stringify(v));

export async function getCfg(env) {
  const c = Object.assign({}, CFG_DEF, await J(env, 'robot:cfg', {}));
  c.styles = fixStyles(c.styles); if (!c.styles.length) c.styles = STYLE_KEYS.slice();
  if (!c.stylesV4) { c.styles = [...new Set(['pro', 'promo', ...c.styles])]; c.stylesV4 = true; } // the e-commerce styles are new: switch them on once
  return c;
}
export async function saveCfg(env, c) {
  const n = Object.assign({}, CFG_DEF, c);
  n.perDay = Math.max(1, Math.min(6, +n.perDay || 4));
  n.times = (Array.isArray(n.times) ? n.times : CFG_DEF.times).filter(t => /^\d{2}:\d{2}$/.test(t)).slice(0, 6).sort();
  n.styles = fixStyles(n.styles); if (!n.styles.length) n.styles = STYLE_KEYS.slice(); n.stylesV4 = true;
  n.size = ['post', 'portrait', 'story'].includes(n.size) ? n.size : 'portrait';
  n.exclude = (n.exclude || []).map(String).slice(0, 500); n.pin = (n.pin || []).map(String).slice(0, 50);
  await P(env, 'robot:cfg', n); return n;
}
export async function getState(env) {
  const s = await J(env, 'robot:state', {});
  const d = today();
  if (s.day !== d) { s.day = d; s.done = {}; s.claim = null; }
  s.done = s.done || {}; s.last = s.last || {}; s.known = s.known || []; s.fresh = s.fresh || {}; s.si = s.si || 0;
  return s;
}
export const saveState = (env, s) => P(env, 'robot:state', s);
export const getPosts = env => J(env, 'robot:posts', []);
export const savePosts = (env, p) => P(env, 'robot:posts', p.slice(0, 200));
export const getFb = env => J(env, 'sys:fb', null);

export async function siteData(env, request, name) {
  try { const v = await env.DATA.get('data/' + name); if (v) return JSON.parse(v); } catch (e) {}
  try { return await (await env.ASSETS.fetch(new URL('/data/' + name, request.url))).json(); } catch (e) { return null; }
}

/* ---------- time slots (Dhaka time) ---------- */
const hm = (d = new Date()) => { const t = new Date(d.getTime() + 6 * 3600e3); return t.getUTCHours() * 60 + t.getUTCMinutes(); };
const toMin = s => +s.slice(0, 2) * 60 + +s.slice(3);
export const slotsOf = cfg => cfg.times.slice(0, cfg.perDay);
export function dueSlot(cfg, st) {
  const now = hm();
  return slotsOf(cfg).find(s => now >= toMin(s) && now - toMin(s) < 180 && !st.done[s]) || null;
}
export function nextSlot(cfg, st) { const now = hm(); return slotsOf(cfg).find(s => !st.done[s] && toMin(s) + 180 > now) || null; }

/* ---------- which product goes next ---------- */
export const inStock = p => p && p.stock !== false && p.image && Number(p.price) > 0;
export function trackStock(st, products) {
  const ids = products.filter(inStock).map(p => p.id);
  if (st.known.length) { const k = new Set(st.known); ids.forEach(id => { if (!k.has(id)) st.fresh[id] = Date.now(); }); }
  for (const id of Object.keys(st.fresh)) if (!ids.includes(id) || Date.now() - st.fresh[id] > 14 * 864e5) delete st.fresh[id];
  st.known = ids;
}
export function queue(cfg, st, products) {
  const ex = new Set(cfg.exclude), list = products.filter(p => inStock(p) && !ex.has(p.id));
  const score = p => {
    if (cfg.pin.includes(p.id)) return 4e15 - cfg.pin.indexOf(p.id);
    const last = st.last[p.id] || 0;
    if (st.fresh[p.id] && last < st.fresh[p.id]) return 3e15 + st.fresh[p.id] / 1e3; // newly in stock and not posted since
    if (!last) return 2e15 + (p.featured ? 1e12 : 0) + (Number(p.pop) || 0) * 1e9 + Math.random() * 1e8; // never posted
    return 1e15 - last; // posted longest ago first
  };
  return list.map(p => ({ p, s: score(p) })).sort((a, b) => b.s - a.s).map(x => x.p);
}
const CAT_STYLES = { food: ['pro', 'clean', 'fresh', 'magazine', 'luxe'], treats: ['promo', 'blush', 'bold', 'clean'], litter: ['pro', 'fresh', 'clean', 'magazine'], toys: ['promo', 'bold', 'neon', 'blush'],
  health: ['pro', 'fresh', 'clean'], groom: ['blush', 'pro', 'clean', 'fresh'], bath: ['fresh', 'blush', 'pro'], beds: ['blush', 'luxe', 'clean'], bowls: ['pro', 'clean', 'bold'], collar: ['neon', 'blush', 'promo'], travel: ['magazine', 'bold', 'promo'], scratch: ['bold', 'fresh', 'promo'] };
const PREMIUM = /royal canin|whiskas|me-o|reflex|bonacibo|nutri|orijen|acana|purina|pro plan|smartheart gold|felix/i;
export function nextStyle(cfg, st, ai, p) {
  let list = cfg.styles.slice();
  if (p) { // prefer the looks that suit this kind of product (only among the styles the owner switched on)
    const pref = (CAT_STYLES[p.cat] || []).concat(PREMIUM.test(p.brand || '') ? ['luxe'] : []).filter(k => list.includes(k));
    if (pref.length) list = pref;
  }
  if (ai && cfg.aiBg && st.si % 4 === 3) list = ['scene']; // every 4th poster: real product on an AI-made scene
  const s = list[st.si % list.length]; st.si = (st.si + 1) % 1e6; return s;
}

/* ---------- poster copy (AI with template fallback) ---------- */
const CAT_BN = { food: 'ক্যাট ফুড', treats: 'ট্রিটস', litter: 'ক্যাট লিটার', toys: 'খেলনা', health: 'হেলথ কেয়ার', groom: 'গ্রুমিং', bath: 'বাথ', bowls: 'বাটি', beds: 'বেড', collar: 'কলার', travel: 'ট্রাভেল', scratch: 'স্ক্র্যাচার' };
const HOOKS = {
  food: ['প্রতিটা বাটিতে ভরপুর পুষ্টি', 'আপনার বিড়ালের প্রিয় স্বাদ', 'সুস্থ বিড়াল, খুশি পরিবার', 'আসল মাংসের স্বাদ, প্রতিদিন'],
  treats: ['ভালোবাসার ছোট্ট উপহার', 'ট্রিট টাইম মানেই খুশি', 'প্রতিটা কামড়ে আনন্দ'],
  litter: ['গন্ধমুক্ত ঘর, পরিষ্কার জীবন', 'দ্রুত জমাট, সহজ পরিষ্কার', 'ঘর থাকুক ফ্রেশ সারাদিন'],
  toys: ['খেলা মানেই সুস্থ থাকা', 'বোরিং দিন শেষ!', 'সারাদিন খেলার সঙ্গী'],
  health: ['সুস্থতার যত্ন এখন সহজ', 'ভালো থাকুক আপনার আদরের সঙ্গী'],
  groom: ['ঝকঝকে লোম, খুশি মন', 'গ্রুমিং এখন বাসাতেই'],
  _: ['আদরের সঙ্গীর জন্য সেরাটা', 'অরিজিনাল প্রোডাক্ট, সেরা দাম', 'আপনার পোষা প্রাণীর নতুন পছন্দ'],
};
const pname = p => p.name_en || p.name_bn || p.id;
// Short Bangla benefit chips from the product's own description (no invented claims)
const FEAT_RULES = [[/dha/i, 'DHA সমৃদ্ধ'], [/omega/i, 'ওমেগা-৩ ও ৬'], [/taurine/i, 'টরিন যুক্ত'], [/protein/i, 'উচ্চ প্রোটিন'], [/hairball/i, 'হেয়ারবল কন্ট্রোল'],
  [/(skin|coat|fur)/i, 'চকচকে লোম'], [/(digest|fiber|fibre|prebiotic|probiotic)/i, 'সহজে হজম'], [/(immun|antioxidant)/i, 'রোগ প্রতিরোধে'], [/(vitamin|mineral)/i, 'ভিটামিন ও মিনারেল'],
  [/(real (meat|chicken|fish|tuna)|chicken|tuna|salmon|fish)/i, 'আসল মাছ/মাংস'], [/clump/i, 'দ্রুত জমাট'], [/(odou?r|smell)/i, 'গন্ধ নিয়ন্ত্রণ'], [/dust/i, 'ধুলামুক্ত'],
  [/(kitten)/i, 'বিড়ালছানার জন্য'], [/(adult)/i, 'প্রাপ্তবয়স্ক বিড়ালের জন্য'], [/(urinary)/i, 'ইউরিনারি কেয়ার'], [/(soft|comfort)/i, 'নরম ও আরামদায়ক'], [/(durable|strong)/i, 'টেকসই']];
export function featsOf(p) {
  const t = [p.name_en, p.desc_en, p.name_bn, p.desc_bn].join(' ');
  const out = []; for (const [re, f] of FEAT_RULES) if (re.test(t) && !out.includes(f)) out.push(f);
  return out.slice(0, 3);
}
const tk = n => '৳' + Math.round(+n || 0).toLocaleString('en-IN');
export function templateCopy(p, S, origin) {
  const off = +p.old > +p.price ? Math.round((1 - p.price / p.old) * 100) : 0;
  const hooks = HOOKS[p.cat] || HOOKS._, head = off >= 10 && Math.random() < 0.4 ? `${off}% ছাড়ে ${CAT_BN[p.cat] || 'সেরা প্রোডাক্ট'}` : hooks[Math.floor(Math.random() * hooks.length)];
  const sub = `${p.brand ? p.brand + ' · ' : ''}১০০% অরিজিনাল · সারা বাংলাদেশে ডেলিভারি`;
  return { head, sub, tag: 'অর্ডার করুন →', feats: featsOf(p), caption: caption(p, S, origin, head), ai: false };
}
function caption(p, S, origin, head, body = '') {
  const off = +p.old > +p.price ? Math.round((1 - p.price / p.old) * 100) : 0, free = +S.free_delivery || 0;
  return [`🐾 ${String(head).replace(/\s*\|\s*/, " ")}`, '', `✨ ${pname(p)}${p.size ? ' (' + p.size + ')' : ''}`, body,
    `💬 দাম ও অফার জানতে ইনবক্স করুন বা ওয়েবসাইটে দেখুন${off ? ` · এখন ${off}% ছাড় চলছে` : ''}`,
    `🚚 সারা বাংলাদেশে হোম ডেলিভারি${free ? ` · ${tk(free)}+ অর্ডারে ফ্রি ডেলিভারি` : ''}`,
    `✅ ১০০% অরিজিনাল প্রোডাক্ট · ক্যাশ অন ডেলিভারি`, '',
    `🛒 অর্ডার করুন: ${origin}/#p=${encodeURIComponent(p.id)}`,
    `📞 ${S.phone || ''} (কল/WhatsApp)`, `🏠 শুধু হোম ডেলিভারি · ঢাকা ও সারা বাংলাদেশ`, '',
    `#SmartPetShopBD #CatLoversBD #PetShopDhaka #${(p.brand || 'PetCare').replace(/[^A-Za-z0-9]/g, '')} #${(CAT_BN[p.cat] ? p.cat : 'pet').replace(/^./, c => c.toUpperCase())}BD`]
    .filter(l => l != null).join('\n').replace(/\n{3,}/g, '\n\n');
}

// AI credit counter: neurons per hour in D1, summed over the last 24 hours. The dashboard counts per UTC day, but once the
// free 10,000 is passed Cloudflare keeps refusing (error 4006) well after midnight UTC, about 24 hours after the use.
// So we stay below the limit on a rolling 24-hour count (AI_DAILY leaves a margin for calls that run at the same time).
let USE_T = false;
async function useDb(env) { if (!env.DB) return null; if (!USE_T) { await env.DB.prepare('CREATE TABLE IF NOT EXISTS ai_hour (h INTEGER, kind TEXT, n REAL, c INTEGER, PRIMARY KEY (h, kind))').run(); USE_T = true; } return env.DB; }
// Arguments for a text model. Gemma 4 can spend its whole answer on hidden reasoning, so that is switched off and it gets more room.
export const textArgs = (model, messages, max, temperature) => /gemma-4/.test(model)
  ? { messages, max_completion_tokens: Math.max(max * 2, 1200), temperature, chat_template_kwargs: { enable_thinking: false } }
  : { messages, max_tokens: max, temperature };
const HOUR = 3600e3, kvDay = () => 'ai:use:' + new Date().toISOString().slice(0, 10);
export async function addUse(env, neurons, kind) {
  try {
    const d = await useDb(env);
    if (d) { await d.prepare('INSERT INTO ai_hour (h, kind, n, c) VALUES (?, ?, ?, 1) ON CONFLICT(h, kind) DO UPDATE SET n = n + excluded.n, c = c + 1').bind(Math.floor(Date.now() / HOUR), kind, +neurons || 0).run(); return; }
  } catch (e) {}
  const u = await J(env, kvDay(), { n: 0, text: 0, img: 0 });
  u.n = Math.round((u.n + neurons) * 10) / 10; u[kind] = (u[kind] || 0) + 1;
  try { await P2(env, kvDay(), u); } catch (e) {}
}
const P2 = (env, k, v) => env.DATA.put(k, JSON.stringify(v), { expirationTtl: 40 * 86400 });
// neurons per million tokens [input, output], from Cloudflare's pricing page (December 2026)
const RATES = { 'gemma-4-26b-a4b-it': [9091, 27273], 'llama-3.3-70b-instruct-fp8-fast': [26668, 204805], 'llama-4-scout-17b-16e-instruct': [24545, 77273], 'mistral-small-3.1-24b-instruct': [31876, 50488] };
export const textCost = (model, usage, inTok, outTok) => {
  const [i, o] = RATES[String(model).split('/').pop()] || [31876, 204805], u = usage || {};
  return ((u.prompt_tokens || inTok) * i + (u.completion_tokens || outTok) * o) / 1e6;
};
// Cloudflare refused a call (error 4006): pause every AI feature for 30 minutes, then try again.
export async function aiQuotaHit(env, e) {
  if (!/4006|daily free allocation/i.test(String((e && e.message) || e))) return false;
  try { const d = await useDb(env); if (d) await d.prepare("INSERT OR REPLACE INTO ai_hour (h, kind, n, c) VALUES (0, 'pause', ?, 0)").bind(Date.now() + 30 * 60e3).run(); } catch (x) {}
  return true;
}
export async function getUse(env) {
  try {
    const d = await useDb(env);
    if (d) {
      const { results } = await d.prepare("SELECT kind, SUM(n) AS n, SUM(c) AS c FROM ai_hour WHERE h > ? OR kind = 'pause' GROUP BY kind").bind(Math.floor(Date.now() / HOUR) - 25).all();
      const u = { n: 0, text: 0, img: 0 };
      for (const r of results || []) { if (r.kind === 'pause') { if (r.n > Date.now()) u.paused = r.n; } else { u.n += r.n; u[r.kind] = r.c; } }
      u.n = Math.round(u.n * 10) / 10; if (u.paused) u.n = Math.max(u.n, AI_DAILY);
      return u;
    }
  } catch (e) {}
  return J(env, kvDay(), { n: 0, text: 0, img: 0 });
}

export async function aiCopy(env, p, S, origin, opts = {}) {
  if (!env.AI) return templateCopy(p, S, origin);
  const use = await getUse(env); if (use.n > AI_DAILY * 0.95) return templateCopy(p, S, origin);
  const off = +p.old > +p.price ? Math.round((1 - p.price / p.old) * 100) : 0;
  const sys = `You are the senior Bangla copywriter of Smart Pet Shop BD, a premium online pet shop in Dhaka (home delivery only, no walk-in shop). You write poster copy exactly like the best Bangladeshi pet shop pages (for example Amarpet and Arogga's pet section):
- The headline is a warm, emotional two-part hook about the pet and the owner's love, not the product name. Part 1 sets the feeling, part 2 is the highlighted promise. Examples: "আদরের যত্ন|প্রতিটা বাটিতে", "ওর খাবারে,|যত্নের নতুন স্বাদ", "গন্ধমুক্ত ঘর,|পরিষ্কার জীবন", "খেলা মানেই|সুস্থ থাকা".
- The product line stays in English (brand + product + size), short and clean.
- Then 2-3 tick-mark benefit points in simple Bangla, each 2-4 words, only from the real product details (protein, coat, digestion, odour control, kitten, adult...).
- The poster ends with a soft call to action like "অর্ডার করতে ইনবক্স করুন" — never a price.
- Tone: caring, premium, trustworthy, simple everyday Bangla with correct spelling. No slang, no exaggeration, no English words written in Bangla letters.
Rules: never mention prices, taka, ৳ or discount amounts; never invent health claims, ingredients or facts that are not in the details; keep brand and product names in English; no hashtags in head/sub. Reply with JSON only.`;
  const examples = ['প্রতিটা বাটিতে ভরপুর পুষ্টি', 'আপনার বিড়ালের প্রিয় স্বাদ', 'আসল টুনার স্বাদ, প্রতিদিন', 'সুস্থ বিড়াল, খুশি পরিবার', 'ঝকঝকে লোমের গোপন রহস্য', 'গন্ধমুক্ত ঘর, পরিষ্কার জীবন', 'খেলার সময় মানেই আনন্দ', 'ছোট্ট সোনার জন্য সেরা যত্ন', 'ভালোবাসার ছোট্ট উপহার', 'প্রিমিয়াম পুষ্টি, প্রতিটা দানায়'];
  const tr = await J(env, 'ai:train', {});
  if (tr.style) examples.unshift(...String(tr.style).split(/\n|\|/).map(x => x.trim()).filter(Boolean).slice(0, 8));
  const user = `${tr.brand ? 'Shop style notes from the owner: ' + String(tr.brand).slice(0, 400) + '\n' : ''}Product: ${pname(p)}\nBrand: ${p.brand || '-'}\nCategory: ${CAT_BN[p.cat] || p.cat}\nSize: ${p.size || '-'}${off ? `\nOffer: ${off}% off right now` : ''}\nDetails: ${String(p.desc_bn || p.desc_en || '').slice(0, 600)}\n${opts.note ? 'Owner note: ' + opts.note + '\n' : ''}
Good headline examples (match this quality and tone, do not copy blindly): ${examples.join(' | ')}
Return JSON with keys:
"head": the two-part Bangla hook joined by "|" (part 1 | highlighted part 2), 3-6 words in total, max 32 characters,
"sub": one supporting line in Bangla, max 55 characters, based only on the real details,
"feats": array of exactly 3 very short Bangla benefit phrases (max 18 characters each) taken from the details, e.g. "উচ্চ প্রোটিন", "চকচকে লোম", "সহজে হজম",
"tag": button text in Bangla, max 14 characters, e.g. "অর্ডার করুন",
"body": 2 short lines in Bangla for the Facebook caption about why customers will love it (from the details only, no price).`;
  for (const m of TEXT_MODELS) {
    try {
      const r = await env.AI.run(m, textArgs(m, [{ role: 'system', content: sys }, { role: 'user', content: user }], 350, 0.8));
      const out = aiOut(r);
      await addUse(env, textCost(m, r.usage, 450, 250), 'text');
      const js = JSON.parse((out.match(/\{[\s\S]*\}/) || ['{}'])[0]);
      if (!js.head) continue;
      const cut = (s, n) => String(s || '').replace(/["“”]/g, '').trim().slice(0, n);
      const bad = v => !v || /[৳$]|টাকা|\d{3,}/.test(v);
      const head = cut(js.head, 44), sub = cut(js.sub, 70), tag = cut(js.tag, 18) || 'অর্ডার করুন →';
      if (bad(head) || !/[\u0980-\u09FF]/.test(head) || head.replace('|', '').length < 6) continue;
      let feats = (Array.isArray(js.feats) ? js.feats : []).map(f => cut(f, 22)).filter(f => f && !bad(f)).slice(0, 3);
      if (feats.length < 3) feats = [...new Set(feats.concat(featsOf(p)))].slice(0, 3);
      return { head, sub: bad(sub) ? '' : sub, tag, feats, caption: caption(p, S, origin, head, cut(js.body, 300).replace(/.*(৳|টাকা).*\n?/g, '')), ai: true, model: m };
    } catch (e) { /* try the next model */ }
  }
  return templateCopy(p, S, origin);
}

const SCENES = {
  food: 'a bright modern kitchen counter of light wood, blurred plants far in the background, soft morning sunlight, warm cream and blush tones',
  treats: 'a soft pastel peach and pink studio set with a round pastel podium, small blurred props only at the far edges, warm light',
  litter: 'a clean bright minimalist set, white marble floor, a green plant far in the corner, airy fresh feeling',
  toys: 'a colorful playful studio with a round podium, blurred yarn balls only at the far edges, soft bokeh, joyful mood',
  health: 'a calm clean set with a white round podium, soft mint and white tones, gentle light',
  groom: 'a luxury spa set with a pink marble podium, folded towels blurred at the far edge, elegant soft pink tones',
  _: 'an elegant premium studio backdrop with a round marble podium, soft gradient pink and gold light',
};
export async function aiBackground(env, p, prompt) {
  if (!env.AI) return null;
  const use = await getUse(env); if (use.n > AI_DAILY * 0.95) return null;
  const scene = prompt || SCENES[p && p.cat] || SCENES._;
  const full = `Premium advertising photography background, ${scene}, with a clean empty surface (table or podium) in the lower center where a product will be placed, the center area completely empty, soft studio lighting, shallow depth of field, high-end commercial look, sharp, 4k, no text, no letters, no logos, no packaging, no bottles, no bowls in the center, no animals, no people`;
  const r = await env.AI.run(IMG_MODEL, { prompt: full, steps: 6 });
  await addUse(env, 4 * 4.8 + 6 * 9.6, 'img');
  return r && r.image ? r.image : null; // base64 JPEG
}

/* ---------- product cut-outs (made once by the AI model in a browser, kept as PNG) ---------- */
export const getCuts = env => J(env, 'ai:cuts', {});
export const CUT_V = 2; // v2 = HD photo + smooth edges; older (500px) cut-outs are redone
export async function saveCut(env, pid, src, b64, by = 'browser', v = 1) {
  if (!pid || !b64 || b64.length < 500 || b64.length > 16_000_000) return null;
  { const c0 = (await getCuts(env))[pid]; if (by !== 'server' && c0 && c0.by === 'server' && (c0.v || 1) >= v && c0.src === String(src || '').slice(0, 400)) return c0; } // never replace a server-quality cut-out with a browser one
  const name = `cut-${String(pid).replace(/[^a-z0-9-]/gi, '').slice(0, 60)}-${Date.now().toString(36)}.png`;
  const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  await env.DATA.put('img:images/u/' + name, bin, { metadata: { type: 'image/png' } });
  const cuts = await getCuts(env); const old = cuts[pid];
  cuts[pid] = { img: 'images/u/' + name, src: String(src || '').slice(0, 400), t: Date.now(), by, v: +v || 1 };
  await P(env, 'ai:cuts', cuts);
  if (old && old.img) await env.DATA.delete('img:' + old.img).catch(() => {});
  return cuts[pid];
}

/* ---------- storage + publishing ---------- */
export async function saveImage(env, b64, prefix) {
  const name = `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}.jpg`;
  const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  await env.DATA.put('img:images/u/' + name, bin, { metadata: { type: 'image/jpeg' } });
  return 'images/u/' + name;
}
// Facebook token helpers. exp: 0 = never expires, a unix time = expires then, null = unknown.
export async function tokenInfo(token) {
  try {
    const j = await fetch(`${GRAPH}/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(token)}`).then(r => r.json());
    const d = j && j.data; if (!d) return { exp: null };
    return { exp: typeof d.expires_at === 'number' ? d.expires_at : null, valid: d.is_valid !== false };
  } catch (e) { return { exp: null }; }
}
// With FB_APP_ID + FB_APP_SECRET set (Cloudflare env), any user token is swapped for a 60-day one.
export async function longUserToken(env, token) {
  const id = env.FB_APP_ID || '1650079613092550', secret = env.FB_APP_SECRET;
  if (!secret) return token;
  try {
    const j = await fetch(`${GRAPH}/oauth/access_token?grant_type=fb_exchange_token&client_id=${id}&client_secret=${encodeURIComponent(secret)}&fb_exchange_token=${encodeURIComponent(token)}`).then(r => r.json());
    return j.access_token || token;
  } catch (e) { return token; }
}
async function markFb(env, bad) {
  const fb = await getFb(env); if (!fb) return;
  if (!bad && !fb.bad) return;
  await env.DATA.put('sys:fb', JSON.stringify({ ...fb, bad: bad || null }));
}
// Facebook error codes -> plain Bengali help shown in the admin
function fbHelp(j, status) {
  const e = (j && j.error) || {}, msg = e.message || ('HTTP ' + status);
  if (e.code === 190 || e.code === 102) return 'ফেসবুক সংযোগের মেয়াদ শেষ বা বাতিল হয়েছে। রোবট পেজে "ফেসবুক এক চাপে সংযুক্ত করুন" আবার চাপুন। (' + msg + ')';
  if (e.code === 10 || e.code === 200 || (e.code >= 200 && e.code < 300)) return 'পেজে পোস্ট করার অনুমতি নেই। রোবট পেজে "ফেসবুক এক চাপে সংযুক্ত করুন" চেপে সব অনুমতিতে টিক দিন। (' + msg + ')';
  if (e.code === 368 || e.code === 32 || e.code === 4 || e.code === 17) return 'ফেসবুক কিছুক্ষণের জন্য পোস্ট আটকে রেখেছে, একটু পরে আবার চেষ্টা করুন। (' + msg + ')';
  return msg;
}
// Posts a photo to the page. The JPEG bytes are uploaded directly (Facebook does not have to download it from the site,
// which can fail); the public link is only a fallback.
export async function fbPost(env, imageUrl, message, bytes) {
  const fb = await getFb(env); if (!fb || !fb.token) return { ok: false, err: 'Facebook পেজ সংযুক্ত নেই' };
  if (!bytes) { try { const m = String(imageUrl).match(/\/(images\/u\/[^?#]+)/); if (m) bytes = await env.DATA.get('img:' + m[1], 'arrayBuffer'); } catch (e) {} }
  const tries = [];
  if (bytes) tries.push(() => { const f = new FormData(); f.append('source', new Blob([bytes], { type: 'image/jpeg' }), 'poster.jpg'); f.append('message', message || ''); f.append('published', 'true'); f.append('access_token', fb.token); return f; });
  tries.push(() => new URLSearchParams({ url: imageUrl, message: message || '', published: 'true', access_token: fb.token }));
  let last = { ok: false, err: 'ফেসবুকে পাঠানো যায়নি' };
  for (const mk of tries) {
    try {
      const r = await fetch(`${GRAPH}/${fb.page}/photos`, { method: 'POST', body: mk() });
      const j = await r.json().catch(() => ({}));
      if (j.id || j.post_id) { await markFb(env, null); return { ok: true, id: j.post_id || j.id }; }
      const err = fbHelp(j, r.status);
      // 190 = the token no longer works (password changed, app removed…), 200 = permission missing: show it in the admin
      if (j.error && [190, 102, 10, 200].includes(j.error.code)) { await markFb(env, { t: Date.now(), err }); return { ok: false, err, code: j.error.code }; }
      last = { ok: false, err, code: j.error && j.error.code };
    } catch (e) { last = { ok: false, err: String(e.message || e) }; }
  }
  return last;
}
export async function publish(env, origin, o) {
  const path = await saveImage(env, o.b64, o.by === 'robot' ? 'robot' : 'poster');
  let bytes = null; try { bytes = Uint8Array.from(atob(o.b64), c => c.charCodeAt(0)); } catch (e) {}
  const post = { id: 'rp' + Date.now().toString(36), t: Date.now(), img: path, pid: o.pid || '', name: o.name || '', price: o.price || 0, head: o.head || '', style: o.style || '',
    caption: String(o.caption || '').slice(0, 3000), by: o.by || 'admin', site: o.site !== false, fb: null };
  if (o.fb !== false) post.fb = await fbPost(env, origin + '/' + path, post.caption, bytes);
  const posts = await getPosts(env); posts.unshift(post); await savePosts(env, posts);
  await logActivity(env, o.by === 'robot' ? 'রোবট' : o.by, `পোস্টার প্রকাশ: ${post.name || post.head}${post.site ? ' · ওয়েবসাইট' : ''}${post.fb ? (post.fb.ok ? ' · Facebook ✓' : ' · Facebook ✗ ' + post.fb.err) : ''}`, 'robot');
  return post;
}

/* ---------- build the next robot job ---------- */
export async function buildJob(env, request, cfg, st, { pid, style } = {}) {
  const origin = new URL(request.url).origin, pub = PUBLIC;
  const [products, S] = await Promise.all([siteData(env, request, 'products.json'), siteData(env, request, 'settings.json')]);
  const all = Array.isArray(products) ? products : [];
  trackStock(st, all);
  const p = pid ? all.find(x => x.id === pid) : queue(cfg, st, all)[0];
  if (!p) return null;
  const st2 = style || (cfg.designer !== false ? 'designer' : nextStyle(cfg, st, !!env.AI, p));
  const copy = cfg.aiText ? await aiCopy(env, p, S || {}, pub) : templateCopy(p, S || {}, pub);
  let bg = '';
  if (st2 === 'scene') { try { const b = await aiBackground(env, p); if (b) bg = '/' + await saveImage(env, b, 'aibg'); } catch (e) {} }
  const img = /^https:\/\//.test(p.image) && !p.image.startsWith(origin) ? '/api/img?u=' + encodeURIComponent(p.image) : '/' + String(p.image).replace(/^\//, '');
  const cut = (await getCuts(env))[p.id];
  return { jobId: 'j' + Date.now().toString(36), style: bg || st2 !== 'scene' ? st2 : 'neon', size: cfg.size, bg, design: st2 === 'designer' && !!env.AI, ...copy,
    p: { id: p.id, name: pname(p), brand: p.brand || '', size: p.size || '', cat: p.cat || '', sub: p.sub || '', price: +p.price, old: +p.old || 0, image: img, cut: cut && cut.src === p.image && (cut.v || 1) >= CUT_V ? '/' + cut.img : '' },
    shop: { phone: (S && S.phone) || '', site: new URL(pub).host } };
}


/* ---------- AI designer: art direction + photographic scene + picking the best draft ---------- */
// The product itself is never generated: the AI only makes the empty set, the real cut-out is placed on it by the poster engine.
const SEASON = m => [11, 0, 1].includes(m) ? 'winter (soft warm light, cosy knit textures)' : [2, 3, 4].includes(m) ? 'spring (fresh flowers, bright daylight)' : [5, 6, 7, 8].includes(m) ? 'monsoon (fresh green leaves, soft rain light)' : 'autumn (golden hour, warm tones)';
const AD_SCENES = {
  food: ['a premium kitchen counter of pale oak with a ceramic bowl of fresh ingredients blurred far at the side', 'a soft seamless paper studio set with a round stone pedestal and gentle shadows of leaves', 'a cosy living room corner with a wool throw, blurred, warm lamp light'],
  treats: ['a playful pastel studio with a round podium and soft confetti bokeh far in the background', 'a sunny window sill with soft curtains, blurred, warm light'],
  litter: ['a bright clean minimal bathroom corner, white tiles softly blurred, airy fresh light', 'a calm seamless studio with a white marble plinth and a eucalyptus branch at the far edge'],
  toys: ['a joyful colourful studio with geometric podiums and soft bokeh balls far away', 'a cosy carpet floor of a modern living room, blurred toys at the far edges'],
  health: ['a clean calm studio with a white round plinth, soft mint and white tones, gentle morning light', 'a serene bathroom shelf with soft green plants, blurred'],
  groom: ['a luxury spa set with a pink marble plinth, rolled towels blurred far at the edge', 'a soft vanity table with a mirror glow, blurred, elegant'],
  _: ['an elegant premium studio set with a round marble pedestal and soft gradient light', 'a warm modern home interior, blurred, with a clean tabletop in front'],
};
const hexOk = v => /^#[0-9a-f]{6}$/i.test(String(v || '')) ? String(v) : '';
export async function artDirection(env, p, colors, opts = {}) {
  const cat = p.cat || '', pool = AD_SCENES[cat] || AD_SCENES._, n = Math.max(1, Math.min(2, opts.n || 1));
  const base = { layout: ['stage', 'split', 'hero'][Math.floor(Math.random() * 3)], mood: Math.random() < 0.35 ? 'deep' : 'light', accent: hexOk(colors && colors[0]), kicker: '',
    scenes: pool.slice().sort(() => Math.random() - 0.5).slice(0, n), ai: false };
  if (opts.size === 'story' && base.layout === 'split') base.layout = 'hero';
  if (opts.size === 'post' && base.layout === 'hero') base.layout = 'stage';
  if (!env.AI) return base;
  const use = await getUse(env); if (use.n > AI_DAILY * 0.9) return base;
  const tr = await J(env, 'ai:train', {});
  const sys = `You are the art director of a premium pet brand's social media, with 15 years of experience designing high-end product posters (think Apple, Royal Canin and top Dhaka e-commerce campaigns). You plan a poster where the REAL product photo will be placed on an empty set. You never describe the product itself in the scene. Reply with JSON only.`;
  const user = `Product: ${pname(p)}\nBrand: ${p.brand || '-'}\nCategory: ${cat}\nPackaging colours (dominant first): ${(colors || []).join(', ') || 'unknown'}\nSeason in Bangladesh now: ${SEASON(new Date().getUTCMonth())}\n${tr.brand ? 'Owner style notes: ' + String(tr.brand).slice(0, 300) + '\n' : ''}${opts.note ? 'Owner note: ' + String(opts.note).slice(0, 200) + '\n' : ''}
Plan ${n} different background scene${n > 1 ? 's' : ''} and the look. Rules for every scene: an empty set only (no products, packaging, bowls of pet food in the centre, animals, people, text or logos); a clean surface or pedestal across the lower part where the product will stand; background softly out of focus; colours that make the packaging colours pop (complementary or tonal harmony, never the exact same colour as the packaging so it does not disappear).
Return JSON: {"layout": "stage" | "split" | "hero", "mood": "light" | "deep" | "vivid", "accent": "#hex brand accent for headline and buttons, taken from or harmonising with the packaging", "kicker": "2-4 word English kicker in capitals such as PREMIUM CAT NUTRITION", "scenes": [${n} short English scene descriptions, 15-30 words each]}`;
  for (const m of TEXT_MODELS.slice(0, 2)) {
    try {
      const r = await env.AI.run(m, textArgs(m, [{ role: 'system', content: sys }, { role: 'user', content: user }], 400, 0.9));
      await addUse(env, textCost(m, r.usage, 500, 250), 'text');
      const out = aiOut(r);
      const js = JSON.parse((out.match(/\{[\s\S]*\}/) || ['{}'])[0]);
      const scenes = (Array.isArray(js.scenes) ? js.scenes : []).map(x => String(x).replace(/[^\w ,.'&-]/g, ' ').trim().slice(0, 260)).filter(x => x.length > 12).slice(0, n);
      if (!scenes.length) continue;
      while (scenes.length < n) scenes.push(pool[scenes.length % pool.length]);
      const layout = ['stage', 'split', 'hero'].includes(js.layout) ? js.layout : base.layout;
      return { layout: opts.size === 'story' && layout === 'split' ? 'hero' : opts.size === 'post' && layout === 'hero' ? 'stage' : layout,
        mood: ['light', 'deep', 'vivid'].includes(js.mood) ? js.mood : base.mood, accent: hexOk(js.accent) || base.accent,
        kicker: String(js.kicker || '').replace(/[^\w &+.'-]/g, '').trim().slice(0, 34).toUpperCase(), scenes, ai: true, model: m };
    } catch (e) { /* next model */ }
  }
  return base;
}
const DIMS = { post: [1024, 1024], portrait: [1024, 1280], story: [896, 1600] };
export async function sceneImage(env, scene, ad, size) {
  if (!env.AI) return null;
  const use = await getUse(env); if (use.n > AI_DAILY * 0.95) return null;
  const [w, h] = DIMS[size] || DIMS.portrait;
  const where = ad.layout === 'split' ? 'The left half of the frame is calm and empty (space for text); the empty surface continues to the right side where the product will stand.'
    : ad.layout === 'hero' ? 'The empty surface is in the middle of the frame; the lower third is calm and softly blurred.'
    : 'The empty surface or round pedestal sits in the lower centre; the top quarter is calm, clean and softly blurred (space for a headline).';
  const prompt = `Professional advertising photograph, an empty set for a premium pet product poster: ${scene}. ${where} Camera at surface level, 50mm lens, shallow depth of field, soft diffused key light with gentle shadows, ${ad.mood === 'deep' ? 'dark moody luxurious tones with a soft rim light' : ad.mood === 'vivid' ? 'bold saturated colourful tones' : 'bright airy high-key tones'}${ad.accent ? `, colour palette harmonising with ${ad.accent}` : ''}, magazine quality, photorealistic, 8k. Absolutely no text, no letters, no logos, no products, no packaging, no bags, no bottles, no animals, no people.`;
  try { // FLUX.2 klein takes a multipart form
    const form = new FormData(); form.append('prompt', prompt); form.append('width', String(w)); form.append('height', String(h));
    const req = new Request('http://form', { method: 'POST', body: form });
    const r = await env.AI.run(IMG_PRO, { multipart: { body: req.body, contentType: req.headers.get('content-type') } });
    const img = r && (r.image || (r.result && r.result.image));
    if (img) { await addUse(env, Math.ceil(w / 512) * Math.ceil(h / 512) * 26.05, 'img'); return img; }
  } catch (e) { /* fall back to FLUX.1 schnell */ }
  try {
    const r = await env.AI.run(IMG_MODEL, { prompt: prompt.slice(0, 2000), steps: 8 });
    await addUse(env, 4 * 4.8 + 8 * 9.6, 'img');
    return r && r.image ? r.image : null;
  } catch (e) { return null; }
}
// art direction + n scenes, saved as pictures; returns [{ ad, bg }]
export async function designVariants(env, p, colors, opts = {}) {
  const ad = await artDirection(env, p, colors, opts), out = [];
  const imgs = await Promise.all(ad.scenes.map(sc => sceneImage(env, sc, ad, opts.size).catch(() => null)));
  for (let i = 0; i < ad.scenes.length; i++) {
    const v = { layout: ad.layout, mood: ad.mood, accent: ad.accent, kicker: ad.kicker, scene: ad.scenes[i], ai: ad.ai };
    if (i === 1) v.layout = ad.layout === 'stage' ? (opts.size === 'story' ? 'hero' : 'split') : 'stage'; // second draft tries another composition
    let bg = '';
    if (imgs[i]) bg = opts.dataUrl ? 'data:image/jpeg;base64,' + imgs[i] : '/' + await saveImage(env, imgs[i], 'aibg');
    out.push({ ad: v, bg });
  }
  return out;
}
// a vision model looks at the finished drafts like a creative director and picks the best one
export async function judgeDrafts(env, previews) {
  const imgs = (previews || []).filter(x => /^data:image\/(jpeg|png|webp);base64,/.test(x) && x.length < 400000).slice(0, 3);
  if (!env.AI || imgs.length < 2) return { best: 0, why: 'only one draft' };
  const use = await getUse(env); if (use.n > AI_DAILY * 0.9) return { best: 0, why: 'saving credits' };
  const content = [{ type: 'text', text: `You are a strict creative director. Here are ${imgs.length} drafts of the same product poster for a premium pet shop. Score each from 1-10 for: professional premium look, the product clearly visible and realistically placed, readable Bangla headline, clean balanced layout, attractive colours. Reply with JSON only: {"scores":[...], "best": index starting at 0, "why": "one short sentence"}` }]
    .concat(imgs.map(u => ({ type: 'image_url', image_url: { url: u } })));
  for (const m of JUDGE_MODELS) {
    try {
      const r = await env.AI.run(m, { messages: [{ role: 'user', content }], max_tokens: 160, temperature: 0.2 });
      await addUse(env, textCost(m, r.usage, 3000, 80), 'text');
      const out = aiOut(r);
      const js = JSON.parse((out.match(/\{[\s\S]*\}/) || ['{}'])[0]);
      let best = Number.isInteger(js.best) ? js.best : -1;
      if (Array.isArray(js.scores) && js.scores.length === imgs.length && best < 0) best = js.scores.indexOf(Math.max(...js.scores.map(Number)));
      if (best >= 0 && best < imgs.length) return { best, scores: js.scores || [], why: String(js.why || '').slice(0, 200), model: m };
    } catch (e) { /* next model */ }
  }
  return { best: 0, why: 'judge unavailable' };
}
