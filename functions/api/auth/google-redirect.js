// Google sends the signed-in ID token here (form POST), from our own /api/auth/start flow or Google's button.
import { makeSession, sessionCookie, googleOn } from '../_util.js';
import { verifyGoogle } from './_verify.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const clear = 'spsb_state=x; Path=/api/auth; HttpOnly; Secure; SameSite=None; Max-Age=0';
const back = (url, q, cookie) => { const h = new Headers({ location: new URL('/admin/' + (q ? '?login_error=' + q : ''), url).toString(), 'cache-control': 'no-store' }); h.append('set-cookie', clear); if (cookie) h.append('set-cookie', cookie); return new Response(null, { status: 303, headers: h }); };
export async function onRequestPost({ request, env }) {
  if (!googleOn(env)) return back(request.url, 'config');
  let form; try { form = await request.formData(); } catch (e) { return back(request.url, 'bad'); }
  const cookies = request.headers.get('cookie') || '';
  const state = String(form.get('state') || '');
  let isApp = false;
  if (state) {
    // our own flow: state must match the cookie set by /api/auth/start
    const ck = cookies.match(/spsb_state=([^;]+)/);
    if (!ck || ck[1] !== state) return back(request.url, 'state');
    isApp = state.startsWith('app.');
  } else {
    // Google button flow: double-submit CSRF token
    const ck = cookies.match(/g_csrf_token=([^;]+)/);
    if (ck && ck[1] !== form.get('g_csrf_token')) return back(request.url, 'csrf');
  }
  const v = await verifyGoogle(env, String(form.get('id_token') || form.get('credential') || ''), state ? state.slice(state.indexOf('.') + 1) : null);
  if (!v.ok) return back(request.url, v.error === 'not allowed' ? 'notallowed' : 'invalid');
  let s; try { s = await makeSession(env, v.user); } catch (e) { return back(request.url, 'nosession'); }
  if (!isApp) return back(request.url, '', sessionCookie(s));
  // Android app: hand the session to the app via its own link scheme.
  const link = `intent://login?s=${encodeURIComponent(s)}#Intent;scheme=spsbadmin;package=bd.smartpetshop.admin;end`;
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Smart Pet Shop Admin</title>
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#0c0716;color:#fff;font-family:system-ui,sans-serif;text-align:center">
<div><div style="font-size:64px">✅</div><h2>লগইন হয়েছে</h2><p style="opacity:.75">অ্যাপে ফিরে যেতে নিচের বাটনে চাপুন</p>
<a id="go" href="${esc(link)}" style="display:inline-block;margin-top:14px;padding:16px 30px;border-radius:18px;background:linear-gradient(135deg,#ff3d8b,#f7c64b);color:#1b0b16;font-weight:800;text-decoration:none;font-size:18px">অ্যাপে ফিরে যান →</a></div>
<script>setTimeout(function(){location.href=document.getElementById('go').href},300)</script></body>`,
    { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'set-cookie': clear } });
}
export const onRequestGet = ({ request }) => back(request.url, '');
