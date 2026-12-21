// Orders in D1 (binding "DB", free: 100,000 writes a day), next to the KV list the admin uses (store:orders).
//  - orders   : a permanent copy of every order (kept even if the KV list is lost), updated when the admin changes one
//  - orders_q : orders that could not be added to KV (daily KV write limit); moved into KV when that works again
// Without the DB binding everything here quietly does nothing.
let READY = false;
async function ready(env) {
  if (!env.DB) return false;
  if (!READY) {
    await env.DB.batch([
      env.DB.prepare('CREATE TABLE IF NOT EXISTS orders (id TEXT PRIMARY KEY, t INTEGER, phone TEXT, j TEXT)'),
      env.DB.prepare('CREATE TABLE IF NOT EXISTS orders_q (id TEXT PRIMARY KEY, t INTEGER, j TEXT)')]);
    READY = true;
  }
  return true;
}
const last10 = p => String(p || '').replace(/\D/g, '').slice(-10);
const up = (env, o) => env.DB.prepare('INSERT OR REPLACE INTO orders (id, t, phone, j) VALUES (?, ?, ?, ?)').bind(o.id, o.t || Date.now(), last10(o.phone), JSON.stringify(o));
// permanent copy of one or more orders
export async function keepOrders(env, list) {
  try { if (!list.length || !(await ready(env))) return false; for (let i = 0; i < list.length; i += 50) await env.DB.batch(list.slice(i, i + 50).map(o => up(env, o))); return true; } catch (e) { return false; }
}
// KV is full: queue the order (and keep its permanent copy)
export async function queueOrder(env, o) {
  try {
    if (!(await ready(env))) return false;
    await env.DB.batch([up(env, o), env.DB.prepare('INSERT OR REPLACE INTO orders_q (id, t, j) VALUES (?, ?, ?)').bind(o.id, o.t, JSON.stringify(o))]);
    return true;
  } catch (e) { return false; }
}
// Adds queued orders to the list. When KV can be written, they are saved there and only those are removed from the queue.
export async function mergeQueued(env, list, save = true) {
  try {
    if (!(await ready(env))) return list;
    const { results } = await env.DB.prepare('SELECT id, j FROM orders_q ORDER BY t DESC LIMIT 500').all();
    if (!results || !results.length) return list;
    const have = new Set(list.map(x => x.id)), add = results.map(r => JSON.parse(r.j)).filter(o => !have.has(o.id));
    const all = add.length ? [...add, ...list].sort((a, b) => b.t - a.t).slice(0, 3000) : list;
    if (save) {
      try {
        if (add.length) await env.DATA.put('store:orders', JSON.stringify(all));
        const ids = results.map(r => r.id);
        for (let i = 0; i < ids.length; i += 50) { const part = ids.slice(i, i + 50); await env.DB.prepare(`DELETE FROM orders_q WHERE id IN (${part.map(() => '?').join(',')})`).bind(...part).run(); }
      } catch (e) {}
    }
    return all;
  } catch (e) { return list; }
}
// tracking fallback: an order that is only in D1
export async function findOrder(env, id, phone) {
  try { if (!(await ready(env))) return null; const r = await env.DB.prepare('SELECT j FROM orders WHERE id = ? AND phone = ?').bind(id, last10(phone)).first(); return r ? JSON.parse(r.j) : null; } catch (e) { return null; }
}
// first run: copy the existing KV orders into D1 once
export async function backfill(env, list) {
  try { if (!list.length || !(await ready(env))) return; const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM orders').first(); if (!r || r.n === 0) await keepOrders(env, list); } catch (e) {}
}
