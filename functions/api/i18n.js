// English mode for the admin: Bangla texts the hand-made list (admin/i18n-en.json) lacks are translated once by
// Workers AI and kept in KV i18n:en for everyone.  GET -> {map};  POST {t:[bangla…]} (signed in) -> {map: new ones}
import { json, getAdmin, denied } from './_util.js';
import { addUse, getUse, AI_DAILY } from './_robot.js';

const KEY = 'i18n:en';
const load = async env => { try { return JSON.parse(await env.DATA.get(KEY) || '{}'); } catch (e) { return {}; } };
const HAS = /[\u0980-\u09FF]/;

export async function onRequestGet({ env }) {
  return json({ ok: true, map: await load(env) }, 200, { 'cache-control': 'public, max-age=300' });
}

export async function onRequestPost({ request, env }) {
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  const u = await getAdmin(env, request, b); if (!u) return denied();
  const map = await load(env);
  const want = [...new Set((Array.isArray(b.t) ? b.t : []).map(x => String(x || '').slice(0, 300)).filter(x => HAS.test(x) && !(x in map)))].slice(0, 40);
  if (!want.length) return json({ ok: true, map: {} });
  if (!env.AI || (await getUse(env)).n > AI_DAILY * 0.8) return json({ ok: true, map: {}, off: true });
  const sys = 'You translate the Bangla user interface texts of a pet shop admin panel into short, natural English UI text. Keep placeholders like {0} exactly. Keep emojis, brand names and English words as they are. Translate each item on its own. Reply with JSON only: an array of strings in the same order.';
  const add = {};
  try {
    const r = await env.AI.run('@cf/google/gemma-3-12b-it', { messages: [{ role: 'system', content: sys }, { role: 'user', content: JSON.stringify(want) }], max_tokens: 1800, temperature: 0.2 });
    const out = typeof r.response === 'string' ? r.response : JSON.stringify(r.response || '');
    const arr = JSON.parse((out.match(/\[[\s\S]*\]/) || ['[]'])[0]);
    const us = r.usage || {}; await addUse(env, ((us.prompt_tokens || 600) * 31371 + (us.completion_tokens || 600) * 50560) / 1e6, 'i18n');
    want.forEach((k, i) => { const v = String(arr[i] ?? '').replace(/[<>]/g, '').trim(); if (v && !HAS.test(v) && v.length < 400) add[k] = v; });
  } catch (e) { return json({ ok: true, map: {}, error: 'ai' }); }
  if (Object.keys(add).length) {
    const fresh = Object.assign(await load(env), add);
    const keys = Object.keys(fresh); if (keys.length > 4000) keys.slice(0, keys.length - 4000).forEach(k => delete fresh[k]);
    await env.DATA.put(KEY, JSON.stringify(fresh));
  }
  return json({ ok: true, map: add });
}
