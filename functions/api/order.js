// Public order endpoint.
// POST: the website sends an order (on-site checkout with bKash, or a WhatsApp/Messenger tap in the cart).
//       Prices, delivery charge and coupon are re-checked here against the shop's own data.
// GET  ?id=SP-XXXX&phone=01XXXXXXXXX : order tracking for the customer (only with the matching phone number).
import { json, logActivity } from './_util.js';
import { queueOrder, keepOrders, findOrder } from './_orders.js';
const clean = (s, m = 200) => String(s ?? '').replace(/[<>]/g, '').trim().slice(0, m);
const phone = s => clean(s, 20).replace(/[\s-]/g, '').replace(/^\+?88/, '');

// Must match assets/shop.js (Steadfast rates from Dhaka, overridable in settings.ship)
const SHIP_DEF = { city: { h: 70, k1: 70, x: 20 }, sub: { h: 90, k1: 90, x: 20 }, out: { h: 110, k1: 130, x: 20 } };
function shipCharge(S, z, w) { const c = Object.assign({}, SHIP_DEF[z] || SHIP_DEF.out, (S.ship && S.ship[z]) || {}); if (w <= 0.5) return +c.h; return +c.k1 + Math.ceil(Math.max(0, w - 1) - 1e-9) * +c.x; }
function pWeight(p) {
  if (+p.weight > 0) return +p.weight;
  const s = String(p.size || '').toLowerCase().replace(',', '.'); let m;
  if ((m = s.match(/([\d.]+)\s*kg/))) return +m[1];
  if ((m = s.match(/([\d.]+)\s*(g|gm|gram|grams|ml)\b/))) return m[1] / 1000;
  if ((m = s.match(/([\d.]+)\s*(l|ltr|liter|litre)\b/))) return m[1] * 0.6;
  return 0.3;
}
async function data(env, request, name) {
  try { const v = env.DATA && await env.DATA.get('data/' + name); if (v) return JSON.parse(v); } catch (e) {}
  try { const r = await env.ASSETS.fetch(new URL('/data/' + name, request.url)); return await r.json(); } catch (e) { return null; }
}

