/* Smart Pet Shop BD admin — quick command search (Ctrl/⌘+K or the search box) and pull-to-refresh on phones.
   Uses the globals of app.js (ST, SEC, go, openOrder, editProduct, loadOrders, newOrderModal, SPSBTheme). */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s || '').toLowerCase();

  /* ---------- command search ---------- */
  const box = document.createElement('div');
  box.id = 'cmdk'; box.className = 'cmdk hidden';
  box.innerHTML = `<div class="ck-panel glass"><div class="ck-in"><span>⌕</span><input id="ckQ" autocomplete="off" placeholder="যেকোনো কিছু খুঁজুন: সেকশন, অর্ডার, ফোন, প্রোডাক্ট, থিম…"><kbd>Esc</kbd></div><div class="ck-list" id="ckList"></div><div class="ck-foot muted small">↑↓ বাছাই · Enter খুলুন · Ctrl+K যেকোনো জায়গা থেকে</div></div>`;
  document.body.appendChild(box);
  let items = [], sel = 0;
  const ACTIONS = () => [
    { ic: '🛒', t: 'নতুন অর্ডার লিখুন', k: 'new order নতুন অর্ডার', run: () => window.newOrderModal && newOrderModal() },
    { ic: '🌗', t: 'ডার্ক / লাইট বদলান', k: 'dark light theme ডার্ক লাইট', run: () => SPSBTheme.toggle() },
    { ic: '🎲', t: 'সারপ্রাইজ থিম', k: 'random theme surprise থিম', run: () => { const ks = Object.keys(SPSBTheme.THEMES); SPSBTheme.save({ theme: ks[Math.floor(Math.random() * ks.length)], auto: false }); } },
    { ic: '✨', t: 'AI দিয়ে পোস্টার বানান', k: 'poster ai designer পোস্টার', run: () => go('assistant') },
    { ic: '🦾', t: 'রোবট: এখনই একটা পোস্ট', k: 'robot post now রোবট', run: () => go('robot') },
  ].concat(Object.entries(SPSBTheme.THEMES).map(([k, t]) => ({ ic: t.e, t: 'থিম: ' + t.n, k: 'theme ' + t.n + ' থিম', run: () => SPSBTheme.save({ theme: k, auto: false }) })));
  function build(q) {
    q = norm(q).trim(); const out = [];
    const add = (group, list) => list.forEach(x => out.push(Object.assign({ group }, x)));
    const secs = Object.values(SEC).filter(s => !q || norm(s.t + ' ' + s.sub + ' ' + s.id).includes(q)).slice(0, q ? 6 : 8)
      .map(s => ({ ic: s.ic, t: s.t, sub: s.sub, run: () => go(s.id) }));
    add('সেকশন', secs);
    if (q) {
      const os = (ST.orders || []).filter(o => norm([o.id, o.phone, o.name, o.addr].join(' ')).includes(q)).slice(0, 5)
        .map(o => ({ ic: '🧾', t: `${o.id} · ${o.name || ''}`, sub: `${o.phone || ''} · ৳${Math.round(o.total || 0)}`, run: () => openOrder(o.id) }));
      add('অর্ডার', os);
      const ps = (ST.products || []).filter(p => norm([p.name_en, p.name_bn, p.brand, p.id].join(' ')).includes(q)).slice(0, 5)
        .map(p => ({ ic: '📦', t: p.name_en || p.name_bn || p.id, sub: (p.brand || '') + (p.size ? ' · ' + p.size : ''), run: () => editProduct(p.id) }));
      add('প্রোডাক্ট', ps);
    }
    add('কাজ', ACTIONS().filter(a => !q || norm(a.t + ' ' + a.k).includes(q)).slice(0, q ? 6 : 4));
    return out;
  }
  function draw() {
    const L = $('#ckList'); let g = '';
    L.innerHTML = items.length ? items.map((x, i) => (x.group !== g ? `<div class="ck-g">${esc(g = x.group)}</div>` : '') + `<button class="ck-i ${i === sel ? 'on' : ''}" data-ck="${i}"><span class="ck-ic">${x.ic}</span><span class="grow"><b>${esc(x.t)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ''}</span><span class="ck-go">↵</span></button>`).join('')
      : '<p class="muted" style="padding:18px;text-align:center">কিছু পাওয়া যায়নি</p>';
    const on = L.querySelector('.on'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function open(q = '') {
    box.classList.remove('hidden'); const i = $('#ckQ'); i.value = q; items = build(q); sel = 0; draw(); setTimeout(() => i.focus(), 30);
    if (!ST.orders || !ST.orders.length) { try { loadOrders().then(() => { if (!box.classList.contains('hidden')) { items = build(i.value); draw(); } }); } catch (e) {} }
  }
  function close() { box.classList.add('hidden'); }
  function run(i) { const x = items[i]; if (!x) return; close(); try { x.run(); } catch (e) { console.warn(e); } }
  window.openCmd = open;
  $('#ckQ').addEventListener('input', e => { items = build(e.target.value); sel = 0; draw(); });
  $('#ckQ').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 1); draw(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); draw(); e.preventDefault(); }
    else if (e.key === 'Enter') { run(sel); e.preventDefault(); }
    else if (e.key === 'Escape') close();
  });
  box.addEventListener('click', e => { const b = e.target.closest('[data-ck]'); if (b) return run(+b.dataset.ck); if (e.target === box) close(); });
  addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); box.classList.contains('hidden') ? open() : close(); } else if (e.key === 'Escape' && !box.classList.contains('hidden')) close(); });
  // the top search box opens the palette as you type
  const gs = $('#gsearch');
  if (gs) { gs.addEventListener('focus', () => { const v = gs.value; gs.blur(); open(v); }); }
  const ms = $('#mSearch'); if (ms) ms.onclick = () => open();

  /* ---------- pull to refresh (phones) ---------- */
  const ind = document.createElement('div'); ind.className = 'ptr'; ind.innerHTML = '<i>↻</i>'; document.body.appendChild(ind);
  let y0 = null, dy = 0;
  addEventListener('touchstart', e => { if (scrollY <= 0 && !document.querySelector('.modal:not(.hidden),.sheet:not(.hidden),#cmdk:not(.hidden)') && e.touches.length === 1) { y0 = e.touches[0].clientY; dy = 0; } else y0 = null; }, { passive: true });
  addEventListener('touchmove', e => { if (y0 == null) return; dy = Math.max(0, Math.min(140, e.touches[0].clientY - y0)); ind.style.transform = `translate(-50%, ${dy * 0.6 - 50}px) rotate(${dy * 2.4}deg)`; ind.classList.toggle('ready', dy > 90); ind.style.opacity = Math.min(1, dy / 70); }, { passive: true });
  addEventListener('touchend', () => {
    if (y0 == null) return; y0 = null;
    if (dy > 90) { ind.classList.add('spin'); try { if (typeof haptic === 'function') haptic(15); go(ST.cur, ST.arg); if (window.poll) poll(); } catch (e) {} setTimeout(() => { ind.classList.remove('spin', 'ready'); ind.style.opacity = 0; ind.style.transform = ''; }, 900); }
    else { ind.style.opacity = 0; ind.style.transform = ''; }
  });
})();
