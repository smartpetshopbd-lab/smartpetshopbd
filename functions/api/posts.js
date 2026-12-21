// Public: the latest posters for the website's "Today's picks" strip.
import { json } from './_util.js';
export async function onRequestGet({ env }) {
  if (!env.DATA) return json({ ok: true, posts: [] });
  let p = []; try { p = JSON.parse(await env.DATA.get('robot:posts') || '[]'); } catch (e) {}
  const out = p.filter(x => x.site && !x.hidden).slice(0, 12).map(x => ({ id: x.id, t: x.t, img: '/' + x.img, pid: x.pid, name: x.name, head: x.head, price: x.price }));
  return json({ ok: true, posts: out }, 200, { 'cache-control': 'public, max-age=120' });
}
