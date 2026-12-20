// Second half of /api/auth/start: the sign-in page posts Google's ID token here (same site, with the state cookie).
import { json, makeSession, sessionCookie, googleOn } from '../_util.js';
import { verifyGoogle } from './_verify.js';
const clear = 'spsb_state=x; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
export async function onRequestPost({ request, env }) {
  if (!googleOn(env)) return json({ ok: false, error: 'config' }, 400);
  let b = {}; try { b = await request.json(); } catch (e) {}
  const ck = (request.headers.get('cookie') || '').match(/spsb_state=([a-f0-9]{32})\.([a-z0-9]+)/);
  if (!ck || ck[1] !== String(b.state || '')) return json({ ok: false, error: 'state' }, 400, { 'set-cookie': clear });
  const v = await verifyGoogle(env, String(b.id_token || ''), ck[1]);
  if (!v.ok) return json({ ok: false, error: v.error === 'not allowed' ? 'notallowed' : 'invalid', email: v.email }, 403, { 'set-cookie': clear });
  let s; try { s = await makeSession(env, v.user); } catch (e) { return json({ ok: false, error: 'nosession' }, 500); }
  const h = new Headers({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  h.append('set-cookie', clear);
  if (ck[2] !== 'web') {
    if (!env.DATA) return json({ ok: false, error: 'nosession' }, 500);
    await env.DATA.put('handoff:' + ck[2], s, { expirationTtl: 600 });
    return new Response(JSON.stringify({ ok: true, app: true }), { headers: h });
  }
  h.append('set-cookie', sessionCookie(s));
  return new Response(JSON.stringify({ ok: true }), { headers: h });
}
