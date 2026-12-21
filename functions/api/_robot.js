// Shared logic for the poster robot and the AI poster studio.
// KV keys: robot:cfg (settings), robot:state (today's slots, what was posted when), robot:posts (published posters),
//          sys:fb (Facebook Page id + token, never sent to the browser), ai:use:YYYY-MM-DD (daily AI usage).
import { today, logActivity } from './_util.js';

export const GRAPH = 'https://graph.facebook.com/v25.0';
export const PUBLIC = 'https://smartpetshopbd.pages.dev'; // links in captions always point at the live shop
export const STYLE_KEYS = ['studio', 'noir', 'burst', 'pastel', 'split', 'aurora'];
export const CFG_DEF = { on: true, perDay: 4, times: ['10:00', '13:30', '17:00', '20:30'], site: true, fb: true, aiText: true, aiBg: true,
  styles: STYLE_KEYS.slice(), size: 'portrait', exclude: [], pin: [] };
const TEXT_MODELS = ['@cf/google/gemma-3-12b-it', '@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/meta/llama-3.1-8b-instruct-fp8-fast'];
const IMG_MODEL = '@cf/black-forest-labs/flux-1-schnell';
export const AI_DAILY = 10000;

const J = async (env, k, d) => { try { return JSON.parse(await env.DATA.get(k) || 'null') ?? d; } catch (e) { return d; } };
const P = (env, k, v) => env.DATA.put(k, JSON.stringify(v));

