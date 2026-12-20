// Starts Google sign-in as a normal page redirect (works in browsers, installed web app and the Android app).
// ?app=1 means the Android app started it: after sign-in we hand the session back to the app.
import { googleOn, clientId, OWNER } from '../_util.js';
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  if (!googleOn(env)) return Response.redirect(new URL('/admin/?login_error=config', url).toString(), 303);
  const rnd = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const state = (url.searchParams.get('app') === '1' ? 'app.' : 'web.') + rnd;
  const g = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  g.search = new URLSearchParams({ client_id: clientId(env), response_type: 'id_token', scope: 'openid email profile', redirect_uri: url.origin + '/api/auth/google-redirect',
    response_mode: 'form_post', nonce: rnd, state, login_hint: OWNER, prompt: 'select_account' }).toString();
  return new Response(null, { status: 303, headers: { location: g.toString(), 'cache-control': 'no-store',
    'set-cookie': `spsb_state=${state}; Path=/api/auth; HttpOnly; Secure; SameSite=None; Max-Age=900` } });
}
