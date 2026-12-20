// Google sign-in (popup/JS callback): verifies the ID token and starts a session.
import { json, makeSession, sessionCookie, googleOn } from '../_util.js';
import { verifyGoogle } from './_verify.js';
export async function onRequestPost({ request, env }) {
  if (!googleOn(env)) return json({ ok: false, error: 'google not configured' }, 400);
  let body = {}; try { body = await request.json(); } catch (e) {}
  const v = await verifyGoogle(env, String(body.credential || ''));
  if (!v.ok) return json(v, v.error === 'not allowed' ? 403 : 401);
  let s; try { s = await makeSession(env, v.user); } catch (e) { return json({ ok: false, error: 'nosession' }, 500); }
  return json({ ok: true, user: { ...v.user, role: v.role } }, 200, { 'set-cookie': sessionCookie(s) });
}
