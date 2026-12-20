// The Android app collects the session parked by /api/auth/finish under its one-time code.
import { json, sessionCookie } from '../_util.js';
export async function onRequestPost({ request, env }) {
  let b = {}; try { b = await request.json(); } catch (e) {}
  const code = String(b.code || '');
  if (!/^[a-f0-9]{32}$/.test(code) || !env.DATA) return json({ ok: false }, 400);
  const s = await env.DATA.get('handoff:' + code);
  if (!s) return json({ ok: false, wait: true });
  await env.DATA.delete('handoff:' + code);
  return json({ ok: true }, 200, { 'set-cookie': sessionCookie(s) });
}
