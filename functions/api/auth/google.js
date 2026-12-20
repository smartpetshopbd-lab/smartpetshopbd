// Google sign-in: verifies the ID token from Google Identity Services and starts a session.
import { json, makeSession, sessionCookie, roleOf, logActivity, googleOn } from '../_util.js';
export async function onRequestPost({ request, env }) {
  if (!googleOn(env)) return json({ ok: false, error: 'google not configured' }, 400);
  let body = {}; try { body = await request.json(); } catch (e) {}
  const tok = String(body.credential || '');
  if (!tok) return json({ ok: false, error: 'no token' }, 400);
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(tok));
  if (!r.ok) return json({ ok: false, error: 'invalid token' }, 401);
  const p = await r.json();
  const okIss = p.iss === 'accounts.google.com' || p.iss === 'https://accounts.google.com';
  if (!okIss || p.aud !== env.GOOGLE_CLIENT_ID.trim() || String(p.email_verified) !== 'true' || Number(p.exp) * 1000 < Date.now())
    return json({ ok: false, error: 'invalid token' }, 401);
  const email = String(p.email).toLowerCase();
  const role = await roleOf(env, email);
  if (!role) { await logActivity(env, email, 'অনুমতি ছাড়া লগইনের চেষ্টা', 'security'); return json({ ok: false, error: 'not allowed', email }, 403); }
  const user = { email, name: p.name || email, picture: p.picture || '', via: 'google' };
  await logActivity(env, email, 'Google দিয়ে লগইন', 'login');
  return json({ ok: true, user: { ...user, role } }, 200, { 'set-cookie': sessionCookie(await makeSession(env, user)) });
}
