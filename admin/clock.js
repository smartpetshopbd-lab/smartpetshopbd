/* Small premium touches for the admin:
   - a floating glass clock with the exact Bangladesh time (synced to the server clock), Bangla + Bengali-calendar date
   - privacy mode (blur all money figures with one tap, handy when showing the phone to someone)
   - online / offline notice, and a little confetti when an order is delivered */
(function () {
  'use strict';
  const BN = s => String(s).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
  const KEY = 'spsb_clock', POS = 'spsb_clock_pos', PRIV = 'spsb_privacy';
  const cfg = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
  let off = 0; // server time - device time (ms)
  async function sync() { // the device clock can be minutes off; the server's Date header is exact to the second
    try {
      const t0 = Date.now(), r = await fetch('/api/config', { method: 'GET', cache: 'no-store' }), t1 = Date.now();
      const d = Date.parse(r.headers.get('date')); if (d) off = d + 500 - (t0 + t1) / 2;
    } catch (e) {}
  }
  const now = () => new Date(Date.now() + off);
  const dhaka = d => new Date(d.getTime() + 6 * 3600e3); // Bangladesh is UTC+6 all year
  const DAYS = ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'];
  const MON = ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'];
  const BMON = ['বৈশাখ', 'জ্যৈষ্ঠ', 'আষাঢ়', 'শ্রাবণ', 'ভাদ্র', 'আশ্বিন', 'কার্তিক', 'অগ্রহায়ণ', 'পৌষ', 'মাঘ', 'ফাল্গুন', 'চৈত্র'];
  // Bangladesh's revised Bengali calendar (2019): 1 Boishakh = 14 April; the first six months have 31 days,
  // Falgun has 29 (30 in a Gregorian leap year), the others 30.
  function bangla(d) {
    const y = d.getUTCFullYear(), start = Date.UTC(d.getUTCMonth() > 3 || (d.getUTCMonth() === 3 && d.getUTCDate() >= 14) ? y : y - 1, 3, 14);
    const gy = new Date(start).getUTCFullYear(), leap = (gy + 1) % 4 === 0 && ((gy + 1) % 100 !== 0 || (gy + 1) % 400 === 0);
    const len = [31, 31, 31, 31, 31, 31, 30, 30, 30, 30, leap ? 30 : 29, 30];
    let n = Math.floor((Date.UTC(y, d.getUTCMonth(), d.getUTCDate()) - start) / 864e5), m = 0;
    while (m < 11 && n >= len[m]) { n -= len[m]; m++; }
    return `${BN(n + 1)} ${BMON[m]} ${BN(gy - 593)} বঙ্গাব্দ`;
  }
  const greet = h => h < 5 ? 'শুভ রাত্রি 🌙' : h < 12 ? 'শুভ সকাল ☀️' : h < 16 ? 'শুভ দুপুর 🌤️' : h < 19 ? 'শুভ বিকেল 🌇' : 'শুভ সন্ধ্যা 🌆';

  const el = document.createElement('div');
  el.id = 'fclock'; el.className = 'fclock'; el.setAttribute('role', 'timer'); el.setAttribute('aria-label', 'বাংলাদেশ সময়'); el.dataset.noi18n = '1';
  el.innerHTML = `<i class="fc-ring"></i><div class="fc-main"><span class="fc-dot"></span><b class="fc-t">--:--</b><small class="fc-s">--</small><em class="fc-ap"></em></div>
    <div class="fc-more"><div class="fc-g"></div><div class="fc-d"></div><div class="fc-b"></div><div class="fc-z">🇧🇩 ঢাকা · GMT+6 · সার্ভারের সাথে মেলানো</div>
    <div class="fc-acts"><button data-fc="priv">👁️ টাকা লুকান</button><button data-fc="hide">✕ ঘড়ি লুকান</button></div></div>`;
  function place() {
    let p = null; try { p = JSON.parse(localStorage.getItem(POS) || 'null'); } catch (e) {}
    const W = innerWidth, H = innerHeight;
    const x = p ? Math.min(Math.max(8, p.x * W), W - 120) : W - 150, y = p ? Math.min(Math.max(8, p.y * H), H - 60) : (W < 900 ? H - 250 : H - 84);
    el.style.left = x + 'px'; el.style.top = y + 'px';
  }
  function fit() { // keep the opened panel on screen
    const r = el.getBoundingClientRect();
    if (r.right > innerWidth - 6) el.style.left = Math.max(6, innerWidth - r.width - 6) + 'px';
    if (r.bottom > innerHeight - 6) el.style.top = Math.max(6, innerHeight - r.height - 6) + 'px';
  }
  function tick() {
    const d = dhaka(now()), h = d.getUTCHours(), m = d.getUTCMinutes(), s = d.getUTCSeconds(), h12 = h % 12 || 12;
    el.querySelector('.fc-t').textContent = BN(String(h12).padStart(2, '0') + ':' + String(m).padStart(2, '0'));
    el.querySelector('.fc-s').textContent = BN(String(s).padStart(2, '0'));
    el.querySelector('.fc-ap').textContent = h < 12 ? 'AM' : 'PM';
    el.style.setProperty('--sec', (s / 60 * 360) + 'deg');
    if (el.classList.contains('open') || !el.dataset.d) {
      el.querySelector('.fc-g').textContent = greet(h);
      el.querySelector('.fc-d').textContent = `${DAYS[d.getUTCDay()]}, ${BN(d.getUTCDate())} ${MON[d.getUTCMonth()]} ${BN(d.getUTCFullYear())}`;
      el.querySelector('.fc-b').textContent = bangla(d); el.dataset.d = '1';
    }
  }
  // drag to move (position kept), tap to open the details
  let drag = null;
  el.addEventListener('pointerdown', e => { if (e.target.closest('button')) return; drag = { x: e.clientX, y: e.clientY, l: el.offsetLeft, t: el.offsetTop, moved: false }; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (Math.abs(dx) + Math.abs(dy) > 6) drag.moved = true; if (drag.moved) { el.style.left = Math.min(Math.max(4, drag.l + dx), innerWidth - el.offsetWidth - 4) + 'px'; el.style.top = Math.min(Math.max(4, drag.t + dy), innerHeight - 50) + 'px'; } });
  el.addEventListener('pointerup', () => { if (!drag) return; if (drag.moved) localStorage.setItem(POS, JSON.stringify({ x: el.offsetLeft / innerWidth, y: el.offsetTop / innerHeight })); else { el.classList.toggle('open'); tick(); fit(); } drag = null; });
  el.addEventListener('click', e => {
    const b = e.target.closest('[data-fc]'); if (!b) return; e.stopPropagation();
    if (b.dataset.fc === 'priv') privacy(!document.documentElement.classList.contains('privacy'));
    if (b.dataset.fc === 'hide') { show(false); window.toast && toast('ঘড়ি লুকানো হলো · থিম স্টুডিও থেকে আবার আনা যাবে'); }
  });
  function privacy(on) {
    document.documentElement.classList.toggle('privacy', on); localStorage.setItem(PRIV, on ? '1' : '0');
    const b = el.querySelector('[data-fc="priv"]'); if (b) b.textContent = on ? '👁️ টাকা দেখান' : '👁️ টাকা লুকান';
    window.toast && toast(on ? '🙈 টাকার অঙ্ক লুকানো হলো' : '👁️ টাকার অঙ্ক দেখানো হচ্ছে');
  }
  function show(on) { const c = cfg(); c.off = !on; localStorage.setItem(KEY, JSON.stringify(c)); el.style.display = on ? '' : 'none'; }
  let iv = null;
  function start() {
    if (!document.body) return setTimeout(start, 50);
    document.body.appendChild(el); place(); tick(); sync().then(tick);
    if (cfg().off) el.style.display = 'none';
    if (localStorage.getItem(PRIV) === '1') { document.documentElement.classList.add('privacy'); el.querySelector('[data-fc="priv"]').textContent = '👁️ টাকা দেখান'; }
    clearInterval(iv); iv = setInterval(tick, 250); setInterval(sync, 10 * 60e3);
    addEventListener('resize', place);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) sync().then(tick); });
  }
  // little celebrations and connection notices
  function confetti() {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const c = document.createElement('canvas'); c.className = 'confetti'; c.width = innerWidth; c.height = innerHeight; document.body.appendChild(c);
    const x = c.getContext('2d'), cols = ['#ff3d8b', '#ffd36b', '#2ee6c1', '#8b5cf6', '#38bdf8'];
    const P = Array.from({ length: 90 }, () => ({ x: innerWidth / 2, y: innerHeight * 0.35, vx: (Math.random() - 0.5) * 14, vy: -Math.random() * 12 - 4, r: Math.random() * 6 + 3, c: cols[Math.random() * cols.length | 0], a: Math.random() * 6 }));
    let f = 0; (function run() { x.clearRect(0, 0, c.width, c.height); P.forEach(p => { p.vy += 0.35; p.x += p.vx; p.y += p.vy; p.a += 0.2; x.save(); x.translate(p.x, p.y); x.rotate(p.a); x.fillStyle = p.c; x.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2); x.restore(); }); if (++f < 110) requestAnimationFrame(run); else c.remove(); })();
  }
  addEventListener('offline', () => window.toast && toast('📡 ইন্টারনেট নেই · নেট এলে নিজে থেকে আবার চলবে', 5000));
  addEventListener('online', () => { window.toast && toast('✅ ইন্টারনেট ফিরে এসেছে'); sync(); });
  window.SPSBClock = { show, privacy, confetti, isOn: () => !cfg().off, now };
  start();
})();
