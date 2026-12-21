// Facebook sends the owner back here after "Connect with Facebook".
// code -> user token -> 60-day user token -> Page token (a Page token from a long-lived user token never expires) -> KV sys:fb.
import { logActivity } from '../_util.js';
import { GRAPH, getFb, tokenInfo } from '../_robot.js';
import { APP_ID, REDIRECT } from '../_fb.js';

const page = (ok, title, text) => new Response(`<!DOCTYPE html><html lang="bn"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0c0716;color:#fff;font:17px/1.6 system-ui,'Hind Siliguri',sans-serif;text-align:center;padding:20px}
.c{max-width:440px;background:#1a1030;border-radius:22px;padding:30px 24px}.i{font-size:64px}h1{font-size:1.4rem;margin:.3em 0}p{color:#cbbfe6}
a{display:inline-block;margin-top:14px;padding:14px 26px;border-radius:16px;background:${ok ? '#22c55e' : '#ff3d8b'};color:#fff;text-decoration:none;font-weight:800}</style></head>
<body><div class="c"><div class="i">${ok ? '✅' : '⚠️'}</div><h1>${title}</h1><p>${text}</p><a href="/admin/#robot">অ্যাডমিনে ফিরে যান / Back to admin</a>
<p style="font-size:.85rem;margin-top:16px">${ok ? 'অ্যাপ থেকে এসে থাকলে এই পাতা বন্ধ করে অ্যাপে ফিরে যান। / Opened from the app? Close this page and go back to the app.' : ''}</p></div></body></html>`,
  { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });

const get = (path, token) => fetch(GRAPH + path + (path.includes('?') ? '&' : '?') + (token ? 'access_token=' + encodeURIComponent(token) : '')).then(r => r.json());

export async function onRequestGet({ request, env }) {
  const u = new URL(request.url), code = u.searchParams.get('code'), state = u.searchParams.get('state') || '';
  if (u.searchParams.get('error')) return page(false, 'সংযোগ বাতিল হয়েছে', 'Facebook-এ অনুমতি দেওয়া হয়নি। আবার "Facebook দিয়ে সংযুক্ত করুন" চাপুন আর Continue দিন।');
  const st = state && await env.DATA.get('fbstate:' + state, 'json');
  if (!code || !st) return page(false, 'লিংকের মেয়াদ শেষ', 'অ্যাডমিনে গিয়ে আবার "Facebook দিয়ে সংযুক্ত করুন" চাপুন।');
  await env.DATA.delete('fbstate:' + state);
  try {
    const q = new URLSearchParams({ client_id: APP_ID(env), client_secret: env.FB_APP_SECRET || '', redirect_uri: REDIRECT, code });
    const t1 = await get('/oauth/access_token?' + q);
    if (!t1.access_token) throw new Error((t1.error && t1.error.message) || 'no token');
    const q2 = new URLSearchParams({ grant_type: 'fb_exchange_token', client_id: APP_ID(env), client_secret: env.FB_APP_SECRET || '', fb_exchange_token: t1.access_token });
    const t2 = await get('/oauth/access_token?' + q2);
    const user = t2.access_token || t1.access_token;
    const acc = await get('/me/accounts?fields=id,name,access_token&limit=100', user);
    const list = Array.isArray(acc.data) ? acc.data : [];
    if (!list.length) throw new Error('কোনো পেজ পাওয়া যায়নি। অনুমতির সময় SMART PET SHOP BD পেজে টিক দিন।');
    const old = await getFb(env);
    const pg = list.find(x => old && x.id === old.page) || list.find(x => /smart\s*pet/i.test(x.name)) || list[0];
    const exp = (await tokenInfo(pg.access_token)).exp;
    await env.DATA.put('sys:fb', JSON.stringify({ page: pg.id, name: pg.name, token: pg.access_token, exp, t: Date.now(), by: st.email, via: 'login' }));
    await logActivity(env, st.email, 'Facebook পেজ সংযুক্ত (এক চাপে): ' + pg.name, 'robot');
    return page(true, 'Facebook সংযুক্ত হয়েছে!', `পেজ: <b>${String(pg.name).replace(/[<>]/g, '')}</b>${exp === 0 ? '<br>♾️ সংযোগটা চিরস্থায়ী।' : ''}<br>এখন অ্যাডমিন থেকে সরাসরি পোস্ট করা যাবে।`);
  } catch (e) {
    return page(false, 'সংযোগ হলো না', String(e.message || e).replace(/[<>]/g, '').slice(0, 200) + '<br>আবার চেষ্টা করুন, না হলে Claude-কে বলুন।');
  }
}