export async function onRequestPost({ request, env }) {
  if (!env.DATA) return json({ ok: true, id: 'SP-OFFLINE' });
  let b; try { b = JSON.parse(await request.text()); } catch (e) { return json({ ok: false }, 400); }
  const [P, S, geo] = await Promise.all([data(env, request, 'products.json'), data(env, request, 'settings.json'), data(env, request, 'bd-geo.json')]);
  const byId = new Map((Array.isArray(P) ? P : []).map(p => [p.id, p]));
  const items = (Array.isArray(b.items) ? b.items : []).slice(0, 40).map(x => {
    const p = byId.get(String(x.id)); const q = Math.max(1, Math.min(99, Number(x.q) || 1));
    return p ? { id: p.id, name: clean(p.name_en || p.name_bn, 160), size: clean(p.size, 30), price: Number(p.price) || 0, q, w: pWeight(p) }
             : { id: clean(x.id, 100), name: clean(x.name, 160), size: clean(x.size, 30), price: Number(x.price) || 0, q, w: 0.3, unknown: true };
  });
  if (!items.length) return json({ ok: false, error: 'empty' }, 400);
  const st = S || {};
  const sub = items.reduce((a, x) => a + x.price * x.q, 0);
  const weight = 0.2 + items.reduce((a, x) => a + x.w * x.q, 0);

  // delivery zone from district/thana (falls back to the old inside/outside choice)
  const dist = clean(b.dist, 60), upz = clean(b.upz, 60);
  let zone = null;
  const d = geo && (geo.d || []).find(r => r[0] === dist);
  if (d) { const u = d[3].find(r => r[0] === upz); zone = (u && u[2]) || d[2]; }
  if (!zone && b.zone && SHIP_DEF[b.zone]) zone = b.zone;

  // coupon
  let discount = 0, coupon = '';
  const code = clean(b.coupon, 30).toUpperCase();
  if (code) {
    const c = (st.coupons || []).find(x => x.on !== false && String(x.code || '').toUpperCase() === code);
    if (c && !(c.exp && Date.now() > new Date(c.exp + 'T23:59:59').getTime()) && !(c.min && sub < +c.min)) {
      coupon = code; discount = Math.min(sub, Math.round(c.type === 'flat' ? +c.val : sub * (+c.val) / 100));
    }
  }
  const fr = +st.free_delivery || 0;
  const free = fr > 0 && sub >= fr && (st.free_zone !== 'city' || zone === 'city');
  const fee = free ? 0 : zone ? shipCharge(st, zone, weight) : (Number(b.fee) || 0);

  // payment (bKash only)
  const pay = b.pay && typeof b.pay === 'object' ? {
    mode: ['full', 'fee', 'cod'].includes(b.pay.mode) ? b.pay.mode : 'cod',
    kind: clean(b.pay.kind, 12), to: clean(b.pay.to, 20), sender: phone(b.pay.sender), trx: clean(b.pay.trx, 14).toUpperCase().replace(/[^A-Z0-9]/g, ''),
    amount: Math.max(0, Number(b.pay.amount) || 0) } : null;

  const orders = JSON.parse(await env.DATA.get('store:orders') || '[]');
  const sig = clean(b.sig, 64);
  const dup = orders.find(o => o.sig && o.sig === sig && Date.now() - o.t < 30 * 60e3);
  if (dup) return json({ ok: true, id: dup.id, total: dup.total, dup: true });
  if (pay && pay.trx && orders.some(o => o.pay && o.pay.trx === pay.trx)) pay.trxDup = true;

  const id = 'SP-' + Date.now().toString(36).toUpperCase().slice(-5) + Math.random().toString(36).slice(2, 4).toUpperCase();
  const total = Math.max(0, sub - discount + fee);
  const o = { id, t: Date.now(), sig, status: 'new', via: clean(b.via, 20) || 'website', items: items.map(({ w, ...x }) => x), subtotal: sub, discount, coupon, fee,
    total, area: zone ? (zone === 'out' ? 'out' : 'in') : (b.area === 'out' ? 'out' : 'in'), zone, dist, upz, weight: Math.round(weight * 100) / 100,
    name: clean(b.name, 80), phone: phone(b.phone), addr: clean(b.addr, 300), note: clean(b.note, 300) };
  if (pay) { o.pay = pay; o.paid = 0; }
  orders.unshift(o);
  try { await env.DATA.put('store:orders', JSON.stringify(orders.slice(0, 3000))); await keepOrders(env, [o]); } // + permanent copy in D1
  catch (e) { // KV daily write limit reached: keep the order in D1 (if the shop has it) so it is never lost
    if (!(await queueOrder(env, o))) return json({ ok: false, error: 'busy', id }, 503);
  }
  const payTxt = pay ? (pay.mode === 'cod' ? ' · ক্যাশ অন ডেলিভারি' : ` · bKash ${pay.trx} ৳${pay.amount}${pay.trxDup ? ' (TrxID আগেও এসেছে!)' : ''}`) : '';
  await logActivity(env, 'website', `নতুন অর্ডার ${id}: ${items[0].name}${items.length > 1 ? ' +' + (items.length - 1) : ''} · ৳${total}${payTxt}`, 'order');
  return json({ ok: true, id, total, fee, discount });
}

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url), id = clean(u.searchParams.get('id'), 20).toUpperCase(), ph = phone(u.searchParams.get('phone'));
  if (!env.DATA || !id || ph.length < 10) return json({ ok: false }, 400);
  const orders = JSON.parse(await env.DATA.get('store:orders') || '[]');
  const o = orders.find(x => x.id === id && phone(x.phone).slice(-10) === ph.slice(-10)) || await findOrder(env, id, ph);
  if (!o) { await new Promise(r => setTimeout(r, 400)); return json({ ok: false }, 404); }
  return json({ ok: true, order: { id: o.id, t: o.t, u: o.u || o.t, status: o.status, total: o.total, paid: !!o.paid, pay: o.pay ? o.pay.mode : null,
    tracking: o.courier && o.courier.tracking || '', items: (o.items || []).map(x => `${x.name}${x.size ? ' (' + x.size + ')' : ''} ×${x.q}`) } });
}
