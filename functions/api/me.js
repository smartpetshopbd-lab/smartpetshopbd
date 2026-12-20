import { json, getAdmin, denied } from './_util.js';
export async function onRequestGet({ request, env }) {
  const u = await getAdmin(env, request);
  return u ? json({ ok: true, user: u }) : denied();
}
