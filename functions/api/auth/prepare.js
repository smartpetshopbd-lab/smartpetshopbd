// The login screen asks for the Google address and then opens it directly (no redirect hop through our server).
import { json, googleOn } from '../_util.js';
import { begin, stateCookie } from './_flow.js';
export async function onRequestPost({ request, env }) {
  if (!googleOn(env)) return json({ ok: false, error: 'config' }, 400);
  let body = {}; try { body = await request.json(); } catch (e) {}
  const b = await begin(env, new URL(request.url).origin, String(body.app || ''));
  return json({ ok: true, url: b.url }, 200, { 'set-cookie': stateCookie(b) });
}
