// Admin API for the AI content studio.
// GET -> settings, posts (drafts + posted), the live work log, today's slots.
// POST {action: 'save'|'make'|'card'|'post'|'edit'|'del'}
import { json, getAdmin, denied, canWrite, logActivity } from '../_util.js';
import { getCCfg, saveCCfg, listPosts, getLog, getState, makeDraft, setCard, publishPost, getPost, savePost, delPost, log, DAYS, dhakaDay } from '../_content.js';
import { getUse, AI_DAILY } from '../_robot.js';

export async function onRequestGet({ request, env }) {
  const u = await getAdmin(env, request); if (!u) return denied();
  if (!env.DB) return json({ ok: true, noDb: true, cfg: await getCCfg(env), posts: [], log: [] });
  const [cfg, posts, lg, st, use] = await Promise.all([getCCfg(env), listPosts(env), getLog(env), getState(env), getUse(env)]);
  const up = Object.entries(DAYS).map(([d, x]) => ({ d, ...x })).sort((a, b) => a.d.localeCompare(b.d));
  const today = dhakaDay().slice(5), next = up.find(x => x.d >= today) || up[0];
  return json({ ok: true, cfg, posts, log: lg, done: st.done || {}, ai: { used: Math.round(use.n), limit: AI_DAILY }, nextDay: next, today: DAYS[today] || null });
}
export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const u = await getAdmin(env, request, b); if (!u) return denied();
  if (!canWrite(u, 'posts')) return json({ ok: false, error: 'no permission' }, 403);
  if (!env.DB) return json({ ok: false, error: 'ডাটাবেস (D1) সংযুক্ত নেই' }, 400);
  const origin = new URL(request.url).origin, who = u.name || u.email;
  try {
    if (b.action === 'save') {
      if (!['owner', 'manager'].includes(u.role)) return json({ ok: false, error: 'শুধু মালিক বা ম্যানেজার' }, 403);
      const old = await getCCfg(env), c = await saveCCfg(env, b.cfg || {});
      if (old.on !== c.on) { await log(env, '', c.on ? '🟢' : '⏸️', `${who} অটো পোস্ট ${c.on ? 'চালু' : 'বন্ধ'} করলেন`); await logActivity(env, u.email, 'AI কনটেন্ট স্টুডিও অটো পোস্ট ' + (c.on ? 'চালু' : 'বন্ধ'), 'robot'); }
      return json({ ok: true, cfg: c });
    }
    if (b.action === 'make') return json({ ok: true, post: await makeDraft(env, await getCCfg(env), { want: b.kind || '', by: who }) });
    if (b.action === 'card') {
      const img = String(b.image || '').replace(/^data:image\/\w+;base64,/, '');
      if (img.length < 1000 || img.length > 6_000_000) return json({ ok: false, error: 'ছবি ঠিক নেই' }, 400);
      return json({ ok: true, post: await setCard(env, b.id, img) });
    }
    if (b.action === 'post') { const p = await publishPost(env, origin, b.id, who); return json({ ok: p.status === 'posted', post: p, error: p.fb && !p.fb.ok ? p.fb.err : undefined }); }
    if (b.action === 'edit') {
      const p = await getPost(env, b.id); if (!p) return json({ ok: false, error: 'পোস্ট নেই' }, 404);
      if (typeof b.title === 'string') p.title = b.title.slice(0, 48);
      if (typeof b.kicker === 'string') p.kicker = b.kicker.slice(0, 22);
      if (typeof b.caption === 'string') p.caption = b.caption.slice(0, 5000);
      if (b.resetCard) p.card = '';
      await savePost(env, p); await log(env, p.id, '✏️', `${who} পোস্ট এডিট করলেন`); return json({ ok: true, post: p });
    }
    if (b.action === 'del') { await delPost(env, b.id); await log(env, b.id, '🗑️', `${who} পোস্ট মুছে দিলেন`); return json({ ok: true }); }
    return json({ ok: false, error: 'unknown action' }, 400);
  } catch (e) { return json({ ok: false, error: String(e.message || e) }, 500); }
}
