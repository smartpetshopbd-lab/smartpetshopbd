// Admin save: stores site JSON data and uploaded images in Workers KV (binding "DATA").
import { json, getAdmin, denied, logActivity } from './_util.js';
const OK_JSON = /^data\/(products|reviews|settings)\.json$/;
const OK_IMG = /^images\/u\/[a-z0-9._-]{1,90}\.(webp|jpg|jpeg|png)$/;
export async function onRequestPost({ request, env }) {
  let body; try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const u = await getAdmin(env, request, body);
  if (!u) { await new Promise(r => setTimeout(r, 600)); return denied(); }
  if (u.role === 'viewer') return json({ ok: false, error: 'read only' }, 403);
  if (!env.DATA) return json({ ok: false, error: 'KV binding DATA not set' }, 500);
  try {
    for (const im of body.images || []) {
      if (!OK_IMG.test(im.path)) return json({ ok: false, error: 'image path not allowed: ' + im.path }, 400);
      if ((im.b64 || '').length > 3_000_000) return json({ ok: false, error: 'image too large' }, 400);
      const bin = Uint8Array.from(atob(im.b64), c => c.charCodeAt(0));
      await env.DATA.put('img:' + im.path, bin, { metadata: { type: im.path.endsWith('.png') ? 'image/png' : im.path.match(/jpe?g$/) ? 'image/jpeg' : 'image/webp' } });
    }
    const names = [];
    for (const [path, text] of Object.entries(body.files || {})) {
      if (!OK_JSON.test(path)) return json({ ok: false, error: 'path not allowed: ' + path }, 400);
      JSON.parse(text);
      await env.DATA.put(path, text); names.push(path.replace('data/', ''));
    }
    if (names.length || (body.images || []).length) await logActivity(env, u.email, (body.note || 'সাইট আপডেট') + (names.length ? ' (' + names.join(', ') + ')' : ''), 'site');
    return json({ ok: true });
  } catch (e) { return json({ ok: false, error: String(e.message || e) }, 500); }
}
