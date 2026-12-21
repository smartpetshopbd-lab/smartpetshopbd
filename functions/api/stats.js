// Admin: daily visitor stats for the last N days.
import { json, getAdmin, denied, today } from './_util.js';
export async function onRequestGet({ request, env }) {
  const u = await getAdmin(env, request); if (!u) return denied();
  const days = Math.min(90, Math.max(1, Number(new URL(request.url).searchParams.get('days')) || 14));
  const ds = Array.from({ length: days }, (_, k) => today(new Date(Date.now() - (days - 1 - k) * 864e5)));
  const vals = await Promise.all(ds.map(d => env.DATA ? env.DATA.get('stats:' + d).catch(() => null) : null)); // all days at once
  const out = ds.map((d, k) => { let s = {}; try { s = JSON.parse(vals[k] || '{}'); } catch (e) {} return { day: d, ...s }; });
  const live = out.slice().reverse().map(x => x.last).find(Boolean) || null; // the latest visit (saved with the day's stats)
  return json({ ok: true, days: out, live });
}
