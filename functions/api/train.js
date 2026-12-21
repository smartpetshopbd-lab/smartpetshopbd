// AI training (admin): the chat bot's Q&A list, shop notes, poster headline examples, on/off switches.
// GET -> settings; POST {action:'save', train} | {action:'test', q}
import { json, getAdmin, denied, logActivity } from './_util.js';
import { getTrain, robotReply, autoReply } from './_chatbot.js';
import { siteData } from './_robot.js';

const s = (v, n) => String(v ?? '').replace(/[<>]/g, '').slice(0, n);
export async function onRequestGet({ request, env }) {
  const u = await getAdmin(env, request); if (!u) return denied();
  return json({ ok: true, train: await getTrain(env), ai: !!env.AI });
}
export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const u = await getAdmin(env, request, b); if (!u) return denied();
  if (b.action === 'test') {
    const q = s(b.q, 500); if (!q.trim()) return json({ ok: false, error: 'empty' }, 400);
    const fake = { cid: 'test', msgs: [{ t: Date.now(), from: 'customer', text: q }] };
    const [products, S] = await Promise.all([siteData(env, request, 'products.json'), siteData(env, request, 'settings.json')]);
    const robot = robotReply(q, S || {}, Array.isArray(products) ? products : [], await getTrain(env));
    let main = null; try { main = await autoReply(env, request, fake); } catch (e) {}
    return json({ ok: true, robot, reply: main });
  }
  if (b.action === 'save') {
    if (u.role === 'viewer' || u.role === 'staff') return json({ ok: false, error: 'শুধু মালিক বা ম্যানেজার বদলাতে পারবেন' }, 403);
    const t = b.train || {};
    const clean = {
      chatOn: !!t.chatOn, chatAi: !!t.chatAi, quietMin: Math.max(0, Math.min(240, +t.quietMin || 0)),
      brand: s(t.brand, 600), style: s(t.style, 1200), extra: s(t.extra, 3000),
      faq: (Array.isArray(t.faq) ? t.faq : []).slice(0, 60).map(f => ({ q: s(f.q, 200), a: s(f.a, 800), k: s(f.k, 300) })).filter(f => f.a.trim()),
    };
    await env.DATA.put('ai:train', JSON.stringify(clean));
    await logActivity(env, u.email, 'AI প্রশিক্ষণ আপডেট করেছেন', 'ai');
    return json({ ok: true, train: clean });
  }
  return json({ ok: false, error: 'unknown action' }, 400);
}
