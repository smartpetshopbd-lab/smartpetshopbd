// Sign-in return address. GET: our own flow (token in the fragment). POST: older pages that still use a form post.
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
// Google returns here with the ID token in the address fragment (#id_token=…&state=…).
// This small page hands it to /api/auth/finish and then opens the panel (or tells the app user to go back).
const PAGE = `<!doctype html><html lang="bn"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Smart Pet Shop Admin</title><meta name="color-scheme" content="dark">
<body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#1a0b24;color:#fff;font-family:system-ui,sans-serif;text-align:center;padding:20px;box-sizing:border-box">
<div id="box"><div style="font-size:56px">⏳</div><h2>লগইন হচ্ছে…</h2></div>
<script>
(function(){
  var box=document.getElementById('box');
  function show(icon,title,text,btn){box.innerHTML='<div style="font-size:64px">'+icon+'</div><h2 style="margin:10px 0">'+title+'</h2><p style="opacity:.8;font-size:17px;line-height:1.6">'+text+'</p>'+(btn||'');}
  var BTN='display:inline-block;margin-top:14px;padding:16px 30px;border-radius:18px;background:linear-gradient(135deg,#ff3d8b,#f7c64b);color:#1b0b16;font-weight:800;text-decoration:none;font-size:18px';
  var h=new URLSearchParams((location.hash||'').slice(1)); history.replaceState(null,'',location.pathname);
  if(h.get('error')||!h.get('id_token')){ location.replace('/admin/'+(h.get('error')?'?login_error=google':'')); return; }
  fetch('/api/auth/finish',{method:'POST',credentials:'same-origin',headers:{'content-type':'application/json'},body:JSON.stringify({id_token:h.get('id_token'),state:h.get('state')})})
  .then(function(r){return r.json();}).then(function(j){
    if(!j.ok){ location.replace('/admin/?login_error='+(j.error||'invalid')); return; }
    if(!j.app){ location.replace('/admin/'); return; }
    show('✅','লগইন হয়েছে','নিচের বাটনে চাপুন, অথবা নিজে <b>SPS Admin</b> অ্যাপটা খুলুন।<br>অ্যাপে প্যানেল নিজে থেকেই খুলে যাবে।',
      '<a style="'+BTN+'" href="intent://login#Intent;scheme=spsbadmin;package=bd.smartpetshop.admin;end">অ্যাপে ফিরে যান →</a>');
  }).catch(function(){ show('📡','নেটওয়ার্ক সমস্যা','ইন্টারনেট দেখে আবার চেষ্টা করুন।','<a style="'+BTN+'" href="/admin/">আবার চেষ্টা</a>'); });
})();
</script></body></html>`;
export const onRequestGet = () => new Response(PAGE, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
