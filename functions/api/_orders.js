// Backup for website orders when KV cannot be written (the free plan allows ~1000 KV writes a day).
// Uses the optional D1 database binding "DB" (free: 100,000 writes a day). Without it, nothing happens here.
// Queued orders are moved into the normal order list (KV store:orders) the next time the admin loads the orders.
const ready = async env => { if (!env.DB) return false; await env.DB.prepare('CREATE TABLE IF NOT EXISTS orders_q (id TEXT PRIMARY KEY, t INTEGER, j TEXT)').run(); return true; };
export async function queueOrder(env, o) {
  try { if (!(await ready(env))) return false; await env.DB.prepare('INSERT OR REPLACE INTO orders_q (id, t, j) VALUES (?, ?, ?)').bind(o.id, o.t, JSON.stringify(o)).run(); return true; }
  catch (e) { return false; }
}
// Adds queued orders to the list. If KV can be written again, they are saved there and removed from the queue.
export async function mergeQueued(env, list) {
  try {
    if (!(await ready(env))) return list;
    const { results } = await env.DB.prepare('SELECT j FROM orders_q ORDER BY t DESC LIMIT 500').all();
    if (!results || !results.length) return list;
    const have = new Set(list.map(x => x.id)), add = results.map(r => JSON.parse(r.j)).filter(o => !have.has(o.id));
    const all = [...add, ...list].sort((a, b) => b.t - a.t).slice(0, 3000);
    try { await env.DATA.put('store:orders', JSON.stringify(all)); await env.DB.prepare('DELETE FROM orders_q').run(); } catch (e) {}
    return all;
  } catch (e) { return list; }
}
