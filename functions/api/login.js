import { json, checkPass } from './_util.js';
export async function onRequestPost({ request, env }) {
  let body = {}; try { body = await request.json(); } catch (e) {}
  if (!checkPass(env, body.password)) { await new Promise(r => setTimeout(r, 800)); return json({ ok: false, error: 'wrong password' }, 401); }
  return json({ ok: true, configured: !!(env.GITHUB_TOKEN && env.GITHUB_REPO) });
}
