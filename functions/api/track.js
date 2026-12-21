// Public: one small beacon per visit from the website. Aggregated per Dhaka day.
import { json, today } from './_util.js';
// KV allows only ~1000 writes a day on the free plan, and orders/logins need those writes. So visits are added up
// in memory and written at most once a minute per server (a few visits can be lost if a server restarts: fine for stats).
let BUF = null, LAST = 0;
function add(s, b) {
  const n = (x, m = 500) => Math.max(0, Math.min(m, Number(x) || 0));
  s.visitors = (s.visitors || 0) + 1;
  s.views = (s.views || 0) + Math.max(1, n(b.views));
  s.productViews = (s.productViews || 0) + n(b.pv);
  s.carts = (s.carts || 0) + n(b.cart);
  s.orderClicks = (s.orderClicks || 0) + n(b.oc);
  s.time = (s.time || 0) + n(b.sec, 3600);
  const src = String(b.src || 'direct').slice(0, 40).replace(/[^\w.\-]/g, '');
  s.src = s.src || {}; s.src[src] = (s.src[src] || 0) + 1;
  s.dev = s.dev || {}; const dv = b.m ? 'mobile' : 'desktop'; s.dev[dv] = (s.dev[dv] || 0) + 1;
  s.top = s.top || {};
  for (const id of (Array.isArray(b.ids) ? b.ids : []).slice(0, 20)) { const k = String(id).slice(0, 80); s.top[k] = (s.top[k] || 0) + 1; }
  s.last = { t: Date.now(), page: String(b.page || '/').slice(0, 80), src };
}
function merge(s, d) {
  for (const k of ['visitors', 'views', 'productViews', 'carts', 'orderClicks', 'time']) s[k] = (s[k] || 0) + (d[k] || 0);
  for (const k of ['src', 'dev', 'top']) { s[k] = s[k] || {}; for (const [x, v] of Object.entries(d[k] || {})) s[k][x] = (s[k][x] || 0) + v; }
  s.top = Object.fromEntries(Object.entries(s.top).sort((a, c) => c[1] - a[1]).slice(0, 60));
  if (d.last) s.last = d.last;
}
export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.DATA) return json({ ok: true });
  let b = {}; try { b = JSON.parse(await request.text()); } catch (e) { return json({ ok: false }, 400); }
  const day = today();
  if (!BUF || BUF.day !== day) { if (BUF && BUF.day !== day) waitUntil(flush(env, BUF)); BUF = { day, s: {} }; }
  add(BUF.s, b);
  if (Date.now() - LAST > 60e3) { LAST = Date.now(); const B = BUF; BUF = { day, s: {} }; waitUntil(flush(env, B)); }
  return json({ ok: true });
}
async function flush(env, B) {
  const key = 'stats:' + B.day;
  try {
    let s = {}; try { s = JSON.parse(await env.DATA.get(key) || '{}'); } catch (e) {}
    merge(s, B.s);
    await env.DATA.put(key, JSON.stringify(s), { expirationTtl: 400 * 86400 });
  } catch (e) {} // daily write limit reached: skip, never break the site
}
