// Public: the website reports an order when a customer taps WhatsApp / Messenger in the cart.
import { json, logActivity } from './_util.js';
const clean = (s, m = 200) => String(s ?? '').replace(/[<>]/g, '').slice(0, m);
export async function onRequestPost({ request, env }) {
  if (!env.DATA) return json({ ok: true });
  let b; try { b = JSON.parse(await request.text()); } catch (e) { return json({ ok: false }, 400); }
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 40).map(x => ({ id: clean(x.id, 100), name: clean(x.name, 160), size: clean(x.size, 30), price: Number(x.price) || 0, q: Math.max(1, Math.min(99, Number(x.q) || 1)) }));
  if (!items.length) return json({ ok: false, error: 'empty' }, 400);
  const orders = JSON.parse(await env.DATA.get('store:orders') || '[]');
  const sig = clean(b.sig, 64);
  const dup = orders.find(o => o.sig && o.sig === sig && Date.now() - o.t < 30 * 60e3);
  if (dup) return json({ ok: true, id: dup.id, dup: true });
  const id = 'SP-' + Date.now().toString(36).toUpperCase().slice(-5) + Math.random().toString(36).slice(2, 4).toUpperCase();
  const sub = items.reduce((a, x) => a + x.price * x.q, 0);
  const o = { id, t: Date.now(), sig, status: 'new', via: clean(b.via, 20) || 'website', items, subtotal: sub, fee: Number(b.fee) || 0,
    total: sub + (Number(b.fee) || 0), area: b.area === 'out' ? 'out' : 'in', name: clean(b.name, 80), phone: clean(b.phone, 20), addr: clean(b.addr, 300), note: clean(b.note, 300) };
  orders.unshift(o);
  await env.DATA.put('store:orders', JSON.stringify(orders.slice(0, 3000)));
  await logActivity(env, 'website', `নতুন অর্ডার ${id}: ${items[0].name}${items.length > 1 ? ' +' + (items.length - 1) : ''} · ৳${o.total}`, 'order');
  return json({ ok: true, id });
}
