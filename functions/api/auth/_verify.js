// Verifies a Google ID token and returns { ok, user, role } or { ok:false, error }.
import { roleOf, logActivity, clientId } from '../_util.js';
export async function verifyGoogle(env, tok, nonce = null) {
  if (!tok) return { ok: false, error: 'no token' };
  const r = await fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(tok));
  if (!r.ok) return { ok: false, error: 'invalid token' };
  const p = await r.json();
  const okIss = p.iss === 'accounts.google.com' || p.iss === 'https://accounts.google.com';
  if (!okIss || p.aud !== clientId(env) || String(p.email_verified) !== 'true' || Number(p.exp) * 1000 < Date.now()) return { ok: false, error: 'invalid token' };
  if (nonce && p.nonce !== nonce) return { ok: false, error: 'invalid token' };
  const email = String(p.email).toLowerCase();
  const role = await roleOf(env, email);
  if (!role) { await logActivity(env, email, 'অনুমতি ছাড়া লগইনের চেষ্টা', 'security'); return { ok: false, error: 'not allowed', email }; }
  await logActivity(env, email, 'Google দিয়ে লগইন', 'login');
  return { ok: true, user: { email, name: p.name || email, picture: p.picture || '', via: 'google' }, role };
}
