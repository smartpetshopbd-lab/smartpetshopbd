// Admin: quick health check of the live site pages and data.
import { json, getAdmin, denied, googleOn } from './_util.js';
import { sfKeys } from './steadfast.js';
import { smsReady } from './sms.js';
export async function onRequestGet({ request, env }) {
  const u = await getAdmin(env, request); if (!u) return denied();
  const origin = new URL(request.url).origin;
  const paths = ['/', '/data/products.json', '/data/settings.json', '/sitemap.xml', '/robots.txt', '/manifest.webmanifest', '/assets/logo.webp'];
  const out = [];
  for (const p of paths) {
    const t0 = Date.now();
    try { const r = await fetch(origin + p, { cf: { cacheTtl: 0 } }); const buf = await r.arrayBuffer(); out.push({ p, status: r.status, ms: Date.now() - t0, kb: Math.round(buf.byteLength / 1024) }); }
    catch (e) { out.push({ p, status: 0, ms: Date.now() - t0, error: String(e) }); }
  }
  let sms = false; try { sms = smsReady(JSON.parse(await env.DATA.get('sys:sms') || 'null')); } catch (e) {}
  let content = null; try { content = JSON.parse(await env.DATA.get('content:cfg') || 'null'); } catch (e) {}
  return json({ ok: true, checks: out, kv: !!env.DATA, google: googleOn(env), steadfast: !!(await sfKeys(env)), db: !!env.DB, sms, contentOn: !!(content && content.on) });
}
