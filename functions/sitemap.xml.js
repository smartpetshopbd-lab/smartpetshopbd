// Sitemap with the home page and a page for every product, made from the live product list.
import { products, PUBLIC, CAT } from './_seo.js';
export async function onRequestGet({ request, env }) {
  const all = await products(env, request), d = new Date().toISOString().slice(0, 10);
  const u = (loc, pr, f) => `<url><loc>${loc}</loc><lastmod>${d}</lastmod><changefreq>${f}</changefreq><priority>${pr}</priority></url>`;
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${u(PUBLIC + '/', '1.0', 'daily')}${Object.keys(CAT).map(k => u(`${PUBLIC}/c/${k}`, '0.9', 'daily')).join('')}${all.map(p => u(`${PUBLIC}/p/${encodeURIComponent(p.id).replace(/&/g, '&amp;')}`, p.stock !== false ? '0.8' : '0.4', 'weekly')).join('')}</urlset>`;
  return new Response(xml, { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
