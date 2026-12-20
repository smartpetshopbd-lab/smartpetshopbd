// Steadfast Courier proxy. Keys live in Cloudflare secrets STEADFAST_API_KEY / STEADFAST_SECRET_KEY.
import { json, getAdmin, denied, logActivity } from './_util.js';
const BASE = 'https://portal.packzy.com/api/v1';
export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false }, 400); }
  const u = await getAdmin(env, request, b); if (!u) return denied();
  if (!env.STEADFAST_API_KEY || !env.STEADFAST_SECRET_KEY) return json({ ok: false, error: 'steadfast keys not set' }, 400);
  const h = { 'Api-Key': env.STEADFAST_API_KEY, 'Secret-Key': env.STEADFAST_SECRET_KEY, 'Content-Type': 'application/json' };
  let r;
  if (b.action === 'create') {
    const o = b.order || {};
    r = await fetch(BASE + '/create_order', { method: 'POST', headers: h, body: JSON.stringify({
      invoice: String(o.id), recipient_name: String(o.name || 'Customer'), recipient_phone: String(o.phone || ''),
      recipient_address: String(o.addr || ''), cod_amount: Number(o.cod ?? o.total) || 0, note: String(o.note || ''),
      item_description: (o.items || []).map(x => x.name + ' x' + x.q).join(', ').slice(0, 250) }) });
    if (r.ok) await logActivity(env, u.email, 'Steadfast-এ পাঠানো হলো: ' + o.id, 'courier');
  } else if (b.action === 'status') {
    r = await fetch(BASE + '/status_by_invoice/' + encodeURIComponent(b.invoice), { headers: h });
  } else if (b.action === 'balance') {
    r = await fetch(BASE + '/get_balance', { headers: h });
  } else return json({ ok: false, error: 'bad action' }, 400);
  const data = await r.json().catch(() => ({}));
  return json({ ok: r.ok, data }, r.ok ? 200 : 502);
}