export async function getCfg(env) { return Object.assign({}, CFG_DEF, await J(env, 'robot:cfg', {})); }
export async function saveCfg(env, c) {
  const n = Object.assign({}, CFG_DEF, c);
  n.perDay = Math.max(1, Math.min(6, +n.perDay || 4));
  n.times = (Array.isArray(n.times) ? n.times : CFG_DEF.times).filter(t => /^\d{2}:\d{2}$/.test(t)).slice(0, 6).sort();
  n.styles = (n.styles || []).filter(s => STYLE_KEYS.includes(s)); if (!n.styles.length) n.styles = STYLE_KEYS.slice();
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
export function nextStyle(cfg, st, ai) {
  const list = cfg.styles.slice(); if (ai && cfg.aiBg) list.push('scene');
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
const tk = n => '৳' + Math.round(+n || 0).toLocaleString('en-IN');
export function templateCopy(p, S, origin) {
  const off = +p.old > +p.price ? Math.round((1 - p.price / p.old) * 100) : 0;
  const hooks = HOOKS[p.cat] || HOOKS._, head = off >= 10 && Math.random() < 0.5 ? `${off}% ছাড়ে ${CAT_BN[p.cat] || 'সেরা প্রোডাক্ট'}` : hooks[Math.floor(Math.random() * hooks.length)];
  const sub = `${p.brand ? p.brand + ' · ' : ''}১০০% অরিজিনাল · সারা বাংলাদেশে ডেলিভারি`;
  return { head, sub, tag: 'অর্ডার করুন →', caption: caption(p, S, origin, head), ai: false };
}
function caption(p, S, origin, head, body = '') {
  const off = +p.old > +p.price ? Math.round((1 - p.price / p.old) * 100) : 0, free = +S.free_delivery || 0;
  return [`🐾 ${head}`, '', `✨ ${pname(p)}${p.size ? ' (' + p.size + ')' : ''}`, body,
    `💰 দাম: ${tk(p.price)}${off ? ` (আগে ${tk(p.old)} · ${off}% ছাড়)` : ''}`,
    `🚚 সারা বাংলাদেশে হোম ডেলিভারি${free ? ` · ${tk(free)}+ অর্ডারে ফ্রি ডেলিভারি` : ''}`,
    `✅ ১০০% অরিজিনাল প্রোডাক্ট · ক্যাশ অন ডেলিভারি`, '',
    `🛒 অর্ডার করুন: ${origin}/#p=${encodeURIComponent(p.id)}`,
    `📞 ${S.phone || ''} (কল/WhatsApp)`, `📍 ${S.address_bn || 'মিরপুর, ঢাকা'}`, '',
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
  const sys = 'You are the senior copywriter of a premium pet brand in Bangladesh (Smart Pet Shop BD, Mirpur, Dhaka). You write short, emotional, premium ad copy in natural Bangla (Bengali script), like the posters of Royal Canin, Whiskas or Purina Bangladesh pages. Never invent facts, health claims or prices. Reply with JSON only.';
  const user = `Product: ${pname(p)}\nBrand: ${p.brand || '-'}\nCategory: ${CAT_BN[p.cat] || p.cat}\nSize: ${p.size || '-'}\nPrice: ${p.price} taka${off ? `, was ${p.old} (${off}% off)` : ''}\nDetails: ${String(p.desc_bn || p.desc_en || '').slice(0, 500)}\n${opts.note ? 'Owner note: ' + opts.note + '\n' : ''}
Return JSON with keys:
"head": poster headline in Bangla, max 32 characters, a catchy hook (not just the product name),
"sub": one supporting line in Bangla, max 60 characters, from the real details,
"tag": button text in Bangla, max 16 characters,
"body": 2 short lines in Bangla for the Facebook caption about why customers will love it (from the details only).`;
  for (const m of TEXT_MODELS) {
    try {
      const r = await env.AI.run(m, { messages: [{ role: 'system', content: sys }, { role: 'user', content: user }], max_tokens: 350, temperature: 0.8 });
      const out = typeof r.response === 'string' ? r.response : JSON.stringify(r.response || '');
      const u = r.usage || {}; await addUse(env, ((u.prompt_tokens || 450) * 31371 + (u.completion_tokens || 250) * 50560) / 1e6, 'text');
      const js = JSON.parse((out.match(/\{[\s\S]*\}/) || ['{}'])[0]);
      if (!js.head) continue;
      const cut = (s, n) => String(s || '').replace(/["“”]/g, '').trim().slice(0, n);
      const head = cut(js.head, 44), sub = cut(js.sub, 80), tag = cut(js.tag, 20) || 'অর্ডার করুন →';
      return { head, sub, tag, caption: caption(p, S, origin, head, cut(js.body, 300)), ai: true, model: m };
    } catch (e) { /* try the next model */ }
  }
  return templateCopy(p, S, origin);
}

const SCENES = {
  food: 'a cozy modern kitchen corner with a ceramic cat bowl, soft morning sunlight, warm cream and blush tones',
  treats: 'a playful pastel scene with soft cushions and scattered paw-shaped cookies, warm light',
  litter: 'a clean bright minimalist bathroom corner, white tiles, green plant, airy fresh feeling',
  toys: 'a colorful playful living room floor with yarn balls, soft bokeh, joyful mood',
  health: 'a calm clean veterinary-style setting, soft mint and white tones, gentle light',
  groom: 'a luxury spa scene with towels and soft pink tones, elegant',
  _: 'an elegant premium studio backdrop with a round marble podium, soft gradient pink and gold light',
};
export async function aiBackground(env, p, prompt) {
  if (!env.AI) return null;
  const use = await getUse(env); if (use.n > AI_DAILY * 0.95) return null;
  const scene = prompt || SCENES[p && p.cat] || SCENES._;
  const full = `Professional advertising photography background, ${scene}, empty space in the center for a product, shallow depth of field, high-end commercial look, 4k, no text, no letters, no logos, no packaging, no people`;
  const r = await env.AI.run(IMG_MODEL, { prompt: full, steps: 6 });
  await addUse(env, 4 * 4.8 + 6 * 9.6, 'img');
  return r && r.image ? r.image : null; // base64 JPEG
}

/* ---------- storage + publishing ---------- */
export async function saveImage(env, b64, prefix) {
  const name = `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}.jpg`;
  const bin = Uint8Array.from(atob(b64), c => c.charCodeAt(0));
  await env.DATA.put('img:images/u/' + name, bin, { metadata: { type: 'image/jpeg' } });
  return 'images/u/' + name;
}
export async function fbPost(env, imageUrl, message) {
  const fb = await getFb(env); if (!fb || !fb.token) return { ok: false, err: 'Facebook পেজ সংযুক্ত নেই' };
  const body = new URLSearchParams({ url: imageUrl, message, access_token: fb.token });
  try {
    const r = await fetch(`${GRAPH}/${fb.page}/photos`, { method: 'POST', body });
    const j = await r.json();
    if (j.id || j.post_id) return { ok: true, id: j.post_id || j.id };
    return { ok: false, err: (j.error && j.error.message) || 'HTTP ' + r.status };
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
  const st2 = style || nextStyle(cfg, st, !!env.AI);
  const copy = cfg.aiText ? await aiCopy(env, p, S || {}, pub) : templateCopy(p, S || {}, pub);
  let bg = '';
  if (st2 === 'scene') { try { const b = await aiBackground(env, p); if (b) bg = '/' + await saveImage(env, b, 'aibg'); } catch (e) {} }
  const img = /^https:\/\//.test(p.image) && !p.image.startsWith(origin) ? '/api/img?u=' + encodeURIComponent(p.image) : '/' + String(p.image).replace(/^\//, '');
  return { jobId: 'j' + Date.now().toString(36), style: bg || st2 !== 'scene' ? st2 : 'aurora', size: cfg.size, bg, ...copy,
    p: { id: p.id, name: pname(p), brand: p.brand || '', size: p.size || '', price: +p.price, old: +p.old || 0, image: img },
    shop: { phone: (S && S.phone) || '', site: new URL(pub).host } };
}
