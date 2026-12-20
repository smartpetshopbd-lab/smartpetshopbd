// Admin: daily visitor stats for the last N days.
import { json, getAdmin, denied, today } from './_util.js';
export async function onRequestGet({ request, env }) {
  const u = await getAdmin(env, request); if (!u) return denied();
  const days = Math.min(90, Math.max(1, Number(new URL(request.url).searchParams.get('days')) || 14));
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = today(new Date(Date.now() - i * 864e5));
    let s = {}; if (env.DATA) { try { s = JSON.parse(await env.DATA.get('stats:' + d) || '{}'); } catch (e) {} }
    out.push({ day: d, ...s });
  }
  const live = env.DATA ? JSON.parse(await env.DATA.get('live:last') || 'null') : null;
  return json({ ok: true, days: out, live });
}
