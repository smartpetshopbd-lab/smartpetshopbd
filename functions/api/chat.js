// Website live chat. Public: POST a message / GET own thread. Admin replies via POST {reply}.
import { json, getAdmin, logActivity } from './_util.js';
const clean = (s, m) => String(s ?? '').replace(/[<>]/g, '').slice(0, m);
async function load(env) { return JSON.parse(await env.DATA.get('store:chats') || '[]'); }
export async function onRequestGet({ request, env }) {
  if (!env.DATA) return json({ ok: true, msgs: [] });
  const cid = clean(new URL(request.url).searchParams.get('cid'), 40);
  const c = (await load(env)).find(x => x.cid === cid);
  return json({ ok: true, msgs: c ? c.msgs : [] });
}
export async function onRequestPost({ request, env }) {
  if (!env.DATA) return json({ ok: false, error: 'not ready' }, 500);
  let b; try { b = JSON.parse(await request.text()); } catch (e) { return json({ ok: false }, 400); }
  const chats = await load(env);
  if (b.reply) {
    const u = await getAdmin(env, request); if (!u) return json({ ok: false }, 401);
    const c = chats.find(x => x.cid === b.cid); if (!c) return json({ ok: false, error: 'no chat' }, 404);
    c.msgs.push({ t: Date.now(), from: 'shop', text: clean(b.reply, 1000) }); c.unread = 0; c.t = Date.now();
  } else {
    const cid = clean(b.cid, 40), text = clean(b.text, 1000);
    if (!/^[a-z0-9]{8,40}$/i.test(cid) || !text.trim()) return json({ ok: false }, 400);
    let c = chats.find(x => x.cid === cid);
    if (!c) { c = { cid, msgs: [], name: '', phone: '' }; chats.unshift(c); }
    if (b.name) c.name = clean(b.name, 60); if (b.phone) c.phone = clean(b.phone, 20);
    if (c.msgs.length > 200) c.msgs = c.msgs.slice(-150);
    c.msgs.push({ t: Date.now(), from: 'customer', text }); c.unread = (c.unread || 0) + 1; c.t = Date.now();
    if (c.msgs.filter(m => m.from === 'customer').length === 1) await logActivity(env, 'website', 'সাইট চ্যাটে নতুন মেসেজ: ' + text.slice(0, 60), 'chat');
  }
  chats.sort((a, c) => c.t - a.t);
  await env.DATA.put('store:chats', JSON.stringify(chats.slice(0, 500)));
  return json({ ok: true });
}
