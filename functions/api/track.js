// Public: one small beacon per visit from the website. Aggregated per Dhaka day.
import { json, today } from './_util.js';
export async function onRequestPost({ request, env }) {
  if (!env.DATA) return json({ ok: true });
  let b = {}; try { b = JSON.parse(await request.text()); } catch (e) { return json({ ok: false }, 400); }
  const day = today(), key = 'stats:' + day;
  let s = {}; try { s = JSON.parse(await env.DATA.get(key) || '{}'); } catch (e) {}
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
  const top = Object.entries(s.top).sort((a, c) => c[1] - a[1]).slice(0, 60); s.top = Object.fromEntries(top);
  s.last = { t: Date.now(), page: String(b.page || '/').slice(0, 80), src };
  await env.DATA.put(key, JSON.stringify(s), { expirationTtl: 400 * 86400 });
  await env.DATA.put('live:last', JSON.stringify({ t: Date.now(), page: s.last.page, src }));
  return json({ ok: true });
}
