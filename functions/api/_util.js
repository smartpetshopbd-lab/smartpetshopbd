// Shared helpers for the admin API (Cloudflare Pages Functions).
export const OWNER = 'smartpetshopbd77@gmail.com';
export const COOKIE = 'spsb_admin';
const enc = new TextEncoder();

export const json = (o, s = 200, extra = {}) => new Response(JSON.stringify(o), {
  status: s, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', ...extra }
});

// Legacy password check. Only used while Google sign-in is not configured.
export function checkPass(env, p) {
  const a = String(env.ADMIN_PASSWORD || ''), b = String(p || '');
  if (!a || a.length !== b.length) return false;
  let r = 0; for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}
// Google OAuth web client ID (public, not a secret). A Cloudflare variable GOOGLE_CLIENT_ID overrides it.
export const GOOGLE_CLIENT_ID = '710121400620-8nghf5cmcus86vq305piejjldvcjjfhh.apps.googleusercontent.com';
export const clientId = env => String(env.GOOGLE_CLIENT_ID || GOOGLE_CLIENT_ID || '').trim();
export const googleOn = env => !!clientId(env);

const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
// Session signing key: SESSION_SECRET / ADMIN_PASSWORD if set, otherwise a random key kept in KV (created once).
async function secretOf(env) {
  const s = String(env.SESSION_SECRET || env.ADMIN_PASSWORD || '');
  if (s) return s;
  if (!env.DATA) return '';
  let k = await env.DATA.get('sys:session_secret');
  if (!k) { k = [...crypto.getRandomValues(new Uint8Array(32))].map(b => b.toString(16).padStart(2, '0')).join(''); await env.DATA.put('sys:session_secret', k); }
  return k;
}
async function hmac(env, data) {
  const sec = await secretOf(env);
  if (!sec) throw new Error('no session secret (set SESSION_SECRET or bind KV DATA)');
  const key = await crypto.subtle.importKey('raw', enc.encode('spsb:' + sec), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64u(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

// Session = base64url(json) + "." + hmac. Lives 30 days in an HttpOnly cookie.
export async function makeSession(env, user) {
  const body = b64u(enc.encode(JSON.stringify({ ...user, exp: Date.now() + 30 * 864e5 })));
  return body + '.' + await hmac(env, body);
}
export function sessionCookie(v, maxAge = 30 * 86400) {
  return `${COOKIE}=${v}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
async function readSession(env, request) {
  const m = (request.headers.get('cookie') || '').match(new RegExp(COOKIE + '=([^;]+)'));
  if (!m) return null;
  const [body, sig] = m[1].split('.');
  let good = ''; try { good = await hmac(env, body || ''); } catch (e) { return null; }
  if (!body || !sig || sig !== good) return null;
  try {
    const u = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(body.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
    return u.exp > Date.now() ? u : null;
  } catch (e) { return null; }
}

// Team list: the owner is always allowed; other Gmail accounts can be added in "Team & roles".
export async function team(env) {
  let t = [];
  try { t = JSON.parse((env.DATA && await env.DATA.get('store:team')) || '[]'); } catch (e) {}
  return Array.isArray(t) ? t : [];
}
export async function roleOf(env, email) {
  email = String(email || '').toLowerCase();
  if (email === OWNER) return 'owner';
  const m = (await team(env)).find(x => String(x.email || '').toLowerCase() === email && x.active !== false);
  return m ? (m.role || 'staff') : null;
}

// Returns the signed-in admin or null. Also accepts the old password while Google is not set up.
export async function getAdmin(env, request, body) {
  const s = await readSession(env, request);
  if (s) {
    if (s.via === 'password') return googleOn(env) ? null : s;
    const role = await roleOf(env, s.email);
    return role ? { ...s, role } : null;
  }
  if (!googleOn(env) && body && checkPass(env, body.password)) return { email: OWNER, name: 'Admin', role: 'owner', via: 'password' };
  return null;
}
export const denied = () => json({ ok: false, error: 'not signed in' }, 401);
export const canWrite = (u, area) => u && (u.role === 'owner' || u.role === 'manager' || (u.role === 'staff' && !['team', 'settings', 'money'].includes(area)));

// Activity log (last 300 entries).
export async function logActivity(env, who, text, kind = 'admin') {
  if (!env.DATA) return;
  try {
    const a = JSON.parse(await env.DATA.get('store:activity') || '[]');
    a.unshift({ t: Date.now(), who, text, kind });
    await env.DATA.put('store:activity', JSON.stringify(a.slice(0, 300)));
  } catch (e) {}
}
export const today = (d = new Date()) => new Date(d.getTime() + 6 * 3600e3).toISOString().slice(0, 10); // Dhaka date
