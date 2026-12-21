// One-tap "Connect with Facebook" for the admin (owner only).
// GET -> {url}: the Facebook login dialog for the shop's own Meta app. The login can finish in any browser
// (the Android app opens it outside), so the admin is remembered by a one-time state kept in KV, not by a cookie.
import { json, getAdmin, denied } from '../_util.js';
import { APP_ID, REDIRECT, SCOPES } from '../_fb.js';

export async function onRequestGet({ request, env }) {
  const u = await getAdmin(env, request); if (!u) return denied();
  if (!['owner', 'manager'].includes(u.role)) return json({ ok: false, error: 'শুধু মালিক বা ম্যানেজার পেজ সংযুক্ত করতে পারবেন' }, 403);
  if (!env.FB_APP_SECRET) return json({ ok: false, error: 'এক-চাপে সংযোগ এখনো চালু হয়নি (FB_APP_SECRET বসানো বাকি)। Claude-কে বলুন।' }, 400);
  const state = crypto.randomUUID().replace(/-/g, '');
  await env.DATA.put('fbstate:' + state, JSON.stringify({ email: u.email, t: Date.now() }), { expirationTtl: 1200 });
  const q = new URLSearchParams({ client_id: APP_ID(env), redirect_uri: REDIRECT, state, response_type: 'code' });
  if (env.FB_CONFIG_ID) q.set('config_id', env.FB_CONFIG_ID); else { q.set('scope', SCOPES); q.set('auth_type', 'rerequest'); }
  return json({ ok: true, url: 'https://www.facebook.com/v25.0/dialog/oauth?' + q });
}
