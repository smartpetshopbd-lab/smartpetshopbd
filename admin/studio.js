/* Design & Video Studio: poster maker, layer editor, batch posters, short reel export. No AI needed. */
'use strict';
(function () {
  const S = () => window.SPSB;
  const SIZES = { post: [1080, 1080, 'পোস্ট ১:১'], portrait: [1080, 1350, 'পোর্ট্রেট ৪:৫'], story: [1080, 1920, 'স্টোরি/রিল ৯:১৬'], cover: [1640, 624, 'ফেসবুক কভার'] };
  const FONT = '"Sora","Hind Siliguri",sans-serif', BN = '"Hind Siliguri","Sora",sans-serif';
  const imgCache = {};
  const loadImg = src => imgCache[src] || (imgCache[src] = new Promise(res => { if (!src) return res(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; }));

  /* ---- templates: background painters + default text colours ---- */
  const TPL = {
    glow: { name: 'গ্লো', ink: '#ffffff', acc: '#f7c64b', bg(x, W, H) { const g = x.createRadialGradient(W * .5, H * .45, 10, W * .5, H * .5, Math.max(W, H) * .75); g.addColorStop(0, '#5b1d6b'); g.addColorStop(.55, '#1d0b2b'); g.addColorStop(1, '#0a0410'); x.fillStyle = g; x.fillRect(0, 0, W, H); blob(x, W * .15, H * .15, W * .45, '#ff3d8b55'); blob(x, W * .9, H * .85, W * .5, '#f7c64b33'); ring(x, W * .5, H * .5, Math.min(W, H) * .33, '#ffffff22'); } },
    sunset: { name: 'সানসেট', ink: '#ffffff', acc: '#fff3c4', bg(x, W, H) { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#ff3d8b'); g.addColorStop(1, '#f7a24b'); x.fillStyle = g; x.fillRect(0, 0, W, H); x.fillStyle = '#ffffff22'; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(W * (i / 5), H * 1.05, W * .18, 0, 7); x.fill(); } round(x, W * .12, H * .2, W * .76, H * .55, 60, '#ffffffee'); } },
    cream: { name: 'ক্রিম', ink: '#2a1330', acc: '#e8336f', bg(x, W, H) { x.fillStyle = '#fff4ea'; x.fillRect(0, 0, W, H); blob(x, W * .85, H * .2, W * .4, '#ffd6e5'); blob(x, W * .1, H * .9, W * .35, '#ffe9b0'); paws(x, W, H, '#e8336f14'); } },
    sale: { name: 'সেল', ink: '#ffffff', acc: '#ffe14d', bg(x, W, H) { x.fillStyle = '#e11d48'; x.fillRect(0, 0, W, H); x.save(); x.translate(W / 2, H / 2); for (let i = 0; i < 24; i++) { x.rotate(Math.PI / 12); x.fillStyle = i % 2 ? '#be123c' : '#f43f5e'; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.max(W, H), -70); x.lineTo(Math.max(W, H), 70); x.fill(); } x.restore(); x.fillStyle = '#ffe14d'; x.fillRect(0, H * .86, W, H * .14); } },
    split: { name: 'স্প্লিট', ink: '#ffffff', acc: '#2ee6c1', bg(x, W, H) { x.fillStyle = '#f3f0ff'; x.fillRect(0, 0, W, H); x.fillStyle = '#3b1d8f'; x.beginPath(); x.moveTo(0, 0); x.lineTo(W * .62, 0); x.lineTo(W * .42, H); x.lineTo(0, H); x.fill(); blob(x, W * .8, H * .5, W * .35, '#8b5cff33'); } },
    lux: { name: 'লাক্সারি', ink: '#f7e3a8', acc: '#f7c64b', bg(x, W, H) { x.fillStyle = '#0b0906'; x.fillRect(0, 0, W, H); const g = x.createLinearGradient(0, 0, W, 0); g.addColorStop(0, '#8a6320'); g.addColorStop(.5, '#f7d77a'); g.addColorStop(1, '#8a6320'); x.strokeStyle = g; x.lineWidth = 6; x.strokeRect(30, 30, W - 60, H - 60); x.lineWidth = 2; x.strokeRect(48, 48, W - 96, H - 96); blob(x, W * .5, H * .5, W * .45, '#f7c64b18'); } },
    mint: { name: 'মিন্ট', ink: '#0f3d33', acc: '#0e9f6e', bg(x, W, H) { x.fillStyle = '#eafaf3'; x.fillRect(0, 0, W, H); blob(x, W * .9, H * .1, W * .5, '#bff0dc'); blob(x, W * .05, H * .95, W * .45, '#d9f7ea'); x.fillStyle = '#0e9f6e'; x.fillRect(0, H * .955, W, H * .045); paws(x, W, H, '#0e9f6e12'); } },
    ocean: { name: 'ওশান', ink: '#ffffff', acc: '#7df9ff', bg(x, W, H) { const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0b4dd8'); g.addColorStop(1, '#05216b'); x.fillStyle = g; x.fillRect(0, 0, W, H); blob(x, W * .5, H * .42, W * .55, '#4fd1ff44'); ring(x, W * .5, H * .42, W * .3, '#ffffff22'); } },
    sunny: { name: 'সানি', ink: '#3a2200', acc: '#d9480f', bg(x, W, H) { x.fillStyle = '#ffd84d'; x.fillRect(0, 0, W, H); x.fillStyle = '#ffe98a'; x.beginPath(); x.arc(W * .5, H * .42, Math.min(W, H) * .36, 0, 7); x.fill(); paws(x, W, H, '#d9480f14'); x.fillStyle = '#3a2200'; x.fillRect(0, H * .955, W, H * .045); } },
    grape: { name: 'গ্রেপ', ink: '#ffffff', acc: '#ffcf5c', bg(x, W, H) { const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#6d28d9'); g.addColorStop(1, '#db2777'); x.fillStyle = g; x.fillRect(0, 0, W, H); blob(x, W * .8, H * .2, W * .4, '#ffffff22'); blob(x, W * .15, H * .75, W * .35, '#ffcf5c22'); } },
    paper: { name: 'মিনিমাল', ink: '#1d1d1f', acc: '#e8336f', bg(x, W, H) { x.fillStyle = '#ffffff'; x.fillRect(0, 0, W, H); x.fillStyle = '#f4f4f6'; round(x, W * .08, H * .16, W * .84, H * .56, 40, '#f4f4f6'); x.fillStyle = '#e8336f'; x.fillRect(W * .08, H * .1, W * .1, 8); } },
    festive: { name: 'উৎসব', ink: '#fff6d6', acc: '#ffd166', bg(x, W, H) { x.fillStyle = '#8b0d2a'; x.fillRect(0, 0, W, H); blob(x, W * .5, H * .4, W * .6, '#ff4d6d55'); x.fillStyle = '#ffd16655'; for (let i = 0; i < 40; i++) { const px = (i * 271) % W, py = (i * 419) % (H * .6); x.beginPath(); x.arc(px, py, 3 + (i % 4), 0, 7); x.fill(); } x.strokeStyle = '#ffd166'; x.lineWidth = 5; x.strokeRect(26, 26, W - 52, H - 52); } },
  };
  // fonts the poster editor offers (Google Fonts, loaded when the studio opens)
  const FONTS = { bn: ['Hind Siliguri', 'Baloo Da 2', 'Noto Serif Bengali', 'Tiro Bangla', 'Galada', 'Atma', 'Mina', 'Noto Sans Bengali'],
    en: ['Sora', 'Poppins', 'Montserrat', 'Playfair Display', 'Bebas Neue', 'Oswald', 'Pacifico', 'Dancing Script', 'Lobster'] };
  const fontCss = f => `"${f}","Hind Siliguri",sans-serif`;
  function loadFonts() {
    if (document.querySelector('link[data-st-fonts]')) return;
    const fam = ['Baloo+Da+2:wght@500;700;800', 'Noto+Serif+Bengali:wght@500;700;800', 'Tiro+Bangla', 'Galada', 'Atma:wght@500;700', 'Mina:wght@400;700', 'Noto+Sans+Bengali:wght@500;700;800',
      'Poppins:wght@500;700;800', 'Montserrat:wght@500;700;800', 'Playfair+Display:wght@500;700;800', 'Bebas+Neue', 'Oswald:wght@500;700', 'Pacifico', 'Dancing+Script:wght@500;700', 'Lobster'];
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.stFonts = '1'; l.href = 'https://fonts.googleapis.com/css2?' + fam.map(f => 'family=' + f).join('&') + '&display=swap'; document.head.appendChild(l);
  }
  function blob(x, cx, cy, r, c) { const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, c); g.addColorStop(1, 'transparent'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
  function ring(x, cx, cy, r, c) { x.strokeStyle = c; x.lineWidth = 3; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke(); x.beginPath(); x.arc(cx, cy, r * 1.15, 0, 7); x.setLineDash([6, 14]); x.stroke(); x.setLineDash([]); }
  function round(x, X, Y, w, h, r, c) { x.fillStyle = c; x.beginPath(); x.roundRect ? x.roundRect(X, Y, w, h, r) : x.rect(X, Y, w, h); x.fill(); }
  function paws(x, W, H, c) { x.fillStyle = c; for (let i = 0; i < 14; i++) { const px = (i * 397) % W, py = (i * 613) % H, s = 18 + (i % 4) * 6; x.beginPath(); x.ellipse(px, py, s, s * .8, 0, 0, 7); for (const [dx, dy] of [[-1, -1.3], [-.35, -1.8], [.35, -1.8], [1, -1.3]]) x.ellipse(px + dx * s, py + dy * s, s * .35, s * .45, 0, 0, 7); x.fill(); } }

  /* ---- document model ---- */
  let D, cv, cx, sel = null, hits = [];
  function newDoc(p, tpl = 'glow', size = 'post') {
    const t = TPL[tpl], app = S(), off = p && p.old > p.price ? Math.round((1 - p.price / p.old) * 100) : 0;
    return { tpl, size, pid: p ? p.id : '', photo: p ? app.imgUrl(p.image) : '', bgImg: '', f: { b: 100, c: 100, s: 100 }, ps: 1, px: .5, py: .5,
      layers: [
        { id: 'kick', t: 'text', text: p && p.brand ? p.brand.toUpperCase() : 'SMART PET SHOP BD', x: .5, y: .1, size: 40, color: t.acc, w: 700, font: FONT },
        { id: 'head', t: 'text', text: p ? app.pname(p) : 'আপনার হেডলাইন', x: .5, y: .78, size: 62, color: t.ink, w: 800, font: BN, max: .84 },
        { id: 'price', t: 'text', text: p ? (p.size ? p.size + ' · ' : '') + '১০০% অরিজিনাল' : '১০০% অরিজিনাল', x: .5, y: .88, size: 52, color: t.acc, w: 800, font: BN },
        { id: 'badge', t: 'badge', text: off ? off + '% ছাড়' : 'অরিজিনাল', x: .82, y: .2, size: 40, color: '#ffffff', bgc: '#ff3d8b', w: 800, font: BN, on: true },
        { id: 'foot', t: 'text', text: '📞 ' + (app.ST.settings.phone || '') + '  •  smartpetshopbd.pages.dev', x: .5, y: .965, size: 26, color: t.ink, w: 600, font: FONT, alpha: .8 },
      ] };
  }
  const L = id => D.layers.find(l => l.id === id);

  async function draw(x, W, H, doc, t = 1) {
    hits = [];
    const tp = TPL[doc.tpl];
    if (doc.bgImg) { const b = await loadImg(doc.bgImg); if (b) cover(x, b, W, H); else tp.bg(x, W, H); } else tp.bg(x, W, H);
    const im = await loadImg(doc.photo);
    if (im) {
      const box = Math.min(W, H) * (H > W * 1.2 ? .62 : .52) * doc.ps * (1 + (1 - t) * .08), k = box / Math.max(im.width, im.height);
      const w = im.width * k, h = im.height * k, X = doc.px * W - w / 2, Y = doc.py * H - h / 2 + (H > W ? -H * .04 : 0);
      x.save(); x.globalAlpha = Math.min(1, t * 1.5); x.shadowColor = 'rgba(0,0,0,.45)'; x.shadowBlur = 50; x.shadowOffsetY = 24;
      x.filter = `brightness(${doc.f.b}%) contrast(${doc.f.c}%) saturate(${doc.f.s}%)`; x.drawImage(im, X, Y, w, h); x.restore();
      hits.push({ id: 'photo', X, Y, w, h });
    }
    const logo = await loadImg('../assets/logo-sm.webp');
    if (logo) { const s = W * .09; x.drawImage(logo, W * .045, H * .03 + (W > H ? 0 : 0), s, s * logo.height / logo.width); }
    doc.layers.forEach((l, i) => {
      if (l.on === false || !l.text) return;
      const a = Math.max(0, Math.min(1, t * 2.2 - i * .18)), sc = W / 1080;
      x.save(); x.globalAlpha = a * (l.alpha || 1); x.font = `${l.w} ${l.size * sc}px ${l.font}`; x.textAlign = 'center'; x.textBaseline = 'middle';
      let fs = l.size * sc, lines = wrap(x, l.text, (l.max || .9) * W);
      while (lines.length > (l.id === 'head' ? 2 : 3) && fs > 22 * sc) { fs *= .9; x.font = `${l.w} ${fs}px ${l.font}`; lines = wrap(x, l.text, (l.max || .9) * W); }
      const lh = fs * 1.18, X = l.x * W, Y0 = l.y * H - (lines.length - 1) * lh / 2 + (1 - a) * 30;
      const wmax = Math.max(...lines.map(s => x.measureText(s).width));
      if (l.t === 'badge') { const pw = wmax + 50 * sc, ph = lh * lines.length + 24 * sc; x.save(); x.translate(X, l.y * H); x.rotate(-.12); round(x, -pw / 2, -ph / 2, pw, ph, ph / 2, l.bgc); x.restore(); x.translate(X, l.y * H); x.rotate(-.12); x.translate(-X, -l.y * H); }
      else { x.shadowColor = 'rgba(0,0,0,.35)'; x.shadowBlur = 12 * sc; }
      x.fillStyle = l.color; lines.forEach((s, k) => x.fillText(s, X, Y0 + k * lh));
      x.restore();
      hits.push({ id: l.id, X: X - wmax / 2 - 10, Y: Y0 - lh / 2, w: wmax + 20, h: lh * lines.length });
    });
  }
  function cover(x, im, W, H) { const k = Math.max(W / im.width, H / im.height); x.drawImage(im, (W - im.width * k) / 2, (H - im.height * k) / 2, im.width * k, im.height * k); x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(0, 0, W, H); }
  function wrap(x, text, max) { const out = []; String(text).split('\n').forEach(par => { let line = ''; par.split(' ').forEach(w => { const tst = line ? line + ' ' + w : w; if (x.measureText(tst).width > max && line) { out.push(line); line = w; } else line = tst; }); out.push(line); }); return out.slice(0, 4); }

  let busyR = null, againR = false;
  function render(t = 1) { // several quick changes -> one redraw at a time
    if (t !== 1) return renderNow(t);
    if (busyR) { againR = true; return busyR; }
    busyR = (async () => { do { againR = false; await renderNow(1); await new Promise(r => requestAnimationFrame(r)); } while (againR); busyR = null; })();
    return busyR;
  }
  async function renderNow(t = 1) { const [W, H] = SIZES[D.size]; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; } cx.clearRect(0, 0, W, H); await draw(cx, W, H, D, t); if (sel && t === 1) { const h = hits.find(z => z.id === sel); if (h) { cx.save(); cx.strokeStyle = '#ff3d8b'; cx.lineWidth = 4; cx.setLineDash([14, 10]); cx.strokeRect(h.X, h.Y, h.w, h.h); cx.restore(); } } }

  /* ---- view ---- */
  function view(arg) {
    const app = S(), ST = app.ST;
    const p = ST.products.find(x => x.id === arg) || ST.products.find(x => x.featured) || ST.products[0];
    D = newDoc(p, D ? D.tpl : 'glow', D ? D.size : 'post'); sel = null;
    return `<div class="studio">
    <div><div class="card"><h3>🧩 প্রোডাক্ট</h3><input id="stQ" list="stList" placeholder="🔎 প্রোডাক্ট বেছে নিন" value="${app.esc(app.pname(p))}"><datalist id="stList">${ST.products.map(x => `<option value="${app.esc(app.pname(x))}">`).join('')}</datalist>
      <div class="row" style="margin-top:8px"><label class="btn sm" style="margin:0">📷 নিজের ছবি<input type="file" accept="image/*" id="stPhoto" hidden></label><label class="btn sm" style="margin:0">🌄 ব্যাকগ্রাউন্ড ছবি<input type="file" accept="image/*" id="stBg" hidden></label></div>
      <div class="row" style="margin-top:8px"><button class="btn sm primary" id="stCut">✂️ ব্যাকগ্রাউন্ড রিমুভ</button><button class="btn sm" id="stOrig">↩️ আসল ছবি</button></div></div>
     <div class="card"><h3>🎭 টেমপ্লেট</h3><div class="tpls" id="stT">${Object.entries(TPL).map(([k, v]) => `<button data-tpl="${k}" class="${D.tpl === k ? 'on' : ''}" title="${v.name}"><canvas width="120" height="120" data-prev="${k}"></canvas></button>`).join('')}</div>
      <label>সাইজ</label><select id="stSize">${Object.entries(SIZES).map(([k, v]) => `<option value="${k}" ${D.size === k ? 'selected' : ''}>${v[2]}</option>`).join('')}</select></div>
     <div class="card"><h3>⚡ অটো পোস্টার</h3><p class="muted small">একসাথে অনেক প্রোডাক্টের পোস্টার বানান, সব টেমপ্লেট ঘুরিয়ে।</p><div class="fields"><div><label>ক্যাটাগরি</label><select id="stBC"><option value="">সব (স্টকে আছে)</option><option value="featured">শুধু ফিচারড</option>${[...new Set(ST.products.map(x => x.cat))].map(c => `<option>${c}</option>`).join('')}</select></div><div><label>কতগুলো</label><select id="stBN"><option>6</option><option>12</option><option>24</option></select></div></div><button class="btn vio wide" id="stBatch" style="margin-top:10px">✨ বানান</button>
      <button class="btn wide" id="stAI" style="margin-top:8px">✨ AI দিয়ে পোস্টার বানাও</button></div></div>
    <div class="stage"><canvas id="stCv"></canvas><div class="stbar"><button class="btn sm" id="stPost2">📣 পোস্ট</button><button class="btn sm" id="stPng2">⬇️</button></div></div>
    <div class="stedit"><div class="card" id="stProps"><p class="muted small">একটা লেয়ার বেছে নিন</p></div>
     <div class="card"><h3>🧱 লেয়ার <span class="r">ছবিতে টেনে সরান</span></h3><div id="stLayers"></div></div>
     <div class="card"><h3>💾 সেভ ও পোস্ট</h3><button class="btn primary wide" id="stPost">📣 ফেসবুক ও ওয়েবসাইটে পোস্ট</button><button class="btn wide" id="stPng" style="margin-top:8px">⬇️ PNG ডাউনলোড</button><button class="btn wide" id="stReel" style="margin-top:8px">🎬 ৬ সেকেন্ডের রিল (ভিডিও)</button><button class="btn wide" id="stShare" style="margin-top:8px">📤 শেয়ার (ফোনে)</button></div></div>
    </div><div class="card hidden" id="stGal"><h3>🖼️ অটো পোস্টার <span class="r">পোস্ট বা ডাউনলোড করুন</span></h3><div class="pgrid" id="stGalIn"></div></div>`;
  }
  function layersUI() {
    const names = { photo: '🖼️ প্রোডাক্ট ছবি', kick: '🔤 ছোট লেখা', head: '📝 হেডলাইন', price: '✅ ডিটেইল লাইন', badge: '🏷️ ব্যাজ', foot: '📞 ফুটার' };
    document.getElementById('stLayers').innerHTML = ['photo', ...D.layers.map(l => l.id)].map(id => `<div class="layer ${sel === id ? 'on' : ''}" data-ly="${id}">${names[id] || '🔤 লেখা'}${id !== 'photo' ? `<span style="margin-left:auto" data-eye="${id}">${L(id).on === false ? '🙈' : '👁️'}</span>` : ''}</div>`).join('') + '<button class="btn sm wide" id="stAddT" style="margin-top:6px">＋ নতুন লেখা</button>';
    const pr = document.getElementById('stProps');
    if (sel === 'photo') pr.innerHTML = `<h3>🖼️ ছবি এডিট</h3>${rng('ps', 'সাইজ', D.ps * 100, 40, 180)}${rng('px', 'বাম-ডান', D.px * 100, 0, 100)}${rng('py', 'উপর-নিচ', D.py * 100, 0, 100)}${rng('fb', 'উজ্জ্বলতা', D.f.b, 50, 150)}${rng('fc', 'কনট্রাস্ট', D.f.c, 50, 150)}${rng('fs', 'রঙের গাঢ়তা', D.f.s, 0, 200)}<div class="row" style="margin-top:8px"><button class="btn sm primary" id="stCut2">✂️ ব্যাকগ্রাউন্ড রিমুভ</button><button class="btn sm" id="stReset">↺ রিসেট</button></div>`;
    else if (sel) { const l = L(sel); pr.innerHTML = `<h3>✏️ লেখা এডিট</h3><textarea id="stTxt" style="min-height:70px">${S().esc(l.text)}</textarea>${rng('size', 'অক্ষরের সাইজ', l.size, 16, 140)}<div class="row" style="margin-top:8px"><input type="color" id="stCol" value="${l.color}">${l.t === 'badge' ? `<input type="color" id="stBgc" value="${l.bgc}">` : ''}<select id="stW" style="flex:1"><option value="500" ${l.w == 500 ? 'selected' : ''}>সাধারণ</option><option value="700" ${l.w == 700 ? 'selected' : ''}>বোল্ড</option><option value="800" ${l.w == 800 ? 'selected' : ''}>খুব বোল্ড</option></select></div>
      <label>ফন্ট</label><select id="stF"><optgroup label="বাংলা">${FONTS.bn.map(f => `<option value="${f}" ${l.font === fontCss(f) ? 'selected' : ''} style="font-family:'${f}'">${f}</option>`).join('')}</optgroup><optgroup label="English">${FONTS.en.map(f => `<option value="${f}" ${l.font === fontCss(f) ? 'selected' : ''} style="font-family:'${f}'">${f}</option>`).join('')}</optgroup></select>${l.custom ? '<button class="btn sm danger" id="stDelL" style="margin-top:8px">🗑️ মুছুন</button>' : ''}`; }
    else pr.innerHTML = '<p class="muted small">একটা লেয়ার বেছে নিন, বা ছবির উপর লেখা/প্রোডাক্টে চাপুন।</p>';
  }
  const rng = (k, l, v, a, b) => `<label>${l}</label><input type="range" data-rg="${k}" min="${a}" max="${b}" value="${Math.round(v)}">`;

  async function mount(v, arg) {
    const app = S();
    cv = document.getElementById('stCv'); cx = cv.getContext('2d'); loadFonts();
    await document.fonts.ready.catch(() => {});
    await render(); layersUI();
    // template previews
    for (const c of v.querySelectorAll('[data-prev]')) { const k = c.dataset.prev, x = c.getContext('2d'); x.scale(120 / 1080, 120 / 1080); await draw(x, 1080, 1080, { ...D, tpl: k, layers: D.layers.map(l => ({ ...l, color: l.id === 'head' || l.id === 'foot' ? TPL[k].ink : l.id === 'badge' ? l.color : TPL[k].acc })) }); }
    const re = () => render().then(layersUI);
    v.querySelector('#stQ').onchange = e => { const p = app.ST.products.find(x => app.pname(x) === e.target.value); if (p) { const keep = { tpl: D.tpl, size: D.size }; D = newDoc(p, keep.tpl, keep.size); re(); } };
    v.querySelector('#stT').onclick = e => { const b = e.target.closest('[data-tpl]'); if (!b) return; D.tpl = b.dataset.tpl; const t = TPL[D.tpl]; D.layers.forEach(l => { if (l.id === 'head' || l.id === 'foot' || l.custom) l.color = t.ink; else if (l.id !== 'badge') l.color = t.acc; }); v.querySelectorAll('[data-tpl]').forEach(x => x.classList.toggle('on', x === b)); re(); };
    v.querySelector('#stSize').onchange = e => { D.size = e.target.value; const [W, H] = SIZES[D.size]; const tall = H / W > 1.2, wide = W / H > 2; L('head').y = tall ? .74 : wide ? .5 : .78; L('price').y = tall ? .83 : wide ? .7 : .88; L('kick').y = wide ? .2 : .1; if (wide) { D.px = .25; L('head').x = L('price').x = L('kick').x = .65; L('head').max = .6; } else { D.px = .5; L('head').x = L('price').x = L('kick').x = .5; L('head').max = .84; } re(); };
    const upl = async (inp, key) => { const f = inp.files[0]; if (!f) return; const im = await app.resizeImage(f, 1600, .9); D[key] = im.url; re(); };
    v.querySelector('#stPhoto').onchange = e => upl(e.target, 'photo'); v.querySelector('#stBg').onchange = e => upl(e.target, 'bgImg');
    v.addEventListener('click', e => {
      const eye = e.target.closest('[data-eye]'); if (eye) { const l = L(eye.dataset.eye); l.on = l.on === false; return re(); }
      const ly = e.target.closest('[data-ly]'); if (ly) { sel = ly.dataset.ly; return re(); }
      if (e.target.id === 'stAddT') { const id = 't' + Date.now(); D.layers.push({ id, t: 'text', text: 'নতুন লেখা', x: .5, y: .5, size: 54, color: TPL[D.tpl].ink, w: 700, font: BN, custom: true }); sel = id; return re(); }
      if (e.target.id === 'stDelL') { D.layers = D.layers.filter(l => l.id !== sel); sel = null; return re(); }
      if (e.target.id === 'stReset') { D.ps = 1; D.px = .5; D.py = .5; D.f = { b: 100, c: 100, s: 100 }; return re(); }
    });
    v.addEventListener('input', e => {
      const r = e.target.dataset.rg;
      if (r) { const n = +e.target.value; if (sel === 'photo') { if (r === 'ps') D.ps = n / 100; else if (r === 'px') D.px = n / 100; else if (r === 'py') D.py = n / 100; else D.f[r[1]] = n; } else if (sel) L(sel).size = n; return render(); }
      if (e.target.id === 'stTxt') { L(sel).text = e.target.value; render(); }
      if (e.target.id === 'stCol') { L(sel).color = e.target.value; render(); }
      if (e.target.id === 'stBgc') { L(sel).bgc = e.target.value; render(); }
      if (e.target.id === 'stW') { L(sel).w = +e.target.value; render(); }
      if (e.target.id === 'stF') { const f = e.target.value, l = L(sel); l.font = fontCss(f); document.fonts.load(`700 40px "${f}"`, 'অA').catch(() => {}).then(() => render()); }
    });
    // drag on canvas
    let drag = null;
    const pt = e => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * cv.width, y: (e.clientY - r.top) / r.height * cv.height }; };
    cv.onpointerdown = e => { const p = pt(e); const h = [...hits].reverse().find(z => p.x >= z.X && p.x <= z.X + z.w && p.y >= z.Y && p.y <= z.Y + z.h); sel = h ? h.id : null; if (h) { drag = { p, ox: h.id === 'photo' ? D.px : L(h.id).x, oy: h.id === 'photo' ? D.py : L(h.id).y }; cv.setPointerCapture(e.pointerId); } re(); };
    cv.onpointermove = e => { if (!drag) return; const p = pt(e), dx = (p.x - drag.p.x) / cv.width, dy = (p.y - drag.p.y) / cv.height; if (sel === 'photo') { D.px = drag.ox + dx; D.py = drag.oy + dy; } else { L(sel).x = drag.ox + dx; L(sel).y = drag.oy + dy; } render(); };
    cv.onpointerup = () => { drag = null; };
    const fileName = () => 'smartpetshop-' + (D.pid || 'poster') + '-' + D.size;
    const clean = async () => { const s = sel; sel = null; await render(); return () => { sel = s; render(); }; };
    v.querySelector('#stPng').onclick = async () => { const back = await clean(); try { const a = document.createElement('a'); a.download = fileName() + '.png'; a.href = cv.toDataURL('image/png'); a.click(); app.toast('⬇️ ডাউনলোড হচ্ছে'); } catch (e) { app.toast('এই ছবিটা অন্য সাইটের, ডাউনলোড আটকে গেছে। "নিজের ছবি" দিয়ে আবার চেষ্টা করুন', 5000); } back(); };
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
    v.querySelector('#stAI').onclick = () => app.go('assistant', D.pid);
    // background removal: the shop's saved clean cut-out if there is one, otherwise cut it here in the browser
    let cuts = null;
    const cutBg = async btn => {
      const prod = app.ST.products.find(x => x.id === D.pid);
      app.busy(btn, true); app.toast('✂️ ব্যাকগ্রাউন্ড কাটা হচ্ছে… প্রথমবার ২০-৩০ সেকেন্ড লাগতে পারে', 6000);
      try {
        if (!cuts) cuts = (await app.api('ai?cuts=1').catch(() => ({}))).cuts || {};
        const c = prod && cuts[prod.id];
        if (c && c.src === prod.image && (c.v || 1) >= 2 && D.photo === app.imgUrl(prod.image)) { D.origPhoto = D.photo; D.photo = '../' + c.img; }
        else {
          const src = D.photo.startsWith('data:') ? D.photo : D.photo.replace(/^\.\.\//, '/');
          const art = await window.PosterEngine.productArt({ image: src });
          if (!art || !art.cut) throw new Error('এই ছবির ব্যাকগ্রাউন্ড কাটা গেল না');
          D.origPhoto = D.photo; D.photo = art.c.toDataURL('image/png');
          if (art.fresh && prod && !D.origPhoto.startsWith('data:')) app.api('ai', { body: { action: 'cut', pid: prod.id, png: art.fresh, v: 2 } }).then(j => { cuts[prod.id] = j.cut; }).catch(() => {});
        }
        await render(); app.toast('✅ ব্যাকগ্রাউন্ড রিমুভ হয়েছে');
      } catch (er) { app.toast('❌ ' + er.message, 4000); }
      app.busy(btn, false);
    };
    v.addEventListener('click', e => {
      if (e.target.closest('#stCut') || e.target.closest('#stCut2')) return cutBg(e.target.closest('button'));
      if (e.target.closest('#stOrig')) { if (D.origPhoto) { D.photo = D.origPhoto; D.origPhoto = ''; render(); } return; }
      if (e.target.closest('#stPost') || e.target.closest('#stPost2')) return postIt();
      if (e.target.closest('#stPng2')) return v.querySelector('#stPng').click();
      const gp = e.target.closest('[data-gpost]'); if (gp) { e.preventDefault(); const it = galItems[+gp.dataset.gpost]; return window.Ops.publishModal(it.url, it.job); }
    });
    const capOf = (prod, head) => `🐾 ${head || (prod ? app.pname(prod) : 'Smart Pet Shop BD')}\n${prod ? '✨ ' + app.pname(prod) + (prod.size ? ' · ' + prod.size : '') + '\n' : ''}✅ ১০০% অরিজিনাল · 🚚 সারা দেশে হোম ডেলিভারি\n💬 দাম ও অফার জানতে ইনবক্স করুন বা ওয়েবসাইটে দেখুন\n🛒 ${app.SITE}${prod ? '#p=' + encodeURIComponent(prod.id) : ''}\n📞 ${app.ST.settings.phone || ''}`;
    const postIt = async () => {
      const back = await clean(); let url;
      try { url = cv.toDataURL('image/jpeg', 0.92); } catch (er) { back(); return app.toast('এই ছবিটা অন্য সাইটের, পোস্ট করা যাচ্ছে না। "নিজের ছবি" দিয়ে আবার চেষ্টা করুন', 5000); }
      back(); const prod = app.ST.products.find(x => x.id === D.pid), head = (L('head') || {}).text || '';
      window.Ops.publishModal(url, { p: { id: D.pid, name: prod ? app.pname(prod) : head, price: prod ? +prod.price : 0 }, head, style: 'studio-' + D.tpl, caption: capOf(prod, head) });
    };
    const galItems = [];
    v.querySelector('#stBatch').onclick = async e => {
      const c = v.querySelector('#stBC').value, n = +v.querySelector('#stBN').value;
      let list = app.ST.products.filter(p => p.stock !== false && p.image && (!c || (c === 'featured' ? p.featured : p.cat === c)));
      list = list.sort(() => Math.random() - .5).slice(0, n); if (!list.length) return app.toast('কোনো প্রোডাক্ট মেলেনি');
      app.busy(e.target, true); const gal = v.querySelector('#stGalIn'); v.querySelector('#stGal').classList.remove('hidden'); gal.innerHTML = ''; galItems.length = 0;
      const keys = Object.keys(TPL), [W, H] = SIZES[D.size], off = document.createElement('canvas'); off.width = W; off.height = H; const ox = off.getContext('2d');
      for (let i = 0; i < list.length; i++) {
        const d = newDoc(list[i], keys[i % keys.length], D.size); ox.clearRect(0, 0, W, H); await draw(ox, W, H, d);
        let url; try { url = off.toDataURL('image/jpeg', .9); } catch (er) { continue; }
        await new Promise(r => setTimeout(r, 0)); // keep the screen responsive between posters
        galItems.push({ url, job: { p: { id: list[i].id, name: app.pname(list[i]), price: +list[i].price }, head: app.pname(list[i]), style: 'studio-' + d.tpl, caption: capOf(list[i]) } });
        gal.insertAdjacentHTML('beforeend', `<div class="pcard"><a download="smartpetshop-${list[i].id}.jpg" href="${url}"><div class="pim" style="background-image:url(${url});aspect-ratio:${W}/${H};background-size:cover"></div></a><div class="pb"><b>${app.esc(app.pname(list[i]))}</b><div class="row" style="margin-top:6px"><button class="btn sm primary" data-gpost="${galItems.length - 1}">📣 পোস্ট</button><a class="btn sm" download="smartpetshop-${list[i].id}.jpg" href="${url}">⬇️</a></div></div></div>`);
      }
      hits = []; app.busy(e.target, false); render(); gal.scrollIntoView({ behavior: 'smooth' });
    };
  }
  window.Studio = { view, mount };
})();
