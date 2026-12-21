// Category pages (/c/food, /c/litter …): "Cat Food Price in Bangladesh" style pages listing every product, for Google.
import { products, esc, pname, img, CAT, PUBLIC } from '../_seo.js';

export async function onRequestGet({ request, env, params }) {
  const key = String(params.cat || ''), c = CAT[key];
  if (!c) return Response.redirect(PUBLIC + '/', 302);
  const list = (await products(env, request)).filter(p => p.cat === key).sort((a, b) => (b.stock !== false) - (a.stock !== false) || (b.pop || 0) - (a.pop || 0));
  const url = `${PUBLIC}/c/${key}`, brands = [...new Set(list.map(p => p.brand).filter(Boolean))].slice(0, 8);
  const title = `${c[0]} Price in Bangladesh (${new Date().getFullYear()}) | Smart Pet Shop BD`;
  const meta = `Buy original ${c[0].toLowerCase()} online in Bangladesh: ${list.length} products${brands.length ? ' including ' + brands.join(', ') : ''}. Best price, cash on delivery, home delivery all over Bangladesh from Smart Pet Shop BD, Mirpur, Dhaka.`.slice(0, 300);
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'CollectionPage', name: title, url, description: meta, isPartOf: { '@id': PUBLIC + '/#site' } },
    { '@type': 'ItemList', itemListElement: list.slice(0, 100).map((p, i) => ({ '@type': 'ListItem', position: i + 1, url: `${PUBLIC}/p/${encodeURIComponent(p.id)}`, name: pname(p) })) },
    { '@type': 'BreadcrumbList', itemListElement: [{ '@type': 'ListItem', position: 1, name: 'Smart Pet Shop BD', item: PUBLIC + '/' }, { '@type': 'ListItem', position: 2, name: c[0], item: url }] }] };
  const nav = Object.entries(CAT).map(([k, v]) => `<a href="/c/${k}"${k === key ? ' style="background:#2b170a;color:#fff"' : ''}>${esc(v[0])}</a>`).join('');
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(meta)}"><link rel="canonical" href="${url}"><meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="website"><meta property="og:site_name" content="Smart Pet Shop BD"><meta property="og:title" content="${esc(c[0])} | Smart Pet Shop BD"><meta property="og:description" content="${esc(meta)}"><meta property="og:url" content="${url}"><meta property="og:image" content="${PUBLIC}/assets/og-image.jpg">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="96x96" href="/assets/favicon-96.png"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>body{margin:0;font:16px/1.6 system-ui,'Hind Siliguri',sans-serif;background:#fdf7ee;color:#2a1a10}a{color:inherit}
header{background:#1a0e06;color:#fff;padding:12px 18px;display:flex;gap:10px;align-items:center}header img{width:38px;height:38px;border-radius:50%}
main{max-width:1100px;margin:20px auto;padding:0 16px}h1{font-size:1.6rem;margin:6px 0}.cats{display:flex;gap:8px;overflow-x:auto;padding:6px 0 12px}.cats a{flex:none;padding:7px 14px;border-radius:99px;background:#fff;border:1px solid #eee0c8;text-decoration:none;font-size:.88rem}
.grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}.grid a{background:#fff;border-radius:14px;padding:10px;text-decoration:none;font-size:.88rem;border:1px solid #f0e4d0}
.grid img{width:100%;height:auto;aspect-ratio:1;object-fit:contain}.grid b{display:block;margin-top:4px}.o{color:#c2394a;font-size:.78rem}@media(max-width:800px){.grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
footer{text-align:center;color:#8a6f5a;padding:30px 10px;font-size:.9rem}</style></head>
<body><header><a href="/"><img src="/assets/logo-sm.webp" alt="Smart Pet Shop BD logo"></a><a href="/" style="text-decoration:none;color:#fff"><b>Smart Pet Shop BD</b></a></header>
<main><nav style="font-size:.85rem"><a href="/">Home</a> › ${esc(c[0])}</nav><h1>${esc(c[0])} Price in Bangladesh</h1>
<p>${esc(c[1])} · ${list.length} products · 100% original · Cash on delivery · Home delivery all over Bangladesh${brands.length ? ' · Brands: ' + esc(brands.join(', ')) : ''}</p>
<div class="cats">${nav}</div>
<div class="grid">${list.map(p => `<a href="/p/${encodeURIComponent(p.id)}"><img loading="lazy" src="${esc(img(p).replace(PUBLIC, ''))}" alt="${esc(pname(p))}${p.size ? ' ' + esc(p.size) : ''}"><div>${esc(pname(p))}${p.size ? ' · ' + esc(p.size) : ''}</div><b>৳${esc(p.price)}</b>${p.stock === false ? '<span class="o">Out of stock</span>' : ''}</a>`).join('')}</div>
<p style="margin-top:24px">Smart Pet Shop BD (স্মার্ট পেট শপ বিডি), Chak Mirpur, Dhaka 1216 · Call / WhatsApp 01993-494578 · <a href="/">Order online</a></p></main>
<footer>© Smart Pet Shop BD · <a href="https://www.facebook.com/profile.php?id=61591828791147">Facebook</a></footer></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
