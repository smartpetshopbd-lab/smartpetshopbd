/* Design & Video Studio: poster maker, layer editor, product background removal, batch posters, short reel export.
   The canvas stays in view (beside the tools on a computer, pinned on top on a phone) so every change is seen at once. */
'use strict';
(function () {
  const S = () => window.SPSB;
  const SIZES = { post: [1080, 1080, 'পোস্ট ১:১'], portrait: [1080, 1350, 'পোর্ট্রেট ৪:৫'], story: [1080, 1920, 'স্টোরি/রিল ৯:১৬'], cover: [1640, 624, 'ফেসবুক কভার'] };
  /* ---- fonts (Google Fonts, loaded only when the studio opens) ---- */
  const FONTS = [
    ['Hind Siliguri', 'বাংলা · হিন্দ শিলিগুড়ি'], ['Baloo Da 2', 'বাংলা · বালু (গোল)'], ['Anek Bangla', 'বাংলা · অনেক (মডার্ন)'], ['Noto Serif Bengali', 'বাংলা · নোটো সেরিফ'],
    ['Tiro Bangla', 'বাংলা · তিরো (ক্লাসিক)'], ['Galada', 'বাংলা · গালাদা (হাতের লেখা)'], ['Atma', 'বাংলা · আত্মা (মজার)'], ['Mina', 'বাংলা · মিনা'], ['Noto Sans Bengali', 'বাংলা · নোটো স্যান্স'],
    ['Sora', 'English · Sora'], ['Poppins', 'English · Poppins'], ['Montserrat', 'English · Montserrat'], ['Playfair Display', 'English · Playfair (luxury)'], ['Oswald', 'English · Oswald (tall)'],
    ['Bebas Neue', 'English · Bebas Neue (BIG)'], ['Lobster', 'English · Lobster'], ['Pacifico', 'English · Pacifico'], ['Dancing Script', 'English · Dancing Script'],
  ];
  let fontsLinked = false;
  function linkFonts() {
    if (fontsLinked) return; fontsLinked = true;
    const fam = FONTS.map(([f]) => 'family=' + f.replace(/ /g, '+') + (/Lobster|Pacifico|Bebas|Galada|Atma/.test(f) ? '' : ':wght@400;700' + (/Hind|Baloo|Anek|Sora|Poppins|Montserrat|Mina|Noto Sans/.test(f) ? ';800' : ''))).join('&');
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?' + fam + '&display=swap'; document.head.appendChild(l);
  }
  const fstack = f => `"${f}","Hind Siliguri","Sora",sans-serif`;
  const ensureFont = (f, w) => document.fonts && document.fonts.load ? Promise.race([document.fonts.load(`${w || 700} 40px "${f}"`, 'অআ Aa'), new Promise(r => setTimeout(r, 2500))]).catch(() => {}) : Promise.resolve();

  const imgCache = {};
  const loadImg = src => imgCache[src] || (imgCache[src] = new Promise(res => { if (!src) return res(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));

  /* ---- templates: background painters + default text colours ---- */
  function blob(x, cx, cy, r, c) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
  function ring(x, cx, cy, r, c) { x.strokeStyle = c; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.beginPath(); x.arc(cx, cy, r * 1.15, 0, 7); x.setLineDash([6, 14]); x.stroke(); x.setLineDash([]); }
  function round(x, X, Y, w, h, r, c) { x.fillStyle = c; x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, r) : x.rect(X, Y, w, h); x.fill(); }
  function paws(x, W, H, c) { x.fillStyle = c; for (let i = 0; i < 14; i++) { const px = (i * 397) % W, py = (i * 613) % H, s = 18 + (i % 4) * 6; x.beginPath(); x.ellipse(px, py, s, s * .8, 0, 0, 7); for (const [dx, dy] of [[-1.1, -1.3], [-.4, -1.8], [.4, -1.8], [1.1, -1.3]]) x.ellipse(px + dx * s, py + dy * s, s * .38, s * .45, 0, 0, 7); x.fill(); } }
  function leaf(x, cx, cy, s, rot, c) { x.save(); x.translate(cx, cy); x.rotate(rot); x.fillStyle = c; x.beginPath(); x.moveTo(0, -s); x.quadraticCurveTo(s * .7, 0, 0, s); x.quadraticCurveTo(-s * .7, 0, 0, -s); x.fill(); x.strokeStyle = 'rgba(255,255,255,.35)'; x.lineWidth = s * .04; x.beginPath(); x.moveTo(0, -s * .9); x.lineTo(0, s * .9); x.stroke(); x.restore(); }
  function podium(x, W, H, top, bot) { const cx = W / 2, cy = H * .72, rx = Math.min(W, H) * .36, ry = rx * .16; const g = x.createLinearGradient(0, cy, 0, cy + ry * 2.4); g.addColorStop(0, top); g.addColorStop(1, bot); x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy + ry * 1.2, rx, ry, 0, 0, 7); x.fill(); x.fillRect(cx - rx, cy, rx * 2, ry * 1.2); x.fillStyle = top; x.beginPath(); x.ellipse(cx, cy, rx, ry, 0, 0, 7); x.fill(); }
  const TPL = {
    cream: { name: 'ক্রিম (Amarpet স্টাইল)', ink: '#2a1330', acc: '#e8336f', bg(x, W, H) { x.fillStyle = '#fff4ea'; x.fillRect(0, 0, W, H); blob(x, W * .85, H * .2, W * .4, '#ffd6e5'); blob(x, W * .1, H * .9, W * .35, '#ffe9b0'); paws(x, W, H, 'rgba(232,51,111,.05)'); } },
    mint: { name: 'মিন্ট ফ্রেশ (Arogga স্টাইল)', ink: '#063b36', acc: '#0f9f8f', bg(x, W, H) { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#e9fbf6'); g.addColorStop(1, '#c9f1e8'); x.fillStyle = g; x.fillRect(0, 0, W, H); blob(x, W * .8, H * .3, W * .45, 'rgba(20,184,166,.25)'); leaf(x, W * .08, H * .5, W * .07, -.5, '#34d399'); leaf(x, W * .92, H * .62, W * .08, .6, '#10b981'); leaf(x, W * .86, H * .12, W * .05, 1.2, '#6ee7b7'); } },
    studio: { name: 'স্টুডিও পোডিয়াম', ink: '#1f2937', acc: '#7c3aed', bg(x, W, H) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f5f3ff'); g.addColorStop(1, '#e9e4ff'); x.fillStyle = g; x.fillRect(0, 0, W, H); blob(x, W * .5, H * .45, W * .45, 'rgba(255,255,255,.9)'); podium(x, W, H, '#ffffff', '#ddd6fe'); } },
    peach: { name: 'পিচ', ink: '#4a1d12', acc: '#ea580c', bg(x, W, H) { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#fff1e6'); g.addColorStop(1, '#ffd9bf'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(234,88,12,.08)'; x.beginPath(); x.arc(W, 0, W * .55, 0, 7); x.fill(); x.beginPath(); x.arc(0, H, W * .4, 0, 7); x.fill(); } },
    glow: { name: 'গ্লো', ink: '#ffffff', acc: '#f7c64b', bg(x, W, H) { const g = x.createRadialGradient(W * .5, H * .45, 10, W * .5, H * .5, Math.max(W, H) * .75); g.addColorStop(0, '#5b1d6b'); g.addColorStop(.5, '#2a0f3d'); g.addColorStop(1, '#0c0716'); x.fillStyle = g; x.fillRect(0, 0, W, H); ring(x, W * .5, H * .45, Math.min(W, H) * .34, 'rgba(247,198,75,.35)'); } },
    sunset: { name: 'সানসেট', ink: '#ffffff', acc: '#fff3c4', bg(x, W, H) { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ff3d8b'); g.addColorStop(1, '#f7a24b'); x.fillStyle = g; x.fillRect(0, 0, W, H); blob(x, W * .5, H * .42, W * .42, 'rgba(255,255,255,.35)'); } },
    ocean: { name: 'ওশান', ink: '#ffffff', acc: '#a5f3fc', bg(x, W, H) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0e7490'); g.addColorStop(1, '#1e3a8a'); x.fillStyle = g; x.fillRect(0, 0, W, H); blob(x, W * .5, H * .45, W * .4, 'rgba(165,243,252,.28)'); x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 4; for (let i = 0; i < 6; i++) { x.beginPath(); for (let k = 0; k <= W; k += 20) x.lineTo(k, H * (.8 + i * .03) + Math.sin(k / 70 + i) * 10); x.stroke(); } } },
    forest: { name: 'ফরেস্ট', ink: '#f0fdf4', acc: '#bef264', bg(x, W, H) { x.fillStyle = '#14532d'; x.fillRect(0, 0, W, H); blob(x, W * .5, H * .45, W * .45, 'rgba(190,242,100,.22)'); for (let i = 0; i < 7; i++) leaf(x, (i * 211) % W, (i * 331) % H, W * (.04 + (i % 3) * .015), i, 'rgba(134,239,172,.25)'); } },
    sale: { name: 'সেল', ink: '#ffffff', acc: '#ffe14d', bg(x, W, H) { x.fillStyle = '#e11d48'; x.fillRect(0, 0, W, H); x.save(); x.translate(W / 2, H / 2); for (let i = 0; i < 24; i++) { x.rotate(Math.PI / 12); x.fillStyle = i % 2 ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(W, -60); x.lineTo(W, 60); x.fill(); } x.restore(); } },
    split: { name: 'স্প্লিট', ink: '#ffffff', acc: '#2ee6c1', bg(x, W, H) { x.fillStyle = '#f3f0ff'; x.fillRect(0, 0, W, H); x.fillStyle = '#3b1d8f'; x.beginPath(); x.moveTo(0, 0); x.lineTo(W * .62, 0); x.lineTo(W * .38, H); x.lineTo(0, H); x.fill(); } },
    royal: { name: 'রয়্যাল', ink: '#fef3c7', acc: '#fbbf24', bg(x, W, H) { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#3b0764'); g.addColorStop(1, '#1e1b4b'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.strokeStyle = 'rgba(251,191,36,.5)'; x.lineWidth = 3; x.strokeRect(W * .03, H * .03, W * .94, H * .94); blob(x, W * .5, H * .45, W * .4, 'rgba(251,191,36,.16)'); } },
    lux: { name: 'লাক্সারি', ink: '#f7e3a8', acc: '#f7c64b', bg(x, W, H) { x.fillStyle = '#0b0906'; x.fillRect(0, 0, W, H); const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#8a6320'); g.addColorStop(.5, '#f7e3a8'); g.addColorStop(1, '#8a6320'); x.fillStyle = g; x.fillRect(W * .06, H * .06, W * .88, 3); x.fillRect(W * .06, H * .94, W * .88, 3); blob(x, W * .5, H * .45, W * .38, 'rgba(247,198,75,.18)'); } },
    minimal: { name: 'মিনিমাল সাদা', ink: '#111827', acc: '#ef4444', bg(x, W, H) { x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H); x.fillStyle = '#f3f4f6'; x.beginPath(); x.arc(W * .5, H * .45, Math.min(W, H) * .36, 0, 7); x.fill(); } },
    berry: { name: 'বেরি', ink: '#ffffff', acc: '#fde047', bg(x, W, H) { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#be185d'); g.addColorStop(1, '#6d28d9'); x.fillStyle = g; x.fillRect(0, 0, W, H); paws(x, W, H, 'rgba(255,255,255,.06)'); blob(x, W * .5, H * .45, W * .4, 'rgba(255,255,255,.2)'); } },
    sky: { name: 'স্কাই', ink: '#0c4a6e', acc: '#0284c7', bg(x, W, H) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#e0f2fe'); g.addColorStop(1, '#bae6fd'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(255,255,255,.8)'; for (const [a, b, r] of [[.15, .15, .08], [.22, .13, .06], [.8, .2, .07], [.88, .22, .05]]) { x.beginPath(); x.arc(W * a, H * b, W * r, 0, 7); x.fill(); } } },
    kraft: { name: 'ক্রাফট', ink: '#3f2a14', acc: '#b45309', bg(x, W, H) { x.fillStyle = '#e8d5b5'; x.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(90,60,20,${(i % 7) / 120})`; x.fillRect((i * 997) % W, (i * 389) % H, 3, 3); } x.fillStyle = '#fff8ec'; round(x, W * .1, H * .14, W * .8, H * .62, 40, '#fff8ec'); } },
    night: { name: 'নাইট নিয়ন', ink: '#ffffff', acc: '#22d3ee', bg(x, W, H) { x.fillStyle = '#05010f'; x.fillRect(0, 0, W, H); blob(x, W * .2, H * .2, W * .5, 'rgba(236,72,153,.35)'); blob(x, W * .85, H * .8, W * .5, 'rgba(34,211,238,.3)'); x.strokeStyle = 'rgba(34,211,238,.7)'; x.lineWidth = 5; x.shadowColor = '#22d3ee'; x.shadowBlur = 25; x.beginPath(); x.arc(W * .5, H * .45, Math.min(W, H) * .33, 0, 7); x.stroke(); x.shadowBlur = 0; } },
  };

  /* ---- document model ---- */
  let D, cv, cx, sel = null, hits = [], CUTS = null, tab = 'edit';
  function caption(p) { const app = S(), st = app.ST.settings || {}; return p ? `${app.pname(p)}${p.size ? ' · ' + p.size : ''}\n\n✅ ১০০% অরিজিনাল প্রোডাক্ট\n🚚 সারা বাংলাদেশে হোম ডেলিভারি\n\n📞 অর্ডার করতে ইনবক্স করুন বা কল করুন: ${st.phone || ''}\n🌐 smartpetshopbd.pages.dev\n\n#SmartPetShopBD #PetShopDhaka #Mirpur` : ''; }
  function newDoc(p, tpl = 'cream', size = 'post') {
    const t = TPL[tpl] || TPL.cream, app = S(), BNF = fstack('Hind Siliguri'), ENF = fstack('Sora');
    const feat = p ? [p.size, p.brand ? p.brand + ' অরিজিনাল' : '১০০% অরিজিনাল'].filter(Boolean).join('  •  ') : '১০০% অরিজিনাল  •  হোম ডেলিভারি';
    return { tpl, size, pid: p ? p.id : '', p, photo: p ? app.imgUrl(p.image) : '', orig: '', bgImg: '', f: { b: 100, c: 100, s: 100 }, ps: 1, px: .5, py: .5, shadow: true,
      layers: [
        { id: 'kick', t: 'text', text: p && p.brand ? p.brand.toUpperCase() : 'SMART PET SHOP BD', x: .5, y: .1, size: 40, color: t.acc, w: 700, font: ENF },
        { id: 'head', t: 'text', text: p ? app.pname(p) : 'আপনার হেডলাইন', x: .5, y: .76, size: 62, color: t.ink, w: 800, font: BNF, max: .84 },
        { id: 'sub', t: 'text', text: feat, x: .5, y: .855, size: 34, color: t.acc, w: 700, font: BNF },
        { id: 'badge', t: 'badge', text: 'অরিজিনাল', x: .82, y: .2, size: 40, color: '#ffffff', bgc: '#ff3d8b', w: 800, font: BNF, on: true },
        { id: 'foot', t: 'text', text: '📞 ' + (app.ST.settings.phone || '') + '  •  অর্ডার করতে ইনবক্স করুন', x: .5, y: .955, size: 28, color: t.ink, w: 600, font: BNF, alpha: .85 },
      ] };
  }
  const L = id => D.layers.find(l => l.id === id);

  async function draw(x, W, H, doc, t = 1) {
    hits = [];
    const tp = TPL[doc.tpl] || TPL.cream;
    if (doc.bgImg) { const b = await loadImg(doc.bgImg); if (b) cover(x, b, W, H); else tp.bg(x, W, H); } else tp.bg(x, W, H);
    const im = await loadImg(doc.photo);
    if (im) {
      const box = Math.min(W, H) * (H > W * 1.2 ? .62 : .52) * doc.ps * (1 + (1 - t) * .08), k = box / Math.max(im.width, im.height);
      const w = im.width * k, h = im.height * k, X = doc.px * W - w / 2, Y = doc.py * H - h / 2 + (H > W ? -H * .04 : 0);
      x.save(); x.globalAlpha = Math.min(1, t * 1.5);
      if (doc.shadow) { x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 50; x.shadowOffsetY = 24; }
      x.filter = `brightness(${doc.f.b}%) contrast(${doc.f.c}%) saturate(${doc.f.s}%)`; x.drawImage(im, X, Y, w, h); x.restore();
      hits.push({ id: 'photo', X, Y, w, h });
    }
    const logo = await loadImg('../assets/logo-sm.webp');
    if (logo) { const s = W * .09; x.drawImage(logo, W * .045, H * .03, s, s * logo.height / logo.width); }
    doc.layers.forEach((l, i) => {
      if (l.on === false || !l.text) return;
      const a = Math.max(0, Math.min(1, t * 2.2 - i * .18)), sc = W / 1080;
      x.save(); x.globalAlpha = a * (l.alpha || 1); x.font = `${l.w} ${l.size * sc}px ${l.font}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      let fs = l.size * sc, lines = wrap(x, l.text, (l.max || .9) * W);
      while (lines.length > (l.id === 'head' ? 2 : 3) && fs > 22 * sc) { fs *= .9; x.font = `${l.w} ${fs}px ${l.font}`; lines = wrap(x, l.text, (l.max || .9) * W); }
      const lh = fs * 1.22, X = l.x * W, Y0 = l.y * H - (lines.length - 1) * lh / 2 + (1 - a) * 30;
      const wmax = Math.max(...lines.map(s => x.measureText(s).width));
      if (l.t === 'badge') { const pw = wmax + 50 * sc, ph = lh * lines.length + 24 * sc; x.save(); x.translate(X, l.y * H); x.rotate(-.12); round(x, -pw / 2, -ph / 2, pw, ph, ph / 2, l.bgc); x.restore(); x.translate(X, l.y * H); x.rotate(-.12); x.translate(-X, -l.y * H); }
      else if (l.box) { const pw = wmax + 56 * sc, ph = lh * lines.length + 22 * sc; round(x, X - pw / 2, Y0 - lh / 2 - 11 * sc, pw, ph, ph / 2, l.box); }
      else if (l.glow !== false) { x.shadowColor = 'rgba(0,0,0,.25)'; x.shadowBlur = 10 * sc; }
      x.fillStyle = l.color; lines.forEach((s, k) => x.fillText(s, X, Y0 + k * lh));
      x.restore();
      hits.push({ id: l.id, X: X - wmax / 2 - 10, Y: Y0 - lh / 2, w: wmax + 20, h: lh * lines.length });
    });
  }
  function cover(x, im, W, H) { const k = Math.max(W / im.width, H / im.height); x.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, W, H); }
  function wrap(x, text, max) { const out = []; String(text).split('\n').forEach(par => { let line = ''; par.split(' ').forEach(w => { const tst = line ? line + ' ' + w : w; if (x.measureText(tst).width > max && line) { out.push(line); line = w; } else line = tst; }); out.push(line); }); return out.slice(0, 4); }

  // one drawing at a time; quick changes (typing, sliders) are merged into the next frame so the app never stalls
  let drawing = false, again = false;
  async function render(t = 1) {
    if (t === 1) { if (drawing) { again = true; return; } drawing = true; }
    try {
      const [W, H] = SIZES[D.size]; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const off = document.createElement('canvas'); off.width = W; off.height = H; const ox = off.getContext('2d');
      await draw(ox, W, H, D, t);
      cx.clearRect(0, 0, W, H); cx.drawImage(off, 0, 0);
      if (sel && t === 1) { const h = hits.find(z => z.id === sel); if (h) { cx.save(); cx.strokeStyle = '#ff3d8b'; cx.lineWidth = 4; cx.setLineDash([14, 10]); cx.strokeRect(h.X, h.Y, h.w, h.h); cx.restore(); } }
    } finally { if (t === 1) { drawing = false; if (again) { again = false; requestAnimationFrame(() => render()); } } }
  }

  /* ---- view ---- */
  const TABS = [['edit', '✏️', 'এডিট'], ['photo', '🖼️', 'ছবি'], ['tpl', '🎭', 'টেমপ্লেট'], ['prod', '🧩', 'প্রোডাক্ট'], ['save', '📣', 'পোস্ট/সেভ'], ['auto', '⚡', 'অটো']];
  function view(arg) {
    const app = S(), ST = app.ST;
    const p = ST.products.find(x => x.id === arg) || ST.products.find(x => x.featured) || ST.products[0];
    D = newDoc(p, D ? D.tpl : 'cream', D ? D.size : 'post'); sel = null; linkFonts();
    return `<div class="studio2">
    <div class="stage2"><div class="stbar"><select id="stSize">${Object.entries(SIZES).map(([k, v]) => `<option value="${k}" ${D.size === k ? 'selected' : ''}>${v[2]}</option>`).join('')}</select>
      <button class="btn sm teal" id="stCutQ" title="প্রোডাক্টের ব্যাকগ্রাউন্ড কাটুন">✂️ ব্যাকগ্রাউন্ড রিমুভ</button><button class="btn sm primary" id="stPostQ">📣 পোস্ট</button></div>
      <canvas id="stCv"></canvas><p class="muted small" style="text-align:center;margin-top:6px">লেখা বা ছবিতে চাপুন, টেনে সরান · ডানে/নিচে সাথে সাথে এডিট</p></div>
    <div class="panel2 card">
      <div class="tabs2">${TABS.map(([k, i, n]) => `<button data-tab="${k}" class="${tab === k ? 'on' : ''}"><span>${i}</span>${n}</button>`).join('')}</div>
      <div class="tb2" data-pane="edit"><div id="stLayers"></div><div id="stProps" style="margin-top:12px"></div></div>
      <div class="tb2" data-pane="photo"><h3>🖼️ প্রোডাক্টের ছবি</h3>
        <button class="btn vio wide" id="stCut">✂️ ব্যাকগ্রাউন্ড রিমুভ করুন (AI)</button><p class="muted small" id="stCutLog" style="margin:6px 0 10px">AI ছবির পেছনের অংশ কেটে শুধু প্রোডাক্টটা রাখবে। প্রথমবার ১০-৪০ সেকেন্ড লাগতে পারে, অ্যাপ আটকাবে না।</p>
        <button class="btn sm" id="stUncut">↩️ আসল ছবিতে ফিরুন</button>
        <div class="row" style="margin-top:10px"><label class="btn sm" style="margin:0">📷 নিজের ছবি<input type="file" accept="image/*" id="stPhoto" hidden></label><label class="btn sm" style="margin:0">🌄 ব্যাকগ্রাউন্ড ছবি<input type="file" accept="image/*" id="stBg" hidden></label><button class="btn sm" id="stBgX">✕ ব্যাকগ্রাউন্ড ছবি সরান</button></div>
        <div id="stPhotoProps" style="margin-top:8px"></div></div>
      <div class="tb2" data-pane="tpl"><div class="tpls" id="stT">${Object.entries(TPL).map(([k, v]) => `<button data-tpl="${k}" class="${D.tpl === k ? 'on' : ''}" title="${v.name}"><canvas width="120" height="120" data-prev="${k}"></canvas><small>${v.name}</small></button>`).join('')}</div></div>
      <div class="tb2" data-pane="prod"><h3>🧩 প্রোডাক্ট</h3><input id="stQ" list="stList" placeholder="🔎 প্রোডাক্ট বেছে নিন" value="${app.esc(app.pname(p))}"><datalist id="stList">${ST.products.map(x => `<option value="${app.esc(app.pname(x))}">`).join('')}</datalist>
        <p class="muted small" style="margin-top:8px">প্রোডাক্ট বদলালে নাম, ছবি আর ছোট ডিটেইল নিজে বসে যাবে। পোস্টারে দাম থাকবে না।</p></div>
      <div class="tb2" data-pane="save"><h3>📣 পোস্ট ও সেভ</h3>
        <button class="btn primary wide" id="stPost">📘 ফেসবুক / ওয়েবসাইটে পোস্ট</button>
        <button class="btn wide" id="stPng" style="margin-top:8px">⬇️ PNG ডাউনলোড</button><button class="btn wide" id="stReel" style="margin-top:8px">🎬 ৬ সেকেন্ডের রিল (ভিডিও)</button><button class="btn wide" id="stShare" style="margin-top:8px">📤 শেয়ার (ফোনে)</button></div>
      <div class="tb2" data-pane="auto"><h3>⚡ অটো পোস্টার</h3><p class="muted small">একসাথে অনেক প্রোডাক্টের পোস্টার বানান, সব টেমপ্লেট ঘুরিয়ে।</p><div class="fields"><div><label>ক্যাটাগরি</label><select id="stBC"><option value="">সব (স্টকে আছে)</option><option value="featured">শুধু ফিচারড</option>${[...new Set(ST.products.map(x => x.cat))].map(c => `<option>${c}</option>`).join('')}</select></div><div><label>কতগুলো</label><select id="stBN"><option>6</option><option>12</option><option>24</option></select></div></div><button class="btn vio wide" id="stBatch" style="margin-top:10px">✨ বানান</button></div>
    </div></div><div class="card hidden" id="stGal"><h3>🖼️ অটো পোস্টার <span class="r">ছবিতে চাপলে ডাউনলোড · 📣 দিয়ে পোস্ট</span></h3><div class="pgrid" id="stGalIn"></div></div>`;
  }
  const names = { photo: '🖼️ প্রোডাক্ট ছবি', kick: '🔤 ছোট লেখা (উপরে)', head: '📝 হেডলাইন', sub: '✨ ডিটেইল লাইন', badge: '🏷️ ব্যাজ', foot: '📞 ফুটার' };
  const rng = (k, l, v, a, b) => `<label>${l} <span class="muted small">${Math.round(v)}</span></label><input type="range" data-rg="${k}" min="${a}" max="${b}" value="${Math.round(v)}">`;
  function photoProps() { return `${rng('ps', 'সাইজ', D.ps * 100, 40, 180)}${rng('px', 'বাম-ডান', D.px * 100, 0, 100)}${rng('py', 'উপর-নিচ', D.py * 100, 0, 100)}${rng('fb', 'উজ্জ্বলতা', D.f.b, 50, 150)}${rng('fc', 'কনট্রাস্ট', D.f.c, 50, 150)}${rng('fs', 'রঙের গাঢ়তা', D.f.s, 0, 200)}<div class="row" style="margin-top:8px"><button class="btn sm" id="stShadow">${D.shadow ? '🌑 ছায়া বন্ধ' : '🌑 ছায়া চালু'}</button><button class="btn sm" id="stReset">↺ রিসেট</button></div>`; }
  function layersUI() {
    document.getElementById('stLayers').innerHTML = '<div class="lyr">' + ['photo', ...D.layers.map(l => l.id)].map(id => `<div class="layer ${sel === id ? 'on' : ''}" data-ly="${id}">${names[id] || '🔤 ' + S().esc(String(L(id).text).slice(0, 16))}${id !== 'photo' ? `<span style="margin-left:auto" data-eye="${id}">${L(id).on === false ? '🙈' : '👁️'}</span>` : ''}</div>`).join('') + '</div><button class="btn sm wide" id="stAddT" style="margin-top:6px">＋ নতুন লেখা</button>';
    const pr = document.getElementById('stProps');
    if (sel === 'photo') pr.innerHTML = `<h3>🖼️ ছবি এডিট</h3><button class="btn sm vio" data-tab-go="photo" style="margin-bottom:6px">✂️ ব্যাকগ্রাউন্ড রিমুভ</button>${photoProps()}`;
    else if (sel) {
      const l = L(sel), fam = (l.font.match(/"([^"]+)"/) || [])[1];
      pr.innerHTML = `<h3>✏️ লেখা এডিট</h3><textarea id="stTxt" style="min-height:64px">${S().esc(l.text)}</textarea>
        <label>ফন্ট</label><select id="stFont">${FONTS.map(([f, n]) => `<option value="${f}" ${f === fam ? 'selected' : ''} style="font-family:'${f}'">${n}</option>`).join('')}</select>
        ${rng('size', 'অক্ষরের সাইজ', l.size, 16, 160)}
        <div class="row" style="margin-top:8px;align-items:center"><label style="margin:0">রং</label><input type="color" id="stCol" value="${l.color}">${l.t === 'badge' ? `<label style="margin:0">ব্যাজ</label><input type="color" id="stBgc" value="${l.bgc}">` : `<label style="margin:0">বক্স</label><input type="color" id="stBox" value="${l.box || '#ffffff'}"><button class="btn sm" id="stBoxX">${l.box ? 'বক্স বন্ধ' : 'বক্স চালু'}</button>`}</div>
        <div class="row" style="margin-top:8px"><select id="stW" style="flex:1"><option value="400" ${l.w == 400 ? 'selected' : ''}>সাধারণ</option><option value="700" ${l.w == 700 ? 'selected' : ''}>বোল্ড</option><option value="800" ${l.w == 800 ? 'selected' : ''}>খুব বোল্ড</option></select>${l.custom ? '<button class="btn sm danger" id="stDelL">🗑️ মুছুন</button>' : ''}</div>`;
    } else pr.innerHTML = '<p class="muted small">উপরের তালিকা থেকে একটা লেয়ার বেছে নিন, বা ছবির উপর লেখা/প্রোডাক্টে চাপুন।</p>';
    const pp = document.getElementById('stPhotoProps'); if (pp) pp.innerHTML = photoProps();
  }

  async function mount(v, arg) {
    const app = S();
    cv = document.getElementById('stCv'); cx = cv.getContext('2d');
    const setTab = k => { tab = k; v.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === k)); v.querySelectorAll('[data-pane]').forEach(p => p.classList.toggle('on', p.dataset.pane === k)); if (k === 'tpl') previews(); };
    setTab(tab);
    await ensureFont('Hind Siliguri', 800); await ensureFont('Sora', 700);
    await render(); layersUI();
    let prevDone = false;
    async function previews() { if (prevDone) return; prevDone = true; for (const c of v.querySelectorAll('[data-prev]')) { const k = c.dataset.prev, x = c.getContext('2d'); x.setTransform(120 / 1080, 0, 0, 120 / 1080, 0, 0); await draw(x, 1080, 1080, { ...D, tpl: k, layers: D.layers.map(l => ({ ...l, color: l.id === 'head' || l.id === 'foot' ? TPL[k].ink : l.id === 'badge' ? l.color : TPL[k].acc })) }); await new Promise(r => setTimeout(r, 0)); } hits = []; render(); }
    const re = () => render().then(layersUI);
    v.querySelector('#stQ').onchange = e => { const p = app.ST.products.find(x => app.pname(x) === e.target.value); if (p) { const keep = { tpl: D.tpl, size: D.size }; D = newDoc(p, keep.tpl, keep.size); prevDone = false; re(); } };
    v.querySelector('#stT').onclick = e => { const b = e.target.closest('[data-tpl]'); if (!b) return; D.tpl = b.dataset.tpl; const t = TPL[D.tpl]; D.layers.forEach(l => { if (l.id === 'head' || l.id === 'foot' || l.custom) l.color = t.ink; else if (l.id !== 'badge') l.color = t.acc; }); v.querySelectorAll('[data-tpl]').forEach(x => x.classList.toggle('on', x === b)); re(); };
    v.querySelector('#stSize').onchange = e => { D.size = e.target.value; const [W, H] = SIZES[D.size]; const tall = H / W > 1.2, wide = W / H > 2; L('head').y = tall ? .72 : wide ? .45 : .76; L('sub').y = tall ? .81 : wide ? .66 : .855; L('kick').y = wide ? .2 : .1; if (wide) { D.px = .25; L('head').x = L('sub').x = L('kick').x = .65; L('head').max = .6; } else { D.px = .5; L('head').x = L('sub').x = L('kick').x = .5; L('head').max = .84; } re(); };
    const upl = async (inp, key) => { const f = inp.files[0]; if (!f) return; const im = await app.resizeImage(f, 1600, .9); D[key] = im.url; if (key === 'photo') D.orig = ''; re(); };
    v.querySelector('#stPhoto').onchange = e => upl(e.target, 'photo'); v.querySelector('#stBg').onchange = e => upl(e.target, 'bgImg');

    // background removal: saved cut-out first (instant), otherwise the AI model in a background thread
    async function cutBg(btn) {
      if (!window.PosterEngine) return app.toast('পোস্টার ইঞ্জিন লোড হয়নি, পেজ রিফ্রেশ করুন');
      const log = v.querySelector('#stCutLog'); app.busy(btn, true); log.textContent = '✂️ ব্যাকগ্রাউন্ড কাটা হচ্ছে… (প্রথমবার একটু সময় লাগে)';
      try {
        if (!CUTS) CUTS = await app.api('ai?cuts=1').then(j => j.cuts || {}).catch(() => ({}));
        const p = D.p, saved = p && !D.orig && CUTS[p.id] && CUTS[p.id].src === p.image ? '/' + CUTS[p.id].img : '';
        const src = D.orig || D.photo;
        const art = await window.PosterEngine.productArt({ image: src.replace(/^\.\.\//, '/'), cut: saved });
        if (!art || !art.cut) { log.textContent = '😕 এই ছবির ব্যাকগ্রাউন্ড কাটা গেল না। অন্য ছবি দিয়ে চেষ্টা করুন।'; return; }
        D.orig = src; D.photo = art.c.toDataURL('image/png'); D.shadow = true;
        log.textContent = art.how === 'saved' ? '✅ আগে থেকে কাটা পরিষ্কার ছবি বসানো হলো' : art.how === 'ai' ? '✅ AI দিয়ে ব্যাকগ্রাউন্ড কাটা হলো' : '✅ ব্যাকগ্রাউন্ড কাটা হলো';
        if (art.how === 'ai' && p && src === app.imgUrl(p.image)) app.api('ai', { body: { action: 'cut', pid: p.id, png: art.fresh || D.photo } }).then(j => { CUTS[p.id] = j.cut; }).catch(() => {});
        await re();
      } catch (e) { log.textContent = '❌ ' + e.message; } finally { app.busy(btn, false); }
    }
    v.querySelector('#stCut').onclick = e => cutBg(e.target);
    v.querySelector('#stCutQ').onclick = e => { setTab('photo'); cutBg(e.target); };
    v.querySelector('#stUncut').onclick = () => { if (D.orig) { D.photo = D.orig; D.orig = ''; re(); } };
    v.querySelector('#stBgX').onclick = () => { D.bgImg = ''; re(); };

    v.addEventListener('click', e => {
      const tb = e.target.closest('[data-tab]'); if (tb) return setTab(tb.dataset.tab);
      const tg = e.target.closest('[data-tab-go]'); if (tg) return setTab(tg.dataset.tabGo);
      const eye = e.target.closest('[data-eye]'); if (eye) { const l = L(eye.dataset.eye); l.on = l.on === false; return re(); }
      const ly = e.target.closest('[data-ly]'); if (ly) { sel = ly.dataset.ly; return re(); }
      if (e.target.id === 'stAddT') { const id = 't' + Date.now(); D.layers.push({ id, t: 'text', text: 'নতুন লেখা', x: .5, y: .5, size: 54, color: (TPL[D.tpl] || TPL.cream).ink, w: 700, font: fstack('Hind Siliguri'), custom: true }); sel = id; return re(); }
      if (e.target.id === 'stDelL') { D.layers = D.layers.filter(l => l.id !== sel); sel = null; return re(); }
      if (e.target.id === 'stReset') { D.ps = 1; D.px = .5; D.py = .5; D.f = { b: 100, c: 100, s: 100 }; return re(); }
      if (e.target.id === 'stShadow') { D.shadow = !D.shadow; return re(); }
      if (e.target.id === 'stBoxX') { const l = L(sel); l.box = l.box ? '' : (v.querySelector('#stBox').value || '#ffffff'); return re(); }
    });
    v.addEventListener('input', e => {
      const r = e.target.dataset.rg;
      if (r) { const n = +e.target.value; const lab = e.target.previousElementSibling && e.target.previousElementSibling.querySelector('span'); if (lab) lab.textContent = n; if (r === 'ps') D.ps = n / 100; else if (r === 'px') D.px = n / 100; else if (r === 'py') D.py = n / 100; else if (r === 'size') { if (sel && sel !== 'photo') L(sel).size = n; } else D.f[r[1]] = n; return render(); }
      if (!sel || sel === 'photo') return;
      if (e.target.id === 'stTxt') { L(sel).text = e.target.value; render(); }
      if (e.target.id === 'stCol') { L(sel).color = e.target.value; render(); }
      if (e.target.id === 'stBgc') { L(sel).bgc = e.target.value; render(); }
      if (e.target.id === 'stBox') { L(sel).box = e.target.value; render(); }
    });
    v.addEventListener('change', async e => {
      if (!sel || sel === 'photo') return;
      if (e.target.id === 'stW') { L(sel).w = +e.target.value; render(); }
      if (e.target.id === 'stFont') { const f = e.target.value, l = L(sel); await ensureFont(f, l.w); l.font = fstack(f); render(); }
    });
    // drag on canvas
    let drag = null;
    const pt = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * cv.width, y: (e.clientY - r.top) / r.height * cv.height }; };
    cv.onpointerdown = e => { const p = pt(e); const h = [...hits].reverse().find(z => p.x >= z.X && p.x <= z.X + z.w && p.y >= z.Y && p.y <= z.Y + z.h); sel = h ? h.id : null; if (h) { if (tab !== 'edit' && tab !== 'photo') setTab('edit'); drag = { p, ox: h.id === 'photo' ? D.px : L(h.id).x, oy: h.id === 'photo' ? D.py : L(h.id).y }; cv.setPointerCapture(e.pointerId); } re(); };
    cv.onpointermove = e => { if (!drag) return; e.preventDefault(); const p = pt(e), dx = (p.x - drag.p.x) / cv.width, dy = (p.y - drag.p.y) / cv.height; if (sel === 'photo') { D.px = drag.ox + dx; D.py = drag.oy + dy; } else { L(sel).x = drag.ox + dx; L(sel).y = drag.oy + dy; } render(); };
    cv.onpointerup = () => { drag = null; };
    const fileName = () => 'smartpetshop-' + (D.pid || 'poster') + '-' + D.size;
    const clean = async () => { const s = sel; sel = null; await render(); return () => { sel = s; render(); }; };
    const toUrl = (type = 'image/jpeg') => cv.toDataURL(type, .92);
    async function post() {
      if (!window.Ops || !window.Ops.publishModal) return app.toast('পোস্ট অপশন লোড হয়নি, পেজ রিফ্রেশ করুন');
      const back = await clean(); let url;
      try { url = toUrl(); } catch (e) { back(); return app.toast('এই ছবিটা অন্য সাইটের, পোস্ট করা যাচ্ছে না। "নিজের ছবি" দিয়ে আবার চেষ্টা করুন', 5000); }
      back(); const p = D.p || {};
      window.Ops.publishModal(url, { p: { id: p.id || '', name: p.id ? app.pname(p) : L('head').text, price: +p.price || 0 }, head: L('head').text, style: 'studio-' + D.tpl, caption: caption(D.p) || L('head').text });
    }
    v.querySelector('#stPost').onclick = post; v.querySelector('#stPostQ').onclick = post;
    v.querySelector('#stPng').onclick = async () => { const back = await clean(); try { const a = document.createElement('a'); a.download = fileName() + '.png'; a.href = toUrl('image/png'); a.click(); app.toast('⬇️ ডাউনলোড হচ্ছে'); } catch (e) { app.toast('এই ছবিটা অন্য সাইটের, ডাউনলোড আটকে গেছে। "নিজের ছবি" দিয়ে আবার চেষ্টা করুন', 5000); } back(); };
    v.querySelector('#stShare').onclick = async () => { const back = await clean(); cv.toBlob(async b => { back(); const f = new File([b], fileName() + '.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [f] })) navigator.share({ files: [f], title: 'Smart Pet Shop BD' }).catch(() => {}); else app.toast('এই ডিভাইসে শেয়ার নেই, ডাউনলোড ব্যবহার করুন'); }, 'image/png'); };
    v.querySelector('#stReel').onclick = async e => {
      if (!cv.captureStream || !window.MediaRecorder) return app.toast('এই ব্রাউজারে ভিডিও বানানো যায় না, Chrome ব্যবহার করুন');
      app.busy(e.target, true); sel = null;
      const mime = ['video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm'].find(m => MediaRecorder.isTypeSupported(m)) || 'video/webm';
      const rec = new MediaRecorder(cv.captureStream(30), { mimeType: mime, videoBitsPerSecond: 6e6 }), chunks = [];
      rec.ondataavailable = ev => chunks.push(ev.data);
      rec.onstop = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(chunks, { type: mime })); a.download = fileName() + (mime.includes('mp4') ? '.mp4' : '.webm'); a.click(); app.busy(e.target, false); app.toast('🎬 রিল ডাউনলোড হচ্ছে'); render(); };
      rec.start(); const t0 = performance.now(), dur = 6000;
      const step = async () => { const k = (performance.now() - t0) / dur; const ps = D.ps; D.ps = ps * (1 + .06 * Math.min(1, k)); await render(Math.min(1, k * 2.2)); D.ps = ps; if (k < 1) requestAnimationFrame(step); else rec.stop(); };
      step();
    };
    const made = [];
    v.querySelector('#stBatch').onclick = async e => {
      const c = v.querySelector('#stBC').value, n = +v.querySelector('#stBN').value;
      let list = app.ST.products.filter(p => p.stock !== false && p.image && (!c || (c === 'featured' ? p.featured : p.cat === c)));
      list = list.sort(() => Math.random() - .5).slice(0, n); if (!list.length) return app.toast('কোনো প্রোডাক্ট মেলেনি');
      app.busy(e.target, true); const gal = v.querySelector('#stGalIn'); v.querySelector('#stGal').classList.remove('hidden'); gal.innerHTML = ''; made.length = 0;
      const keys = Object.keys(TPL), [W, H] = SIZES[D.size], off = document.createElement('canvas'); off.width = W; off.height = H; const ox = off.getContext('2d');
      for (let i = 0; i < list.length; i++) {
        const d = newDoc(list[i], keys[i % keys.length], D.size); ox.clearRect(0, 0, W, H); await draw(ox, W, H, d);
        let url; try { url = off.toDataURL('image/jpeg', .9); } catch (er) { continue; }
        made.push({ url, p: list[i], d });
        gal.insertAdjacentHTML('beforeend', `<div class="pcard"><a download="smartpetshop-${list[i].id}.jpg" href="${url}"><div class="pim" style="background-image:url(${url});aspect-ratio:${W}/${H};background-size:cover"></div></a><div class="pb"><b>${app.esc(app.pname(list[i]))}</b><button class="btn sm primary" data-gp="${made.length - 1}" style="margin-top:6px">📣 পোস্ট</button></div></div>`);
        await new Promise(r => setTimeout(r, 0)); // let the screen breathe between posters
      }
      hits = []; app.busy(e.target, false); render(); gal.scrollIntoView({ behavior: 'smooth' });
    };
    v.querySelector('#stGalIn').onclick = e => { const b = e.target.closest('[data-gp]'); if (!b || !window.Ops) return; const m = made[+b.dataset.gp]; window.Ops.publishModal(m.url, { p: { id: m.p.id, name: app.pname(m.p), price: +m.p.price || 0 }, head: m.d.layers[1].text, style: 'studio-' + m.d.tpl, caption: caption(m.p) }); };
  }
  window.Studio = { view, mount };
})();
