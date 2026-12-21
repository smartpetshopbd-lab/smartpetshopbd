// Admin key/value store for panel data (orders, customers, expenses, team, posts...).
// GET /api/store?k=orders   POST /api/store {k, v}
import { json, getAdmin, denied, canWrite, logActivity } from './_util.js';
import { mergeQueued, keepOrders, backfill } from './_orders.js';
const KEYS = { orders: 'orders', chats: 'orders', customers: 'orders', expenses: 'money', team: 'team', activity: 'read', posts: 'posts', designs: 'posts',
  notes: 'posts', tools: 'posts', notify: 'posts', robot: 'settings', ai: 'settings', steadfast: 'settings', seo: 'posts', applock: 'posts' };
export async function onRequestGet({ request, env }) {
  const u = await getAdmin(env, request); if (!u) return denied();
  const k = new URL(request.url).searchParams.get('k');
  if (!(k in KEYS)) return json({ ok: false, error: 'bad key' }, 400);
  if (!env.DATA) return json({ ok: true, v: null, kv: false });
  let v = JSON.parse(await env.DATA.get('store:' + k) || 'null');
  if (k === 'orders' && env.DB) { v = await mergeQueued(env, Array.isArray(v) ? v : []); await backfill(env, v); }
  return json({ ok: true, v });
}
export async function onRequestPost({ request, env }) {
  let body; try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const u = await getAdmin(env, request, body); if (!u) return denied();
  const k = body.k;
  if (!(k in KEYS) || KEYS[k] === 'read') return json({ ok: false, error: 'bad key' }, 400);
  if (!canWrite(u, KEYS[k])) return json({ ok: false, error: 'no permission' }, 403);
  if (!env.DATA) return json({ ok: false, error: 'KV binding DATA not set' }, 500);
  let v = body.v ?? null, changed = [];
  if (k === 'orders' && Array.isArray(v) && env.DB) {
    // never drop an order that is waiting in the D1 queue, and keep D1's permanent copy of changed orders up to date
    v = await mergeQueued(env, v, false);
    let old = []; try { old = JSON.parse(await env.DATA.get('store:orders') || '[]'); } catch (e) {}
    const was = new Map(old.map(o => [o.id, JSON.stringify(o)])); changed = v.filter(o => o && o.id && was.get(o.id) !== JSON.stringify(o));
  }
  const text = JSON.stringify(v);
  if (text.length > 20_000_000) return json({ ok: false, error: 'too large' }, 400);
  try { await env.DATA.put('store:' + k, text); }
  catch (e) { return json({ ok: false, error: /limit/i.test(String(e.message)) ? 'আজকের ফ্রি সেভ-সীমা শেষ (রাত ১২টা UTC = সকাল ৬টায় আবার চালু হবে)' : String(e.message || e) }, 503); }
  if (changed.length) await keepOrders(env, changed.slice(0, 500));
  if (k === 'orders' && env.DB) await mergeQueued(env, v); // the queue is in KV now: clear those entries
  if (body.log) await logActivity(env, u.email, String(body.log).slice(0, 200), k);
  return json({ ok: true });
}
