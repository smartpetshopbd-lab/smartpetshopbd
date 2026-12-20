// Shared helpers for our own Google sign-in: builds the Google address and remembers the
// sign-in attempt on the server (KV), so it works even when the browser that finishes the
// sign-in is not the one that started it (the Android app opens the phone's browser).
import { clientId, OWNER } from '../_util.js';
export async function begin(env, origin, code) {
  const rnd = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
  const target = /^[a-f0-9]{32}$/.test(code || '') ? code : 'web';
  if (env.DATA) await env.DATA.put('authstate:' + rnd, target, { expirationTtl: 900 });
  const g = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  g.search = new URLSearchParams({ client_id: clientId(env), response_type: 'id_token', scope: 'openid email profile',
    redirect_uri: origin + '/api/auth/google-redirect', response_mode: 'fragment', nonce: rnd, state: rnd,
    login_hint: OWNER, prompt: 'select_account' }).toString();
  return { url: g.toString(), state: rnd, target };
}
export const stateCookie = (b) => `spsb_state=${b.state}.${b.target}; Path=/api/auth; HttpOnly; Secure; SameSite=Lax; Max-Age=900`;
