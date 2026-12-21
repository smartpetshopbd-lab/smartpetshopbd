// Steadfast Courier proxy. The shop pastes its API Key + Secret Key in the admin (kept on the server in KV sys:steadfast,
// never sent back to the browser). Cloudflare secrets STEADFAST_API_KEY / STEADFAST_SECRET_KEY still work and win if set.
import { json, getAdmin, denied, logActivity } from './_util.js';
const BASE = 'https://portal.packzy.com/api/v1';
export async function sfKeys(env) {
  if (env.STEADFAST_API_KEY && env.STEADFAST_SECRET_KEY) return { key: env.STEADFAST_API_KEY, secret: env.STEADFAST_SECRET_KEY, from: 'cloudflare' };
  try { const c = JSON.parse((env.DATA && await env.DATA.get('sys:steadfast')) || 'null'); if (c && c.key && c.secret) return { ...c, from: 'admin' }; } catch (e) {}
  return null;
}
export async function onRequestGet({ request, env }) {
  const u = await getAdmin(env, request); if (!u) return denied();
  const k = await sfKeys(env);
  return json({ ok: true, ready: !!k, from: k ? k.from : '', hint: k ? '••••' + String(k.key).slice(-4) : '' });
}
export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false }, 400); }
  const u = await getAdmin(env, request, b); if (!u) return denied();
  if (b.action === 'save') {
    if (!['owner', 'manager'].includes(u.role)) return json({ ok: false, error: 'শুধু মালিক বা ম্যানেজার' }, 403);
    const key = String(b.key || '').trim(), secret = String(b.secret || '').trim();
    if (!key && !secret) { await env.DATA.delete('sys:steadfast'); await logActivity(env, u.email, 'Steadfast key মুছে ফেলা হলো', 'courier'); return json({ ok: true, ready: false }); }
    if (key.length < 10 || secret.length < 10) return json({ ok: false, error: 'API Key আর Secret Key দুটোই পুরো লিখুন' }, 400);
    const t = await fetch(BASE + '/get_balance', { headers: { 'Api-Key': key, 'Secret-Key': secret, 'Content-Type': 'application/json' } }).catch(() => null);
    const tj = t ? await t.json().catch(() => ({})) : {};
    if (!t || !t.ok || (tj.status && +tj.status !== 200)) return json({ ok: false, error: 'Steadfast key দুটো মিলল না। Steadfast প্যানেল → API থেকে আবার কপি করুন' + (t ? ' (' + t.status + ')' : '') }, 400);
    await env.DATA.put('sys:steadfast', JSON.stringify({ key: key.slice(0, 200), secret: secret.slice(0, 200), t: Date.now(), by: u.email }));
    await logActivity(env, u.email, 'Steadfast কুরিয়ার সংযুক্ত হলো', 'courier');
    return json({ ok: true, ready: true, balance: tj.current_balance });
  }
  const k = await sfKeys(env);
  if (!k) return json({ ok: false, error: 'Steadfast এখনো সংযুক্ত নয়: Steadfast সেকশনে API Key আর Secret Key বসান' }, 400);
  const h = { 'Api-Key': k.key, 'Secret-Key': k.secret, 'Content-Type': 'application/json' };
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
