// Called by the "AI content studio" GitHub workflow (every 30 minutes, GitHub OIDC, no secrets).
// GET            -> if auto posting is on and a time slot is due: research + write a post now, return it for the card
// GET ?draft=1   -> make one draft now (never published automatically), e.g. to fill the studio for review
// POST {id, image, slot} -> keep the rendered photo card; publish it if auto posting is on
import { json } from '../_util.js';
import { verifyGithub } from '../_oidc.js';
import { getCCfg, getState, saveState, dueSlot, makeDraft, setCard, publishPost, log, getLog, listPosts, getPost, delPost, savePost, proofread } from '../_content.js';

export async function onRequestGet({ request, env }) {
  if (!(await verifyGithub(request))) return json({ ok: false, error: 'not allowed' }, 401);
  if (!env.DB) return json({ ok: true, due: false, why: 'no D1' });
  if (new URL(request.url).searchParams.get('log') === '1') { // for the workflow's debug output
    let probe = 'no AI'; if (env.AI) { try { await env.AI.run('@cf/google/gemma-4-26b-a4b-it', { messages: [{ role: 'user', content: 'hi' }], max_tokens: 1 }); probe = 'ok'; } catch (e) { probe = String(e.message || e).slice(0, 160); } }
    let use = []; try { use = ((await env.DB.prepare('SELECT h, kind, n, c FROM ai_hour ORDER BY h DESC LIMIT 12').all()).results || []).map(r => new Date(r.h * 3600e3).toISOString().slice(5, 13) + ' ' + r.kind + ' ' + Math.round(r.n) + ' x' + r.c); } catch (e) {}
    return json({ ok: true, ai: { probe, use }, log: await getLog(env, 40) });
  }
  if (new URL(request.url).searchParams.get('posts') === '1') return json({ ok: true, posts: (await listPosts(env, 10)).filter(p => p.status === 'draft') }); // drafts for a review run
  const cfg = await getCCfg(env), draft = new URL(request.url).searchParams.get('draft') === '1';
  let slot = null, prep = false;
  if (!draft && !cfg.on) {
    // auto posting is off: still keep two ready drafts in the studio so the owner always has something to review and post
    const st = await getState(env), h = (new Date().getUTCHours() + 6) % 24;
    const ready = (await listPosts(env, 20)).filter(p => p.status === 'draft').length;
    if (h < 6 || ready >= 2 || (st.prep || 0) >= 3 || Date.now() - (st.prepT || 0) < 100 * 60e3) return json({ ok: true, due: false, why: 'auto posting is off' });
    st.prep = (st.prep || 0) + 1; st.prepT = Date.now(); await saveState(env, st); prep = true;
  }
  if (!draft && !prep) {
    const st = await getState(env); slot = dueSlot(cfg, st);
    if (!slot) return json({ ok: true, due: false, why: 'no slot due' });
    if (st.claim && st.claim.slot === slot && Date.now() - st.claim.t < 40 * 60e3) return json({ ok: true, due: false, why: 'in progress' });
    st.claim = { slot, t: Date.now() }; await saveState(env, st);
  }
  try {
    const post = await makeDraft(env, cfg, { by: draft || prep ? 'AI (আগাম ড্রাফট)' : 'AI (অটো)' });
    return json({ ok: true, due: true, slot, publish: !draft && !prep, post });
  } catch (e) {
    if (prep && e.quota) { const st = await getState(env); st.prep = Math.max(0, (st.prep || 1) - 1); st.prepT = Date.now() - 75 * 60e3; await saveState(env, st); } // not a real try: look again in ~25 minutes
    return json({ ok: true, due: false, why: String(e.message || e) });
  }
}
export async function onRequestPost({ request, env }) {
  if (!(await verifyGithub(request))) return json({ ok: false, error: 'not allowed' }, 401);
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  if (b.proof) { // proofread a waiting automatic draft again
    const p = await getPost(env, String(b.proof)); if (!p || p.status !== 'draft' || !/^AI/.test(p.by || '')) return json({ ok: false, error: 'not a waiting AI draft' }, 400);
    const t = await proofread(env, p.post), changed = t !== p.post && p.caption.includes(p.post);
    if (changed) { p.caption = p.caption.replace(p.post, () => t); p.post = t; await savePost(env, p); await log(env, p.id, '🔤', 'বানান দেখে ঠিক করা হলো'); }
    return json({ ok: true, changed });
  }
  if (b.drop) { // a review run may throw away a weak automatic draft; never a posted one
    const p = await getPost(env, String(b.drop)); if (!p || p.status !== 'draft' || !/^AI/.test(p.by || '')) return json({ ok: false, error: 'not a waiting AI draft' }, 400);
    await delPost(env, p.id); await log(env, p.id, '🗑️', 'মান ভালো হয়নি বলে ড্রাফট বাদ দেওয়া হলো'); return json({ ok: true });
  }
  const img = String(b.image || '').replace(/^data:image\/\w+;base64,/, '');
  if (img.length < 1000) { await log(env, b.id, '❌', 'কার্ড ডিজাইন হয়নি: ' + String(b.error || '').slice(0, 200)); return json({ ok: false, error: 'no image' }, 400); }
  let p = await setCard(env, b.id, img);
  const cfg = await getCCfg(env);
  if (b.publish && b.slot) {
    if (cfg.on && cfg.fb) p = await publishPost(env, new URL(request.url).origin, b.id, 'AI (অটো)');
    const st = await getState(env); st.done[b.slot] = { t: Date.now(), id: b.id, ok: p.status === 'posted' }; await saveState(env, st);
  }
  return json({ ok: true, post: p });
}
