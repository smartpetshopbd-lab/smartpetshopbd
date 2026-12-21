/* Smart Pet Shop BD — premium poster engine v5 (v3 styles + the AI designer).
   One renderer shared by the admin AI studio (in the browser) and the daily robot (headless Chrome in GitHub Actions).
   PosterEngine.render(canvas, job) where job = {
     p: { id, name, brand, size, cat, sub, image, cut }, style, size: 'post'|'portrait'|'story',
     head ("plain part|coloured part"), title (short English product line), features: [3-4 short points],
     tag (button text), badge (optional ribbon), bg (optional AI background URL), shop: { phone, site } }
   Posters never show a price (shop rule): customers are asked to message or call instead.
   Product photos are cut out with an AI model (ISNet, runs in the browser) and cached on the server as a PNG (p.cut). */
(function () {
  'use strict';
  const SIZES = { post: [1080, 1080, 'পোস্ট ১:১'], portrait: [1080, 1350, 'পোর্ট্রেট ৪:৫'], story: [1080, 1920, 'স্টোরি ৯:১৬'] };
  const STYLES = {
    clean: { name: 'ক্লিন প্রিমিয়াম', desc: 'সাদা-ক্রিম ব্যাকগ্রাউন্ড, দুই রঙের বড় হেডলাইন, পাশে ফিচার লিস্ট' },
    blush: { name: 'সফট পিংক', desc: 'নরম গোলাপি আর পায়ের ছাপ, কিউট প্রিমিয়াম লুক' },
    fresh: { name: 'ফ্রেশ গ্রিন', desc: 'সবুজ-টিল রং আর পাতার ছোঁয়া, হেলদি লুক' },
    luxe: { name: 'লাক্সারি গোল্ড', desc: 'কালো আর সোনালি, দামি ব্র্যান্ডের লুক' },
    bold: { name: 'বোল্ড ক্যাম্পেইন', desc: 'উজ্জ্বল রং আর বড় লেখা, অফার ও নতুন প্রোডাক্টের জন্য' },
    magazine: { name: 'ম্যাগাজিন', desc: 'রঙিন প্যানেলে লেখা, পাশে বড় প্রোডাক্ট' },
    neon: { name: 'নিয়ন গ্লাস', desc: 'রঙিন আলো আর কাঁচের কার্ড, আধুনিক লুক' },
    pro: { name: 'ই-কমার্স প্রো', desc: 'বড় অনলাইন শপের মতো: সাদা ব্যাকগ্রাউন্ড, রঙিন বৃত্তে বড় প্রোডাক্ট, ফিচার কার্ড' },
    promo: { name: 'অফার ব্যানার', desc: 'উপরে রঙিন ব্যানার, মাঝে প্রোডাক্ট, নিচে সুবিধা আর অর্ডার বাটন' },
    designer: { name: '✨ AI ডিজাইনার', desc: 'অভিজ্ঞ ডিজাইনারের মতো: প্রোডাক্টের রঙে মিলিয়ে প্রিমিয়াম দৃশ্য, আলো-ছায়া, কাঁচের লেবেল' },
    scene: { name: 'AI দৃশ্য', desc: 'AI-এর আঁকা সুন্দর দৃশ্যে আসল প্রোডাক্ট' },
  };
  const ALIAS = { studio: 'clean', noir: 'luxe', burst: 'bold', pastel: 'blush', split: 'magazine', aurora: 'neon' };
  const HEAD = '"Baloo Da 2","Hind Siliguri","Sora",sans-serif', BN = '"Hind Siliguri","Sora",sans-serif', EN = '"Sora","Hind Siliguri",sans-serif';
  const LOGO = '/assets/logo-sm.webp';
  const CAT_EN = { food: 'CAT FOOD', treats: 'CAT TREATS', litter: 'CAT LITTER', toys: 'CAT TOYS', health: 'HEALTH CARE', groom: 'GROOMING', bath: 'BATH & CARE', bowls: 'BOWLS & FEEDERS', beds: 'BEDS & HOUSES', collar: 'COLLARS', travel: 'TRAVEL', scratch: 'SCRATCHERS' };
  const SUB_EN = { dry: 'DRY FOOD', wet: 'WET FOOD', kitten: 'KITTEN FOOD', creamy: 'CREAMY TREATS', crunchy: 'CRUNCHY TREATS', catnip: 'CATNIP', clean: 'CLUMPING LITTER', sand: 'CAT LITTER', shampoo: 'SHAMPOO', flea: 'FLEA & TICK CARE', vit: 'VITAMINS', digest: 'DIGESTIVE CARE' };
  const FEATS = {
    food: ['উচ্চ প্রোটিন, সুষম পুষ্টি', 'হজমে সহজ, সুস্বাদু', 'সুন্দর লোম ও সুস্থ ত্বক'], treats: ['ভালোবাসার মজাদার ট্রিট', 'ট্রেনিং ও আদরের জন্য সেরা', 'বিড়ালের প্রিয় স্বাদ'],
    litter: ['দ্রুত জমাট বাঁধে', 'গন্ধ আটকায়, ঘর থাকে ফ্রেশ', 'সহজে পরিষ্কার'], toys: ['খেলায় খেলায় ব্যায়াম', 'নিরাপদ ও টেকসই', 'একঘেয়েমি দূর করে'],
    health: ['বিড়ালের সুস্থতার যত্ন', 'সহজে খাওয়ানো যায়', 'নিয়মিত ব্যবহারে উপকার'], groom: ['ঝকঝকে নরম লোম', 'আরামদায়ক ও নিরাপদ', 'বাসাতেই গ্রুমিং'],
    bath: ['মৃদু ও নিরাপদ', 'সুন্দর ঘ্রাণ', 'নরম ঝলমলে লোম'], _: ['১০০% অরিজিনাল প্রোডাক্ট', 'প্রিমিয়াম কোয়ালিটি', 'সারা দেশে হোম ডেলিভারি'],
  };

  /* ---------- loading ---------- */
  const cache = {};
  const loadImg = src => !src ? Promise.resolve(null) : (cache[src] = cache[src] || new Promise(res => {
    const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async';
    i.onload = () => res(i); i.onerror = () => res(null); i.src = src;
  }));
  let fontsP;
  function fonts() {
    if (fontsP) return fontsP;
    if (!document.querySelector('link[data-pe-fonts3]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.peFonts3 = '1';
      l.href = 'https://fonts.googleapis.com/css2?family=Baloo+Da+2:wght@600;700;800&family=Hind+Siliguri:wght@500;600;700&family=Sora:wght@400;600;700;800&display=swap';
      document.head.appendChild(l);
    }
    const want = ['800 40px "Baloo Da 2"', '700 40px "Baloo Da 2"', '800 40px Sora', '700 40px Sora', '600 40px Sora', '400 40px Sora', '700 40px "Hind Siliguri"', '600 40px "Hind Siliguri"', '500 40px "Hind Siliguri"'];
    fontsP = new Promise(res => {
      const t = setTimeout(res, 6000);
      const go = () => Promise.all(want.map(f => document.fonts.load(f, 'Aঅ৳').catch(() => {}))).then(() => document.fonts.ready).then(() => { clearTimeout(t); res(); }).catch(() => res());
      setTimeout(go, 50);
    });
    return fontsP;
  }

  /* ---------- product cut-out ---------- */
  // 1) AI model (ISNet via @imgly/background-removal, runs on the device, free). 2) fallback: flood fill of a plain light background.
  const BGR_VER = '1.7.0';
  let libP = null;
  const aiLib = () => libP = libP || import(`https://cdn.jsdelivr.net/npm/@imgly/background-removal@${BGR_VER}/+esm`);
  function toCanvas(img, max) {
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); return c;
  }
  // trims transparent margins; returns null when (almost) nothing is left
  function trim(c, minA = 24) {
    const x = c.getContext('2d'), w = c.width, h = c.height; let d;
    try { d = x.getImageData(0, 0, w, h).data; } catch (e) { return c; }
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) if (d[(yy * w + xx) * 4 + 3] > minA) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
    if (x1 < 0 || (x1 - x0) * (y1 - y0) < w * h * 0.02) return null;
    const o = document.createElement('canvas'); o.width = x1 - x0 + 1; o.height = y1 - y0 + 1; o.getContext('2d').drawImage(c, -x0, -y0); return o;
  }
  // clean the AI mask: drop faint haze, keep a crisp but smooth edge
  function cleanAlpha(c) {
    const x = c.getContext('2d'); let id; try { id = x.getImageData(0, 0, c.width, c.height); } catch (e) { return c; }
    const p = id.data;
    for (let i = 3; i < p.length; i += 4) { const a = p[i]; p[i] = a < 28 ? 0 : a > 228 ? 255 : Math.round((a - 28) / 200 * 255); }
    x.putImageData(id, 0, 0); return c;
  }
  // gentle unsharp mask so small shop photos look crisp when they are enlarged on the poster
  function sharpen(c, amt = 0.32) {
    const w = c.width, h = c.height; if (w * h > 1.6e6) return c;
    const x = c.getContext('2d'); let id; try { id = x.getImageData(0, 0, w, h); } catch (e) { return c; }
    const s = new Uint8ClampedArray(id.data), d = id.data;
    for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
      const i = (yy * w + xx) * 4; if (s[i + 3] < 200) continue;
      for (let k = 0; k < 3; k++) {
        const v = s[i + k] * 5 - s[i + k - 4] - s[i + k + 4] - s[i + k - w * 4] - s[i + k + w * 4];
        d[i + k] = s[i + k] + (v - s[i + k]) * amt;
      }
    }
    x.putImageData(id, 0, 0); return c;
  }
  // Smooth, clean edge: the AI mask (made at model size) is scaled up to the full photo with high-quality
  // interpolation, softened by a sub-pixel blur and pushed through a smoothstep curve. That removes the
  // stair-steps and wobble that showed when the cut-out was enlarged on a poster.
  function applyMask(photo, mask, maxSide = 2000) {
    const k = Math.min(1, maxSide / Math.max(photo.width, photo.height)), W = Math.round(photo.width * k), H = Math.round(photo.height * k);
    const m = document.createElement('canvas'); m.width = W; m.height = H; const mx = m.getContext('2d');
    mx.imageSmoothingEnabled = true; mx.imageSmoothingQuality = 'high';
    mx.filter = `blur(${Math.max(0.6, W / mask.width * 0.55).toFixed(2)}px)`; mx.drawImage(mask, 0, 0, W, H); mx.filter = 'none';
    const out = document.createElement('canvas'); out.width = W; out.height = H; const ox = out.getContext('2d');
    ox.imageSmoothingEnabled = true; ox.imageSmoothingQuality = 'high'; ox.drawImage(photo, 0, 0, W, H);
    let md, od; try { md = mx.getImageData(0, 0, W, H); od = ox.getImageData(0, 0, W, H); } catch (e) { return null; }
    const a = md.data, o = od.data;
    for (let i = 3; i < o.length; i += 4) {
      let t = (a[i] / 255 - 0.3) / 0.4; t = t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t); // smoothstep 0.3..0.7
      o[i] = Math.round(t * 255);
    }
    ox.putImageData(od, 0, 0); return out;
  }
  async function aiCut(img) {
    const lib = await aiLib();
    const src = toCanvas(img, 1024);
    const blob = await new Promise(r => src.toBlob(r, 'image/png'));
    const out = await lib.removeBackground(blob, {
      model: 'isnet_fp16', output: { format: 'image/png', quality: 1 }, proxyToWorker: true, // runs in a worker so the page does not freeze
      publicPath: `https://staticimgly.com/@imgly/background-removal-data/${BGR_VER}/dist/`,
    });
    const bmp = await createImageBitmap(out);
    const c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; c.getContext('2d').drawImage(bmp, 0, 0);
    const full = applyMask(img, c);
    const t = trim(full || cleanAlpha(c));
    if (!t) throw new Error('empty cut');
    return t;
  }
  // fallback: removes a plain light background that touches the border (colour distance from the border colour)
  function floodCut(img) {
    const c = toCanvas(img, 1000), w = c.width, h = c.height, x = c.getContext('2d');
    let d; try { d = x.getImageData(0, 0, w, h); } catch (e) { return null; }
    const px = d.data, border = [];
    for (let i = 0; i < w; i += 2) border.push(i, (h - 1) * w + i);
    for (let j = 0; j < h; j += 2) border.push(j * w, j * w + w - 1);
    const med = k => { const a = border.map(p => px[p * 4 + k]).sort((m, n) => m - n); return a[a.length >> 1]; };
    const bg = [med(0), med(1), med(2)];
    if (Math.min(...bg) < 200) return null; // only light, plain backgrounds
    const dist = p => Math.abs(px[p * 4] - bg[0]) + Math.abs(px[p * 4 + 1] - bg[1]) + Math.abs(px[p * 4 + 2] - bg[2]);
    const isBg = p => px[p * 4 + 3] < 20 || dist(p) < 54;
    const lightEdge = border.filter(isBg).length / border.length;
    if (lightEdge < 0.75) return null;
    const seen = new Uint8Array(w * h), st = [];
    const push = p => { if (!seen[p] && isBg(p)) { seen[p] = 1; st.push(p); } };
    border.forEach(push);
    while (st.length) { const p = st.pop(), xx = p % w, yy = (p / w) | 0; if (xx > 0) push(p - 1); if (xx < w - 1) push(p + 1); if (yy > 0) push(p - w); if (yy < h - 1) push(p + w); }
    // grow the removed area by 2px (eats the light halo), then feather the edge
    let mask = seen;
    for (let r = 0; r < 2; r++) {
      const m2 = new Uint8Array(mask);
      for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) { const p = yy * w + xx; if (!mask[p] && (mask[p - 1] || mask[p + 1] || mask[p - w] || mask[p + w]) && dist(p) < 120) m2[p] = 1; }
      mask = m2;
    }
    for (let p = 0; p < w * h; p++) if (mask[p]) px[p * 4 + 3] = 0;
    for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
      const p = yy * w + xx; if (mask[p]) continue;
      const n = mask[p - 1] + mask[p + 1] + mask[p - w] + mask[p + w] + mask[p - w - 1] + mask[p - w + 1] + mask[p + w - 1] + mask[p + w + 1];
      if (n) px[p * 4 + 3] = Math.min(px[p * 4 + 3], 255 - n * 26);
    }
    x.putImageData(d, 0, 0);
    return trim(applyMask(img, c) || c);
  }
  const cutCache = new Map();
  // bigger original for shop photos stored as outside links (they were saved at 500px): ask our image copy for the HD version
  const hd = src => !src || src.startsWith('data:') || !src.includes('/api/img?u=') || src.includes('&hd=1') ? src : src + '&hd=1';
  // returns { c: canvas, cut: true|false, fresh: dataURL of a new AI cut (to be saved on the server) }
  async function productArt(p, opt = {}) {
    const key = (p.cut || '') + '|' + (p.image || '');
    if (cutCache.has(key)) return cutCache.get(key);
    const job = (async () => {
      if (p.cut) { const ci = await loadImg(p.cut); if (ci) { const t = trim(toCanvas(ci, 2000)); if (t) return { c: t.width < 900 ? sharpen(t, 0.18) : t, cut: true }; } }
      const img = (await loadImg(hd(p.image))) || (await loadImg(p.image)); if (!img) return null;
      if (opt.ai !== false && PE.aiCut !== false) {
        try { const t = await aiCut(img); return { c: t.width < 900 ? sharpen(t, 0.22) : t, cut: true, fresh: t.toDataURL('image/png') }; } catch (e) { console.warn('AI cut-out failed, using fallback', e); }
      }
      const f = floodCut(img); if (f) return { c: f.width < 900 ? sharpen(f, 0.22) : f, cut: true };
      return { c: sharpen(toCanvas(img, 1100), 0.25), cut: false };
    })();
    cutCache.set(key, job);
    const r = await job; if (!r) cutCache.delete(key); return r;
  }

  /* ---------- drawing helpers ---------- */
  function rr(x, X, Y, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h); }
  function rgb(c) {
    if (c[0] === '#') { const n = parseInt(c.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255, 1]; }
    const m = c.match(/[\d.]+/g) || [0, 0, 0, 1]; return [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]];
  }
  function glow(x, cx, cy, r, c, a = 1) { const [R, G, B, A] = rgb(c), g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${R},${G},${B},${A})`); g.addColorStop(1, `rgba(${R},${G},${B},0)`); x.save(); x.globalAlpha = a; x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); x.restore(); }
  function paws(x, W, H, c, n = 14, s0 = 1, seed = 1) {
    x.save(); x.fillStyle = c;
    for (let i = 0; i < n; i++) {
      const px = ((i + seed) * 397 + 120) % W, py = ((i + seed) * 613 + 80) % H, s = (12 + (i % 4) * 6) * s0, rot = (i * 0.7) % 6.28;
      x.save(); x.translate(px, py); x.rotate(rot);
      x.beginPath(); x.ellipse(0, 0, s, s * 0.82, 0, 0, 7); x.fill();
      for (const [dx, dy] of [[-1, -1.35], [-0.38, -1.85], [0.38, -1.85], [1, -1.35]]) { x.beginPath(); x.ellipse(dx * s, dy * s, s * 0.32, s * 0.4, 0, 0, 7); x.fill(); }
      x.restore();
    }
    x.restore();
  }
  function leaf(x, cx, cy, len, rot, c) {
    x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = c;
    x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(len * 0.3, -len * 0.32, len * 0.75, -len * 0.3, len, 0); x.bezierCurveTo(len * 0.75, len * 0.3, len * 0.3, len * 0.32, 0, 0); x.fill();
    x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = Math.max(1, len * 0.02); x.beginPath(); x.moveTo(len * 0.05, 0); x.lineTo(len * 0.92, 0); x.stroke(); x.restore();
  }
  function sparkle(x, cx, cy, r, c) { x.save(); x.fillStyle = c; x.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr2 = i % 2 ? r * 0.28 : r; x.lineTo(cx + Math.cos(a) * rr2, cy + Math.sin(a) * rr2); } x.fill(); x.restore(); }
  const isBn = s => /[\u0980-\u09FF]/.test(s || '');
  const fnt = s => isBn(s) ? BN : EN;
  function wrap(x, text, max) {
    const out = [];
    String(text || '').split('\n').forEach(par => {
      let line = '';
      par.split(/\s+/).filter(Boolean).forEach(word => { const t = line ? line + ' ' + word : word; if (x.measureText(t).width > max && line) { out.push(line); line = word; } else line = t; });
      if (line) out.push(line);
    });
    return out;
  }
  function fit(x, str, { size, weight = 700, font = BN, maxW, maxLines = 2, min = 20 }) {
    let s = size, lines;
    for (;;) { x.font = `${weight} ${s}px ${font}`; lines = wrap(x, str, maxW); if ((lines.length <= maxLines && lines.every(l => x.measureText(l).width <= maxW)) || s <= min) break; s = Math.max(min, Math.round(s * 0.93)); }
    if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'; }
    return { lines, size: s };
  }
  function text(x, str, X, Y, o) {
    if (!str) return { h: 0, w: 0, size: o.size };
    const font = o.font || fnt(str), r = fit(x, str, { ...o, font }), lh = r.size * (o.lh || 1.22);
    x.save(); x.font = `${o.weight || 700} ${r.size}px ${font}`; x.textAlign = o.align || 'left'; x.textBaseline = 'top'; x.fillStyle = o.color || '#fff';
    if (o.ls) x.letterSpacing = o.ls;
    if (o.shadow) { x.shadowColor = o.shadow; x.shadowBlur = r.size * 0.35; x.shadowOffsetY = r.size * 0.06; }
    r.lines.forEach((l, i) => x.fillText(l, X, Y + i * lh));
    const w = Math.max(0, ...r.lines.map(l => x.measureText(l).width));
    x.restore();
    return { h: r.lines.length * lh, size: r.size, w };
  }
  // two-tone headline: "plain part|coloured part" (without "|", the part after a comma or the last words get the accent)
  function headSegs(head) {
    const h = String(head || '').trim();
    if (h.includes('|')) { const [a, b] = h.split('|'); return [[a.trim(), 0], [b.trim(), 1]].filter(s => s[0]); }
    const m = h.match(/^(.+?[,،!])\s+(.+)$/); if (m) return [[m[1], 0], [m[2], 1]];
    const w = h.split(/\s+/); if (w.length < 2) return [[h, 1]];
    const k = Math.max(1, Math.floor(w.length / 2)); return [[w.slice(0, k).join(' '), 0], [w.slice(k).join(' '), 1]];
  }
  function headline(x, head, X, Y, o) {
    const segs = headSegs(head), words = [];
    segs.forEach(([t, c]) => t.split(/\s+/).filter(Boolean).forEach(w => words.push({ w, c })));
    if (!words.length) return { h: 0 };
    const font = isBn(head) ? HEAD : EN, weight = o.weight || 800;
    let s = o.size, lines;
    const lay = () => {
      x.font = `${weight} ${s}px ${font}`; const sp = x.measureText(' ').width; lines = []; let cur = [], cw = 0;
      words.forEach(wd => { const ww = x.measureText(wd.w).width; if (cur.length && cw + sp + ww > o.maxW) { lines.push({ cur, cw }); cur = []; cw = 0; } cw += (cur.length ? sp : 0) + ww; cur.push({ ...wd, ww }); });
      if (cur.length) lines.push({ cur, cw }); return sp;
    };
    let sp = lay();
    while ((lines.length > o.maxLines || lines.some(l => l.cw > o.maxW)) && s > (o.min || 30)) { s = Math.round(s * 0.93); sp = lay(); }
    const lh = s * (o.lh || (font === HEAD ? 1.12 : 1.08));
    x.save(); x.font = `${weight} ${s}px ${font}`; x.textBaseline = 'top';
    if (o.shadow) { x.shadowColor = o.shadow; x.shadowBlur = s * 0.3; x.shadowOffsetY = s * 0.05; }
    lines.slice(0, o.maxLines + 1).forEach((l, i) => {
      let cx = o.align === 'center' ? X - l.cw / 2 : o.align === 'right' ? X - l.cw : X;
      l.cur.forEach(wd => { x.fillStyle = wd.c ? o.accent : o.ink; x.fillText(wd.w, cx, Y + i * lh + (font === HEAD ? s * 0.08 : 0)); cx += wd.ww + sp; });
    });
    x.restore();
    return { h: lines.length * lh, size: s };
  }
  function pill(x, str, X, Y, o) {
    x.save(); const font = o.font || fnt(str); x.font = `${o.weight || 700} ${o.size}px ${font}`;
    if (o.ls) x.letterSpacing = o.ls;
    let tw = x.measureText(str).width; const padX = o.size * (o.pad || 0.85);
    if (o.maxW && tw + padX * 2 > o.maxW) { const k = (o.maxW - padX * 2) / tw; x.font = `${o.weight || 700} ${o.size * k}px ${font}`; tw = x.measureText(str).width; }
    const w = tw + padX * 2, h = o.size * (o.hk || 1.95);
    const bx = o.align === 'center' ? X - w / 2 : o.align === 'right' ? X - w : X;
    if (o.shadow) { x.shadowColor = o.shadow; x.shadowBlur = o.size * 0.9; x.shadowOffsetY = o.size * 0.3; }
    x.fillStyle = o.bg; rr(x, bx, Y, w, h, o.radius != null ? o.radius : h / 2); x.fill(); x.shadowColor = 'transparent';
    if (o.stroke) { x.strokeStyle = o.stroke; x.lineWidth = 2; x.stroke(); }
    x.fillStyle = o.color; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(str, bx + w / 2, Y + h / 2 + o.size * (isBn(str) ? 0.08 : 0.04));
    x.restore(); return { w, h, X: bx };
  }
  // feature points with check dots
  function bullets(x, list, X, Y, o) {
    let y = Y; const s0 = o.size;
    list.slice(0, o.max || 4).forEach(t => {
      const r = fit(x, t, { size: s0, weight: o.weight || 600, font: fnt(t), maxW: o.maxW - s0 * 1.3, maxLines: 1, min: s0 * 0.7 });
      x.save();
      x.fillStyle = o.dot; x.beginPath(); x.arc(X + s0 * 0.42, y + r.size * 0.62, s0 * 0.36, 0, 7); x.fill();
      x.strokeStyle = o.tick || '#fff'; x.lineWidth = Math.max(2, s0 * 0.09); x.lineCap = 'round'; x.lineJoin = 'round';
      x.beginPath(); x.moveTo(X + s0 * 0.25, y + r.size * 0.62); x.lineTo(X + s0 * 0.38, y + r.size * 0.76); x.lineTo(X + s0 * 0.6, y + r.size * 0.48); x.stroke();
      x.font = `${o.weight || 600} ${r.size}px ${fnt(t)}`; x.fillStyle = o.color; x.textBaseline = 'top'; x.fillText(r.lines[0], X + s0 * 1.15, y + (isBn(t) ? r.size * 0.05 : r.size * 0.12));
      x.restore(); y += r.size * (o.gap || 1.62);
    });
    return y - Y;
  }
  function seal(x, cx, cy, r, bg, ink, l1, l2) {
    x.save(); x.translate(cx, cy); x.rotate(-0.16);
    x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowBlur = r * 0.4; x.shadowOffsetY = r * 0.12; x.fillStyle = bg;
    x.beginPath(); const n = 16; for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, rr2 = i % 2 ? r * 0.9 : r; x.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } x.fill();
    x.shadowColor = 'transparent'; x.strokeStyle = ink; x.globalAlpha = 0.5; x.lineWidth = Math.max(1.5, r * 0.03); x.beginPath(); x.arc(0, 0, r * 0.74, 0, 7); x.stroke(); x.globalAlpha = 1;
    x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `800 ${r * 0.42}px ${EN}`; x.fillText(l1, 0, -r * 0.13);
    x.font = `700 ${r * 0.22}px ${fnt(l2)}`; x.fillText(l2, 0, r * 0.3);
    x.restore();
  }
  async function logo(x, X, Y, s, o = {}) {
    const l = await loadImg(LOGO); if (!l) return 0; const h = s * l.height / l.width;
    if (o.plate) { x.save(); x.shadowColor = 'rgba(0,0,0,.18)'; x.shadowBlur = s * 0.2; x.fillStyle = o.plate; x.beginPath(); x.arc(X + s / 2, Y + h / 2, Math.max(s, h) * 0.56, 0, 7); x.fill(); x.restore(); }
    x.drawImage(l, X, Y, s, h); return h;
  }
  // draws the product standing on (cx, bottom), fitted in maxW x maxH
  function drawProduct(x, art, cx, bottom, maxW, maxH, o = {}) {
    if (!art) return null;
    const src = art.c, k = Math.min(maxW / src.width, Math.max(10, maxH) / src.height), w = src.width * k, h = src.height * k, X = cx - w / 2, Y = bottom - h;
    if (!art.cut) { // a photo that keeps its own background: a framed white card
      const pad = Math.min(w, h) * 0.05;
      x.save(); x.shadowColor = 'rgba(0,0,0,.3)'; x.shadowBlur = 50; x.shadowOffsetY = 20; x.fillStyle = '#fff'; rr(x, X - pad, Y - pad, w + pad * 2, h + pad * 2, pad * 1.4); x.fill(); x.restore();
      x.save(); rr(x, X, Y, w, h, pad * 0.8); x.clip(); x.drawImage(src, X, Y, w, h); x.restore();
      return { X, Y, w, h };
    }
    if (o.halo) glow(x, cx, Y + h * 0.5, Math.max(w, h) * 0.72, o.halo, 1);
    // soft contact shadow
    x.save(); x.translate(cx, bottom - h * 0.01); x.scale(1, 0.13);
    const g = x.createRadialGradient(0, 0, 0, 0, 0, w * 0.6); g.addColorStop(0, o.shadow || 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.beginPath(); x.arc(0, 0, w * 0.6, 0, 7); x.fill(); x.restore();
    if (o.reflect && false) { x.save(); x.globalAlpha = 0.14; x.translate(0, bottom * 2); x.scale(1, -1); x.drawImage(src, X, Y, w, h); x.restore();
      x.save(); const rg = x.createLinearGradient(0, bottom, 0, bottom + h * 0.4); rg.addColorStop(0, 'rgba(0,0,0,0)'); rg.addColorStop(1, o.reflect); x.fillStyle = rg; x.fillRect(X - 4, bottom, w + 8, h * 0.42); x.restore(); }
    x.save(); x.shadowColor = o.drop || 'rgba(0,0,0,.26)'; x.shadowBlur = Math.max(20, w * 0.08); x.shadowOffsetY = w * 0.03; x.drawImage(src, X, Y, w, h); x.restore();
    return { X, Y, w, h };
  }
  function tagLine(j) {
    const p = j.p, cat = SUB_EN[p.sub] || CAT_EN[p.cat] || 'PET CARE';
    return ((p.brand ? p.brand + '  •  ' : '') + cat).toUpperCase();
  }
  // product details instead of a price: AI/robot benefits (features or the shorter feats), topped up with category defaults
  function featuresOf(j) {
    const f = [], add = t => { t = String(t || '').trim(); if (t && !/৳|টাকা|\btk\b/i.test(t) && !f.includes(t)) f.push(t); };
    (j.features || []).forEach(add); (j.feats || []).forEach(add);
    if (f.length < 3) (FEATS[j.p.cat] || FEATS._).forEach(add);
    return f.slice(0, 4);
  }
  function footer(x, W, H, j, o) {
    const fh = Math.round(W * 0.085), y = H - fh;
    x.save();
    if (o.bg) { x.fillStyle = o.bg; x.fillRect(0, y, W, fh); }
    if (o.line) { x.fillStyle = o.line; x.fillRect(W * 0.06, y, W * 0.88, 2); }
    const s = W * 0.026, cy = y + fh / 2; x.textBaseline = 'middle';
    const ph = '📞 ' + (j.shop.phone || ''), site = j.shop.site || 'smartpetshopbd.pages.dev', cta = j.cta || 'অর্ডার করতে ইনবক্স করুন';
    x.font = `700 ${s}px ${BN}`; const pw = x.measureText(ph).width;
    x.font = `700 ${s * 0.92}px ${EN}`; const sw = x.measureText(site).width;
    x.fillStyle = o.color; x.textAlign = 'left'; x.font = `700 ${s}px ${BN}`; x.fillText(ph, W * 0.06, cy + s * 0.08);
    x.textAlign = 'right'; x.font = `700 ${s * 0.92}px ${EN}`; x.fillText(site, W * 0.94, cy);
    const free = W * 0.88 - pw - sw - W * 0.06;
    if (free > W * 0.12) {
      let cs = s * 0.95; x.font = `600 ${cs}px ${BN}`; const cw = x.measureText(cta).width; if (cw > free) cs *= free / cw;
      x.font = `600 ${cs}px ${BN}`; x.textAlign = 'center'; x.fillStyle = o.mid || o.color;
      x.fillText(cta, W * 0.06 + pw + W * 0.03 + free / 2, cy + cs * 0.1);
    }
    x.restore(); return fh;
  }

  /* ---------- layouts ---------- */
  // "Side" layout (clean / blush / fresh / neon): logo + tag, two-tone headline, then text column + big product.
  async function sideLayout(x, W, H, j, art, T) {
    T.bg(x, W, H);
    const M = W * 0.065, tall = H / W > 1.5, top = M * 0.8;
    const lh = await logo(x, M, top, W * 0.12, { plate: T.logoPlate });
    pill(x, tagLine(j), W - M, top + lh * 0.22, { size: W * 0.021, bg: T.tagBg, color: T.tagInk, align: 'right', font: EN, weight: 700, ls: '1px', maxW: W * 0.6 });
    const fh = footer(x, W, H, j, T.foot);
    let y = top + Math.max(lh, W * 0.1) + W * 0.035;
    y += headline(x, j.head, M, y, { size: W * (tall ? 0.09 : 0.078), maxW: W - M * 2, maxLines: tall ? 3 : 2, ink: T.ink, accent: T.accent, shadow: T.headShadow }).h + W * 0.02;
    const feats = featuresOf(j);
    if (!tall) {
      const colW = W * 0.43, pTop = y, pBottom = H - fh - W * 0.05, pt = H / W > 1.15;
      let ty = y + W * (pt ? 0.04 : 0.01);
      ty += text(x, j.title || j.p.name, M, ty, { size: W * (pt ? 0.05 : 0.046), weight: 800, font: EN, color: T.title, maxW: colW, maxLines: 3, lh: 1.12 }).h + W * 0.025;
      if (pt) ty += W * 0.03;
      ty += bullets(x, feats, M, ty, { size: W * (pt ? 0.034 : 0.03), color: T.body, dot: T.dot, tick: T.tick, maxW: colW, max: pt ? 4 : 3, gap: pt ? 1.9 : 1.62 }) + W * (pt ? 0.04 : 0.01);
      if (j.p.size) { pill(x, (SUB_EN[j.p.sub] || CAT_EN[j.p.cat] || 'Pet care').replace(/\b\w+/g, w => w[0] + w.slice(1).toLowerCase()) + ' · ' + j.p.size, M, ty, { size: W * 0.024, bg: T.chipBg, color: T.chipInk, font: EN, radius: W * 0.012, hk: 1.9 }); ty += W * 0.075; }
      const ctaY = Math.max(ty + W * 0.01, pBottom - W * 0.07);
      pill(x, j.tag || 'এখনই অর্ডার করুন', M, Math.min(ctaY, pBottom - W * 0.05), { size: W * 0.03, bg: T.ctaBg, color: T.ctaInk, shadow: T.ctaShadow });
      const pcx = W * 0.73, pw = W * 0.5;
      T.stage && T.stage(x, pcx, pBottom, pw, W, pTop);
      const r = drawProduct(x, art, pcx, pBottom, pw, pBottom - pTop, { halo: T.halo, shadow: T.contact, drop: T.drop });
      if (r && j.badge) seal(x, Math.min(W - M - W * 0.06, r.X + r.w + W * 0.01), Math.max(pTop + W * 0.07, r.Y + W * 0.04), W * 0.075, T.sealBg, T.sealInk, j.badge.split(' ')[0], j.badge.split(' ').slice(1).join(' ') || '');
      else if (r) seal(x, Math.min(W - M - W * 0.06, r.X + r.w), Math.max(pTop + W * 0.07, r.Y + W * 0.03), W * 0.068, T.sealBg, T.sealInk, '100%', 'অরিজিনাল');
    } else { // story: stacked
      y += text(x, j.title || j.p.name, M, y, { size: W * 0.05, weight: 800, font: EN, color: T.title, maxW: W - M * 2, maxLines: 2, lh: 1.12 }).h + W * 0.03;
      const nb = Math.min(4, feats.length), ctaY = H - fh - W * 0.13, by0 = ctaY - W * 0.05 - nb * W * 0.043 * 1.75, pBottom = by0 - W * 0.04;
      T.stage && T.stage(x, W / 2, pBottom, W * 0.74, W, y);
      const r = drawProduct(x, art, W / 2, pBottom, W * 0.72, pBottom - y - W * 0.02, { halo: T.halo, shadow: T.contact, drop: T.drop });
      if (r) seal(x, Math.min(W - M - W * 0.07, r.X + r.w), r.Y + W * 0.06, W * 0.08, T.sealBg, T.sealInk, '100%', 'অরিজিনাল');
      let by = by0;
      by += bullets(x, feats, M + W * 0.04, by, { size: W * 0.043, color: T.body, dot: T.dot, tick: T.tick, maxW: W - M * 2 - W * 0.04, max: 4, gap: 1.75 }) + W * 0.05;
      void by; pill(x, j.tag || 'এখনই অর্ডার করুন', W / 2, ctaY, { size: W * 0.042, bg: T.ctaBg, color: T.ctaInk, align: 'center', shadow: T.ctaShadow });
    }
  }
  // "Center" layout (luxe / bold / scene): centred headline, big product, feature chips, button.
  async function centerLayout(x, W, H, j, art, T) {
    T.bg(x, W, H);
    const M = W * 0.065, ratio = H / W, top = M * 0.7, sq = ratio < 1.1;
    const ls = W * (sq ? 0.095 : 0.12), lh = await logo(x, W / 2 - ls / 2, top, ls, { plate: T.logoPlate });
    x.save(); x.fillStyle = T.tagInk2 || T.title; x.font = `700 ${W * 0.019}px ${EN}`; x.textAlign = 'center'; x.letterSpacing = '4px'; x.fillText(tagLine(j), W / 2, top + lh + W * 0.032); x.restore();
    const fh = footer(x, W, H, j, T.foot);
    let y = top + lh + W * 0.052;
    y += headline(x, j.head, W / 2, y, { size: W * (ratio > 1.5 ? 0.092 : sq ? 0.07 : 0.078), maxW: W - M * 2, maxLines: 2, ink: T.ink, accent: T.accent, align: 'center', shadow: T.headShadow }).h + W * 0.004;
    y += text(x, j.title || j.p.name, W / 2, y, { size: W * 0.03, weight: 700, font: EN, color: T.title, maxW: W * 0.82, maxLines: 1, align: 'center' }).h + W * 0.02;
    // bottom-up: footer, button, chips, product
    const feats = featuresOf(j).slice(0, 3), cs = W * (sq ? 0.022 : 0.025), gap = W * 0.014, chipH = cs * 2.2;
    x.save(); x.font = `600 ${cs}px ${BN}`;
    const ws = feats.map(f => Math.min(W * 0.44, x.measureText('✓ ' + f).width + cs * 1.8)); x.restore();
    const one = ws.reduce((a, w) => a + w, 0) + (ws.length - 1) * gap <= W - M * 2;
    const rows = one ? [[0, 1, 2]] : [[0, 1], [2]];
    const showCta = !sq, ctaH = W * 0.03 * 1.95;
    let bot = H - fh - W * 0.035;
    const ctaY = bot - ctaH; if (showCta) bot = ctaY - W * 0.02;
    const chipsY = bot - rows.length * chipH - (rows.length - 1) * gap;
    const pBottom = chipsY - W * 0.03;
    T.stage && T.stage(x, W / 2, pBottom, W * 0.62, W, y);
    const r = drawProduct(x, art, W / 2, pBottom, W * (ratio > 1.15 ? 0.7 : 0.6), pBottom - y, { halo: T.halo, shadow: T.contact, drop: T.drop, reflect: T.reflect });
    if (r) seal(x, Math.min(W - M - W * 0.07, r.X + r.w + W * 0.04), r.Y + W * 0.08, W * 0.072, T.sealBg, T.sealInk, j.badge ? j.badge.split(' ')[0] : '100%', j.badge ? j.badge.split(' ').slice(1).join(' ') : 'অরিজিনাল');
    let ry = chipsY;
    rows.forEach(idx => {
      const list = idx.filter(i => feats[i]), tw = list.reduce((a, i) => a + ws[i], 0) + (list.length - 1) * gap;
      let cx = W / 2 - tw / 2;
      list.forEach(i => { pill(x, '✓ ' + feats[i], cx, ry, { size: cs, bg: T.chipBg, color: T.chipInk, maxW: ws[i], stroke: T.chipStroke, hk: 2.2, pad: 0.9 }); cx += ws[i] + gap; });
      ry += chipH + gap;
    });
    if (showCta) pill(x, j.tag || 'এখনই অর্ডার করুন', W / 2, ctaY, { size: W * 0.03, bg: T.ctaBg, color: T.ctaInk, align: 'center', shadow: T.ctaShadow });
  }

  // "E-commerce" layouts (pro / promo), in the manner of the big Bangladeshi online shops' product posts:
  // clean white base, the product big in the middle on a colour shape, short benefit cards and a colour band with the order line.
  function featCards(x, W, feats, X0, Y, maxW, o) {
    const n = Math.min(3, feats.length); if (!n) return 0;
    const gap = W * 0.018, cw = (maxW - gap * (n - 1)) / n, ch = W * 0.115, s0 = W * 0.026;
    for (let i = 0; i < n; i++) {
      const cx = X0 + i * (cw + gap);
      x.save(); x.shadowColor = 'rgba(40,20,60,.14)'; x.shadowBlur = W * 0.025; x.shadowOffsetY = W * 0.008; x.fillStyle = o.card; rr(x, cx, Y, cw, ch, W * 0.022); x.fill(); x.restore();
      x.save(); x.fillStyle = o.icon; x.beginPath(); x.arc(cx + cw / 2, Y + ch * 0.3, s0 * 0.62, 0, 7); x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = Math.max(2, s0 * 0.14); x.lineCap = 'round'; x.lineJoin = 'round'; x.beginPath();
      x.moveTo(cx + cw / 2 - s0 * 0.28, Y + ch * 0.3); x.lineTo(cx + cw / 2 - s0 * 0.06, Y + ch * 0.3 + s0 * 0.22); x.lineTo(cx + cw / 2 + s0 * 0.3, Y + ch * 0.3 - s0 * 0.2); x.stroke(); x.restore();
      text(x, feats[i], cx + cw / 2, Y + ch * 0.55, { size: s0, weight: 700, color: o.ink, maxW: cw - W * 0.02, maxLines: 2, align: 'center', min: s0 * 0.62, lh: 1.1 });
    }
    return ch;
  }
  async function ecomLayout(x, W, H, j, art, T) {
    const M = W * 0.06, ratio = H / W, tall = ratio > 1.5, sq = ratio < 1.1;
    x.fillStyle = T.base; x.fillRect(0, 0, W, H);
    paws(x, W, H, T.paw, 12, W / 1080, 3);
    const off = j.p.old > j.p.price ? Math.round((1 - j.p.price / j.p.old) * 100) : 0;
    const fh = footer(x, W, H, j, T.foot);
    let y = M * 0.7;
    if (T.banner) { // promo: colour banner at the top with the headline in it
      const bh = W * (tall ? 0.42 : sq ? 0.26 : 0.31);
      const g = x.createLinearGradient(0, 0, W, bh); g.addColorStop(0, T.banner[0]); g.addColorStop(1, T.banner[1]); x.fillStyle = g;
      x.beginPath(); x.moveTo(0, 0); x.lineTo(W, 0); x.lineTo(W, bh * 0.86); x.quadraticCurveTo(W / 2, bh * 1.12, 0, bh * 0.86); x.closePath(); x.fill();
      const lh = await logo(x, M, y, W * 0.1, { plate: '#fff' });
      pill(x, tagLine(j), W - M, y + lh * 0.2, { size: W * 0.02, bg: 'rgba(255,255,255,.2)', color: '#fff', align: 'right', font: EN, ls: '1px', maxW: W * 0.6 });
      y += Math.max(lh, W * 0.09) + W * 0.025;
      y += headline(x, j.head, W / 2, y, { size: W * (tall ? 0.085 : 0.07), maxW: W - M * 2, maxLines: 2, ink: '#fff', accent: T.bannerAccent, align: 'center', shadow: 'rgba(0,0,0,.25)' }).h;
      y = Math.max(y + W * 0.02, bh * 1.04);
    } else { // pro: logo + tag, headline on white
      const lh = await logo(x, M, y, W * 0.11);
      pill(x, tagLine(j), W - M, y + lh * 0.2, { size: W * 0.02, bg: T.tagBg, color: T.tagInk, align: 'right', font: EN, ls: '1px', maxW: W * 0.6 });
      y += Math.max(lh, W * 0.09) + W * 0.02;
      y += headline(x, j.head, W / 2, y, { size: W * (tall ? 0.088 : sq ? 0.068 : 0.074), maxW: W - M * 2, maxLines: 2, ink: T.ink, accent: T.accent, align: 'center' }).h + W * 0.005;
    }
    y += text(x, j.title || j.p.name, W / 2, y, { size: W * 0.028, weight: 700, font: EN, color: T.title, maxW: W * 0.84, maxLines: 1, align: 'center' }).h + W * 0.015;
    // bottom-up: footer, CTA, feature cards, product
    const feats = featuresOf(j).slice(0, 3), ctaH = W * 0.032 * 1.95;
    let bot = H - fh - W * 0.03;
    const ctaY = bot - ctaH; if (!sq) bot = ctaY - W * 0.025; // square posts: the footer already carries the order line
    const cardsH = W * 0.115, cardsY = bot - cardsH;
    const pBottom = cardsY - W * 0.035, pTop = y + W * 0.01, ph = pBottom - pTop;
    // colour shape behind the product
    const cy = pTop + ph * 0.52, R = Math.min(W * 0.36, ph * 0.56);
    x.save(); const cg = x.createLinearGradient(W / 2 - R, cy - R, W / 2 + R, cy + R); cg.addColorStop(0, T.circle[0]); cg.addColorStop(1, T.circle[1]); x.fillStyle = cg;
    x.beginPath(); x.arc(W / 2, cy, R, 0, 7); x.fill(); x.globalAlpha = 0.35; x.strokeStyle = T.circle[1]; x.lineWidth = W * 0.004; x.setLineDash([W * 0.012, W * 0.014]);
    x.beginPath(); x.arc(W / 2, cy, R * 1.12, 0, 7); x.stroke(); x.restore();
    const r = drawProduct(x, art, W / 2, pBottom, W * (tall ? 0.74 : 0.62), ph * 0.98, { shadow: 'rgba(30,10,40,.35)', drop: 'rgba(30,10,40,.28)' });
    if (r) {
      if (off >= 5) { // discount ribbon (percent only, never a price)
        x.save(); x.translate(W - M - W * 0.02, pTop + W * 0.06); x.rotate(0.12); pill(x, off + '% ছাড়', 0, 0, { size: W * 0.036, bg: T.ribbon, color: '#fff', align: 'right', shadow: 'rgba(0,0,0,.25)' }); x.restore();
        seal(x, M + W * 0.08, pTop + W * 0.1, W * 0.068, T.sealBg, T.sealInk, '100%', 'অরিজিনাল');
      } else seal(x, Math.min(W - M - W * 0.07, r.X + r.w + W * 0.02), Math.max(pTop + W * 0.07, r.Y + W * 0.04), W * 0.07, T.sealBg, T.sealInk, '100%', 'অরিজিনাল');
    }
    featCards(x, W, feats, M, cardsY, W - M * 2, { card: T.card, icon: T.icon, ink: T.cardInk });
    if (!sq) pill(x, j.tag || 'এখনই অর্ডার করুন', W / 2, ctaY, { size: W * 0.032, bg: T.ctaBg, color: '#fff', align: 'center', shadow: 'rgba(0,0,0,.25)' });
  }

  /* ---------- styles ---------- */
  const PAINT = {
    pro: (x, W, H, j, a) => ecomLayout(x, W, H, j, a, { base: '#ffffff', paw: 'rgba(232,51,111,.05)', ink: '#1f1530', accent: '#e8336f', title: '#6b5a7a', tagBg: '#1f1530', tagInk: '#fff',
      circle: ['#ffd1e1', '#ffe7c2'], card: '#ffffff', icon: '#e8336f', cardInk: '#2a1d38', ctaBg: '#e8336f', ribbon: '#e11d48', sealBg: '#1f1530', sealInk: '#f7c64b',
      foot: { bg: '#1f1530', color: '#ffffff', mid: '#ffb3cd' } }),
    promo: (x, W, H, j, a) => ecomLayout(x, W, H, j, a, { base: '#fff8f1', paw: 'rgba(255,122,0,.06)', banner: ['#ff6a00', '#e8336f'], bannerAccent: '#fff3a3', title: '#7a5a48',
      circle: ['#fff0d9', '#ffd9c2'], card: '#ffffff', icon: '#ff6a00', cardInk: '#3a2416', ctaBg: '#e8336f', ribbon: '#16a34a', sealBg: '#ff6a00', sealInk: '#fff',
      foot: { bg: '#3a2416', color: '#ffffff', mid: '#ffd29e' } }),
    clean: (x, W, H, j, a) => sideLayout(x, W, H, j, a, {
      bg(x, W, H) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#fffdf9'); g.addColorStop(1, '#fbf1ea'); x.fillStyle = g; x.fillRect(0, 0, W, H);
        glow(x, W * 0.76, H * 0.6, W * 0.42, 'rgba(255,61,139,.13)'); glow(x, W * 0.95, H * 0.1, W * 0.3, 'rgba(247,198,75,.18)'); paws(x, W, H, 'rgba(232,51,111,.045)', 10, W / 1080, 3); },
      ink: '#2b1630', accent: '#e8336f', title: '#e8336f', body: '#4a3346', dot: '#e8336f', tick: '#fff', tagBg: '#2b1630', tagInk: '#fff',
      chipBg: '#fde4ee', chipInk: '#b3134d', ctaBg: '#e8336f', ctaInk: '#fff', ctaShadow: 'rgba(232,51,111,.35)', halo: 'rgba(255,214,228,.9)', contact: 'rgba(90,30,60,.35)',
      sealBg: '#2b1630', sealInk: '#f7d77a', foot: { line: 'rgba(43,22,48,.15)', color: '#2b1630', mid: '#e8336f' },
      stage(x, cx, b, pw, W) { x.save(); const g = x.createLinearGradient(0, b - W * 0.02, 0, b + W * 0.05); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#f3dde6'); x.fillStyle = g; x.beginPath(); x.ellipse(cx, b + W * 0.012, pw * 0.5, pw * 0.07, 0, 0, 7); x.fill(); x.restore(); },
    }),
    blush: (x, W, H, j, a) => sideLayout(x, W, H, j, a, {
      bg(x, W, H) { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ffe8f0'); g.addColorStop(1, '#ffd6e4'); x.fillStyle = g; x.fillRect(0, 0, W, H);
        x.save(); x.fillStyle = 'rgba(255,255,255,.55)'; x.beginPath(); x.arc(W * 0.74, H * 0.6, W * 0.33, 0, 7); x.fill(); x.restore();
        paws(x, W, H, 'rgba(214,40,104,.08)', 16, W / 1080, 5); sparkle(x, W * 0.9, H * 0.3, W * 0.02, '#fff'); sparkle(x, W * 0.55, H * 0.42, W * 0.014, '#fff'); },
      ink: '#5a1236', accent: '#d6286a', title: '#a0124f', body: '#6b2747', dot: '#d6286a', tick: '#fff', tagBg: '#d6286a', tagInk: '#fff',
      chipBg: '#fff', chipInk: '#a0124f', ctaBg: '#5a1236', ctaInk: '#fff', ctaShadow: 'rgba(90,18,54,.35)', halo: 'rgba(255,255,255,.7)', contact: 'rgba(120,20,70,.3)',
      sealBg: '#fff', sealInk: '#d6286a', logoPlate: null, foot: { bg: '#5a1236', color: '#ffe3ef', mid: '#ffb3cf' },
    }),
    fresh: (x, W, H, j, a) => sideLayout(x, W, H, j, a, {
      bg(x, W, H) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f3fbf7'); g.addColorStop(1, '#dff3ea'); x.fillStyle = g; x.fillRect(0, 0, W, H);
        x.save(); x.fillStyle = '#0f766e'; x.beginPath(); x.moveTo(W * 0.52, H); x.bezierCurveTo(W * 0.5, H * 0.55, W * 0.78, H * 0.42, W, H * 0.4); x.lineTo(W, H); x.fill(); x.restore();
        x.save(); x.globalAlpha = 0.9; leaf(x, W * 0.98, H * 0.36, W * 0.2, 2.5, '#22c55e'); leaf(x, W * 0.5, H * 0.98, W * 0.16, -1.2, '#16a34a'); leaf(x, W * 0.92, H * 0.14, W * 0.12, 2.0, '#86efac'); x.restore(); },
      ink: '#0b3b36', accent: '#0f9f6e', title: '#0f766e', body: '#24504a', dot: '#10b981', tick: '#fff', tagBg: '#0f766e', tagInk: '#fff',
      chipBg: '#d1fae5', chipInk: '#065f46', ctaBg: '#0f766e', ctaInk: '#fff', ctaShadow: 'rgba(15,118,110,.4)', halo: 'rgba(255,255,255,.55)', contact: 'rgba(0,40,30,.45)',
      sealBg: '#fde047', sealInk: '#0b3b36', foot: { bg: '#0b3b36', color: '#d1fae5', mid: '#86efac' },
    }),
    neon: (x, W, H, j, a) => sideLayout(x, W, H, j, a, {
      bg(x, W, H) { x.fillStyle = '#0d0820'; x.fillRect(0, 0, W, H); glow(x, W * 0.1, H * 0.1, W * 0.7, 'rgba(255,61,139,.5)'); glow(x, W * 0.95, H * 0.45, W * 0.6, 'rgba(74,168,255,.45)'); glow(x, W * 0.5, H * 1.05, W * 0.75, 'rgba(139,92,255,.5)');
        },
      stage(x, cx, b, pw, W, top) { x.save(); x.fillStyle = 'rgba(255,255,255,.07)'; x.strokeStyle = 'rgba(255,255,255,.24)'; x.lineWidth = 2; rr(x, cx - pw * 0.5, top - W * 0.01, pw, b - top + W * 0.04, W * 0.05); x.fill(); x.stroke(); x.restore(); },
      ink: '#ffffff', accent: '#ffcf5a', title: '#7fe7ff', body: '#e6dcff', dot: '#ff3d8b', tick: '#fff', tagBg: 'rgba(255,255,255,.14)', tagInk: '#fff',
      chipBg: 'rgba(255,255,255,.12)', chipInk: '#fff', ctaBg: '#ff3d8b', ctaInk: '#fff', ctaShadow: 'rgba(255,61,139,.5)', halo: 'rgba(255,255,255,.22)', contact: 'rgba(0,0,0,.6)', drop: 'rgba(0,0,0,.5)',
      sealBg: '#ffcf5a', sealInk: '#2a0f3a', headShadow: 'rgba(0,0,0,.35)', foot: { line: 'rgba(255,255,255,.2)', color: '#fff', mid: '#ffcf5a' },
    }),
    luxe: (x, W, H, j, a) => centerLayout(x, W, H, j, a, {
      bg(x, W, H) { x.fillStyle = '#0b0906'; x.fillRect(0, 0, W, H); glow(x, W / 2, H * 0.52, W * 0.62, 'rgba(247,198,75,.26)'); glow(x, W * 0.9, H * 0.05, W * 0.4, 'rgba(255,215,130,.12)');
        const gold = x.createLinearGradient(0, 0, W, H); gold.addColorStop(0, '#8a6320'); gold.addColorStop(0.45, '#f7d77a'); gold.addColorStop(1, '#a8782a');
        x.strokeStyle = gold; x.lineWidth = 3; x.strokeRect(W * 0.03, W * 0.03, W - W * 0.06, H - W * 0.06); x.lineWidth = 1; x.strokeRect(W * 0.045, W * 0.045, W - W * 0.09, H - W * 0.09); },
      ink: '#fff4d6', accent: '#f7c64b', title: '#d8c08a', tagInk2: '#c9a85a', chipBg: 'rgba(247,198,75,.1)', chipInk: '#f7e3a8', chipStroke: 'rgba(247,198,75,.45)',
      ctaBg: '#f7c64b', ctaInk: '#1a1206', ctaShadow: 'rgba(247,198,75,.35)', halo: 'rgba(247,215,122,.3)', contact: 'rgba(0,0,0,.8)', drop: 'rgba(0,0,0,.55)', reflect: '#0b0906',
      sealBg: '#f7c64b', sealInk: '#1a1206', foot: { bg: '#0b0906', line: 'rgba(247,198,75,.35)', color: '#e9d39b', mid: '#f7c64b' },
    }),
    bold: (x, W, H, j, a) => centerLayout(x, W, H, j, a, {
      bg(x, W, H) { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ff1f6b'); g.addColorStop(1, '#ff7a00'); x.fillStyle = g; x.fillRect(0, 0, W, H);
        x.save(); x.translate(W / 2, H * 0.55); for (let i = 0; i < 24; i++) { x.rotate(Math.PI / 12); x.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.035)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(W * 1.3, -W * 0.14); x.lineTo(W * 1.3, W * 0.14); x.fill(); } x.restore();
      },
      stage(x, cx, b, pw, W, top) { const r = Math.min((b - top) / 2 + W * 0.04, W * 0.34); x.save(); x.fillStyle = 'rgba(255,255,255,.95)'; x.shadowColor = 'rgba(120,0,40,.35)'; x.shadowBlur = W * 0.05; x.beginPath(); x.arc(cx, (b + top) / 2 + W * 0.01, r, 0, 7); x.fill(); x.restore(); },
      ink: '#ffffff', accent: '#ffe14d', title: '#fff1e0', tagInk2: '#fff4d6', chipBg: '#ffffff', chipInk: '#b0123f', ctaBg: '#3a0a1c', ctaInk: '#fff', ctaShadow: 'rgba(0,0,0,.3)',
      halo: null, contact: 'rgba(120,0,40,.45)', sealBg: '#ffe14d', sealInk: '#b0123f', headShadow: 'rgba(120,0,40,.45)', logoPlate: '#fff',
      foot: { bg: '#3a0a1c', color: '#ffe9d6', mid: '#ffe14d' },
    }),
    async magazine(x, W, H, j, art) {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
      const tall = H / W > 1.15, M = W * 0.065;
      const pg = x.createLinearGradient(0, 0, W, H); pg.addColorStop(0, '#2b1a7a'); pg.addColorStop(1, '#7b2ff7');
      x.fillStyle = pg; x.beginPath();
      if (tall) { x.moveTo(0, H * 0.56); x.lineTo(W, H * 0.48); x.lineTo(W, H); x.lineTo(0, H); } else { x.moveTo(0, 0); x.lineTo(W * 0.52, 0); x.lineTo(W * 0.42, H); x.lineTo(0, H); }
      x.fill(); paws(x, W, H, 'rgba(43,26,122,.05)', 10, W / 1080, 2);
      const feats = featuresOf(j), fh = footer(x, W, H, j, { bg: '#1a1050', color: '#e9e2ff', mid: '#2ee6c1' });
      if (tall) {
        await logo(x, M, M * 0.8, W * 0.12);
        pill(x, tagLine(j), W - M, M, { size: W * 0.02, bg: '#2b1a7a', color: '#fff', align: 'right', font: EN, maxW: W * 0.6 });
        const pb = H * 0.52;
        const r = drawProduct(x, art, W / 2, pb, W * 0.72, pb - W * 0.17, { shadow: 'rgba(43,26,122,.35)' });
        if (r) seal(x, Math.min(W - M - W * 0.07, r.X + r.w), r.Y + W * 0.07, W * 0.075, '#2ee6c1', '#1a1050', '100%', 'অরিজিনাল');
        let y = H * 0.6;
        y += headline(x, j.head, M, y, { size: W * 0.078, maxW: W - M * 2, maxLines: 2, ink: '#ffffff', accent: '#2ee6c1' }).h + W * 0.01;
        y += text(x, j.title || j.p.name, M, y, { size: W * 0.034, weight: 700, font: EN, color: '#c9bbff', maxW: W - M * 2, maxLines: 1 }).h + W * 0.025;
        y += bullets(x, feats, M, y, { size: W * 0.032, color: '#f1edff', dot: '#2ee6c1', tick: '#1a1050', maxW: W - M * 2, max: H / W > 1.5 ? 4 : 3 });
        pill(x, j.tag || 'এখনই অর্ডার করুন', W - M, H - fh - W * 0.1, { size: W * 0.03, bg: '#2ee6c1', color: '#1a1050', align: 'right' });
      } else {
        await logo(x, M, M * 0.8, W * 0.11);
        let y = W * 0.21;
        x.save(); x.fillStyle = '#2ee6c1'; x.font = `700 ${W * 0.02}px ${EN}`; x.letterSpacing = '2px'; x.fillText(tagLine(j), M, y); x.restore(); y += W * 0.04;
        y += headline(x, j.head, M, y, { size: W * 0.066, maxW: W * 0.37, maxLines: 4, ink: '#ffffff', accent: '#2ee6c1' }).h + W * 0.015;
        y += text(x, j.title || j.p.name, M, y, { size: W * 0.028, weight: 700, font: EN, color: '#c9bbff', maxW: W * 0.36, maxLines: 2 }).h + W * 0.025;
        y += bullets(x, feats.slice(0, 3), M, y, { size: W * 0.026, color: '#f1edff', dot: '#2ee6c1', tick: '#1a1050', maxW: W * 0.37 });
        pill(x, j.tag || 'এখনই অর্ডার করুন', M, H - fh - W * 0.1, { size: W * 0.027, bg: '#2ee6c1', color: '#1a1050' });
        const pb = H - fh - W * 0.09;
        const r = drawProduct(x, art, W * 0.71, pb, W * 0.46, pb - W * 0.12, { shadow: 'rgba(43,26,122,.35)' });
        if (r) seal(x, Math.min(W - M - W * 0.06, r.X + r.w), r.Y + W * 0.06, W * 0.07, '#2ee6c1', '#1a1050', '100%', 'অরিজিনাল');
      }
    },
    async scene(x, W, H, j, art) {
      const b = await loadImg(j.bg);
      if (!b) return PAINT.neon(x, W, H, j, art);
      return centerLayout(x, W, H, j, art, {
        bg(x, W, H) { const k = Math.max(W / b.width, H / b.height); x.drawImage(b, (W - b.width * k) / 2, (H - b.height * k) / 2, b.width * k, b.height * k);
          const vg = x.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(10,5,15,.62)'); vg.addColorStop(0.32, 'rgba(10,5,15,.12)'); vg.addColorStop(0.6, 'rgba(10,5,15,.05)'); vg.addColorStop(1, 'rgba(10,5,15,.8)');
          x.fillStyle = vg; x.fillRect(0, 0, W, H); },
        ink: '#ffffff', accent: '#ffd76a', title: '#fff', tagInk2: '#ffe9b0', chipBg: 'rgba(255,255,255,.16)', chipInk: '#fff', chipStroke: 'rgba(255,255,255,.4)',
        ctaBg: '#ff3d8b', ctaInk: '#fff', ctaShadow: 'rgba(0,0,0,.35)', halo: 'rgba(255,255,255,.18)', contact: 'rgba(0,0,0,.6)', drop: 'rgba(0,0,0,.45)',
        sealBg: '#ffd76a', sealInk: '#3a1a00', headShadow: 'rgba(0,0,0,.55)', logoPlate: 'rgba(255,255,255,.92)', foot: { bg: 'rgba(0,0,0,.45)', color: '#fff', mid: '#ffd76a' },
      });
    },
  };

  /* ================= AI designer (engine v5) =================
     Works like a senior graphic designer: reads the product's own colours, builds a matching palette,
     puts the REAL product cut-out (never redrawn) on a photographic AI scene or a studio set drawn here,
     checks that text stays readable on the background, and finishes with light, shadow, grain and vignette.
     job.ad (art direction from the AI): { layout: 'stage'|'split'|'hero', mood: 'light'|'deep'|'vivid',
       accent, deep, light (hex colours), kicker (short English line), badge (short Bangla) } */
  const HEX = /^#[0-9a-f]{6}$/i;
  const toHex = (r, g, b) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const mixC = (a, b, k) => { const A = rgb(a), B = rgb(b); return toHex(A[0] + (B[0] - A[0]) * k, A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k); };
  const lumOf = c => { const [r, g, b] = rgb(c).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const rgba = (c, a) => { const [r, g, b] = rgb(c); return `rgba(${r},${g},${b},${a})`; };
  const CAT_PAL = { food: '#e8613c', treats: '#e84a8a', litter: '#2a9d8f', toys: '#f4a02a', health: '#2f9e6e', groom: '#d45d9e', bath: '#3aa6c9', beds: '#a0785a', bowls: '#4f7fd9', collar: '#e0457b', travel: '#5a6fd6', scratch: '#c7843f' };
  function hsl(r, g, b) { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; let h = 0, s = 0; if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h /= 6; } return [h, s, l]; }
  // dominant brand colour of the packaging (ignores white, black and grey)
  function paletteOf(art, cat) {
    let accent = null;
    try {
      const c = toCanvas(art.c, 64), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, bins = Array.from({ length: 12 }, () => ({ w: 0, r: 0, g: 0, b: 0 }));
      for (let i = 0; i < d.length; i += 4) {
        if (d[i + 3] < 200) continue;
        const [h, s, l] = hsl(d[i], d[i + 1], d[i + 2]); if (s < 0.28 || l < 0.16 || l > 0.86) continue;
        const w = s * (1 - Math.abs(l - 0.5) * 1.4), B = bins[Math.floor(h * 12) % 12]; B.w += w; B.r += d[i] * w; B.g += d[i + 1] * w; B.b += d[i + 2] * w;
      }
      const best = bins.reduce((a, b) => b.w > a.w ? b : a); const tot = bins.reduce((a, b) => a + b.w, 0);
      if (best.w > 2 && best.w > tot * 0.18) accent = toHex(best.r / best.w, best.g / best.w, best.b / best.w);
    } catch (e) { /* tainted or empty: fall back to the category colour */ }
    accent = accent || CAT_PAL[cat] || '#e84a8a';
    let [h, s, l] = hsl(...rgb(accent)); if (l > 0.62 || l < 0.32) { const c = l > 0.62 ? 0.5 : 0.42; accent = mixC(accent, l > 0.62 ? '#000000' : '#ffffff', Math.min(0.5, Math.abs(l - c) * 1.6)); }
    void h; void s;
    return { accent, deep: mixC(accent, '#0b0710', 0.78), light: mixC(accent, '#ffffff', 0.9), cream: mixC(accent, '#fffaf4', 0.95) };
  }
  function makePal(art, j) {
    const p = paletteOf(art || { c: document.createElement('canvas') }, j.p.cat), a = j.ad || {};
    ['accent', 'deep', 'light'].forEach(k => { if (HEX.test(a[k] || '')) p[k] = a[k]; });
    if (lumOf(p.deep) > 0.12) p.deep = mixC(p.deep, '#000000', 0.55);
    if (lumOf(p.light) < 0.6) p.light = mixC(p.light, '#ffffff', 0.7);
    p.cream = mixC(p.light, '#ffffff', 0.5);
    p.pop = mixC('#ffd36b', p.accent, 0.15); // warm highlight for the second headline colour on dark looks
    return p;
  }
  // average brightness (0..1) of a part of the canvas, to choose dark or light text
  function regionLum(x, X, Y, w, h) {
    try {
      const d = x.getImageData(Math.max(0, X | 0), Math.max(0, Y | 0), Math.max(1, w | 0), Math.max(1, h | 0)).data; let s = 0, n = 0;
      for (let i = 0; i < d.length; i += 4 * 16) { s += (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255; n++; }
      return n ? s / n : 0.5;
    } catch (e) { return 0.5; }
  }
  let grainC = null;
  function finish(x, W, H, strength = 1) {
    // vignette + fine film grain: the "photographed, not generated" finish
    const v = x.createRadialGradient(W / 2, H * 0.46, Math.min(W, H) * 0.35, W / 2, H * 0.5, Math.max(W, H) * 0.78);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, `rgba(0,0,0,${0.22 * strength})`); x.save(); x.fillStyle = v; x.fillRect(0, 0, W, H); x.restore();
    if (!grainC) { grainC = document.createElement('canvas'); grainC.width = grainC.height = 160; const g = grainC.getContext('2d'), id = g.createImageData(160, 160); for (let i = 0; i < id.data.length; i += 4) { const n = Math.random() * 255; id.data[i] = id.data[i + 1] = id.data[i + 2] = n; id.data[i + 3] = 14; } g.putImageData(id, 0, 0); }
    x.save(); x.globalCompositeOperation = 'overlay'; x.fillStyle = x.createPattern(grainC, 'repeat'); x.fillRect(0, 0, W, H); x.restore();
  }
  // studio set drawn in code when there is no AI scene: seamless wall, soft floor, spotlight, podium
  function studioSet(x, W, H, pal, mood, cx, floorY, podW) {
    const dark = mood === 'deep', vivid = mood === 'vivid';
    const wallTop = dark ? mixC(pal.deep, '#000000', 0.35) : vivid ? mixC(pal.accent, '#ffffff', 0.18) : pal.cream;
    const wallBot = dark ? pal.deep : vivid ? mixC(pal.accent, '#000000', 0.12) : pal.light;
    let g = x.createLinearGradient(0, 0, 0, floorY); g.addColorStop(0, wallTop); g.addColorStop(1, wallBot); x.fillStyle = g; x.fillRect(0, 0, W, floorY + 2);
    // floor with a soft horizon (infinity cove)
    g = x.createLinearGradient(0, floorY - H * 0.05, 0, H); g.addColorStop(0, wallBot); g.addColorStop(0.18, dark ? mixC(pal.deep, '#ffffff', 0.06) : vivid ? mixC(pal.accent, '#000000', 0.2) : mixC(pal.light, pal.accent, 0.12)); g.addColorStop(1, dark ? '#050307' : vivid ? mixC(pal.accent, '#000000', 0.42) : mixC(pal.light, pal.accent, 0.3));
    x.fillStyle = g; x.fillRect(0, floorY - H * 0.05, W, H);
    // big soft key light behind the product + a second colour light
    glow(x, cx, floorY - podW * 0.55, podW * 1.25, dark ? rgba(pal.accent, 0.55) : 'rgba(255,255,255,.9)');
    glow(x, cx < W / 2 ? W * 0.95 : W * 0.05, H * 0.12, W * 0.55, rgba(dark ? pal.pop : pal.accent, dark ? 0.22 : 0.16));
    // diagonal window light
    x.save(); x.globalCompositeOperation = dark ? 'screen' : 'soft-light'; x.globalAlpha = dark ? 0.1 : 0.35;
    for (let i = 0; i < 3; i++) { x.save(); x.translate(W * (0.12 + i * 0.13), -H * 0.05); x.rotate(0.42); const bg2 = x.createLinearGradient(0, 0, W * 0.07, 0); bg2.addColorStop(0, 'rgba(255,255,255,0)'); bg2.addColorStop(0.5, '#ffffff'); bg2.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = bg2; x.fillRect(0, 0, W * 0.07, H * 1.4); x.restore(); }
    x.restore();
    // out-of-focus bokeh in the brand colour
    x.save(); for (let i = 0; i < 9; i++) { const bx = ((i * 337 + 90) % W), by = ((i * 211 + 60) % (floorY * 0.8)), br = W * (0.015 + (i % 3) * 0.012); glow(x, bx, by, br * 2.2, rgba(i % 2 ? pal.accent : '#ffffff', dark ? 0.28 : 0.4)); } x.restore();
    podium(x, cx, floorY, podW, pal, mood);
  }
  function podium(x, cx, top, w, pal, mood) {
    const dark = mood === 'deep', rx = w / 2, ry = rx * 0.17, hgt = w * 0.16;
    const side = dark ? mixC(pal.deep, '#ffffff', 0.12) : mood === 'vivid' ? mixC(pal.accent, '#ffffff', 0.55) : '#ffffff';
    const shade = dark ? mixC(pal.deep, '#000000', 0.4) : mixC(side, pal.accent, 0.28);
    // floor shadow of the podium
    x.save(); x.translate(cx, top + hgt); x.scale(1, 0.2); const sg = x.createRadialGradient(0, 0, 0, 0, 0, rx * 1.35); sg.addColorStop(0, 'rgba(0,0,0,.35)'); sg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = sg; x.beginPath(); x.arc(0, 0, rx * 1.35, 0, 7); x.fill(); x.restore();
    // body
    const g = x.createLinearGradient(cx - rx, 0, cx + rx, 0); g.addColorStop(0, shade); g.addColorStop(0.35, side); g.addColorStop(0.62, side); g.addColorStop(1, shade);
    x.fillStyle = g; x.beginPath(); x.moveTo(cx - rx, top); x.lineTo(cx - rx, top + hgt); x.ellipse(cx, top + hgt, rx, ry, 0, Math.PI, 0, true); x.lineTo(cx + rx, top); x.closePath(); x.fill();
    // top face
    const t = x.createLinearGradient(0, top - ry, 0, top + ry); t.addColorStop(0, dark ? mixC(side, '#ffffff', 0.12) : '#ffffff'); t.addColorStop(1, dark ? side : mixC('#ffffff', pal.accent, 0.08));
    x.fillStyle = t; x.beginPath(); x.ellipse(cx, top, rx, ry, 0, 0, 7); x.fill();
    x.strokeStyle = dark ? rgba(pal.pop, 0.55) : 'rgba(255,255,255,.9)'; x.lineWidth = Math.max(1.5, w * 0.006); x.beginPath(); x.ellipse(cx, top, rx, ry, 0, Math.PI * 1.05, Math.PI * 1.95); x.stroke();
  }
  // AI photo scene, scaled to cover; returns false when it did not load
  async function sceneBg(x, W, H, src) {
    const b = await loadImg(src); if (!b) return false;
    const k = Math.max(W / b.width, H / b.height); x.drawImage(b, (W - b.width * k) / 2, (H - b.height * k) / 2, b.width * k, b.height * k); return true;
  }
  // the real product, grounded: contact shadow, ambient occlusion, soft key-light drop shadow, rim glow
  function placeProduct(x, art, cx, bottom, maxW, maxH, pal, mood) {
    if (!art) return null;
    if (!art.cut) return drawProduct(x, art, cx, bottom, maxW, maxH, {});
    const src = art.c, k = Math.min(maxW / src.width, maxH / src.height), w = src.width * k, h = src.height * k, X = cx - w / 2, Y = bottom - h;
    glow(x, cx, Y + h * 0.45, Math.max(w, h) * 0.75, mood === 'deep' ? rgba(pal.accent, 0.45) : 'rgba(255,255,255,.55)');
    x.save(); x.translate(cx, bottom); x.scale(1, 0.12); let g = x.createRadialGradient(0, 0, 0, 0, 0, w * 0.62); g.addColorStop(0, 'rgba(0,0,0,.5)'); g.addColorStop(0.55, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, w * 0.62, 0, 7); x.fill(); x.restore();
    x.save(); x.translate(cx, bottom); x.scale(1, 0.05); g = x.createRadialGradient(0, 0, 0, 0, 0, w * 0.4); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.beginPath(); x.arc(0, 0, w * 0.4, 0, 7); x.fill(); x.restore();
    x.save(); x.shadowColor = 'rgba(0,0,0,.32)'; x.shadowBlur = Math.max(24, w * 0.09); x.shadowOffsetX = w * 0.035; x.shadowOffsetY = w * 0.04; x.drawImage(src, X, Y, w, h); x.restore();
    return { X, Y, w, h };
  }
  // circular "100% ORIGINAL" stamp with text running around the ring
  function stamp(x, cx, cy, r, bg, ink, word) {
    x.save(); x.translate(cx, cy); x.rotate(-0.25);
    x.shadowColor = 'rgba(0,0,0,.28)'; x.shadowBlur = r * 0.5; x.shadowOffsetY = r * 0.14; x.fillStyle = bg; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.shadowColor = 'transparent';
    x.strokeStyle = ink; x.globalAlpha = 0.55; x.lineWidth = Math.max(1.2, r * 0.025); x.beginPath(); x.arc(0, 0, r * 0.66, 0, 7); x.stroke(); x.globalAlpha = 1;
    const ring = ' 100% ORIGINAL • SMART PET SHOP BD •'; x.font = `700 ${r * 0.15}px ${EN}`; x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    const step = Math.PI * 2 / ring.length; for (let i = 0; i < ring.length; i++) { x.save(); x.rotate(i * step); x.fillText(ring[i], 0, -r * 0.82); x.restore(); }
    x.rotate(0.25); x.font = `800 ${r * 0.3}px ${EN}`; x.fillText('100%', 0, -r * 0.1); x.font = `700 ${r * 0.17}px ${fnt(word)}`; x.fillText(word, 0, r * 0.22);
    x.restore();
  }
  // frosted glass chip: blurs the picture under it, then a light tint and a fine border
  function glassChip(x, canvasSrc, X, Y, w, h, o) {
    const rad = o.radius != null ? o.radius : h / 2; x.save(); rr(x, X, Y, w, h, rad); x.clip();
    try { x.filter = `blur(${Math.round(h * 0.45)}px)`; x.drawImage(canvasSrc, X, Y, w, h, X, Y, w, h); x.filter = 'none'; } catch (e) {}
    x.fillStyle = o.tint; x.fillRect(X, Y, w, h); x.restore();
    x.save(); rr(x, X + 0.5, Y + 0.5, w - 1, h - 1, rad); x.strokeStyle = o.stroke; x.lineWidth = 1.5; x.stroke(); x.restore();
  }
  function chipsRow(x, canvas, feats, cx, Y, maxW, W, o) {
    const cs = W * 0.026, gap = W * 0.014, h = cs * 2.3, ic = cs * 0.95;
    x.save(); x.font = `600 ${cs}px ${BN}`;
    let ws = feats.map(f => x.measureText(f).width + cs * 2.4 + ic); x.restore();
    let rows = [feats.map((_, i) => i)];
    if (ws.reduce((a, b) => a + b, 0) + gap * (ws.length - 1) > maxW) rows = feats.length > 2 ? [[0, 1], [2]] : feats.map((_, i) => [i]);
    let y = Y;
    rows.forEach(idx => {
      const list = idx.filter(i => feats[i]); ws = ws.map(w => Math.min(w, maxW));
      const tw = list.reduce((a, i) => a + ws[i], 0) + gap * (list.length - 1); let X = o.align === 'left' ? cx : cx - tw / 2;
      list.forEach(i => {
        glassChip(x, canvas, X, y, ws[i], h, o);
        x.save(); x.fillStyle = o.icon; x.beginPath(); x.arc(X + cs * 0.9 + ic / 2 - cs * 0.15, y + h / 2, ic / 2, 0, 7); x.fill();
        x.strokeStyle = o.iconInk; x.lineWidth = Math.max(2, cs * 0.11); x.lineCap = 'round'; x.lineJoin = 'round'; const ix = X + cs * 0.9 + ic / 2 - cs * 0.15, iy = y + h / 2;
        x.beginPath(); x.moveTo(ix - ic * 0.22, iy); x.lineTo(ix - ic * 0.04, iy + ic * 0.18); x.lineTo(ix + ic * 0.24, iy - ic * 0.16); x.stroke();
        x.font = `600 ${cs}px ${BN}`; x.fillStyle = o.ink; x.textBaseline = 'middle'; x.textAlign = 'left';
        const r = fit(x, feats[i], { size: cs, weight: 600, font: BN, maxW: ws[i] - cs * 2.2 - ic, maxLines: 1, min: cs * 0.7 }); x.font = `600 ${r.size}px ${BN}`;
        x.fillText(r.lines[0], X + cs * 1.25 + ic, y + h / 2 + cs * 0.08); x.restore();
        X += ws[i] + gap;
      });
      y += h + gap;
    });
    return y - Y - gap;
  }
  function cta(x, str, X, Y, s, pal, align, dark) {
    const label = (str || 'এখনই অর্ডার করুন').replace(/\s*→\s*$/, '') + '  →';
    return pill(x, label, X, Y, { size: s, bg: dark ? `${pal.pop}` : pal.accent, color: dark ? pal.deep : '#ffffff', align, shadow: rgba(dark ? '#000000' : pal.accent, 0.45), pad: 1.1 });
  }
  function slimFooter(x, W, H, j, ink, bar) {
    const fh = W * 0.075, y = H - fh;
    x.save(); if (bar) { x.fillStyle = bar; x.fillRect(0, y, W, fh); }
    const s = W * 0.024, cy = y + fh / 2; x.textBaseline = 'middle'; x.fillStyle = ink;
    x.font = `700 ${s}px ${BN}`; x.textAlign = 'left'; x.fillText('📞 ' + (j.shop.phone || ''), W * 0.06, cy + s * 0.08);
    x.font = `600 ${s * 0.95}px ${BN}`; x.textAlign = 'center'; x.globalAlpha = 0.9; x.fillText('🚚 সারা দেশে হোম ডেলিভারি', W / 2, cy + s * 0.08); x.globalAlpha = 1;
    x.font = `700 ${s * 0.9}px ${EN}`; x.textAlign = 'right'; x.fillText(j.shop.site || 'smartpetshopbd.pages.dev', W * 0.94, cy);
    x.restore(); return fh;
  }
  function kickerOf(j) { const k = String((j.ad && j.ad.kicker) || '').replace(/[^\w &+.'-]/g, '').trim().slice(0, 34); return (k || tagLine(j)).toUpperCase(); }

  async function designer(x, W, H, j, art) {
    const ad = j.ad || {}, pal = makePal(art, j), ratio = H / W, tall = ratio > 1.5, sq = ratio < 1.1;
    let layout = ['stage', 'split', 'hero'].includes(ad.layout) ? ad.layout : 'stage';
    if (sq && layout === 'hero') layout = 'stage'; if (tall && layout === 'split') layout = 'hero';
    let mood = ['light', 'deep', 'vivid'].includes(ad.mood) ? ad.mood : 'light';
    const M = W * 0.065, feats = featuresOf(j).slice(0, 3);
    // 1) background: AI photo scene, or our own studio set
    const fh0 = W * 0.075, chipsH = W * 0.026 * 2.3, ctaY = H - fh0 - W * 0.04 - W * 0.06, chipsY = sq ? ctaY + W * 0.06 - chipsH : ctaY - W * 0.03 - chipsH;
    // where the product stands: the podium / floor line is drawn exactly there
    const floorY = layout === 'hero' ? H * (tall ? 0.6 : 0.56) : layout === 'split' ? H * 0.8 : chipsY - W * 0.07;
    const pcx = layout === 'split' ? W * 0.72 : W / 2;
    const podW = W * (layout === 'split' ? 0.5 : sq ? 0.46 : 0.56);
    const hasScene = j.bg ? await sceneBg(x, W, H, j.bg) : false;
    if (!hasScene) studioSet(x, W, H, pal, mood, pcx, floorY, podW);
    else { // decide text colour from the real picture, and lay a soft colour scrim where the text goes
      const topLum = regionLum(x, 0, 0, W, H * 0.3);
      mood = topLum < 0.48 ? 'deep' : 'light';
      const sc = x.createLinearGradient(0, 0, 0, H * 0.42); const c = mood === 'deep' ? pal.deep : pal.cream;
      sc.addColorStop(0, rgba(c, 0.78)); sc.addColorStop(0.6, rgba(c, 0.32)); sc.addColorStop(1, rgba(c, 0));
      x.fillStyle = sc; x.fillRect(0, 0, W, H * 0.42);
      if (layout === 'split') { const sg = x.createLinearGradient(0, 0, W * 0.62, 0); sg.addColorStop(0, rgba(c, 0.72)); sg.addColorStop(1, rgba(c, 0)); x.fillStyle = sg; x.fillRect(0, 0, W * 0.62, H); }
    }
    const dark = mood === 'deep' || mood === 'vivid';
    const ink = dark ? '#ffffff' : mixC(pal.deep, '#000000', 0.2), soft = dark ? 'rgba(255,255,255,.78)' : rgba(pal.deep, 0.72), accent = dark ? pal.pop : pal.accent;
    const fh = W * 0.075;
    // 2) top bar: logo + kicker
    const top = M * 0.75, ls = W * 0.1;
    const lh = await logo(x, M, top, ls, { plate: dark ? 'rgba(255,255,255,.94)' : '#ffffff' });
    x.save(); x.font = `700 ${W * 0.019}px ${EN}`; x.letterSpacing = '5px'; x.fillStyle = soft; x.textAlign = 'right'; x.textBaseline = 'middle'; x.fillText(kickerOf(j), W - M, top + lh / 2); x.restore();
    x.save(); x.fillStyle = accent; x.fillRect(W - M - W * 0.06, top + lh / 2 + W * 0.022, W * 0.06, Math.max(3, W * 0.004)); x.restore();
    let y = top + Math.max(lh, W * 0.09) + W * 0.04;
    const shadow = hasScene ? (dark ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.6)') : null;
    if (layout === 'split') {
      const colW = W * 0.39;
      y += headline(x, j.head, M, y, { size: W * 0.08, maxW: colW, maxLines: 4, ink, accent, shadow, lh: 1.1 }).h + W * 0.025;
      x.save(); x.fillStyle = accent; x.fillRect(M, y, W * 0.08, Math.max(4, W * 0.005)); x.restore(); y += W * 0.035;
      y += text(x, j.title || j.p.name, M, y, { size: W * 0.036, weight: 800, font: EN, color: ink, maxW: colW, maxLines: 3, lh: 1.15 }).h + W * 0.012;
      if (j.p.size) { y += text(x, j.p.size, M, y, { size: W * 0.026, weight: 600, font: EN, color: soft, maxW: colW, maxLines: 1 }).h + W * 0.03; }
      y += bullets(x, feats, M, y, { size: W * 0.03, color: ink, dot: accent, tick: dark ? pal.deep : '#fff', maxW: colW, max: 3, gap: 1.75 }) + W * 0.03;
      const bottom = H - fh - W * 0.05;
      cta(x, j.tag, M, Math.min(Math.max(y, bottom - W * 0.16), bottom - W * 0.07), W * 0.03, pal, 'left', dark);
      if (hasScene) { /* product stands on the AI scene's floor */ }
      const r = placeProduct(x, art, pcx, floorY, W * 0.44, floorY - top - lh - W * 0.05, pal, mood);
      if (r) stamp(x, Math.min(W - M - W * 0.07, r.X + r.w - W * 0.01), Math.max(top + lh + W * 0.09, r.Y + W * 0.05), W * 0.075, dark ? pal.pop : pal.accent, dark ? pal.deep : '#ffffff', j.badge || 'অরিজিনাল');
    } else if (layout === 'hero') {
      // big product first, then a glass text panel
      const pTop = y, r = placeProduct(x, art, W / 2, floorY, W * 0.72, floorY - pTop, pal, mood);
      if (r) stamp(x, Math.min(W - M - W * 0.08, r.X + r.w + W * 0.02), r.Y + W * 0.09, W * 0.085, dark ? pal.pop : pal.accent, dark ? pal.deep : '#ffffff', j.badge || 'অরিজিনাল');
      const panY = floorY + W * 0.06, panH = H - fh - W * 0.04 - panY;
      glassChip(x, x.canvas, M * 0.7, panY, W - M * 1.4, panH, { tint: dark ? 'rgba(15,10,20,.42)' : 'rgba(255,255,255,.55)', stroke: dark ? 'rgba(255,255,255,.18)' : 'rgba(255,255,255,.9)', radius: W * 0.05 });
      let py = panY + W * 0.045;
      py += headline(x, j.head, W / 2, py, { size: W * (tall ? 0.085 : 0.072), maxW: W - M * 2.6, maxLines: 2, ink, accent, align: 'center' }).h + W * 0.008;
      py += text(x, j.title || j.p.name, W / 2, py, { size: W * 0.03, weight: 700, font: EN, color: soft, maxW: W * 0.78, maxLines: 1, align: 'center' }).h + W * 0.03;
      py += chipsRow(x, x.canvas, feats, W / 2, py, W - M * 2.6, W, { tint: dark ? 'rgba(255,255,255,.1)' : 'rgba(255,255,255,.7)', stroke: dark ? 'rgba(255,255,255,.22)' : rgba(pal.accent, 0.25), ink, icon: accent, iconInk: dark ? pal.deep : '#fff' }) + W * 0.035;
      if (py + W * 0.06 < H - fh - W * 0.04) cta(x, j.tag, W / 2, py, W * 0.032, pal, 'center', dark);
    } else { // stage: centred headline, product on the podium, glass benefit chips, button
      y += headline(x, j.head, W / 2, y, { size: W * (tall ? 0.095 : sq ? 0.072 : 0.084), maxW: W - M * 2, maxLines: 2, ink, accent, align: 'center', shadow }).h + W * 0.006;
      y += text(x, (j.title || j.p.name) + (j.p.size ? '  ·  ' + j.p.size : ''), W / 2, y, { size: W * 0.029, weight: 700, font: EN, color: soft, maxW: W * 0.84, maxLines: 1, align: 'center' }).h + W * 0.02;
      const bottom = floorY;
      const r = placeProduct(x, art, W / 2, bottom, W * (sq ? 0.5 : 0.62), bottom - y, pal, mood);
      if (r) stamp(x, Math.min(W - M - W * 0.075, r.X + r.w + W * 0.035), r.Y + W * 0.085, W * 0.08, dark ? pal.pop : pal.accent, dark ? pal.deep : '#ffffff', j.badge || 'অরিজিনাল');
      chipsRow(x, x.canvas, feats, W / 2, chipsY, W - M * 2, W, { tint: dark ? 'rgba(255,255,255,.12)' : 'rgba(255,255,255,.62)', stroke: dark ? 'rgba(255,255,255,.25)' : rgba(pal.accent, 0.22), ink, icon: accent, iconInk: dark ? pal.deep : '#fff' });
      if (!sq) cta(x, j.tag, W / 2, ctaY, W * 0.031, pal, 'center', dark);
    }
    finish(x, W, H, hasScene ? 0.8 : 1);
    slimFooter(x, W, H, j, dark ? '#ffffff' : ink, dark ? 'rgba(0,0,0,.38)' : 'rgba(255,255,255,.72)');
  }
  PAINT.designer = designer;

  async function render(canvas, job) {
    await fonts();
    const [W, H] = SIZES[job.size] || SIZES.post;
    canvas.width = W; canvas.height = H;
    const x = canvas.getContext('2d'); x.clearRect(0, 0, W, H); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
    const j = Object.assign({ shop: {} }, job);
    j.p = Object.assign({ name: '' }, job.p || {});
    j.head = j.head || j.p.name;
    j.shop = Object.assign({ phone: '01993-494578', site: 'smartpetshopbd.pages.dev' }, j.shop || {});
    let style = ALIAS[j.style] || j.style; if (!PAINT[style]) style = 'clean';
    const art = await productArt(j.p, { ai: j.aiCut });
    if (!art && j.p.image && !j.allowNoPhoto) throw new Error('প্রোডাক্টের ছবি লোড হলো না');
    await PAINT[style](x, W, H, j, art);
    canvas.dataset.style = style;
    canvas._freshCut = art && art.fresh ? art.fresh : null;
    return canvas;
  }
  const PE = window.PosterEngine = { SIZES, STYLES, ALIAS, render, loadImg, fonts, productArt, paletteOf, aiCut: true };
})();
