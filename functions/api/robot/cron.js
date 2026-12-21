// Called by the "Robot posters" GitHub workflow (every 30 minutes).
// GET  -> is a poster due now? If yes, returns the job (product, style, AI copy) and reserves the time slot.
// POST {jobId, image} -> the workflow rendered the poster in headless Chrome; publish it to the website and Facebook.
import { json, logActivity } from '../_util.js';
import { verifyGithub } from '../_oidc.js';
import { getCfg, getState, saveState, dueSlot, buildJob, publish, saveCut, siteData, designVariants, judgeDrafts, getFb, getPosts, GRAPH } from '../_robot.js';

export async function onRequestGet({ request, env }) {
  if (!(await verifyGithub(request))) return json({ ok: false, error: 'not allowed' }, 401);
  if (!env.DATA) return json({ ok: false, error: 'no KV' }, 500);
  const cfg = await getCfg(env), st = await getState(env);
  if (!cfg.on) return json({ ok: true, due: false, why: 'robot is off' });
  const slot = dueSlot(cfg, st);
  if (!slot) return json({ ok: true, due: false, why: 'no slot due' });
  if (st.claim && st.claim.slot === slot && Date.now() - st.claim.t < 40 * 60e3) return json({ ok: true, due: false, why: 'in progress' });
  const job = await buildJob(env, request, cfg, st);
  if (!job) { await saveState(env, st); return json({ ok: true, due: false, why: 'no product in stock' }); }
  st.claim = { slot, jobId: job.jobId, t: Date.now(), job: { pid: job.p.id, name: job.p.name, price: job.p.price, head: job.head, caption: job.caption, style: job.style } };
  await saveState(env, st);
  return json({ ok: true, due: true, slot, job });
}

export async function onRequestPost({ request, env }) {
  if (!(await verifyGithub(request))) return json({ ok: false, error: 'not allowed' }, 401);
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  if (b.action === 'fbcheck') { // read-only health check of the Facebook connection (the "Facebook check" workflow); never returns the token
    let kv = 'ok'; try { await env.DATA.put('sys:kvtest', String(Date.now()), { expirationTtl: 3600 }); } catch (e) { kv = String(e.message || e); }
    let db = env.DB ? 'ok' : 'no binding';
    if (env.DB) { try { await env.DB.prepare('CREATE TABLE IF NOT EXISTS orders_q (id TEXT PRIMARY KEY, t INTEGER, j TEXT)').run(); const r = await env.DB.prepare('SELECT COUNT(*) AS n FROM orders_q').first(); db = 'ok, queued orders: ' + (r ? r.n : 0); } catch (e) { db = String(e.message || e); } }
    if (b.kvonly) return json({ ok: true, kv, db });
    const fb = await getFb(env), posts = (await getPosts(env)).slice(0, 8).map(x => ({ t: new Date(x.t).toISOString(), name: x.name, by: x.by, site: x.site, fb: x.fb }));
    if (!fb) return json({ ok: true, kv, db, connected: false, posts });
    const G = path => fetch(GRAPH + path + (path.includes('?') ? '&' : '?') + 'access_token=' + encodeURIComponent(fb.token)).then(r => r.json()).catch(e => ({ error: { message: String(e) } }));
    const [page, dbg, perms] = await Promise.all([G(`/${fb.page}?fields=id,name,fan_count,is_published,verification_status`), G(`/debug_token?input_token=${encodeURIComponent(fb.token)}`), G(`/me?fields=id,name`)]);
    const d = dbg.data || {};
    return json({ ok: true, kv, db, connected: true, stored: { page: fb.page, name: fb.name, via: fb.via, exp: fb.exp, bad: fb.bad, t: fb.t }, page, me: perms,
      token: { type: d.type, app: d.application, valid: d.is_valid, expires: d.expires_at, scopes: d.scopes, granular: d.granular_scopes, error: d.error || dbg.error }, posts });
  }
  const cfg = await getCfg(env), st = await getState(env);
  if (!st.claim || st.claim.jobId !== b.jobId) return json({ ok: false, error: 'unknown job' }, 409);
  if (b.action === 'design') { // AI art direction + 2 photographic scenes for the AI designer style
    const prods = await siteData(env, request, 'products.json'); const p = (prods || []).find(x => x.id === st.claim.job.pid);
    if (!p) return json({ ok: false, error: 'product gone' }, 404);
    const colors = (Array.isArray(b.colors) ? b.colors : []).filter(c => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 4);
    const variants = await designVariants(env, p, colors, { n: 2, size: cfg.size });
    return json({ ok: true, variants });
  }
  if (b.action === 'judge') { const r = await judgeDrafts(env, b.previews); return json({ ok: true, ...r }); }
  if (b.error) { // e.g. the product photo did not load: move on to another product next time
    st.last[st.claim.job.pid] = Date.now(); st.claim = null; await saveState(env, st);
    await logActivity(env, 'রোবট', 'পোস্টার বানাতে সমস্যা: ' + String(b.error).slice(0, 150), 'robot'); return json({ ok: true });
  }
  const img = String(b.image || '').replace(/^data:image\/\w+;base64,/, '');
  if (img.length < 1000 || img.length > 4_000_000) return json({ ok: false, error: 'bad image' }, 400);
  const j = st.claim.job;
  if (b.cut && j.pid) { // the robot made a fresh AI cut-out: keep it for next time
    try { const prods = await siteData(env, request, 'products.json'); const p = (prods || []).find(x => x.id === j.pid); if (p) await saveCut(env, p.id, p.image, String(b.cut).replace(/^data:image\/png;base64,/, ''), b.cutBy === 'server' ? 'server' : 'browser', 2); } catch (e) {}
  }
  const post = await publish(env, new URL(request.url).origin, { b64: img, pid: j.pid, name: j.name, price: j.price, head: j.head, caption: j.caption, style: b.style || j.style, by: 'robot', site: cfg.site, fb: cfg.fb });
  if (b.why) await logActivity(env, 'রোবট', 'AI ডিজাইনার সেরা ড্রাফট বেছেছে: ' + String(b.why).slice(0, 160), 'robot');
  st.done[st.claim.slot] = { t: Date.now(), id: post.id, pid: j.pid };
  st.last[j.pid] = Date.now();
  cfg.pin = (cfg.pin || []).filter(x => x !== j.pid);
  st.claim = null;
  await saveState(env, st);
  if (cfg.pin) await env.DATA.put('robot:cfg', JSON.stringify(cfg));
  return json({ ok: true, post });
}
