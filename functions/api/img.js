// Keeps our own copy of product/banner photos that were added as outside links (e.g. Cloudinary).
// GET /api/img?u=<url>: first request downloads the photo once and stores it in KV for good;
// after that it is always served from our own storage, even if the outside link disappears.
// Only links that appear in the shop's own data are accepted (no open proxy).
const TYPES = /^image\/(webp|jpeg|png|gif|avif)$/;
async function key(u) { const h = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(u)); return 'ext:' + [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); }
async function known(env, request, u) {
  for (const f of ['products', 'settings', 'reviews']) {
    let t = env.DATA && await env.DATA.get('data/' + f + '.json');
    if (!t) { try { t = await (await env.ASSETS.fetch(new URL('/data/' + f + '.json', request.url))).text(); } catch (e) { t = ''; } }
    if (t && t.includes(JSON.stringify(u).slice(1, -1))) return true;
  }
  return false;
}
const out = (body, type, src) => new Response(body, { headers: { 'content-type': type, 'cache-control': 'public, max-age=31536000, immutable', 'x-img-src': src } });
export async function onRequestGet({ request, env, waitUntil }) {
  const u = new URL(request.url).searchParams.get('u') || '';
  if (!/^https:\/\/[^/]+\/.+/.test(u) || u.length > 600) return new Response('bad url', { status: 400 });
  const cache = caches.default, ck = new Request(new URL(request.url).toString());
  const hit = await cache.match(ck); if (hit) return hit;
  if (!env.DATA) return Response.redirect(u, 302);
  const k = await key(u);
  const { value, metadata } = await env.DATA.getWithMetadata(k, { type: 'arrayBuffer' });
  if (value) { const r = out(value, (metadata && metadata.type) || 'image/webp', 'kv'); waitUntil(cache.put(ck, r.clone())); return r; }
  if (!(await known(env, request, u))) return new Response('not allowed', { status: 403 });
  let r; try { r = await fetch(u, { cf: { cacheTtl: 86400 } }); } catch (e) { r = null; }
  const type = r && (r.headers.get('content-type') || '').split(';')[0];
  if (!r || !r.ok || !TYPES.test(type)) return new Response('not found', { status: 404 });
  const buf = await r.arrayBuffer();
  if (buf.byteLength > 5_000_000) return Response.redirect(u, 302);
  await env.DATA.put(k, buf, { metadata: { type, u: u.slice(0, 300), t: Date.now() } });
  const res = out(buf, type, 'origin'); waitUntil(cache.put(ck, res.clone())); return res;
}
