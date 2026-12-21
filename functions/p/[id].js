// A real page for every product (/p/<id>) so Google can find, read and rank each one.
// People who open it see the product and go straight to the shop's product view to order.
import { products, settings, esc, pname, img, CAT, PUBLIC } from '../_seo.js';

export async function onRequestGet({ request, env, params }) {
  const id = String(params.id || '').replace(/\.html$/, '');
  const all = await products(env, request), p = all.find(x => x.id === id);
  if (!p) { // gone or mistyped product: a real 404 (so Google drops it) that still helps the visitor shop
    let html = ''; try { html = await (await env.ASSETS.fetch(new URL('/404.html', request.url))).text(); } catch (e) {}
    return new Response(html || `<!DOCTYPE html><meta charset="utf-8"><meta name="robots" content="noindex"><title>Product not found | Smart Pet Shop BD</title><p>This product is no longer available. <a href="/">Shop all products</a></p>`, { status: 404, headers: { 'content-type': 'text/html; charset=utf-8', 'x-robots-tag': 'noindex' } });
  }
  const S = await settings(env, request);
  const name = pname(p), cat = CAT[p.cat] || ['Pet Supplies', 'পেট সাপ্লাই'], url = `${PUBLIC}/p/${encodeURIComponent(p.id)}`;
  const desc0 = String(p.desc_en || p.desc_bn || '').replace(/\s+/g, ' ').trim();
  const title = `${name}${p.size ? ' ' + p.size : ''} Price in Bangladesh | Smart Pet Shop BD`;
  const meta = `Buy original ${name}${p.size ? ' (' + p.size + ')' : ''}${p.brand ? ' by ' + p.brand : ''} at Smart Pet Shop BD, Mirpur, Dhaka. ৳${p.price}. Cash on delivery, home delivery all over Bangladesh. ${desc0}`.slice(0, 300);
  const stock = p.stock !== false;
  const ld = { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Product', name, image: [img(p)], description: desc0.slice(0, 1000) || meta, sku: p.id, brand: p.brand ? { '@type': 'Brand', name: p.brand } : undefined, category: cat[0],
      offers: { '@type': 'Offer', url, priceCurrency: 'BDT', price: String(p.price), availability: stock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock', itemCondition: 'https://schema.org/NewCondition',
        seller: { '@type': 'Organization', name: 'Smart Pet Shop BD' },
        shippingDetails: { '@type': 'OfferShippingDetails', shippingDestination: { '@type': 'DefinedRegion', addressCountry: 'BD' } } } },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Smart Pet Shop BD', item: PUBLIC + '/' },
      { '@type': 'ListItem', position: 2, name: cat[0], item: `${PUBLIC}/c/${p.cat}` },
      { '@type': 'ListItem', position: 3, name, item: url }] }] };
  const related = all.filter(x => x.id !== p.id && x.cat === p.cat && x.stock !== false).slice(0, 8);
  const shop = `${PUBLIC}/#p=${encodeURIComponent(p.id)}`;
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><meta name="description" content="${esc(meta)}"><link rel="canonical" href="${url}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta property="og:type" content="product"><meta property="og:site_name" content="Smart Pet Shop BD"><meta property="og:title" content="${esc(name)} | Smart Pet Shop BD">
<meta property="og:description" content="${esc(meta)}"><meta property="og:image" content="${esc(img(p))}"><meta property="og:url" content="${url}">
<link rel="icon" href="/favicon.ico" sizes="any"><link rel="icon" type="image/png" sizes="96x96" href="/assets/favicon-96.png"><link rel="apple-touch-icon" href="/assets/apple-touch-icon.png">
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>
<style>body{margin:0;font:16px/1.6 system-ui,'Hind Siliguri',sans-serif;background:#fdf7ee;color:#2a1a10}a{color:inherit}
header{background:#1a0e06;color:#fff;padding:12px 18px;display:flex;gap:10px;align-items:center}header img{width:38px;height:38px;border-radius:50%}header b{font-size:1.1rem}
main{max-width:980px;margin:22px auto;padding:0 16px}.g{display:grid;grid-template-columns:1fr 1fr;gap:26px;background:#fff;border-radius:20px;padding:22px}
.g>*{min-width:0}.g img{width:100%;height:auto;aspect-ratio:1;object-fit:contain}h1{overflow-wrap:anywhere}h1{font-size:1.5rem;margin:0 0 6px}.br{color:#c9952b;font-weight:700;text-transform:uppercase;font-size:.8rem;letter-spacing:.1em}
.pr{font-size:1.6rem;font-weight:800;color:#2b170a}.pr s{font-size:1rem;color:#b09a86;margin-left:8px}.btn{display:inline-block;margin:12px 8px 0 0;padding:13px 22px;border-radius:99px;background:#2b170a;color:#fff;text-decoration:none;font-weight:700}
.wa{background:#22c35e}.d{white-space:pre-line;color:#5a4030}.rel{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-top:22px}.rel a{background:#fff;border-radius:14px;padding:10px;text-decoration:none;font-size:.85rem}
.rel img{width:100%;aspect-ratio:1;object-fit:contain}@media(max-width:700px){.g{grid-template-columns:1fr}.rel{grid-template-columns:repeat(2,1fr)}}footer{text-align:center;color:#8a6f5a;padding:30px 10px;font-size:.9rem}</style></head>
<body><header><a href="/"><img src="/assets/logo-sm.webp" alt="Smart Pet Shop BD logo"></a><a href="/" style="text-decoration:none"><b>Smart Pet Shop BD</b></a></header>
<main><nav style="font-size:.85rem;margin-bottom:10px"><a href="/">Home</a> › <a href="/c/${esc(p.cat)}">${esc(cat[0])}</a> › ${esc(name)}</nav>
<div class="g"><img src="${esc(img(p).replace(PUBLIC, ''))}" alt="${esc(name)}${p.size ? ' ' + esc(p.size) : ''}" width="600" height="600">
<div>${p.brand ? `<div class="br">${esc(p.brand)}</div>` : ''}<h1>${esc(name)}${p.size ? ` <small style="font-weight:500">(${esc(p.size)})</small>` : ''}</h1>
${p.name_bn ? `<p lang="bn">${esc(p.name_bn)}</p>` : ''}<div class="pr">৳${esc(p.price)}${+p.old > +p.price ? `<s>৳${esc(p.old)}</s>` : ''}</div>
<p>${stock ? '✅ In stock · স্টকে আছে' : '⛔ Out of stock · স্টকে নেই'} · 100% original · Cash on delivery · Home delivery all over Bangladesh</p>
<a class="btn" href="${shop}">🛒 Order now / অর্ডার করুন</a><a class="btn wa" href="https://wa.me/${esc(S.whatsapp || '8801993494578')}?text=${encodeURIComponent('Hello Smart Pet Shop BD! I want: ' + name + (p.size ? ' (' + p.size + ')' : '') + '\n' + url)}">WhatsApp</a>
<h2 style="font-size:1.1rem;margin-top:22px">Details</h2><div class="d">${esc(String(p.desc_en || '').slice(0, 2500))}</div>${p.desc_bn ? `<div class="d" lang="bn">${esc(String(p.desc_bn).slice(0, 2500))}</div>` : ''}</div></div>
${related.length ? `<h2 style="font-size:1.2rem;margin-top:28px">More <a href="/c/${esc(p.cat)}">${esc(cat[0])}</a></h2><div class="rel">${related.map(r => `<a href="/p/${encodeURIComponent(r.id)}"><img loading="lazy" src="${esc(img(r).replace(PUBLIC, ''))}" alt="${esc(pname(r))}"><div>${esc(pname(r))}</div><b>৳${esc(r.price)}</b></a>`).join('')}</div>` : ''}
<p style="margin-top:26px">Smart Pet Shop BD (স্মার্ট পেট শপ বিডি) is a trusted online pet shop in Dhaka, with home delivery all over Bangladesh, for original cat food, cat litter, treats, toys and pet supplies. Call / WhatsApp 01993-494578.</p></main>
<footer>© Smart Pet Shop BD · <a href="/">smartpetshopbd.pages.dev</a> · <a href="https://www.facebook.com/smartpetshopbd">Facebook</a></footer></body></html>`;
  return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
}
