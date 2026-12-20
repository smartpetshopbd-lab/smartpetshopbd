// Legacy password login. Disabled automatically once GOOGLE_CLIENT_ID is set.
import { json, checkPass, googleOn, makeSession, sessionCookie, OWNER } from './_util.js';
export async function onRequestPost({ request, env }) {
  if (googleOn(env)) return json({ ok: false, error: 'password login is off, use Google' }, 403);
  let body = {}; try { body = await request.json(); } catch (e) {}
  if (!checkPass(env, body.password)) { await new Promise(r => setTimeout(r, 800)); return json({ ok: false, error: 'wrong password' }, 401); }
  const user = { email: OWNER, name: 'Admin', via: 'password' };
  return json({ ok: true, configured: !!env.DATA, user: { ...user, role: 'owner' } }, 200, { 'set-cookie': sessionCookie(await makeSession(env, user)) });
}
