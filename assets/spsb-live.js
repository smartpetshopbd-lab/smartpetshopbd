/* Smart Pet Shop BD – links the public site to the admin panel:
   visit stats, order capture (WhatsApp/Messenger), live chat bubble, homepage offer banners. */
(function () {
  'use strict';
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const post = (u, d) => { const b = JSON.stringify(d); try { if (navigator.sendBeacon && navigator.sendBeacon(u, new Blob([b], { type: 'text/plain' }))) return; } catch (e) {} fetch(u, { method: 'POST', body: b, keepalive: true }).catch(() => {}); };

  /* ---------- visit stats (one beacon per visit) ---------- */
  const V = { views: 1, pv: 0, cart: 0, oc: 0, ids: [], t0: Date.now(), sent: false };
  const ref = document.referrer, qs = new URLSearchParams(location.search);
  V.src = qs.get('utm_source') || (qs.has('fbclid') || /facebook|fb\.|messenger/.test(ref) ? 'facebook' : /google\./.test(ref) ? 'google' : /instagram/.test(ref) ? 'instagram' : ref && !ref.includes(location.host) ? (new URL(ref).hostname.replace('www.', '')) : 'direct');
  const send = () => { if (V.sent || /bot|crawl|spider/i.test(navigator.userAgent)) return; V.sent = true;
    post('/api/track', { views: V.views, pv: V.pv, cart: V.cart, oc: V.oc, ids: V.ids.slice(0, 20), sec: Math.round((Date.now() - V.t0) / 1000), src: V.src, m: matchMedia('(max-width:800px)').matches ? 1 : 0, page: location.pathname + (location.hash.startsWith('#p=') ? '#product' : '') }); };
  addEventListener('pagehide', send); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') send(); });
  addEventListener('hashchange', () => { V.views++; const m = location.hash.match(/^#p=(.+)/); if (m) { V.pv++; V.ids.push(decodeURIComponent(m[1])); } });
  const m0 = location.hash.match(/^#p=(.+)/); if (m0) { V.pv++; V.ids.push(decodeURIComponent(m0[1])); }
  // wrap site functions (global function declarations) to count product opens and cart adds
  const wrap = (name, fn) => { const o = window[name]; if (typeof o === 'function') window[name] = function () { try { fn.apply(this, arguments); } catch (e) {} return o.apply(this, arguments); }; };
  addEventListener('load', () => {
    wrap('openP', id => { V.pv++; V.ids.push(id); });
    wrap('setQty', (id, q) => { try { if (q > (cart[id] || 0)) V.cart++; } catch (e) { V.cart++; } });
  });

  /* ---------- order capture ---------- */
  document.addEventListener('click', e => {
    const wa = e.target.closest('#cfoot .b-wa, #cfoot [data-msorder], [data-msorder]');
    if (!wa) return;
    V.oc++;
    try {
      const it = items(); if (!it.length) return;
      const c = cust || {}, f = fee();
      const sig = it.map(x => x.p.id + 'x' + x.q).join('|') + '|' + (c.phone || '');
      post('/api/order', { via: wa.matches('[data-msorder]') ? 'messenger' : 'whatsapp', items: it.map(x => ({ id: x.p.id, name: x.p.name_en || x.p.name_bn, size: x.p.size || '', price: x.p.price, q: x.q })), fee: f, area: area, dist: c.dist, upz: c.upz, zone: (typeof zone === 'function' ? zone() : null), coupon: c.coupon || '', name: c.name, phone: c.phone, addr: c.addr, note: c.note, sig: btoa(unescape(encodeURIComponent(sig))).slice(0, 64) });
    } catch (er) {}
  }, true);

  /* ---------- live chat bubble ---------- */
  const css = `.spc-b{position:fixed;right:20px;bottom:150px;z-index:52;width:54px;height:54px;border-radius:50%;border:0;cursor:pointer;background:linear-gradient(135deg,#e83e7a,#c9952b);color:#fff;font-size:24px;box-shadow:0 14px 30px -10px #e83e7a;display:grid;place-items:center;animation:spcIn .6s cubic-bezier(.2,.9,.2,1)}
  .spc-b i{position:absolute;top:-2px;right:-2px;background:#fff;color:#e83e7a;font:700 11px/18px sans-serif;min-width:18px;border-radius:9px;font-style:normal}
  .spc-w{position:fixed;right:16px;bottom:214px;z-index:121;width:min(350px,calc(100vw - 32px));height:min(470px,62vh);background:#fff;border-radius:22px;box-shadow:0 30px 60px -20px #0007;display:flex;flex-direction:column;overflow:hidden;font-family:inherit;transform-origin:bottom right;animation:spcIn .35s cubic-bezier(.2,.9,.2,1)}
  .spc-h{background:linear-gradient(120deg,#1a0e06,#4a2a0d 60%,#8a6320);color:#fff;padding:14px 16px;display:flex;gap:10px;align-items:center}.spc-h b{display:block}.spc-h small{opacity:.8;font-size:12px}.spc-h button{margin-left:auto;background:none;border:0;color:#fff;font-size:20px;cursor:pointer}
  .spc-m{flex:1;overflow:auto;padding:12px;display:flex;flex-direction:column;gap:8px;background:#fff8ef}
  .spc-m div{max-width:80%;padding:9px 13px;border-radius:16px;font-size:14px;line-height:1.4;background:#fff;color:#3a2416;box-shadow:0 2px 6px #0001;align-self:flex-start;white-space:pre-wrap}
  .spc-m div.me{align-self:flex-end;background:#e83e7a;color:#fff}
  .spc-m .spc-ty{display:flex;gap:4px;padding:12px 14px}.spc-ty i{width:7px;height:7px;border-radius:50%;background:#c9952b;animation:spcTy 1s infinite}.spc-ty i:nth-child(2){animation-delay:.15s}.spc-ty i:nth-child(3){animation-delay:.3s}
  @keyframes spcTy{50%{transform:translateY(-5px);opacity:.4}}
  .spc-f{display:flex;gap:6px;padding:10px;border-top:1px solid #f0e2cc}.spc-f input{flex:1;border:1px solid #e6cfa8;border-radius:12px;padding:10px;font:inherit;min-width:0}.spc-f button{border:0;border-radius:12px;background:#e83e7a;color:#fff;padding:0 14px;font-weight:700;cursor:pointer}
  .spc-n{display:flex;gap:6px;padding:8px 10px 0}.spc-n input{flex:1;min-width:0;border:1px solid #e6cfa8;border-radius:10px;padding:8px;font:inherit;font-size:13px}
  @keyframes spcIn{from{opacity:0;transform:scale(.6) translateY(20px)}}
  @media(max-width:800px){.spc-b{bottom:calc(150px + env(safe-area-inset-bottom));right:14px}.spc-w{bottom:calc(210px + env(safe-area-inset-bottom))}}
  .spb{width:min(1200px,92%);margin:22px auto 0;position:relative;border-radius:26px;overflow:hidden;box-shadow:0 24px 50px -28px #4a251299}
  .spb-t{display:flex;transition:transform .7s cubic-bezier(.2,.8,.2,1)}
  .spb-s{min-width:100%;min-height:220px;padding:34px 40px;color:#fff;background:linear-gradient(120deg,#1a0e06,#4a2a0d 60%,#8a6320) center/cover;position:relative;display:flex;flex-direction:column;justify-content:center;gap:6px}
  .spb-s::before{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#120a04dd,#120a0455 70%,transparent)}
  .spb-s>*{position:relative;max-width:560px}.spb-s small{color:#f6dc95;font-weight:700;letter-spacing:.05em}.spb-s h3{font-size:clamp(1.6rem,4vw,2.6rem);line-height:1.1;margin:0}.spb-s h3 em{font-style:normal;color:#ff7aa8}.spb-s p{opacity:.9;margin:0}
  .spb-s a{align-self:flex-start;margin-top:10px;background:linear-gradient(135deg,#f6dc95,#c9952b);color:#2a1608;padding:11px 22px;border-radius:99px;font-weight:700;text-decoration:none}
  .spb-d{position:absolute;bottom:12px;left:0;right:0;display:flex;gap:6px;justify-content:center}.spb-d i{width:8px;height:8px;border-radius:5px;background:#fff6;transition:.3s;cursor:pointer}.spb-d i.on{width:24px;background:#fff}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  let cid = localStorage.getItem('spsChatId'); if (!cid) { cid = (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).replace(/[^a-z0-9]/g, ''); localStorage.setItem('spsChatId', cid); }
  let open = false, msgs = [], timer, seen = +(localStorage.getItem('spsChatSeen') || 0);
  const btn = document.createElement('button'); btn.className = 'spc-b'; btn.setAttribute('aria-label', 'Chat with us'); btn.innerHTML = '💬'; document.body.appendChild(btn);
  const draw = () => { const m = $('.spc-m'); if (!m) return; m.innerHTML = '<div>Assalamu Alaikum! 👋 How can we help you? Ask about any product, price or delivery.<br>আসসালামু আলাইকুম! কী জানতে চান লিখুন।</div>' + msgs.map(x => `<div class="${x.from === 'customer' ? 'me' : ''}">${esc(x.text)}</div>`).join(''); m.scrollTop = m.scrollHeight; };
  const load = async () => { try { const j = await (await fetch('/api/chat?cid=' + cid)).json(); msgs = j.msgs || []; const shop = msgs.filter(x => x.from === 'shop'); const n = shop.filter(x => x.t > seen).length;
    if (open) { draw(); if (shop.length) { seen = shop[shop.length - 1].t; localStorage.setItem('spsChatSeen', seen); } } else btn.innerHTML = '💬' + (n ? `<i>${n}</i>` : ''); } catch (e) {} };
  btn.onclick = () => {
    open = !open; const w = $('.spc-w'); if (w) { w.remove(); clearInterval(timer); timer = setInterval(load, 60000); return; }
    const c = (() => { try { return JSON.parse(localStorage.getItem('spsCust') || '{}'); } catch (e) { return {}; } })();
    document.body.insertAdjacentHTML('beforeend', `<div class="spc-w"><div class="spc-h"><span style="font-size:26px">🐾</span><div><b>Smart Pet Shop BD</b><small>🤖 সাথে সাথে উত্তর · টিমও দেখছে</small></div><button aria-label="Close">✕</button></div><div class="spc-m"></div>
     ${msgs.length ? '' : `<div class="spc-n"><input id="spcN" placeholder="Name / নাম" value="${esc(c.name || '')}"><input id="spcP" placeholder="Phone / ফোন" inputmode="tel" value="${esc(c.phone || '')}"></div>`}
     <div class="spc-f"><input id="spcT" placeholder="Type a message… / লিখুন…"><button id="spcS">➤</button></div></div>`);
    $('.spc-h button').onclick = () => btn.click();
    const sendMsg = async () => { const t = $('#spcT').value.trim(); if (!t) return; $('#spcT').value = ''; msgs.push({ from: 'customer', text: t, t: Date.now() }); draw();
      const n = $('#spcN'), p = $('#spcP'), m = $('.spc-m'); if (m) { m.insertAdjacentHTML('beforeend', '<div class="spc-ty"><i></i><i></i><i></i></div>'); m.scrollTop = m.scrollHeight; }
      const j = await fetch('/api/chat', { method: 'POST', body: JSON.stringify({ cid, text: t, name: n && n.value, phone: p && p.value }) }).then(r => r.json()).catch(() => ({}));
      const nb = $('.spc-n'); if (nb) nb.remove();
      if (j && j.reply) { msgs.push(j.reply); seen = j.reply.t; localStorage.setItem('spsChatSeen', seen); }
      draw(); };
    $('#spcS').onclick = sendMsg; $('#spcT').onkeydown = e => { if (e.key === 'Enter') sendMsg(); };
    draw(); load(); clearInterval(timer); timer = setInterval(load, 8000); btn.innerHTML = '✕';
  };
  setTimeout(load, 4000); timer = setInterval(load, 60000);

  /* ---------- homepage offer banners (from admin → Photos & Banners) ---------- */
  fetch('/data/settings.json').then(r => r.json()).then(s => {
    const B = (s.banners || []).filter(b => b.on !== false && (b.big || b.image)); const hero = document.querySelector('section.hero'); if (!B.length || !hero) return;
    const img = p => !p ? '' : /^https:\/\//.test(p) && !p.startsWith(location.origin) ? '/api/img?u=' + encodeURIComponent(p) : /^https?:/.test(p) ? p : '/' + p.replace(/^\//, '');
    const el = document.createElement('div'); el.className = 'spb';
    el.innerHTML = `<div class="spb-t">${B.map(b => `<div class="spb-s" style="${b.image ? `background-image:url('${esc(img(b.image))}')` : ''}">${b.small ? `<small>${esc(b.small)}</small>` : ''}<h3>${esc(b.big || '')} ${b.hl ? `<em>${esc(b.hl)}</em>` : ''}</h3>${b.desc ? `<p>${esc(b.desc)}</p>` : ''}${b.btn ? `<a href="${esc(b.link || '#shop')}">${esc(b.btn)}</a>` : ''}</div>`).join('')}</div>${B.length > 1 ? `<div class="spb-d">${B.map((_, i) => `<i data-i="${i}" class="${i ? '' : 'on'}"></i>`).join('')}</div>` : ''}`;
    hero.insertAdjacentElement('afterend', el);
    let i = 0; const to = k => { i = (k + B.length) % B.length; el.firstChild.style.transform = `translateX(-${i * 100}%)`; el.querySelectorAll('.spb-d i').forEach((d, j) => d.classList.toggle('on', j === i)); };
    el.addEventListener('click', e => { const d = e.target.closest('[data-i]'); if (d) to(+d.dataset.i); });
    if (B.length > 1) setInterval(() => to(i + 1), 5000);
  }).catch(() => {});

  /* ---------- robot / AI posters strip ("Today's picks") ---------- */
  fetch('/api/posts').then(r => r.json()).then(j => {
    const L = (j.posts || []).slice(0, 10); const best = document.getElementById('best'); if (!L.length || !best) return;
    const st = document.createElement('style');
    st.textContent = `.spp{width:min(1200px,92%);margin:26px auto 6px}.spp h2{font-size:clamp(1.3rem,3vw,1.9rem);margin:0 0 4px}.spp p{margin:0 0 12px;opacity:.7;font-size:.92rem}
    .spp-r{display:flex;gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;padding:4px 2px 14px;scrollbar-width:thin}
    .spp-c{flex:0 0 min(240px,62vw);scroll-snap-align:start;border-radius:20px;overflow:hidden;background:#fff;box-shadow:0 18px 36px -22px #4a251299;cursor:pointer;transition:transform .3s;border:0;padding:0;text-align:left;font:inherit;color:inherit}
    .spp-c:hover{transform:translateY(-4px)}.spp-c img{width:100%;display:block;aspect-ratio:4/5;object-fit:cover;background:#f6efe6}
    .spp-c span{display:block;padding:9px 12px 12px;font-size:.84rem;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}`;
    document.head.appendChild(st);
    const el = document.createElement('section'); el.className = 'spp'; el.setAttribute('aria-label', "Today's picks");
    el.innerHTML = `<h2>🔥 আজকের স্পেশাল</h2><p>Today's picks · প্রতিদিনের নতুন অফার আর প্রোডাক্ট</p><div class="spp-r">${L.map(x => `<button class="spp-c" data-pp="${esc(x.pid)}"><img loading="lazy" src="${esc(x.img)}" alt="${esc(x.name || x.head)}"><span>${esc(x.name || x.head)}</span></button>`).join('')}</div>`;
    best.parentNode.insertBefore(el, best);
    el.addEventListener('click', e => { const c = e.target.closest('[data-pp]'); if (!c || !c.dataset.pp) return; if (typeof window.openP === 'function') window.openP(c.dataset.pp); else location.hash = '#p=' + encodeURIComponent(c.dataset.pp); });
  }).catch(() => {});
})();
