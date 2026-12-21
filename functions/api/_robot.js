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
export const CFG_DEF = { on: true, perDay: 4, times: ['10:00', '13:30', '17:00', '20:30'], site: true, fb: true, aiText: true, aiBg: true,
  styles: STYLE_KEYS.slice(), size: 'portrait', exclude: [], pin: [] };
const TEXT_MODELS = ['@cf/google/gemma-3-12b-it', '@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/meta/llama-3.1-8b-instruct-fp8-fast'];
const IMG_MODEL = '@cf/black-forest-labs/flux-1-schnell';
export const AI_DAILY = 10000;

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

export async function addUse(env, neurons, kind) {
  const k = 'ai:use:' + new Date().toISOString().slice(0, 10); // Cloudflare's free allowance resets at 00:00 UTC
  const u = await J(env, k, { n: 0, text: 0, img: 0 });
  u.n = Math.round((u.n + neurons) * 10) / 10; u[kind] = (u[kind] || 0) + 1;
  await env.DATA.put(k, JSON.stringify(u), { expirationTtl: 40 * 86400 });
  return u;
}
export const getUse = env => J(env, 'ai:use:' + new Date().toISOString().slice(0, 10), { n: 0, text: 0, img: 0 });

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
      const r = await env.AI.run(m, { messages: [{ role: 'system', content: sys }, { role: 'user', content: user }], max_tokens: 350, temperature: 0.8 });
      const out = typeof r.response === 'string' ? r.response : JSON.stringify(r.response || '');
      const u = r.usage || {}; await addUse(env, ((u.prompt_tokens || 450) * 31371 + (u.completion_tokens || 250) * 50560) / 1e6, 'text');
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
export async function saveCut(env, pid, src, b64, by = 'browser') {
  if (!pid || !b64 || b64.length < 500 || b64.length > 8_000_000) return null;
  { const c0 = (await getCuts(env))[pid]; if (by !== 'server' && c0 && c0.by === 'server' && c0.src === String(src || '').slice(0, 400)) return c0; } // never replace a server-quality cut-out with a browser one
  const name = `cut-${String(pid).replace(/[^a-z0-9-]/gi, '').slice(0, 60)}-${Date.now().toString(36)}.png`;
  const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  await env.DATA.put('img:images/u/' + name, bin, { metadata: { type: 'image/png' } });
  const cuts = await getCuts(env); const old = cuts[pid];
  cuts[pid] = { img: 'images/u/' + name, src: String(src || '').slice(0, 400), t: Date.now(), by };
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
export async function fbPost(env, imageUrl, message) {
  const fb = await getFb(env); if (!fb || !fb.token) return { ok: false, err: 'Facebook পেজ সংযুক্ত নেই' };
  const body = new URLSearchParams({ url: imageUrl, message, access_token: fb.token });
  try {
    const r = await fetch(`${GRAPH}/${fb.page}/photos`, { method: 'POST', body });
    const j = await r.json();
    if (j.id || j.post_id) { await markFb(env, null); return { ok: true, id: j.post_id || j.id }; }
    const err = (j.error && j.error.message) || 'HTTP ' + r.status;
    // 190 = the token no longer works (password changed, app removed…): show it in the admin
    if (j.error && (j.error.code === 190 || j.error.code === 102)) await markFb(env, { t: Date.now(), err });
    return { ok: false, err };
  } catch (e) { return { ok: false, err: String(e.message || e) }; }
}
export async function publish(env, origin, o) {
  const path = await saveImage(env, o.b64, o.by === 'robot' ? 'robot' : 'poster');
  const post = { id: 'rp' + Date.now().toString(36), t: Date.now(), img: path, pid: o.pid || '', name: o.name || '', price: o.price || 0, head: o.head || '', style: o.style || '',
    caption: String(o.caption || '').slice(0, 3000), by: o.by || 'admin', site: o.site !== false, fb: null };
  if (o.fb !== false) post.fb = await fbPost(env, origin + '/' + path, post.caption);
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
  const st2 = style || nextStyle(cfg, st, !!env.AI, p);
  const copy = cfg.aiText ? await aiCopy(env, p, S || {}, pub) : templateCopy(p, S || {}, pub);
  let bg = '';
  if (st2 === 'scene') { try { const b = await aiBackground(env, p); if (b) bg = '/' + await saveImage(env, b, 'aibg'); } catch (e) {} }
  const img = /^https:\/\//.test(p.image) && !p.image.startsWith(origin) ? '/api/img?u=' + encodeURIComponent(p.image) : '/' + String(p.image).replace(/^\//, '');
  const cut = (await getCuts(env))[p.id];
  return { jobId: 'j' + Date.now().toString(36), style: bg || st2 !== 'scene' ? st2 : 'neon', size: cfg.size, bg, ...copy,
    p: { id: p.id, name: pname(p), brand: p.brand || '', size: p.size || '', cat: p.cat || '', sub: p.sub || '', price: +p.price, old: +p.old || 0, image: img, cut: cut && cut.src === p.image ? '/' + cut.img : '' },
    shop: { phone: (S && S.phone) || '', site: new URL(pub).host } };
}
