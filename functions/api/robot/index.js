// Admin API for the robot section.
// GET  -> settings, today's slots, recent posters, Facebook + AI status.
// POST {action: 'save'|'plan'|'publish'|'fb'|'fbtest'|'fbclear'|'hide'|'del'|'skip', ...}
import { json, getAdmin, denied, canWrite, logActivity } from '../_util.js';
import { getCfg, saveCfg, getState, saveState, getPosts, savePosts, getFb, getUse, slotsOf, nextSlot, buildJob, publish, trackStock, siteData, GRAPH, AI_DAILY } from '../_robot.js';

export async function onRequestGet({ request, env }) {
  const u = await getAdmin(env, request); if (!u) return denied();
  if (!env.DATA) return json({ ok: false, error: 'KV binding DATA not set' }, 500);
  const [cfg, st, posts, fb, use] = await Promise.all([getCfg(env), getState(env), getPosts(env), getFb(env), getUse(env)]);
  const products = await siteData(env, request, 'products.json');
  trackStock(st, Array.isArray(products) ? products : []); await saveState(env, st);
  if (fb && fb.token && (!fb.lifeT || Date.now() - fb.lifeT > 12 * 3600e3)) { const life = await fbLife(fb.token); if (life) { fb.life = life; fb.lifeT = Date.now(); await env.DATA.put('sys:fb', JSON.stringify(fb)); } }
  return json({ ok: true, cfg, slots: slotsOf(cfg), done: st.done, next: nextSlot(cfg, st), claim: st.claim ? { slot: st.claim.slot, t: st.claim.t } : null,
    last: st.last, fresh: st.fresh, posts: posts.slice(0, 60),
    fb: fb ? { connected: true, page: fb.page, name: fb.name, t: fb.t, life: fb.life || null } : { connected: false },
    ai: { on: !!env.AI, used: use.n, text: use.text || 0, img: use.img || 0, limit: AI_DAILY } });
}

// How long a token lives: Facebook's debug_token. expires 0 = never (a page token made from a long-lived user token).
async function fbLife(token) {
  try {
    const j = await fetch(`${GRAPH}/debug_token?input_token=${encodeURIComponent(token)}&access_token=${encodeURIComponent(token)}`).then(r => r.json());
    const d = j.data || {}; return { valid: !!d.is_valid, exp: d.is_valid ? (+d.expires_at || 0) * 1000 : -1, type: d.type || '' };
  } catch (e) { return null; }
}
// A short-lived user token becomes a 60-day one when the app's id + secret are set (FB_APP_ID / FB_APP_SECRET);
// a page token taken from that never expires, so the page stays connected for good.
async function longLived(env, token) {
  if (!env.FB_APP_ID || !env.FB_APP_SECRET) return token;
  try {
    const j = await fetch(`${GRAPH}/oauth/access_token?grant_type=fb_exchange_token&client_id=${env.FB_APP_ID}&client_secret=${encodeURIComponent(env.FB_APP_SECRET)}&fb_exchange_token=${encodeURIComponent(token)}`).then(r => r.json());
    return j.access_token || token;
  } catch (e) { return token; }
}
async function fbConnect(token, pageId) {
  // Accepts a Page token or a user token (then picks the page from /me/accounts).
  const get = async p => { const r = await fetch(GRAPH + p + (p.includes('?') ? '&' : '?') + 'access_token=' + encodeURIComponent(token)); return r.json(); };
  const acc = await get('/me/accounts?fields=id,name,access_token&limit=100').catch(() => ({}));
  if (Array.isArray(acc.data) && acc.data.length) {
    const pg = acc.data.find(x => x.id === pageId) || acc.data.find(x => /smart\s*pet/i.test(x.name)) || acc.data[0];
    return { page: pg.id, name: pg.name, token: pg.access_token };
  }
  const me = await get('/me?fields=id,name').catch(() => ({}));
  if (me && me.id) return { page: me.id, name: me.name, token };
  throw new Error((acc.error && acc.error.message) || (me.error && me.error.message) || 'টোকেন কাজ করছে না');
}

