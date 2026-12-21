/* Smart Pet Shop BD — premium poster engine.
   One renderer shared by the admin AI studio (in the browser) and the daily robot (headless Chrome in GitHub Actions).
   PosterEngine.render(canvas, job) where job = {
     p: { name, brand, size, price, old, image }, style, size: 'post'|'portrait'|'story',
     head, sub, tag, bg (optional AI background image URL), shop: { phone, site } } */
(function () {
  'use strict';
  const SIZES = { post: [1080, 1080, 'পোস্ট ১:১'], portrait: [1080, 1350, 'পোর্ট্রেট ৪:৫'], story: [1080, 1920, 'স্টোরি ৯:১৬'] };
  const STYLES = {
    studio: { name: 'স্টুডিও ক্লিন', desc: 'বড় ব্র্যান্ডের মতো পরিষ্কার স্টুডিও লুক, পোডিয়ামে প্রোডাক্ট' },
    noir: { name: 'লাক্সারি গোল্ড', desc: 'কালো আর সোনালি, প্রিমিয়াম প্রোডাক্টের জন্য' },
    burst: { name: 'মেগা সেল', desc: 'উজ্জ্বল রং, বড় ছাড়ের ব্যাজ, অফারের জন্য' },
    pastel: { name: 'সফট প্যাস্টেল', desc: 'নরম রং আর পায়ের ছাপ, কিউট লাইফস্টাইল লুক' },
    split: { name: 'ম্যাগাজিন', desc: 'এক পাশে রঙিন প্যানেলে লেখা, অন্য পাশে প্রোডাক্ট' },
    aurora: { name: 'নিয়ন গ্লাস', desc: 'রঙিন আলো আর কাঁচের কার্ড, আধুনিক লুক' },
    scene: { name: 'AI দৃশ্য', desc: 'AI-এর বানানো ব্যাকগ্রাউন্ডের উপর আসল প্রোডাক্ট' },
  };
  const BN = '"Hind Siliguri","Sora",sans-serif', EN = '"Sora","Hind Siliguri",sans-serif';
  const LOGO = '/assets/logo-sm.webp';

  /* ---------- loading ---------- */
  const cache = {};
  const loadImg = src => !src ? Promise.resolve(null) : (cache[src] = cache[src] || new Promise(res => {
    const i = new Image(); i.crossOrigin = 'anonymous'; i.decoding = 'async';
    i.onload = () => res(i); i.onerror = () => res(null); i.src = src;
  }));
  let fontsP;
  function fonts() {
    if (fontsP) return fontsP;
    if (!document.querySelector('link[data-pe-fonts]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.peFonts = '1';
      l.href = 'https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@500;600;700&family=Sora:wght@400;600;700;800&display=swap';
      document.head.appendChild(l);
    }
    fontsP = Promise.all(['800 40px Sora', '700 40px Sora', '600 40px Sora', '400 40px Sora', '700 40px "Hind Siliguri"', '600 40px "Hind Siliguri"', '500 40px "Hind Siliguri"']
      .map(f => document.fonts.load(f, 'Aঅ৳').catch(() => {}))).then(() => document.fonts.ready).catch(() => {});
    return fontsP;
  }

  /* ---------- product cut-out ----------
     Removes a plain or softly shaded studio background (white, grey, light gradient) from the product photo:
     1) estimate the background colour from the border, 2) flood-fill the connected background,
     3) eat the light halo around the edge, 4) smooth the edge into a clean anti-aliased matte,
     5) remove the background colour that bled into edge pixels (no white fringe). */
  const cutCache = new Map();
  function cutout(img) {
    if (cutCache.has(img)) return cutCache.get(img);
    const k = Math.min(2, 1000 / Math.max(img.width, img.height)); // also upsizes small photos for a sharper edge
    const w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k)), N = w * h;
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, w, h);
    const done = (cv, cut) => { const r = { c: cv, cut }; cutCache.set(img, r); return r; };
    let d; try { d = x.getImageData(0, 0, w, h); } catch (e) { return done(c, false); }
    const px = d.data;
    // 1) background colour = median of border pixels
    const R = [], G = [], B = [];
    const take = p => { R.push(px[p * 4]); G.push(px[p * 4 + 1]); B.push(px[p * 4 + 2]); };
    for (let i = 0; i < w; i += 2) { take(i); take((h - 1) * w + i); take(w + i); take((h - 2) * w + i); }
    for (let j = 0; j < h; j += 2) { take(j * w); take(j * w + w - 1); take(j * w + 1); take(j * w + w - 2); }
    const med = a => a.sort((p, q) => p - q)[a.length >> 1];
    const bg = [med(R.slice()), med(G.slice()), med(B.slice())];
    const dist = p => { const i = p * 4; if (px[i + 3] < 16) return 0; return Math.max(Math.abs(px[i] - bg[0]), Math.abs(px[i + 1] - bg[1]), Math.abs(px[i + 2] - bg[2])); };
    const D = new Uint8Array(N); for (let p = 0; p < N; p++) D[p] = Math.min(255, dist(p));
    // only cut a light, even background (most border pixels close to the median, and the median is light)
    let near = 0, tot = 0;
    for (let i = 0; i < R.length; i++) { tot++; if (Math.max(Math.abs(R[i] - bg[0]), Math.abs(G[i] - bg[1]), Math.abs(B[i] - bg[2])) < 40) near++; }
    const light = bg[0] + bg[1] + bg[2] > 3 * 165;
    if (near / tot < 0.72 || !light) return done(c, false);
    // 2) flood fill: background = connected to the border, close to the bg colour (tolerates soft gradients/shadows)
    const T = 34, Tstep = 10, isB = new Uint8Array(N), st = new Int32Array(N); let sp = 0;
    const seed = p => { if (!isB[p] && D[p] < T + 14) { isB[p] = 1; st[sp++] = p; } };
    for (let i = 0; i < w; i++) { seed(i); seed((h - 1) * w + i); }
    for (let j = 0; j < h; j++) { seed(j * w); seed(j * w + w - 1); }
    const lum = p => px[p * 4] + px[p * 4 + 1] + px[p * 4 + 2];
    while (sp) {
      const p = st[--sp], xx = p % w, yy = (p / w) | 0;
      const tryN = q => { if (isB[q]) return; if (D[q] < T || (D[q] < T * 2.2 && Math.abs(lum(q) - lum(p)) < Tstep * 3)) { isB[q] = 1; st[sp++] = q; } };
      if (xx > 0) tryN(p - 1); if (xx < w - 1) tryN(p + 1); if (yy > 0) tryN(p - w); if (yy < h - 1) tryN(p + w);
    }
    // 3) eat the light halo: foreground pixels touching background that are still close to the bg colour
    for (let pass = 0; pass < 2; pass++) {
      const add = [];
      for (let yy = 1; yy < h - 1; yy++) for (let xx = 1; xx < w - 1; xx++) {
        const p = yy * w + xx; if (isB[p]) continue;
        if ((isB[p - 1] || isB[p + 1] || isB[p - w] || isB[p + w]) && D[p] < 70) add.push(p);
      }
      add.forEach(p => { isB[p] = 1; });
    }
    // remove tiny islands of background-coloured specks inside nothing (keep holes inside the product as they are)
    // 4) smooth matte: blur the hard mask and sharpen with a smoothstep -> clean, non-jagged edge
    let A = new Float32Array(N); for (let p = 0; p < N; p++) A[p] = isB[p] ? 0 : 1;
    const r = Math.max(1, Math.round(Math.max(w, h) / 450));
    const blur = (src, rad) => {
      const tmp = new Float32Array(N), out = new Float32Array(N), win = rad * 2 + 1;
      for (let yy = 0; yy < h; yy++) { let acc = 0; const row = yy * w; for (let xx = -rad; xx <= rad; xx++) acc += src[row + Math.min(w - 1, Math.max(0, xx))];
        for (let xx = 0; xx < w; xx++) { tmp[row + xx] = acc / win; acc += src[row + Math.min(w - 1, xx + rad + 1)] - src[row + Math.max(0, xx - rad)]; } }
      for (let xx = 0; xx < w; xx++) { let acc = 0; for (let yy = -rad; yy <= rad; yy++) acc += tmp[Math.min(h - 1, Math.max(0, yy)) * w + xx];
        for (let yy = 0; yy < h; yy++) { out[yy * w + xx] = acc / win; acc += tmp[Math.min(h - 1, yy + rad + 1) * w + xx] - tmp[Math.max(0, yy - rad) * w + xx]; } }
      return out;
    };
    A = blur(blur(A, r), r);
    for (let p = 0; p < N; p++) { const t = Math.min(1, Math.max(0, (A[p] - 0.38) / 0.3)); A[p] = t * t * (3 - 2 * t); }
    // 5) write alpha and decontaminate edge colours (un-mix the background colour)
    let x0 = w, y0 = h, x1 = 0, y1 = 0;
    for (let p = 0; p < N; p++) {
      const a = A[p], i = p * 4;
      if (a <= 0.004) { px[i + 3] = 0; continue; }
      if (a < 0.98) for (let ch = 0; ch < 3; ch++) px[i + ch] = Math.max(0, Math.min(255, (px[i + ch] - (1 - a) * bg[ch]) / a));
      px[i + 3] = Math.round(Math.min(px[i + 3], a * 255));
      if (px[i + 3] > 30) { const xx = p % w, yy = (p / w) | 0; if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy < y0) y0 = yy; if (yy > y1) y1 = yy; }
    }
    // a cut that removed almost everything or almost nothing is not trustworthy
    const area = (x1 - x0 + 1) * (y1 - y0 + 1) / N;
    if (!(x1 > x0 && y1 > y0) || area < 0.06) return done(c, false);
    x.putImageData(d, 0, 0);
    const out = document.createElement('canvas'); out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
    out.getContext('2d').drawImage(c, -x0, -y0);
    return done(out, true);
  }

  /* ---------- drawing helpers ---------- */
  function rr(x, X, Y, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h); }
  // radial light that fades to a transparent copy of its own colour (fading to transparent black looks grey)
  function rgb(c) {
    if (c[0] === '#') { const n = parseInt(c.slice(1, 7), 16); return [n >> 16, (n >> 8) & 255, n & 255, 1]; }
    const m = c.match(/[\d.]+/g) || [0, 0, 0, 1]; return [+m[0], +m[1], +m[2], m[3] === undefined ? 1 : +m[3]];
  }
  function glow(x, cx, cy, r, c, a = 1) { const [R, G, B, A] = rgb(c), g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, `rgba(${R},${G},${B},${A})`); g.addColorStop(1, `rgba(${R},${G},${B},0)`); x.save(); x.globalAlpha = a; x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); x.restore(); }
  function paws(x, W, H, c, n = 16, s0 = 1) {
    x.save(); x.fillStyle = c;
    for (let i = 0; i < n; i++) {
      const px = (i * 397 + 120) % W, py = (i * 613 + 80) % H, s = (14 + (i % 4) * 6) * s0, rot = (i * 0.7) % 6.28;
      x.save(); x.translate(px, py); x.rotate(rot);
      x.beginPath(); x.ellipse(0, 0, s, s * 0.82, 0, 0, 7); x.fill();
      for (const [dx, dy] of [[-1, -1.35], [-0.38, -1.85], [0.38, -1.85], [1, -1.35]]) { x.beginPath(); x.ellipse(dx * s, dy * s, s * 0.32, s * 0.4, 0, 0, 7); x.fill(); }
      x.restore();
    }
    x.restore();
  }
  function wrap(x, text, max) {
    const out = [];
    String(text || '').split('\n').forEach(par => {
      let line = '';
      par.split(/\s+/).forEach(word => {
        const t = line ? line + ' ' + word : word;
        if (x.measureText(t).width > max && line) { out.push(line); line = word; } else line = t;
      });
      if (line) out.push(line);
    });
    return out;
  }
  // Fits text into maxW x maxLines by shrinking the font; returns the lines and size used.
  function fit(x, text, { size, weight = 700, font = BN, maxW, maxLines = 2, min = 22 }) {
    let s = size, lines;
    for (;;) { x.font = `${weight} ${s}px ${font}`; lines = wrap(x, text, maxW); if ((lines.length <= maxLines && lines.every(l => x.measureText(l).width <= maxW)) || s <= min) break; s = Math.round(s * 0.92); }
    if (lines.length > maxLines) { lines = lines.slice(0, maxLines); lines[maxLines - 1] = lines[maxLines - 1].replace(/\s*\S*$/, '') + '…'; }
    return { lines, size: s };
  }
  function text(x, str, X, Y, o) {
    const r = fit(x, str, o), lh = r.size * (o.lh || 1.18);
    x.save(); x.font = `${o.weight || 700} ${r.size}px ${o.font || BN}`; x.textAlign = o.align || 'left'; x.textBaseline = 'top'; x.fillStyle = o.color || '#fff';
    if (o.shadow) { x.shadowColor = o.shadow; x.shadowBlur = r.size * 0.35; x.shadowOffsetY = r.size * 0.06; }
    r.lines.forEach((l, i) => x.fillText(l, X, Y + i * lh));
    x.restore();
    return { h: r.lines.length * lh, size: r.size, w: Math.max(...r.lines.map(l => { x.font = `${o.weight || 700} ${r.size}px ${o.font || BN}`; return x.measureText(l).width; })) };
  }
  const isBn = s => /[\u0980-\u09FF]/.test(s || '');
  const fnt = s => isBn(s) ? BN : EN;
  const tk = n => '৳' + Math.round(Number(n) || 0).toLocaleString('en-IN');
  const offOf = p => p && +p.old > +p.price ? Math.round((1 - p.price / p.old) * 100) : 0;

  function drawProduct(x, pimg, cx, cy, maxW, maxH, o = {}) {
    if (!pimg) return null;
    const cut = cutout(pimg), src = cut.c;
    const k = Math.min(maxW / src.width, Math.max(10, maxH) / src.height), w = src.width * k, h = src.height * k, X = cx - w / 2, Y = o.bottom != null ? o.bottom - h : cy - h / 2;
    cy = Y + h / 2;
    if (!cut.cut) { // photo with its own background: put it on a rounded white card
      const pad = Math.min(w, h) * 0.06;
      x.save(); x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 60; x.shadowOffsetY = 26; x.fillStyle = '#fff'; rr(x, X - pad, Y - pad, w + pad * 2, h + pad * 2, pad * 1.6); x.fill(); x.restore();
      x.save(); rr(x, X, Y, w, h, pad); x.clip(); x.drawImage(src, X, Y, w, h); x.restore();
      return { X, Y, w, h };
    }
    if (o.floor !== false) { // soft contact shadow
      x.save(); x.translate(cx, Y + h * 0.985); x.scale(1, 0.16);
      const g = x.createRadialGradient(0, 0, 0, 0, 0, w * 0.55); g.addColorStop(0, o.shadowCol || 'rgba(0,0,0,.45)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = g; x.beginPath(); x.arc(0, 0, w * 0.55, 0, 7); x.fill(); x.restore();
    }
    if (o.glow) glow(x, cx, cy, Math.max(w, h) * 0.75, o.glow, 0.9);
    if (o.reflect) { // mirror reflection under the product
      x.save(); x.globalAlpha = 0.18; x.translate(0, Y + h * 2); x.scale(1, -1);
      x.drawImage(src, X, Y + h * 0.0, w, h); x.restore();
      x.save(); const g = x.createLinearGradient(0, Y + h, 0, Y + h * 1.45); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, o.reflectBg || '#fff');
      x.fillStyle = g; x.fillRect(X - 10, Y + h, w + 20, h * 0.5); x.restore();
    }
    x.save(); x.shadowColor = o.drop || 'rgba(0,0,0,.28)'; x.shadowBlur = 40; x.shadowOffsetY = 18; x.drawImage(src, X, Y, w, h); x.restore();
    return { X, Y, w, h };
  }
  // the real product name + size, in small type, so a hook headline never hides what is being sold
  function nameLine(x, j, X, Y, maxW, size, color, align = 'left') {
    if (!j.p.name || j.head === j.p.name) return 0;
    return text(x, j.p.name + (j.p.size ? ' · ' + j.p.size : ''), X, Y, { size, weight: 600, font: fnt(j.p.name), color, maxW, maxLines: 1, align, min: size * 0.8 }).h;
  }
  function pill(x, str, X, Y, o) {
    x.save(); x.font = `${o.weight || 700} ${o.size}px ${o.font || fnt(str)}`;
    const w = x.measureText(str).width + o.size * 1.4, h = o.size * 1.9;
    const bx = o.align === 'center' ? X - w / 2 : o.align === 'right' ? X - w : X;
    if (o.shadow) { x.shadowColor = o.shadow; x.shadowBlur = 24; x.shadowOffsetY = 8; }
    x.fillStyle = o.bg; rr(x, bx, Y, w, h, h / 2); x.fill(); x.shadowColor = 'transparent';
    if (o.stroke) { x.strokeStyle = o.stroke; x.lineWidth = 2; x.stroke(); }
    x.fillStyle = o.color; x.textBaseline = 'middle'; x.textAlign = 'center'; x.fillText(str, bx + w / 2, Y + h / 2 + o.size * 0.04);
    x.restore(); return { w, h, X: bx };
  }
  function priceBlock(x, p, X, Y, o) {
    x.save(); x.textBaseline = 'alphabetic'; x.textAlign = o.align || 'left';
    x.font = `800 ${o.size}px ${EN}`; x.fillStyle = o.color;
    const ps = tk(p.price), pw = x.measureText(ps).width;
    x.fillText(ps, X, Y + o.size);
    if (+p.old > +p.price) {
      const s2 = o.size * 0.42; x.font = `600 ${s2}px ${EN}`; x.fillStyle = o.oldColor || o.color; x.globalAlpha = 0.7;
      const os = tk(p.old), ow = x.measureText(os).width;
      const ox = o.align === 'center' ? X + pw / 2 + 18 + ow / 2 : o.align === 'right' ? X - pw - 18 : X + pw + 18;
      x.textAlign = o.align === 'center' ? 'center' : o.align === 'right' ? 'right' : 'left';
      x.fillText(os, ox, Y + o.size * 0.62);
      const lx = x.textAlign === 'left' ? ox : x.textAlign === 'right' ? ox - ow : ox - ow / 2;
      x.strokeStyle = x.fillStyle; x.lineWidth = Math.max(2, s2 * 0.09); x.beginPath(); x.moveTo(lx - 3, Y + o.size * 0.62 - s2 * 0.32); x.lineTo(lx + ow + 3, Y + o.size * 0.62 - s2 * 0.32); x.stroke();
    }
    x.restore(); return o.size * 1.15;
  }
  // Product details instead of a price (the shop does not show prices on posters):
  // small rounded chips such as "3kg প্যাক", "১০০% অরিজিনাল", plus AI-picked benefits.
  function detailBlock(x, j, X, Y, o) {
    const list = (j.feats && j.feats.length ? j.feats : []).slice(0, 3);
    if (j.p.size && !list.some(f => f.includes(j.p.size))) list.unshift(j.p.size + ' প্যাক');
    if (list.length < 3) list.push('১০০% অরিজিনাল');
    if (list.length < 3) list.push('সারা দেশে হোম ডেলিভারি');
    const fs = Math.round(o.size * 0.36), ph = fs * 1.85, gap = fs * 0.45, maxW = o.maxW || x.canvas.width * 0.56;
    x.save(); x.font = `600 ${fs}px ${BN}`; x.textBaseline = 'middle';
    const items = list.slice(0, 3).map(t => { let s = '✓ ' + t; while (x.measureText(s).width > maxW - fs * 1.4 && s.length > 6) s = s.slice(0, -2); if (s !== '✓ ' + t) s += '…'; return { s, w: x.measureText(s).width + fs * 1.3 }; });
    // lay out in rows that fit maxW
    const rows = [[]]; let rw = 0;
    items.forEach(it => { if (rw && rw + gap + it.w > maxW) { rows.push([]); rw = 0; } rows[rows.length - 1].push(it); rw += (rw ? gap : 0) + it.w; });
    rows.slice(0, 2).forEach((row, ri) => {
      const total = row.reduce((a, it) => a + it.w, 0) + gap * (row.length - 1);
      let cx = o.align === 'center' ? X - total / 2 : o.align === 'right' ? X - total : X;
      const cy = Y + ri * (ph + gap);
      row.forEach(it => {
        x.globalAlpha = o.chipAlpha || 0.16; x.fillStyle = o.color; rr(x, cx, cy, it.w, ph, ph / 2); x.fill();
        x.globalAlpha = 1; x.strokeStyle = o.color; x.lineWidth = 1.5; x.globalAlpha = 0.45; x.stroke(); x.globalAlpha = 1;
        x.fillStyle = o.ink || o.color; x.textAlign = 'left'; x.fillText(it.s, cx + fs * 0.65, cy + ph / 2 + fs * 0.04);
        cx += it.w + gap;
      });
    });
    x.restore();
    return Math.min(rows.length, 2) * (ph + gap);
  }
  function starBadge(x, cx, cy, r, bg, l1, l2, ink = '#fff') {
    x.save(); x.translate(cx, cy); x.rotate(-0.18); x.fillStyle = bg; x.shadowColor = 'rgba(0,0,0,.3)'; x.shadowBlur = 22; x.shadowOffsetY = 8;
    x.beginPath(); const n = 18; for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * Math.PI * 2, rr2 = i % 2 ? r * 0.88 : r; x.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); } x.fill();
    x.shadowColor = 'transparent'; x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = `800 ${r * 0.56}px ${EN}`; x.fillText(l1, 0, -r * 0.12);
    x.font = `700 ${r * 0.26}px ${fnt(l2)}`; x.fillText(l2, 0, r * 0.38);
    x.restore();
  }
  async function logo(x, X, Y, s) { const l = await loadImg(LOGO); if (l) x.drawImage(l, X, Y, s, s * l.height / l.width); }
  function footer(x, W, H, j, o) {
    const fh = Math.round(H * (H > W * 1.4 ? 0.055 : 0.075)), y = H - fh;
    x.save(); x.fillStyle = o.bg; x.fillRect(0, y, W, fh);
    const s = fh * 0.34; x.fillStyle = o.color; x.textBaseline = 'middle';
    x.font = `700 ${s}px ${EN}`; x.textAlign = 'left'; x.fillText('☎ ' + (j.shop.phone || ''), W * 0.05, y + fh / 2);
    x.textAlign = 'right'; x.font = `600 ${s}px ${EN}`; x.fillText(j.shop.site || 'smartpetshopbd.pages.dev', W * 0.95, y + fh / 2);
    x.restore(); return fh;
  }

  /* ---------- styles ---------- */
  const PAINT = {
    async studio(x, W, H, j, pi) {
      const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#fdf2f6'); g.addColorStop(0.62, '#f6e7ee'); g.addColorStop(1, '#ead4df'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      glow(x, W * 0.78, H * 0.18, W * 0.55, 'rgba(255,61,139,.22)'); glow(x, W * 0.1, H * 0.85, W * 0.5, 'rgba(247,198,75,.25)');
      const tall = H / W > 1.15, top = H * (tall ? 0.05 : 0.06), L = W * 0.07, off = offOf(j.p);
      await logo(x, L, top, W * 0.1);
      pill(x, (j.p.brand || 'ORIGINAL').toUpperCase(), W - L, top + 6, { size: W * 0.024, bg: '#2a1330', color: '#fff', align: 'right', font: EN });
      const fh = H * (H / W > 1.4 ? 0.055 : 0.075);
      const podium = (cx, cy, pw) => {
        x.save(); const pg = x.createLinearGradient(0, cy, 0, cy + W * 0.1); pg.addColorStop(0, '#ffffff'); pg.addColorStop(1, '#ecd3df');
        x.fillStyle = pg; x.beginPath(); x.ellipse(cx, cy + W * 0.05, pw / 2, pw * 0.08, 0, 0, 7); x.fill(); x.fillRect(cx - pw / 2, cy, pw, W * 0.05);
        x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(cx, cy, pw / 2, pw * 0.08, 0, 0, 7); x.fill(); x.restore();
      };
      if (!tall) { // square: text on the left, product on a podium on the right
        let y = top + W * 0.17;
        y += text(x, j.head, L, y, { size: W * 0.066, weight: 800, font: fnt(j.head), color: '#2a1330', maxW: W * 0.45, maxLines: 4, lh: 1.1 }).h + W * 0.015;
        if (j.sub) y += text(x, j.sub, L, y, { size: W * 0.029, weight: 500, font: fnt(j.sub), color: '#6b4a5c', maxW: W * 0.43, maxLines: 3 }).h + W * 0.015;
        nameLine(x, j, L, y, W * 0.43, W * 0.024, '#9a7a8a');
        const pcy = H - fh - W * 0.12, pcx = W * 0.72;
        podium(pcx, pcy, W * 0.44);
        drawProduct(x, pi, pcx, 0, W * 0.4, pcy - top - W * 0.16, { bottom: pcy + W * 0.02, shadowCol: 'rgba(80,20,60,.35)' });
        if (off) starBadge(x, W * 0.9, top + W * 0.2, W * 0.07, '#ff3d8b', off + '%', 'ছাড়');
        const py = H - fh - W * 0.235;
        detailBlock(x, j, L, py, { size: W * 0.068, color: '#e8336f', maxW: W * 0.44 });
        pill(x, j.tag || 'অর্ডার করুন →', L, py + W * 0.1, { size: W * 0.028, bg: '#2a1330', color: '#fff', shadow: 'rgba(42,19,48,.35)' });
      } else {
        let y = top + W * 0.14;
        y += text(x, j.head, L, y, { size: W * 0.08, weight: 800, font: fnt(j.head), color: '#2a1330', maxW: W * 0.86, maxLines: 2, lh: 1.1 }).h + W * 0.012;
        if (j.sub) y += text(x, j.sub, L, y, { size: W * 0.035, weight: 500, font: fnt(j.sub), color: '#6b4a5c', maxW: W * 0.82, maxLines: 2 }).h + W * 0.01;
        y += nameLine(x, j, L, y, W * 0.86, W * 0.026, '#9a7a8a');
        const pcy = H - fh - W * 0.22;
        podium(W / 2, pcy, W * 0.66);
        drawProduct(x, pi, W / 2, 0, W * 0.62, pcy - y - W * 0.06, { bottom: pcy + W * 0.025, shadowCol: 'rgba(80,20,60,.35)' });
        if (off) starBadge(x, W * 0.85, y + W * 0.12, W * 0.085, '#ff3d8b', off + '%', 'ছাড়');
        const ry = pcy + W * 0.085;
        detailBlock(x, j, L, ry, { size: W * 0.07, color: '#e8336f', oldColor: '#6b4a5c' });
        pill(x, j.tag || 'অর্ডার করুন →', W - L, ry + W * 0.008, { size: W * 0.03, bg: '#2a1330', color: '#fff', align: 'right', shadow: 'rgba(42,19,48,.35)' });
      }
      footer(x, W, H, j, { bg: '#2a1330', color: '#ffe7f1' });
    },
    async noir(x, W, H, j, pi) {
      x.fillStyle = '#0b0906'; x.fillRect(0, 0, W, H);
      glow(x, W / 2, H * 0.45, W * 0.7, 'rgba(247,198,75,.28)'); glow(x, W * 0.9, H * 0.05, W * 0.4, 'rgba(255,215,130,.15)');
      const gold = x.createLinearGradient(0, 0, W, H); gold.addColorStop(0, '#8a6320'); gold.addColorStop(0.45, '#f7d77a'); gold.addColorStop(1, '#a8782a');
      x.strokeStyle = gold; x.lineWidth = 3; x.strokeRect(W * 0.035, W * 0.035, W - W * 0.07, H - W * 0.07);
      x.lineWidth = 1; x.strokeRect(W * 0.05, W * 0.05, W - W * 0.1, H - W * 0.1);
      const tall = H / W > 1.15, top = H * (tall ? 0.07 : 0.06);
      await logo(x, W / 2 - W * 0.05, top, W * 0.1);
      x.save(); x.fillStyle = gold; x.font = `600 ${W * 0.022}px ${EN}`; x.textAlign = 'center'; x.letterSpacing = '6px';
      x.fillText(((j.p.brand || 'premium') + ' · premium collection').toUpperCase(), W / 2, top + W * 0.15); x.restore();
      const pTop = top + W * 0.18, pH = H * (H / W > 1.4 ? 0.42 : tall ? 0.4 : 0.34);
      drawProduct(x, pi, W / 2, pTop + pH / 2, W * 0.6, pH, { glow: 'rgba(247,215,122,.35)', shadowCol: 'rgba(0,0,0,.8)', drop: 'rgba(0,0,0,.6)' });
      let y = pTop + pH + W * 0.03;
      y += text(x, j.head, W / 2, y, { size: W * (tall ? 0.066 : 0.056), weight: 800, font: fnt(j.head), color: '#f7e3a8', maxW: W * 0.8, maxLines: 2, align: 'center', lh: 1.1 }).h + W * 0.01;
      if (j.sub && tall) y += text(x, j.sub, W / 2, y, { size: W * 0.032, weight: 500, font: fnt(j.sub), color: '#cdb98a', maxW: W * 0.76, maxLines: 1, align: 'center' }).h + W * 0.01;
      y += nameLine(x, j, W / 2, y, W * 0.76, W * 0.024, '#a89470', 'center') + W * 0.008;
      detailBlock(x, j, W / 2, y, { size: W * 0.064, color: '#f7d77a', align: 'center', maxW: W * 0.82 });
      const off = offOf(j.p); if (off) starBadge(x, W * 0.82, pTop + W * 0.06, W * 0.075, '#f7d77a', off + '%', 'ছাড়', '#1a1206');
      x.save(); x.fillStyle = '#cdb98a'; x.font = `600 ${W * 0.024}px ${EN}`; x.textAlign = 'center';
      x.fillText('☎ ' + (j.shop.phone || '') + '   ·   ' + (j.shop.site || ''), W / 2, H - W * 0.075); x.restore();
    },
    async burst(x, W, H, j, pi) {
      const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ff1f6b'); g.addColorStop(1, '#ff8a00'); x.fillStyle = g; x.fillRect(0, 0, W, H);
      x.save(); x.translate(W / 2, H * 0.52); for (let i = 0; i < 28; i++) { x.rotate(Math.PI / 14); x.fillStyle = i % 2 ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.04)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(W * 1.2, -W * 0.12); x.lineTo(W * 1.2, W * 0.12); x.fill(); } x.restore();
      const tall = H / W > 1.15, slabY = tall ? H - W * 0.34 : H - W * 0.3;
      x.save(); x.fillStyle = '#ffe14d'; x.beginPath(); x.moveTo(0, slabY + W * 0.06); x.lineTo(W, slabY - W * 0.06); x.lineTo(W, H); x.lineTo(0, H); x.fill(); x.restore();
      const top = H * 0.05, L = W * 0.06; await logo(x, L, top, W * 0.1);
      const off = offOf(j.p);
      pill(x, off ? 'মেগা অফার' : 'হট ডিল', W - L, top + 6, { size: W * 0.03, bg: '#ffe14d', color: '#b0123f', align: 'right' });
      let y = top + W * 0.13;
      y += text(x, j.head, W / 2, y, { size: W * (tall ? 0.088 : 0.072), weight: 800, font: fnt(j.head), color: '#fff', maxW: W * 0.88, maxLines: 2, align: 'center', lh: 1.05, shadow: 'rgba(120,0,40,.45)' }).h;
      if (j.sub && tall) y += text(x, j.sub, W / 2, y + 6, { size: W * 0.034, weight: 600, font: fnt(j.sub), color: '#fff4d6', maxW: W * 0.82, maxLines: 1, align: 'center' }).h;
      y += nameLine(x, j, W / 2, y + 6, W * 0.8, W * 0.025, '#fff1e0', 'center') + W * 0.02;
      const bottom = slabY + W * 0.05;
      drawProduct(x, pi, W * 0.5, 0, W * 0.6, bottom - y, { bottom, shadowCol: 'rgba(90,0,30,.5)' });
      if (off) starBadge(x, W * 0.83, y + (bottom - y) * 0.3, W * 0.1, '#ffe14d', off + '%', 'ছাড়', '#b0123f');
      const py = H - W * 0.2;
      detailBlock(x, j, L, py, { size: W * 0.085, color: '#b0123f', oldColor: '#5c0a20' });
      pill(x, j.tag || 'এখনই অর্ডার', W - L, py + W * 0.02, { size: W * 0.032, bg: '#b0123f', color: '#fff', align: 'right', shadow: 'rgba(0,0,0,.25)' });
      x.save(); x.fillStyle = '#5c0a20'; x.font = `700 ${W * 0.024}px ${EN}`; x.fillText('☎ ' + (j.shop.phone || '') + '  ·  ' + (j.shop.site || ''), L, H - W * 0.04); x.restore();
    },
    async pastel(x, W, H, j, pi) {
      x.fillStyle = '#fff6ec'; x.fillRect(0, 0, W, H);
      glow(x, W * 0.88, H * 0.12, W * 0.5, '#ffd3e3'); glow(x, W * 0.05, H * 0.6, W * 0.45, '#d9f2ea'); glow(x, W * 0.7, H * 0.95, W * 0.5, '#ffe9b0');
      paws(x, W, H, 'rgba(232,51,111,.07)', 18, W / 1080);
      const top = H * 0.06, L = W * 0.07; await logo(x, L, top, W * 0.1);
      x.save(); x.fillStyle = '#e8336f'; x.font = `700 ${W * 0.026}px ${EN}`; x.textAlign = 'right'; x.fillText('♥ ' + (j.p.brand || 'Smart Pet Shop'), W - L, top + W * 0.05); x.restore();
      const tall = H / W, cardY = top + W * 0.14, cardH = H * (tall > 1.4 ? 0.46 : tall > 1.15 ? 0.44 : 0.4);
      x.save(); x.shadowColor = 'rgba(232,51,111,.18)'; x.shadowBlur = 60; x.shadowOffsetY = 20; x.fillStyle = '#ffffff'; rr(x, L, cardY, W - L * 2, cardH, W * 0.06); x.fill(); x.restore();
      glow(x, W / 2, cardY + cardH * 0.55, cardH * 0.55, 'rgba(255,211,227,.7)');
      drawProduct(x, pi, W / 2, cardY + cardH / 2, W * 0.6, cardH * 0.82, { shadowCol: 'rgba(232,51,111,.25)' });
      const off = offOf(j.p); if (off) starBadge(x, W - L - W * 0.06, cardY + W * 0.06, W * 0.07, '#e8336f', off + '%', 'ছাড়');
      let y = cardY + cardH + W * 0.04;
      y += text(x, j.head, L, y, { size: W * 0.068, weight: 800, font: fnt(j.head), color: '#3a1d2c', maxW: W * 0.86, maxLines: 2, lh: 1.1 }).h + W * 0.008;
      if (j.sub) y += text(x, j.sub, L, y, { size: W * 0.032, weight: 500, font: fnt(j.sub), color: '#7a5a68', maxW: W * 0.86, maxLines: tall > 1.15 ? 2 : 1 }).h;
      y += nameLine(x, j, L, y + 4, W * 0.86, W * 0.024, '#a08090');
      const fh = H * (tall > 1.4 ? 0.055 : 0.075), py = Math.max(y + W * 0.02, H - fh - W * 0.13);
      detailBlock(x, j, L, py, { size: W * 0.066, color: '#e8336f', oldColor: '#7a5a68' });
      pill(x, j.tag || 'অর্ডার করুন ♥', W - L, py + 4, { size: W * 0.03, bg: '#e8336f', color: '#fff', align: 'right', shadow: 'rgba(232,51,111,.35)' });
      footer(x, W, H, j, { bg: '#3a1d2c', color: '#ffe7f1' });
    },
    async split(x, W, H, j, pi) {
      x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H);
      const tall = H / W, horiz = tall > 1.15; // tall sizes: panel at the bottom
      const pg = x.createLinearGradient(0, 0, W, H); pg.addColorStop(0, '#3b1d8f'); pg.addColorStop(1, '#7b2ff7');
      x.fillStyle = pg; x.beginPath();
      if (horiz) { x.moveTo(0, H * 0.58); x.lineTo(W, H * 0.5); x.lineTo(W, H); x.lineTo(0, H); }
      else { x.moveTo(0, 0); x.lineTo(W * 0.5, 0); x.lineTo(W * 0.4, H); x.lineTo(0, H); }
      x.fill();
      paws(x, W, H, 'rgba(59,29,143,.05)', 10, W / 1080);
      const L = W * 0.06;
      if (horiz) {
        await logo(x, L, H * 0.04, W * 0.1);
        drawProduct(x, pi, W / 2, H * 0.29, W * 0.7, H * 0.4, { reflect: false, shadowCol: 'rgba(59,29,143,.3)' });
        let y = H * 0.6;
        x.save(); x.fillStyle = '#2ee6c1'; x.font = `700 ${W * 0.026}px ${EN}`; x.fillText((j.p.brand || 'NEW ARRIVAL').toUpperCase(), L, y); x.restore(); y += W * 0.05;
        y += text(x, j.head, L, y, { size: W * 0.075, weight: 800, font: fnt(j.head), color: '#fff', maxW: W * 0.88, maxLines: 2, lh: 1.08 }).h + W * 0.01;
        if (j.sub) y += text(x, j.sub, L, y, { size: W * 0.032, weight: 500, font: fnt(j.sub), color: '#ddd3ff', maxW: W * 0.86, maxLines: 2 }).h;
        y += nameLine(x, j, L, y + 4, W * 0.86, W * 0.024, '#b9a8f0');
        const py = H - W * 0.24;
        detailBlock(x, j, L, py, { size: W * 0.075, color: '#2ee6c1', oldColor: '#ddd3ff' });
        pill(x, j.tag || 'অর্ডার করুন', W - L, py + 6, { size: W * 0.03, bg: '#2ee6c1', color: '#1c0d4a', align: 'right' });
      } else {
        await logo(x, L, H * 0.06, W * 0.09);
        let y = H * 0.2;
        x.save(); x.fillStyle = '#2ee6c1'; x.font = `700 ${W * 0.022}px ${EN}`; x.fillText((j.p.brand || 'NEW ARRIVAL').toUpperCase(), L, y); x.restore(); y += W * 0.045;
        y += text(x, j.head, L, y, { size: W * 0.06, weight: 800, font: fnt(j.head), color: '#fff', maxW: W * 0.37, maxLines: 4, lh: 1.08 }).h + W * 0.015;
        if (j.sub) y += text(x, j.sub, L, y, { size: W * 0.027, weight: 500, font: fnt(j.sub), color: '#ddd3ff', maxW: W * 0.35, maxLines: 3 }).h + W * 0.01;
        nameLine(x, j, L, y, W * 0.35, W * 0.022, '#b9a8f0');
        detailBlock(x, j, L, H * 0.62, { size: W * 0.062, color: '#2ee6c1', maxW: W * 0.36 });
        pill(x, j.tag || 'অর্ডার করুন', L, H * 0.62 + W * 0.15, { size: W * 0.027, bg: '#2ee6c1', color: '#1c0d4a' });
        drawProduct(x, pi, W * 0.7, H * 0.47, W * 0.5, H * 0.66, { reflect: true, reflectBg: '#ffffff', shadowCol: 'rgba(59,29,143,.3)' });
      }
      const off = offOf(j.p); if (off) starBadge(x, W * 0.88, H * 0.1, W * 0.07, '#ff3d8b', off + '%', 'ছাড়');
      x.save(); x.fillStyle = horiz ? '#ddd3ff' : '#3b1d8f'; x.font = `700 ${W * 0.022}px ${EN}`; x.textAlign = 'right';
      x.fillText('☎ ' + (j.shop.phone || '') + '  ·  ' + (j.shop.site || ''), W - L, H - W * 0.04); x.restore();
    },
    async aurora(x, W, H, j, pi) {
      x.fillStyle = '#0c0716'; x.fillRect(0, 0, W, H);
      glow(x, W * 0.15, H * 0.15, W * 0.7, 'rgba(255,61,139,.55)'); glow(x, W * 0.95, H * 0.35, W * 0.65, 'rgba(74,168,255,.5)'); glow(x, W * 0.5, H * 1.0, W * 0.8, 'rgba(139,92,255,.55)');
      const top = H * 0.06, L = W * 0.07; await logo(x, L, top, W * 0.1);
      pill(x, (j.p.brand || 'NEW').toUpperCase(), W - L, top + 6, { size: W * 0.024, bg: 'rgba(255,255,255,.12)', color: '#fff', align: 'right', stroke: 'rgba(255,255,255,.35)', font: EN });
      const tall = H / W, cy = top + W * 0.14, ch = H * (tall > 1.4 ? 0.5 : tall > 1.15 ? 0.47 : 0.44);
      x.save(); x.fillStyle = 'rgba(255,255,255,.08)'; x.strokeStyle = 'rgba(255,255,255,.28)'; x.lineWidth = 2; rr(x, L, cy, W - L * 2, ch, W * 0.05); x.fill(); x.stroke(); x.restore();
      drawProduct(x, pi, W / 2, cy + ch / 2, W * 0.62, ch * 0.84, { glow: 'rgba(255,255,255,.25)', shadowCol: 'rgba(0,0,0,.6)' });
      const off = offOf(j.p); if (off) starBadge(x, W - L - W * 0.05, cy + W * 0.05, W * 0.075, '#ff3d8b', off + '%', 'ছাড়');
      let y = cy + ch + W * 0.04;
      y += text(x, j.head, L, y, { size: W * 0.07, weight: 800, font: fnt(j.head), color: '#fff', maxW: W * 0.86, maxLines: 2, lh: 1.1 }).h + W * 0.008;
      if (j.sub) y += text(x, j.sub, L, y, { size: W * 0.032, weight: 500, font: fnt(j.sub), color: '#cfc4ff', maxW: W * 0.86, maxLines: 1 }).h;
      y += nameLine(x, j, L, y + 4, W * 0.86, W * 0.024, '#a99ee0');
      const py = Math.max(y + W * 0.02, H - W * 0.2);
      detailBlock(x, j, L, py, { size: W * 0.07, color: '#f7c64b', oldColor: '#cfc4ff' });
      x.save(); const cg = x.createLinearGradient(W * 0.6, 0, W, 0); cg.addColorStop(0, '#ff3d8b'); cg.addColorStop(1, '#8b5cff');
      pill(x, j.tag || 'অর্ডার করুন →', W - L, py + 4, { size: W * 0.03, bg: cg, color: '#fff', align: 'right', shadow: 'rgba(255,61,139,.4)' }); x.restore();
      x.save(); x.fillStyle = 'rgba(255,255,255,.75)'; x.font = `600 ${W * 0.024}px ${EN}`; x.fillText('☎ ' + (j.shop.phone || '') + '  ·  ' + (j.shop.site || ''), L, H - W * 0.045); x.restore();
    },
    async scene(x, W, H, j, pi) {
      const b = await loadImg(j.bg);
      if (b) { const k = Math.max(W / b.width, H / b.height); x.drawImage(b, (W - b.width * k) / 2, (H - b.height * k) / 2, b.width * k, b.height * k); }
      else return PAINT.aurora(x, W, H, j, pi);
      const vg = x.createLinearGradient(0, 0, 0, H); vg.addColorStop(0, 'rgba(0,0,0,.55)'); vg.addColorStop(0.3, 'rgba(0,0,0,.05)'); vg.addColorStop(0.62, 'rgba(0,0,0,.05)'); vg.addColorStop(1, 'rgba(0,0,0,.78)');
      x.fillStyle = vg; x.fillRect(0, 0, W, H);
      const top = H * 0.05, L = W * 0.06; await logo(x, L, top, W * 0.1);
      let y = top + W * 0.13;
      y += text(x, j.head, L, y, { size: W * 0.078, weight: 800, font: fnt(j.head), color: '#fff', maxW: W * 0.88, maxLines: 2, lh: 1.08, shadow: 'rgba(0,0,0,.6)' }).h;
      const tall = H / W, bottom = H - W * (tall > 1.4 ? 0.36 : 0.3);
      drawProduct(x, pi, W / 2, (y + bottom) / 2 + W * 0.02, W * 0.62, bottom - y - W * 0.02, { shadowCol: 'rgba(0,0,0,.65)', drop: 'rgba(0,0,0,.5)' });
      const off = offOf(j.p); if (off) starBadge(x, W * 0.84, y + W * 0.1, W * 0.08, '#ff3d8b', off + '%', 'ছাড়');
      let by = bottom + W * 0.03;
      if (j.sub) by += text(x, j.sub, L, by, { size: W * 0.032, weight: 600, font: fnt(j.sub), color: '#fff', maxW: W * 0.88, maxLines: 1, shadow: 'rgba(0,0,0,.6)' }).h + W * 0.01;
      by += nameLine(x, j, L, by, W * 0.88, W * 0.024, 'rgba(255,255,255,.8)');
      detailBlock(x, j, L, by, { size: W * 0.075, color: '#ffd76a', oldColor: '#fff' });
      pill(x, j.tag || 'অর্ডার করুন →', W - L, by + 6, { size: W * 0.03, bg: '#ff3d8b', color: '#fff', align: 'right', shadow: 'rgba(0,0,0,.35)' });
      x.save(); x.fillStyle = 'rgba(255,255,255,.85)'; x.font = `600 ${W * 0.024}px ${EN}`; x.fillText('☎ ' + (j.shop.phone || '') + '  ·  ' + (j.shop.site || ''), L, H - W * 0.04); x.restore();
    },
  };

  async function render(canvas, job) {
    await fonts();
    const [W, H] = SIZES[job.size] || SIZES.post;
    canvas.width = W; canvas.height = H;
    const x = canvas.getContext('2d'); x.clearRect(0, 0, W, H);
    const j = Object.assign({ shop: {} }, job);
    j.p = Object.assign({ name: '', price: 0 }, job.p || {});
    j.head = j.head || j.p.name; j.shop = Object.assign({ phone: '01993-494578', site: 'smartpetshopbd.pages.dev' }, j.shop || {});
    const style = PAINT[j.style] ? j.style : 'studio';
    const pi = await loadImg(j.p.image);
    if (!pi && j.p.image && !j.allowNoPhoto) throw new Error('প্রোডাক্টের ছবি লোড হলো না');
    await PAINT[style](x, W, H, j, pi);
    return canvas;
  }
  window.PosterEngine = { SIZES, STYLES, render, loadImg, fonts, cutout };
})();
