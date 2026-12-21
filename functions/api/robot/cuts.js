// Server-quality product cut-outs, made by the "Product cut-outs" GitHub workflow (rembg / BiRefNet).
// GET  -> in-stock products that still need a cut-out. POST {pid, src, png} -> keep the cut-out.
import { json } from '../_util.js';
import { verifyGithub } from '../_oidc.js';
import { siteData, getCuts, saveCut, inStock, CUT_V } from '../_robot.js';

export async function onRequestGet({ request, env }) {
  if (!(await verifyGithub(request))) return json({ ok: false, error: 'not allowed' }, 401);
  const [products, cuts] = await Promise.all([siteData(env, request, 'products.json'), getCuts(env)]);
  const origin = new URL(request.url).origin;
  const todo = (Array.isArray(products) ? products : []).filter(inStock)
    .filter(p => !cuts[p.id] || cuts[p.id].src !== p.image || cuts[p.id].by !== 'server' || (cuts[p.id].v || 1) < CUT_V)
    .map(p => ({ pid: p.id, src: p.image, url: /^https:\/\//.test(p.image) && !p.image.startsWith(origin) ? '/api/img?hd=1&u=' + encodeURIComponent(p.image) : '/' + String(p.image).replace(/^\//, '') }));
  return json({ ok: true, todo });
}
export async function onRequestPost({ request, env }) {
  if (!(await verifyGithub(request))) return json({ ok: false, error: 'not allowed' }, 401);
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const products = await siteData(env, request, 'products.json');
  const p = (products || []).find(x => x.id === b.pid);
  if (!p || p.image !== b.src) return json({ ok: false, error: 'product changed' }, 409);
  const c = await saveCut(env, p.id, p.image, String(b.png || '').replace(/^data:image\/png;base64,/, ''), 'server', CUT_V);
  return c ? json({ ok: true, cut: c }) : json({ ok: false, error: 'bad image' }, 400);
}