export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const u = await getAdmin(env, request, b); if (!u) return denied();
  if (!env.DATA) return json({ ok: false, error: 'KV binding DATA not set' }, 500);
  const origin = new URL(request.url).origin, A = b.action;
  const need = area => { if (!canWrite(u, area)) throw Object.assign(new Error('no permission'), { code: 403 }); };
  try {
    if (A === 'save') {
      need('settings'); const old = await getCfg(env); const cfg = await saveCfg(env, Object.assign(old, b.cfg || {}));
      await logActivity(env, u.email, b.log || 'রোবটের সেটিং বদলানো হলো', 'robot');
      return json({ ok: true, cfg });
    }
    if (A === 'plan') { // a ready job for "post now" (the browser renders the poster)
      need('posts'); const cfg = await getCfg(env), st = await getState(env);
      const job = await buildJob(env, request, cfg, st, { pid: b.pid, style: b.style }); await saveState(env, st);
      return job ? json({ ok: true, job }) : json({ ok: false, error: 'স্টকে কোনো প্রোডাক্ট নেই' }, 404);
    }
    if (A === 'publish') {
      need('posts'); const img = String(b.image || '').replace(/^data:image\/\w+;base64,/, '');
      if (img.length < 1000 || img.length > 4_000_000) return json({ ok: false, error: 'ছবি ঠিক নেই' }, 400);
      const post = await publish(env, origin, { b64: img, pid: b.pid, name: b.name, price: b.price, head: b.head, caption: b.caption, style: b.style, by: u.email, site: b.site !== false, fb: !!b.fb });
      if (b.pid) { const st = await getState(env); st.last[b.pid] = Date.now(); await saveState(env, st); }
      return json({ ok: true, post });
    }
    if (A === 'fb') {
      if (u.role !== 'owner') return json({ ok: false, error: 'শুধু মালিক পেজ সংযুক্ত করতে পারবেন' }, 403);
      const r = await fbConnect(await longLived(env, String(b.token || '').trim()), String(b.page || '').trim());
      const life = await fbLife(r.token);
      await env.DATA.put('sys:fb', JSON.stringify({ ...r, t: Date.now(), by: u.email, life, lifeT: Date.now() }));
      await logActivity(env, u.email, 'Facebook পেজ সংযুক্ত: ' + r.name, 'robot');
      return json({ ok: true, page: r.page, name: r.name, life });
    }
    if (A === 'fbtest') {
      const fb = await getFb(env); if (!fb) return json({ ok: false, error: 'পেজ সংযুক্ত নেই' });
      const j = await fetch(`${GRAPH}/${fb.page}?fields=id,name,fan_count&access_token=${encodeURIComponent(fb.token)}`).then(r => r.json());
      const life = await fbLife(fb.token); if (life) { fb.life = life; fb.lifeT = Date.now(); await env.DATA.put('sys:fb', JSON.stringify(fb)); }
      return j.id ? json({ ok: true, name: j.name, fans: j.fan_count, life }) : json({ ok: false, error: (j.error && j.error.message) || 'কাজ করছে না' });
    }
    if (A === 'fbclear') {
      if (u.role !== 'owner') return json({ ok: false, error: 'শুধু মালিক' }, 403);
      await env.DATA.delete('sys:fb'); await logActivity(env, u.email, 'Facebook পেজের সংযোগ মুছে ফেলা হলো', 'robot'); return json({ ok: true });
    }
    if (A === 'hide' || A === 'del') {
      need('posts'); let posts = await getPosts(env);
      if (A === 'del') posts = posts.filter(x => x.id !== b.id); else posts.forEach(x => { if (x.id === b.id) x.hidden = !x.hidden; });
      await savePosts(env, posts); return json({ ok: true });
    }
    if (A === 'fbpost') { // post an already published poster to the Facebook page (e.g. one made before the page was connected)
      need('posts'); const posts = await getPosts(env), p = posts.find(x => x.id === b.id); if (!p) return json({ ok: false, error: 'পোস্ট পাওয়া যায়নি' }, 404);
      p.fb = await fbPost(env, origin + '/' + p.img, b.caption ? String(b.caption).slice(0, 3000) : p.caption); await savePosts(env, posts);
      await logActivity(env, u.email, 'ফেসবুকে পোস্ট: ' + (p.name || p.head) + (p.fb.ok ? ' ✓' : ' ✗ ' + p.fb.err), 'robot');
      return json({ ok: !!p.fb.ok, fb: p.fb, error: p.fb.ok ? undefined : p.fb.err });
    }
    if (A === 'skip') { // mark today's slot as done without posting
      need('settings'); const st = await getState(env); st.done[b.slot] = { t: Date.now(), skipped: true }; await saveState(env, st); return json({ ok: true });
    }
    return json({ ok: false, error: 'unknown action' }, 400);
  } catch (e) { return json({ ok: false, error: String(e.message || e) }, e.code || 500); }
}
