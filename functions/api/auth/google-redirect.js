// Google sign-in (redirect mode): Google POSTs the ID token here as a form, then we go back to /admin/.
import { makeSession, sessionCookie, googleOn } from '../_util.js';
import { verifyGoogle } from './_verify.js';
const back = (url, q, cookie) => new Response(null, { status: 303, headers: { location: new URL('/admin/' + (q ? '?login_error=' + q : ''), url).toString(), ...(cookie ? { 'set-cookie': cookie } : {}), 'cache-control': 'no-store' } });
export async function onRequestPost({ request, env }) {
  if (!googleOn(env)) return back(request.url, 'config');
  let form; try { form = await request.formData(); } catch (e) { return back(request.url, 'bad'); }
  // CSRF double-submit check when the browser sends Google's g_csrf_token cookie (the ID token itself is signed for our client).
  const ck = (request.headers.get('cookie') || '').match(/g_csrf_token=([^;]+)/);
  if (ck && ck[1] !== form.get('g_csrf_token')) return back(request.url, 'csrf');
  const v = await verifyGoogle(env, String(form.get('credential') || ''));
  if (!v.ok) return back(request.url, v.error === 'not allowed' ? 'notallowed' : 'invalid');
  let s; try { s = await makeSession(env, v.user); } catch (e) { return back(request.url, 'nosession'); }
  return back(request.url, '', sessionCookie(s));
}
export const onRequestGet = ({ request }) => back(request.url, '');
