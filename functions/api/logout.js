import { json, sessionCookie } from './_util.js';
export const onRequestPost = () => json({ ok: true }, 200, { 'set-cookie': sessionCookie('x', 0) });
