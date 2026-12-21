// AI poster studio (Cloudflare Workers AI, free daily allowance of 10,000 neurons).
// POST {action:'copy', pid, note}  -> Bangla headline, sub-line, button text and Facebook caption
// POST {action:'bg', pid, prompt}  -> AI background picture (data URL)
// POST {action:'cut', pid, png}   -> keeps the product cut-out PNG made in the browser (for the robot and next time)
// POST {action:'design', pid, colors, size, note} -> AI designer: art direction + a photographic scene (data URL)
// GET -> today's usage (?cuts=1 also returns the saved cut-outs: pid -> { img, src })
import { json, getAdmin, denied } from './_util.js';
import { aiCopy, aiBackground, getUse, siteData, getCuts, saveCut, PUBLIC, AI_DAILY, designVariants } from './_robot.js';

export async function onRequestGet({ request, env }) {
  const u = await getAdmin(env, request); if (!u) return denied();
  const use = env.DATA ? await getUse(env) : { n: 0 };
  const out = { ok: true, on: !!env.AI, used: use.n, text: use.text || 0, img: use.img || 0, chat: use.chat || 0, limit: AI_DAILY };
  if (env.DATA && new URL(request.url).searchParams.get('cuts')) out.cuts = await getCuts(env);
  return json(out);
}
export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const u = await getAdmin(env, request, b); if (!u) return denied();
  if (u.role === 'viewer') return json({ ok: false, error: 'read only' }, 403);
  const [products, S] = await Promise.all([siteData(env, request, 'products.json'), siteData(env, request, 'settings.json')]);
  const p = (products || []).find(x => x.id === b.pid);
  if (b.action === 'copy') {
    if (!p) return json({ ok: false, error: 'product not found' }, 404);
    const c = await aiCopy(env, p, S || {}, PUBLIC, { note: String(b.note || '').slice(0, 200) });
    return json({ ok: true, ...c });
  }
  if (b.action === 'cut') {
    if (!p) return json({ ok: false, error: 'product not found' }, 404);
    const c = await saveCut(env, p.id, p.image, String(b.png || '').replace(/^data:image\/png;base64,/, ''), 'browser', +b.v === 2 ? 2 : 1);
    return c ? json({ ok: true, cut: c }) : json({ ok: false, error: 'bad image' }, 400);
  }
  if (b.action === 'design') {
    if (!p) return json({ ok: false, error: 'product not found' }, 404);
    const colors = (Array.isArray(b.colors) ? b.colors : []).filter(c => /^#[0-9a-f]{6}$/i.test(c)).slice(0, 4);
    const size = ['post', 'portrait', 'story'].includes(b.size) ? b.size : 'portrait';
    try { const [v] = await designVariants(env, p, colors, { n: 1, size, note: b.note, dataUrl: true }); return json({ ok: true, ...v }); }
    catch (e) { return json({ ok: false, error: String(e.message || e) }, 500); }
  }
  if (b.action === 'bg') {
    if (!env.AI) return json({ ok: false, error: 'AI এখনো চালু হয়নি' }, 400);
    try {
      const img = await aiBackground(env, p, String(b.prompt || '').slice(0, 300));
      return img ? json({ ok: true, image: 'data:image/jpeg;base64,' + img }) : json({ ok: false, error: 'আজকের ফ্রি AI লিমিট শেষ' }, 429);
    } catch (e) { return json({ ok: false, error: String(e.message || e) }, 500); }
  }
  return json({ ok: false, error: 'unknown action' }, 400);
}
