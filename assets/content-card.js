/* Photo card for the AI content studio (shared by the admin and the GitHub workflow renderer).
   SPSBCard.render(canvas, { img, title: 'part 1|highlighted part 2', kicker, credit, cta }) -> draws a 1080x1350 viral-style card. */
(function () {
  const W = 1080, H = 1350;
  const HEAD = '"Baloo Da 2","Hind Siliguri",sans-serif', BN = '"Hind Siliguri","Baloo Da 2",sans-serif';
  let fontsP;
  function fonts() {
    if (fontsP) return fontsP;
    let css = Promise.resolve(); // document.fonts.load() finds nothing until the stylesheet itself has arrived
    if (!document.querySelector('link[data-cc-fonts]')) {
      const l = document.createElement('link'); l.rel = 'stylesheet'; l.dataset.ccFonts = '1';
      l.href = 'https://fonts.googleapis.com/css2?family=Baloo+Da+2:wght@600;700;800&family=Hind+Siliguri:wght@500;600;700&display=swap';
      css = new Promise(r => { l.onload = l.onerror = r; }); document.head.appendChild(l);
    }
    fontsP = Promise.race([css.then(() => Promise.all(['800 60px "Baloo Da 2"', '700 60px "Baloo Da 2"', '600 40px "Hind Siliguri"', '700 40px "Hind Siliguri"'].map(f => document.fonts.load(f, 'বাংলা Smart')))), new Promise(r => setTimeout(r, 9000))]).then(() => document.fonts.ready);
    return fontsP;
  }
  const load = src => new Promise(res => { if (!src) return res(null); const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
  function cover(x, img, w, h) { const s = Math.max(w / img.width, h / img.height), iw = img.width * s, ih = img.height * s; x.drawImage(img, (w - iw) / 2, Math.min(0, (h - ih) * 0.35), iw, ih); }
  function rr(x, X, Y, w, h, r) { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); }
  // wraps words (both parts keep their own colour) into at most maxLines lines
  function layout(x, parts, size, maxW, split) {
    x.font = `800 ${size}px ${HEAD}`;
    const words = []; parts.forEach((p, i) => p.split(/\s+/).filter(Boolean).forEach(w => words.push({ w, hi: i === 1 })));
    const lines = [[]]; let cur = 0;
    for (const wd of words) {
      const ww = x.measureText(wd.w + ' ').width;
      const last = lines[lines.length - 1];
      if ((cur + ww > maxW || (split && wd.hi && last.length && !last[last.length - 1].hi)) && lines[lines.length - 1].length) { lines.push([]); cur = 0; }
      lines[lines.length - 1].push(wd); cur += ww;
    }
    return lines;
  }
  async function render(c, o) {
    await fonts();
    c.width = W; c.height = H; const x = c.getContext('2d');
    x.imageSmoothingQuality = 'high';
    const [img, logo] = await Promise.all([load(o.img), load(o.logo || '/assets/logo-sm.webp')]);
    // background: the story photo, or a rich gradient with a soft glow
    if (img) cover(x, img, W, H);
    else {
      const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2b1055'); g.addColorStop(0.55, '#7a1f5c'); g.addColorStop(1, '#f0a04b');
      x.fillStyle = g; x.fillRect(0, 0, W, H);
      const r = x.createRadialGradient(W * 0.7, H * 0.3, 20, W * 0.7, H * 0.3, 700); r.addColorStop(0, 'rgba(255,220,150,.45)'); r.addColorStop(1, 'rgba(255,220,150,0)'); x.fillStyle = r; x.fillRect(0, 0, W, H);
      x.font = '180px serif'; x.globalAlpha = 0.12; x.fillText('🐾', W * 0.62, H * 0.42); x.globalAlpha = 1;
    }
    // cinematic grade: vignette + deep bottom gradient for the headline
    const v = x.createRadialGradient(W / 2, H * 0.4, H * 0.25, W / 2, H * 0.45, H * 0.85); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,.55)'); x.fillStyle = v; x.fillRect(0, 0, W, H);
    const top = x.createLinearGradient(0, 0, 0, 260); top.addColorStop(0, 'rgba(0,0,0,.55)'); top.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = top; x.fillRect(0, 0, W, 260);
    const b = x.createLinearGradient(0, H * 0.42, 0, H); b.addColorStop(0, 'rgba(8,4,14,0)'); b.addColorStop(0.45, 'rgba(8,4,14,.78)'); b.addColorStop(1, 'rgba(8,4,14,.97)'); x.fillStyle = b; x.fillRect(0, H * 0.42, W, H * 0.58);
    // brand (top left)
    if (logo) { x.save(); x.beginPath(); x.arc(92, 92, 44, 0, Math.PI * 2); x.closePath(); x.fillStyle = '#fff'; x.fill(); x.clip(); x.drawImage(logo, 48, 48, 88, 88); x.restore(); x.lineWidth = 4; x.strokeStyle = 'rgba(255,211,107,.9)'; x.beginPath(); x.arc(92, 92, 46, 0, Math.PI * 2); x.stroke(); }
    x.fillStyle = '#fff'; x.font = `700 34px ${BN}`; x.textBaseline = 'middle'; x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 10;
    x.fillText('Smart Pet Shop BD', 156, 80); x.font = `500 24px ${BN}`; x.globalAlpha = 0.85; x.fillText('বিড়াল ও পোষা প্রাণীর গল্প', 156, 114); x.globalAlpha = 1; x.shadowBlur = 0;
    // kicker chip (top right)
    if (o.kicker) {
      x.font = `700 30px ${BN}`; const kw = x.measureText(o.kicker).width + 52;
      rr(x, W - 48 - kw, 58, kw, 66, 33); const kg = x.createLinearGradient(W - 48 - kw, 0, W - 48, 0); kg.addColorStop(0, '#ffd36b'); kg.addColorStop(1, '#ff9f43'); x.fillStyle = kg; x.fill();
      x.fillStyle = '#2a1405'; x.textAlign = 'center'; x.fillText(o.kicker, W - 48 - kw / 2, 92); x.textAlign = 'left';
    }
    // headline: auto size, up to 3 lines, second part in gold
    const parts = String(o.title || '').split('|').map(s => s.trim()).filter(Boolean).slice(0, 2);
    let size = 108, lines;
    for (; size >= 58; size -= 4) {
      lines = layout(x, parts, size, W - 150, true); if (lines.length <= 3) break; // the gold part starts on its own line when that fits
      lines = layout(x, parts, size, W - 150); if (lines.length <= 3 && size <= 92) break;
    }
    const lh = size * 1.18, cta = o.cta === undefined ? 'পুরো গল্পটা পড়ুন নিচে 👇' : o.cta;
    let y = H - 150 - (lines.length - 1) * lh - (cta ? 0 : -40);
    const barTop = y - size * 0.75;
    x.fillStyle = '#ffd36b'; rr(x, 56, barTop, 10, lines.length * lh - size * 0.25, 5); x.fill();
    x.textBaseline = 'alphabetic'; x.font = `800 ${size}px ${HEAD}`; x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 18; x.shadowOffsetY = 4;
    const gold = x.createLinearGradient(0, barTop, 0, barTop + lines.length * lh); gold.addColorStop(0, '#ffe39a'); gold.addColorStop(1, '#ffb347');
    for (const ln of lines) {
      let X = 90;
      for (const wd of ln) { x.fillStyle = wd.hi ? gold : '#ffffff'; x.fillText(wd.w, X, y); X += x.measureText(wd.w + ' ').width; }
      y += lh;
    }
    x.shadowBlur = 0; x.shadowOffsetY = 0;
    if (cta) { x.font = `600 34px ${BN}`; x.fillStyle = 'rgba(255,255,255,.88)'; x.fillText(cta, 90, H - 82); }
    if (o.credit) { x.font = `500 20px ${BN}`; x.fillStyle = 'rgba(255,255,255,.55)'; x.textAlign = 'right'; x.fillText(o.credit, W - 40, H - 34); x.textAlign = 'left'; }
    return c;
  }
  window.SPSBCard = { render, W, H };
})();
