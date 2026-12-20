// Starts Google sign-in as a normal page redirect. Google sends the result back in the address fragment
// (no cross-site form post), which works the same in desktop and mobile browsers.
// ?app=<code> means the Android app started it: after sign-in the session is parked under that code
// and the app collects it from /api/auth/claim.
import { googleOn, clientId, OWNER } from '../_util.js';
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  if (!googleOn(env)) return Response.redirect(new URL('/admin/?login_error=config', url).toString(), 303);
  const rnd = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const code = url.searchParams.get('app') || '';
  const target = /^[a-f0-9]{32}$/.test(code) ? code : 'web';
  const g = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  g.search = new URLSearchParams({ client_id: clientId(env), response_type: 'id_token', scope: 'openid email profile',
    redirect_uri: url.origin + '/api/auth/google-redirect', response_mode: 'fragment', nonce: rnd, state: rnd,
    login_hint: OWNER, prompt: 'select_account' }).toString();
  return new Response(null, { status: 303, headers: { location: g.toString(), 'cache-control': 'no-store',
    'set-cookie': `spsb_state=${rnd}.${target}; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=900` } });
}
