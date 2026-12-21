// Admin: daily visitor stats for the last N days.
import { json, getAdmin, denied, today } from './_util.js';
export async function onRequestGet({ request, env }) {
  const u = await getAdmin(env, request); if (!u) return denied();
  const days = Math.min(90, Math.max(1, Number(new URL(request.url).searchParams.get('days')) || 14));
  const ds = Array.from({ length: days }, (_, k) => today(new Date(Date.now() - (days - 1 - k) * 864e5)));
  const [vals, live] = await Promise.all([ // read all days at once instead of one after another
    Promise.all(ds.map(d => env.DATA ? env.DATA.get('stats:' + d).catch(() => null) : null)),
    env.DATA ? env.DATA.get('live:last').then(v => JSON.parse(v || 'null')).catch(() => null) : null]);
  const out = ds.map((d, k) => { let s = {}; try { s = JSON.parse(vals[k] || '{}'); } catch (e) {} return { day: d, ...s }; });
  return json({ ok: true, days: out, live });
}
