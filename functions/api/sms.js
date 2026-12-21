// Customer SMS (order confirmation). Works with any Bangladeshi SMS gateway the shop signs up for:
//  - provider 'bulksmsbd': bulksmsbd.net (API key + approved sender ID)
//  - provider 'custom'   : any gateway's send link with {number} and {message} in it (e.g. https://gw.example/api?key=XXX&to={number}&msg={message})
// The API key stays on the server (KV sys:sms) and is never sent to the browser.
// GET  -> settings without the key.   POST {action:'save'|'send'|'test', ...}
import { json, getAdmin, denied, logActivity } from './_util.js';
export const SMS_TPL = 'প্রিয় {name}, আপনার অর্ডার {id} কনফার্ম হয়েছে। মোট ৳{total}। শীঘ্রই ডেলিভারি হবে। ধন্যবাদ, Smart Pet Shop BD {shop}';
const getCfg = async env => { try { return JSON.parse(await env.DATA.get('sys:sms') || 'null') || {}; } catch (e) { return {}; } };
export const smsReady = c => !!(c && ((c.provider === 'bulksmsbd' && c.key && c.sender) || (c.provider === 'custom' && /^https:\/\//.test(c.url || '') && c.url.includes('{number}') && c.url.includes('{message}'))));
const bdNum = p => { const d = String(p || '').replace(/\D/g, '').replace(/^0088/, '').replace(/^88/, ''); return /^01[3-9]\d{8}$/.test(d) ? '88' + d : ''; };
export function fill(tpl, o, S) {
  return String(tpl || SMS_TPL).replace(/\{(\w+)\}/g, (m, k) => ({ name: (o.name || 'গ্রাহক').split(' ')[0], id: o.id || '', total: o.total ?? '', shop: (S && S.phone) || '', items: (o.items || []).map(x => x.name).join(', ').slice(0, 60) }[k] ?? m)).slice(0, 480);
}
export async function sendSms(c, phone, text) {
  const number = bdNum(phone); if (!number) return { ok: false, err: 'কাস্টমারের ফোন নম্বর ঠিক নেই' };
  let url;
  if (c.provider === 'bulksmsbd') url = 'http://bulksmsbd.net/api/smsapi?' + new URLSearchParams({ api_key: c.key, type: 'text', number, senderid: c.sender, message: text });
  else url = c.url.replace(/\{number\}/g, encodeURIComponent(number)).replace(/\{message\}/g, encodeURIComponent(text));
  try {
    const r = await fetch(url, { method: 'GET' }); const t = (await r.text()).slice(0, 300);
    let j = null; try { j = JSON.parse(t); } catch (e) {}
    const code = j && (j.response_code ?? j.code ?? j.status_code);
    const ok = r.ok && (code == null ? !/error|fail|invalid/i.test(t) : [200, 202, '200', '202', 'success', 'SUCCESS'].includes(code));
    return ok ? { ok: true } : { ok: false, err: (j && (j.error_message || j.message || j.msg)) || t || 'HTTP ' + r.status };
  } catch (e) { return { ok: false, err: String(e.message || e) }; }
}
export async function onRequestGet({ request, env }) {
  const u = await getAdmin(env, request); if (!u) return denied();
  const c = env.DATA ? await getCfg(env) : {};
  return json({ ok: true, ready: smsReady(c), provider: c.provider || 'bulksmsbd', sender: c.sender || '', url: c.url ? c.url.replace(/(key|token|api_key|apikey|password)=[^&]+/ig, '$1=••••') : '', hasKey: !!c.key, auto: c.auto !== false, tpl: c.tpl || SMS_TPL });
}
export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const u = await getAdmin(env, request, b); if (!u) return denied();
  if (!env.DATA) return json({ ok: false, error: 'no KV' }, 500);
  const c = await getCfg(env);
  if (b.action === 'save') {
    if (!['owner', 'manager'].includes(u.role)) return json({ ok: false, error: 'শুধু মালিক বা ম্যানেজার' }, 403);
    const n = { provider: b.provider === 'custom' ? 'custom' : 'bulksmsbd', sender: String(b.sender || '').trim().slice(0, 30), auto: b.auto !== false, tpl: String(b.tpl || SMS_TPL).slice(0, 480),
      key: b.key ? String(b.key).trim().slice(0, 200) : c.key || '', url: b.url && !String(b.url).includes('••••') ? String(b.url).trim().slice(0, 600) : c.url || '' };
    if (n.provider === 'custom' && n.url && !/^https:\/\//.test(n.url)) return json({ ok: false, error: 'লিংক https:// দিয়ে শুরু হতে হবে' }, 400);
    await env.DATA.put('sys:sms', JSON.stringify(n)); await logActivity(env, u.email, 'কাস্টমার SMS সেটিং আপডেট', 'settings');
    return json({ ok: true, ready: smsReady(n) });
  }
  if (!smsReady(c)) return json({ ok: false, error: 'SMS এখনো সেট করা হয়নি' }, 400);
  if (b.action === 'test') { const r = await sendSms(c, b.phone, 'Smart Pet Shop BD: SMS পরীক্ষা সফল ✓'); return json({ ok: r.ok, error: r.err }); }
  if (b.action === 'send') {
    const orders = JSON.parse(await env.DATA.get('store:orders') || '[]'), o = orders.find(x => x.id === b.id);
    if (!o) return json({ ok: false, error: 'অর্ডার পাওয়া যায়নি' }, 404);
    let S = {}; try { S = JSON.parse(await env.DATA.get('data/settings.json') || '{}'); } catch (e) {}
    const r = await sendSms(c, o.phone, fill(c.tpl, o, S));
    await logActivity(env, u.email, `কনফার্মেশন SMS ${o.id} → ${o.phone}: ${r.ok ? '✓' : '✗ ' + r.err}`, 'order');
    return json({ ok: r.ok, error: r.err });
  }
  return json({ ok: false, error: 'unknown action' }, 400);
}
