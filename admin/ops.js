/* Control Center v2: sales report, poster robot, AI poster studio, AI credit meter, app/web update notices.
   Uses the helpers defined in app.js (VIEWS, MOUNT, ST, api, stat, ...) and the shared PosterEngine. */
'use strict';
(function () {
  const WEB_BUILD = '4.0';
  const fbExp = x => x === 0 ? '♾️ মেয়াদ: চিরস্থায়ী, আর কখনো টোকেন বসাতে হবে না' : x ? '⏳ মেয়াদ শেষ: ' + new Date(x * 1000).toLocaleString('bn-BD') : 'মেয়াদ: "সংযোগ পরীক্ষা" চাপলে দেখাবে';
  const PE = () => window.PosterEngine;
  const DAY = 864e5;
  const tFmt = t => new Date(t).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

  /* =================== SALES REPORT =================== */
  const RANGES = [['today', 'আজ'], ['7', '৭ দিন'], ['30', '৩০ দিন'], ['month', 'এই মাস'], ['last', 'গত মাস'], ['all', 'সব সময়'], ['custom', 'তারিখ বেছে']];
  function rangeOf(r) {
    const td = dhaka(), d = n => dhaka(Date.now() - n * DAY);
    if (r.k === 'today') return [td, td];
    if (r.k === '7') return [d(6), td];
    if (r.k === '30') return [d(29), td];
    if (r.k === 'month') return [td.slice(0, 8) + '01', td];
    if (r.k === 'last') { const m = new Date(td.slice(0, 8) + '01T00:00:00Z'); m.setUTCMonth(m.getUTCMonth() - 1); const a = m.toISOString().slice(0, 10); const e = new Date(new Date(td.slice(0, 8) + '01T00:00:00Z') - DAY).toISOString().slice(0, 10); return [a, e]; }
    if (r.k === 'custom') return [r.from || d(29), r.to || td];
    const first = ST.orders.length ? dhaka(Math.min(...ST.orders.map(o => o.t))) : td; return [first, td];
  }
  VIEWS.sales = async () => {
    await loadOrders();
    const r = ST._sr = ST._sr || { k: '30' }, [from, to] = rangeOf(r);
    const L = ST.orders.filter(o => { const d = dhaka(o.t); return d >= from && d <= to; });
    const by = s => L.filter(o => o.status === s), sum = l => l.reduce((a, o) => a + (o.total || 0), 0);
    const del = by('delivered'), pend = [...by('confirmed'), ...by('shipped')], nw = by('new'), rej = by('rejected');
    const sales = sum(del), pieces = del.reduce((a, o) => a + o.items.reduce((b, x) => b + (x.q || 1), 0), 0);
    const fees = del.reduce((a, o) => a + (o.fee || 0), 0), bk = del.reduce((a, o) => a + (o.paid || 0), 0);
    ST._sales = { L, from, to };
    // daily bars (monthly when the range is long)
    const days = Math.round((new Date(to) - new Date(from)) / DAY) + 1, monthly = days > 62;
    const keys = []; if (monthly) { for (let m = new Date(from.slice(0, 7) + '-01T00:00:00Z'); m.toISOString().slice(0, 7) <= to.slice(0, 7); m.setUTCMonth(m.getUTCMonth() + 1)) keys.push(m.toISOString().slice(0, 7)); }
    else for (let i = 0; i < days; i++) keys.push(new Date(new Date(from + 'T00:00:00Z').getTime() + i * DAY).toISOString().slice(0, 10));
    const val = {}; del.forEach(o => { const k = monthly ? dhaka(o.t).slice(0, 7) : dhaka(o.t); val[k] = (val[k] || 0) + (o.total || 0); });
    const cnt = {}; L.forEach(o => { const k = monthly ? dhaka(o.t).slice(0, 7) : dhaka(o.t); cnt[k] = (cnt[k] || 0) + 1; });
    const max = Math.max(1, ...keys.map(k => val[k] || 0)), step = Math.ceil(keys.length / 12);
    const bars = keys.map((k, i) => `<div style="height:${Math.max(2, (val[k] || 0) / max * 100)}%;animation-delay:${i * 15}ms" title="${k}: ${money(val[k] || 0)} · ${cnt[k] || 0}টা অর্ডার">${i % step === 0 ? `<span>${monthly ? k.slice(5) + '/' + k.slice(2, 4) : k.slice(8) + '/' + k.slice(5, 7)}</span>` : ''}</div>`).join('');
    // top products, sources, areas
    const tp = {}; del.concat(pend).forEach(o => o.items.forEach(x => { const t = tp[x.name] = tp[x.name] || { n: x.name, q: 0, v: 0 }; t.q += x.q || 1; t.v += (x.price || 0) * (x.q || 1); }));
    const top = Object.values(tp).sort((a, b) => b.v - a.v).slice(0, 8);
    const src = {}; L.filter(o => o.status !== 'rejected').forEach(o => { const k = { manual: 'ফোন/দোকান', whatsapp: 'WhatsApp', messenger: 'Messenger' }[o.via] || 'ওয়েবসাইট'; src[k] = (src[k] || 0) + 1; });
    const ar = {}; L.filter(o => o.status !== 'rejected').forEach(o => { const k = o.dist || (o.area === 'out' ? 'ঢাকার বাইরে' : 'ঢাকা'); ar[k] = (ar[k] || 0) + 1; });
    const conv = L.length - nw.length ? Math.round(del.length / (L.length - nw.length) * 100) : 0;
    return `<div class="chips" id="srChips">${RANGES.map(([k, t]) => `<button class="chip ${r.k === k ? 'on' : ''}" data-sr="${k}">${t}</button>`).join('')}</div>
    ${r.k === 'custom' ? `<div class="row" style="margin:-4px 0 12px"><input type="date" id="srF" value="${from}" style="width:auto"><span>থেকে</span><input type="date" id="srT" value="${to}" style="width:auto"><button class="btn sm primary" id="srGo">দেখুন</button></div>` : ''}
    <p class="muted small" style="margin:-4px 0 12px">${from === to ? from : from + ' থেকে ' + to} · অর্ডারের তারিখ ধরে হিসাব · বিক্রি মানে যেগুলো ডেলিভারি সম্পন্ন</p>
    <div class="grid g4">
      ${stat('💰', sales, 'মোট বিক্রি (ডেলিভারি সম্পন্ন)', 'var(--gold)', '৳')}
      ${stat('📦', del.length, 'ডেলিভারি হওয়া অর্ডার', 'var(--teal)')}
      ${stat('🚚', sum(pend), `পথে/কনফার্ম (${pend.length}টা) · আসবে`, 'var(--vio)', '৳')}
      ${stat('🆕', nw.length, 'নতুন, কল করা বাকি', '#4aa8ff')}
      ${stat('🧮', del.length ? Math.round(sales / del.length) : 0, 'গড় অর্ডার', 'var(--pink)', '৳')}
      ${stat('🛍️', pieces, 'বিক্রি হওয়া পিস', 'var(--gold)')}
      ${stat('📲', bk, 'bKash-এ আগে পাওয়া', '#e2136e', '৳')}
      ${stat('❌', rej.length, 'বাতিল/ফেরত', '#ff5a6e')}
    </div>
    <div class="grid g2">
      <div class="card"><h3>📊 ${monthly ? 'মাসভিত্তিক' : 'দিনভিত্তিক'} বিক্রি <span class="r">৳ (ডেলিভারি সম্পন্ন)</span></h3><div class="bars">${bars}</div></div>
      <div class="card"><h3>🍩 অর্ডারের অবস্থা</h3>${donut([{ l: '🆕 নতুন', v: nw.length, c: '#4aa8ff' }, { l: '✅ কনফার্ম/পথে', v: pend.length, c: 'var(--vio)' }, { l: '📦 ডেলিভারি', v: del.length, c: 'var(--teal)' }, { l: '❌ বাতিল', v: rej.length, c: '#ff5a6e' }], conv + '%', 'ডেলিভারি সফল')}</div>
    </div>
    <div class="grid g3">
      <div class="card"><h3>🏆 সেরা প্রোডাক্ট</h3><div class="list">${top.map((t, i) => `<div class="li"><b style="width:22px">${i + 1}</b><div class="grow"><b>${esc(t.n)}</b><small>${t.q} পিস</small></div><b class="price">${money(t.v)}</b></div>`).join('') || empty('📦', 'এই সময়ে বিক্রি নেই')}</div></div>
      <div class="card"><h3>📍 কোথা থেকে অর্ডার</h3><div class="list">${Object.entries(ar).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `<div class="between" style="padding:6px 0"><span>${esc(k)}</span><b>${v}</b></div>`).join('') || empty('🗺️', 'ডেটা নেই')}</div></div>
      <div class="card"><h3>🌐 কোন মাধ্যমে</h3><div class="list">${Object.entries(src).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="between" style="padding:6px 0"><span>${k}</span><b>${v}</b></div>`).join('') || empty('🌐', 'ডেটা নেই')}</div>
        <div class="between" style="padding:6px 0;margin-top:8px;border-top:1px solid var(--line)"><span>ডেলিভারি চার্জ আদায়</span><b>${money(fees)}</b></div>
        <div class="between" style="padding:6px 0"><span>কুরিয়ারে নগদ আদায় (COD)</span><b>${money(sales - bk)}</b></div></div>
    </div>
    <div class="card"><h3>🧾 এই সময়ের সব অর্ডার <span class="r"><button class="btn sm" id="srCsv">⬇️ Excel (CSV)</button> <button class="btn sm" id="srPrint">🖨️ প্রিন্ট</button></span></h3>
      <div class="scrollx"><table class="tbl"><thead><tr><th>তারিখ</th><th>অর্ডার</th><th>কাস্টমার</th><th>ফোন</th><th>ঠিকানা</th><th>অবস্থা</th><th>টাকা</th></tr></thead><tbody>
      ${L.slice(0, 400).map(o => `<tr data-order="${esc(o.id)}" style="cursor:pointer"><td>${tFmt(o.t)}</td><td>${esc(o.id)}</td><td>${esc(o.name || '')}</td><td>${esc(o.phone || '')}</td><td>${esc(orderAddr(o)).slice(0, 60)}</td><td><span class="tag t-${o.status}">${STATUS[o.status] || o.status}</span></td><td class="price">${money(o.total)}</td></tr>`).join('') || `<tr><td colspan="7">${empty('📭', 'এই সময়ে কোনো অর্ডার নেই')}</td></tr>`}
      </tbody></table></div></div>`;
  };
  MOUNT.sales = v => {
    $('#srChips', v).onclick = e => { const c = e.target.closest('[data-sr]'); if (!c) return; ST._sr = { ...ST._sr, k: c.dataset.sr }; go('sales'); };
    const g = $('#srGo', v); if (g) g.onclick = () => { ST._sr = { k: 'custom', from: $('#srF').value, to: $('#srT').value }; go('sales'); };
    $('#srCsv', v).onclick = () => {
      const { L, from, to } = ST._sales, q = s => '"' + String(s ?? '').replace(/"/g, '""') + '"';
      const rows = [['Date', 'Order', 'Customer', 'Phone', 'Address', 'District', 'Thana', 'Items', 'Subtotal', 'Delivery', 'Discount', 'Total', 'bKash paid', 'Status', 'Source']]
        .concat(L.map(o => [tFmt(o.t), o.id, o.name, o.phone, o.addr, o.dist, o.upz, o.items.map(x => `${x.name}${x.size ? ' (' + x.size + ')' : ''} x${x.q}`).join('; '), o.subtotal, o.fee, o.discount || 0, o.total, o.paid || 0, STATUS[o.status] || o.status, o.via]));
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map(r => r.map(q).join(',')).join('\n')], { type: 'text/csv' }));
      a.download = `smartpetshop-sales-${from}-to-${to}.csv`; a.click(); toast('⬇️ রিপোর্ট ডাউনলোড হচ্ছে');
    };
    $('#srPrint', v).onclick = () => {
      const { L, from, to } = ST._sales, del = L.filter(o => o.status === 'delivered');
      let pa = $('#printArea'); if (!pa) { pa = document.createElement('div'); pa.id = 'printArea'; document.body.appendChild(pa); }
      pa.innerHTML = `<div style="font-family:Arial,sans-serif;padding:24px;color:#000"><h2>SMART PET SHOP BD · Sales report</h2><p>${from} to ${to} · Orders: ${L.length} · Delivered: ${del.length} · Sales: ৳${del.reduce((a, o) => a + o.total, 0)}</p>
        <table border="1" cellpadding="5" style="border-collapse:collapse;width:100%;font-size:12px"><tr><th>Date</th><th>Order</th><th>Customer</th><th>Phone</th><th>Status</th><th>Total</th></tr>${L.map(o => `<tr><td>${tFmt(o.t)}</td><td>${esc(o.id)}</td><td>${esc(o.name || '')}</td><td>${esc(o.phone || '')}</td><td>${STATUS[o.status] || ''}</td><td align="right">${o.total}</td></tr>`).join('')}</table></div>`;
      setTimeout(() => print(), 100);
    };
  };

  /* =================== shared: render + publish =================== */
  const savingCut = new Set();
  let renderQ = Promise.resolve();
  function renderJob(job) { const r = renderQ.then(() => renderJob1(job)); renderQ = r.catch(() => {}); return r; }
  async function renderJob1(job) {
    await new Promise(r => setTimeout(r, 30)); // let the screen update between posters
    const c = document.createElement('canvas'); await PE().render(c, job);
    if (c._freshCut && job.p && job.p.id && !job.p.cut && !savingCut.has(job.p.id + job.p.image)) { savingCut.add(job.p.id + job.p.image); // first AI cut-out of this product: keep it, so next time (and the robot) it is instant
      job.p.cut = 'pending';
      api('ai', { body: { action: 'cut', pid: job.p.id, png: c._freshCut, v: 2 } }).then(j => { job.p.cut = '/' + j.cut.img; (AS.cuts = AS.cuts || {})[job.p.id] = j.cut; }).catch(() => { job.p.cut = ''; });
    }
    return c.toDataURL('image/jpeg', 0.95);
  }
  // AI designer: the packaging colour goes to the AI art director, which plans the look and paints a matching photo set
  async function designJob(job, note) {
    try {
      const art = await PE().productArt(job.p, { ai: job.aiCut }); const colors = art ? [PE().paletteOf(art, job.p.cat).accent] : [];
      const d = await api('ai', { body: { action: 'design', pid: job.p.id, colors, size: job.size, note } });
      job.ad = d.ad || {}; job.bg = d.bg || ''; job.style = 'designer';
    } catch (e) { job.style = 'designer'; job.ad = job.ad || {}; } // no AI today: the designer still draws its own studio set
    return job;
  }
  // Shown wherever a Facebook post is asked for but the page is not connected yet.
  function fbNeed() {
    modal(`<div class="between"><h3>📘 ফেসবুক পেজ সংযুক্ত করুন</h3><button class="ibtn" data-close>✕</button></div>
      <p style="margin:10px 0">অটো ফেসবুক পোস্টের জন্য একবার পেজটা অ্যাডমিনের সাথে জোড়া লাগাতে হবে। সংযুক্ত হয়ে গেলে রোবট, AI স্টুডিও আর ডিজাইন স্টুডিও, সব জায়গার "📣 পোস্ট" বাটন চাপলেই ছবি সরাসরি পেজে চলে যাবে।</p>
      <ol class="muted small" style="margin:0 0 12px 18px;line-height:1.9"><li>রোবট সেকশনে "📘 ফেসবুক পেজ" কার্ডে যান</li><li>Meta থেকে পাওয়া পেজ টোকেন সেখানে বসিয়ে "🔗 সংযুক্ত করুন" চাপুন</li><li>টোকেন বানানোতে Claude সাহায্য করবে, থ্রেডে শুধু লিখুন "ফেসবুক টোকেন বানাতে সাহায্য করো"</li></ol>
      <div class="row end"><button class="btn" data-close>পরে</button><button class="btn primary" onclick="closeModal();go('robot')">🦾 রোবট সেকশনে যাই</button></div>`);
  }
  async function robotInfo(force) { if (!ST.robot || force) ST.robot = await api('robot'); return ST.robot; }
  async function publishModal(url, job, onDone) {
    let R = null; try { R = await robotInfo(); } catch (e) {}
    const fbOn = R && R.fb.connected;
    modal(`<div class="between"><h3>📣 পোস্ট করুন</h3><button class="ibtn" data-close>✕</button></div>
      <div class="grid g2" style="margin-top:10px"><img src="${url}" style="width:100%;border-radius:16px" alt="">
      <div><label>ফেসবুক ক্যাপশন (বদলাতে পারেন)</label><textarea id="pbCap" style="min-height:260px">${esc(job.caption || '')}</textarea>
      <div class="setrow"><div class="grow"><b>🌐 ওয়েবসাইটে দেখাবে</b><small>হোমপেজের "আজকের স্পেশাল" অংশে</small></div>${sw('pbSite', true)}</div>
      <div class="setrow"><div class="grow"><b>📘 ফেসবুক পেজে পোস্ট</b><small>${fbOn ? 'পেজ: ' + esc(R.fb.name) : 'পেজ এখনো সংযুক্ত নয়। <a href="#" data-fbneed style="text-decoration:underline">কীভাবে সংযুক্ত করবেন →</a>'}</small></div>${sw('pbFb', fbOn, fbOn ? '' : 'disabled')}</div>
      <div class="row" style="margin-top:12px"><button class="btn primary" id="pbGo">🚀 এখনই প্রকাশ করুন</button><a class="btn" download="smartpetshop-${esc(job.p.id || 'poster')}.jpg" href="${url}">⬇️ ডাউনলোড</a><button class="btn" id="pbCopy">📋 ক্যাপশন কপি</button></div></div></div>`, el => {
      const fn = $('[data-fbneed]', el); if (fn) fn.onclick = ev => { ev.preventDefault(); fbNeed(); };
      $('#pbCopy', el).onclick = () => { navigator.clipboard && navigator.clipboard.writeText($('#pbCap').value); toast('📋 কপি হয়েছে'); };
      $('#pbGo', el).onclick = async e => {
        const site = $('#pbSite').checked, fb = $('#pbFb').checked; if (!site && !fb) return toast('অন্তত একটা জায়গা বেছে নিন');
        busy(e.target, true);
        try {
          const j = await api('robot', { body: { action: 'publish', image: url, pid: job.p.id, name: job.p.name, price: job.p.price, head: job.head, style: job.style, caption: $('#pbCap').value, site, fb } });
          const f = j.post.fb; ST.robot = null;
          if (f && !f.ok) { // keep it visible: a toast disappears before anyone reads it
            modal(`<h3>⚠️ ওয়েবসাইটে পোস্ট হয়েছে, ফেসবুকে হয়নি</h3><p class="muted" style="line-height:1.7">ফেসবুক বলছে: <b>${esc(String(f.err).slice(0, 400))}</b></p><p class="muted small">রোবট সেকশনের পোস্টার তালিকায় এই পোস্টারের পাশে "📘 ফেসবুকে পোস্ট" চেপে আবার চেষ্টা করা যাবে।</p><div class="row end"><button class="btn" data-close>ঠিক আছে</button><button class="btn primary" onclick="closeModal();go('robot')">🦾 রোবট সেকশনে যাই</button></div>`);
            return;
          }
          toast(f ? '✅ ওয়েবসাইট আর ফেসবুকে পোস্ট হয়েছে' : '✅ ওয়েবসাইটে পোস্ট হয়েছে', 5000);
          closeModal(); onDone && onDone();
        } catch (er) { toast('❌ ' + er.message, 4000); busy(e.target, false); }
      };
    });
  }

  /* =================== ROBOT =================== */
  const DAYS_AGO = t => !t ? 'কখনো পোস্ট হয়নি' : (Date.now() - t < DAY ? 'আজ পোস্ট হয়েছে' : Math.floor((Date.now() - t) / DAY) + ' দিন আগে পোস্ট');
  function robotQueue(R) {
    const ex = new Set(R.cfg.exclude), list = ST.products.filter(p => p.stock !== false && p.image && +p.price > 0);
    const score = p => {
      if (ex.has(p.id)) return -1;
      if (R.cfg.pin.includes(p.id)) return 4e15 - R.cfg.pin.indexOf(p.id);
      const last = R.last[p.id] || 0;
      if (R.fresh[p.id] && last < R.fresh[p.id]) return 3e15 + R.fresh[p.id] / 1e3;
      if (!last) return 2e15 + (p.featured ? 1e12 : 0) + (+p.pop || 0) * 1e9;
      return 1e15 - last;
    };
    return list.map(p => ({ p, s: score(p) })).sort((a, b) => b.s - a.s);
  }
  VIEWS.robot = async () => {
    const R = await robotInfo(true), c = R.cfg, slots = R.slots;
    const doneN = slots.filter(s => R.done[s]).length, q = robotQueue(R);
    const freshN = Object.keys(R.fresh).length;
    const SN = PE() ? PE().STYLES : {};
    return `<div class="rbhero ${c.on ? '' : 'off'}" id="rbHero">
      <div class="rbot"><i class="ant"></i><div class="head"></div><i class="eye l"></i><i class="eye r"></i><i class="mouth"></i></div>
      <div><h2 style="margin-bottom:4px">${c.on ? 'রোবট চালু আছে 🟢' : 'রোবট বন্ধ আছে ⏸️'}</h2>
        <p class="muted">${c.on ? `প্রতিদিন ${c.perDay}টা প্রিমিয়াম পোস্টার নিজে বানিয়ে ${[c.site && 'ওয়েবসাইটে', c.fb && 'ফেসবুক পেজে'].filter(Boolean).join(' আর ')} পোস্ট করবে। আজ ${doneN}/${slots.length}টা হয়েছে${R.next ? ` · পরের পোস্ট ${R.next}-এ` : ''}।` : 'চালু করলে স্টকে থাকা প্রোডাক্ট থেকে প্রতিদিন নিজে পোস্টার বানিয়ে পোস্ট করবে।'}</p>
        <div class="slots">${slots.map(s => `<div class="slot ${R.done[s] ? 'done' : R.next === s ? 'next' : ''}"><b>🕒 ${s}</b><small>${R.done[s] ? (R.done[s].skipped ? '⏭️ বাদ' : '✅ পোস্ট হয়েছে') : R.claim && R.claim.slot === s ? '⏳ বানানো হচ্ছে…' : R.next === s ? 'পরেরটা' : 'বাকি'}</small></div>`).join('')}</div></div>
      <div style="text-align:center"><div class="bigsw ${c.on ? 'on' : ''}" id="rbOn" role="switch" aria-checked="${c.on}"><i>${c.on ? 'ON' : 'OFF'}</i></div><small class="muted">${c.on ? 'বন্ধ করতে চাপুন' : 'চালু করতে চাপুন'}</small></div>
    </div>
    <div class="grid g3">
      ${stat('🖼️', R.posts.length, 'মোট পোস্টার', '#14b8a6')}
      ${stat('📦', q.filter(x => x.s >= 0).length, 'স্টকে থাকা প্রোডাক্ট (অটো লিংক)', 'var(--vio)')}
      ${stat('✨', freshN, 'নতুন স্টকে এসেছে', 'var(--pink)')}
    </div>
    <div class="grid g2">
      <div class="card"><h3>⚙️ রোবটের সেটিং</h3>
        <div class="fields"><div><label>দিনে কয়টা পোস্ট</label><select id="rbN">${[1, 2, 3, 4, 5, 6].map(n => `<option ${n === c.perDay ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
        <div><label>পোস্টারের সাইজ</label><select id="rbSize">${Object.entries(PE() ? PE().SIZES : {}).map(([k, v]) => `<option value="${k}" ${k === c.size ? 'selected' : ''}>${v[2]}</option>`).join('')}</select></div></div>
        <label>পোস্টের সময় (ঢাকা)</label><div class="row" id="rbTimes">${[0, 1, 2, 3, 4, 5].map(i => `<input type="time" value="${c.times[i] || ['10:00', '13:30', '17:00', '20:30', '12:00', '22:00'][i]}" style="width:auto;${i < c.perDay ? '' : 'display:none'}" data-ti="${i}">`).join('')}</div>
        <div class="setrow"><div class="grow"><b>🌐 ওয়েবসাইটে পোস্ট</b><small>হোমপেজের "আজকের স্পেশাল" অংশে দেখাবে</small></div>${sw('rbSite', c.site)}</div>
        <div class="setrow"><div class="grow"><b>📘 ফেসবুক পেজে পোস্ট</b><small>${R.fb.connected ? 'পেজ: ' + esc(R.fb.name) : 'নিচে পেজ সংযুক্ত করলে চালু হবে'}</small></div>${sw('rbFb', c.fb)}</div>
        <div class="setrow"><div class="grow"><b>🧠 AI দিয়ে লেখা</b><small>হেডলাইন আর ক্যাপশন AI লিখবে${R.ai.on ? '' : ' (AI চালু হলে)'}; না হলে তৈরি করা টেমপ্লেট</small></div>${sw('rbAiT', c.aiText)}</div>
        <div class="setrow"><div class="grow"><b>✨ AI ডিজাইনার (প্রিমিয়াম)</b><small>অভিজ্ঞ গ্রাফিক ডিজাইনারের মতো: AI আর্ট ডিরেক্টর প্রোডাক্টের রঙ দেখে দৃশ্য আর রঙ ঠিক করে, নতুন FLUX.2 মডেল ছবির মতো আসল দৃশ্য আঁকে, আসল প্রোডাক্ট বসে, তারপর ২টা ড্রাফট থেকে AI সেরাটা বেছে পোস্ট করে। বন্ধ করলে নিচের স্টাইলগুলো ঘুরে ঘুরে ব্যবহার হবে।</small></div>${sw('rbDes', c.designer !== false)}</div>
        <div class="setrow"><div class="grow"><b>🌄 AI দৃশ্য ব্যাকগ্রাউন্ড</b><small>মাঝে মাঝে AI-এর বানানো দৃশ্যের উপর আসল প্রোডাক্ট</small></div>${sw('rbAiB', c.aiBg)}</div>
        <label>কোন কোন ডিজাইন স্টাইল ঘুরিয়ে ব্যবহার হবে</label><div class="chips" id="rbStyles">${Object.entries(SN).filter(([k]) => k !== 'scene').map(([k, v]) => `<button class="chip ${c.styles.includes(k) ? 'on' : ''}" data-st="${k}">${v.name}</button>`).join('')}</div>
        <div class="row" style="margin-top:14px"><button class="btn primary" id="rbSave">💾 সেটিং সেভ</button><button class="btn teal" id="rbNow">⚡ এখনই একটা পোস্ট বানাও</button></div>
      </div>
      <div class="card"><h3>📘 ফেসবুক পেজ সংযোগ</h3>
        ${R.fb.connected ? `<div class="note info">✅ সংযুক্ত: <b>${esc(R.fb.name)}</b> (ID ${esc(R.fb.page)}) · ${ago(R.fb.t)}<br><small>${fbExp(R.fb.exp)}</small></div>${R.fb.bad ? `<div class="warn" style="margin:8px 0">⚠️ ফেসবুক এখন পোস্ট নিচ্ছে না (${esc(String(R.fb.bad.err).slice(0, 120))})। সাধারণত ফেসবুক পাসওয়ার্ড বদলালে এমন হয়। Claude-কে বলুন "ফেসবুক আবার জোড়া দাও"।</div>` : ''}<div class="row"><button class="btn" id="fbTest">🔎 সংযোগ পরীক্ষা</button><button class="btn danger" id="fbClear">সংযোগ মুছুন</button></div>`
          : `<p class="muted small">রোবট যাতে পেজে নিজে পোস্ট করতে পারে, একবার পেজের "Access Token" বসাতে হবে। কীভাবে পাবেন নিচে লেখা আছে, অথবা Claude-কে বললে আপনার কম্পিউটারের Chrome থেকে করে দেবে।</p>`}
        ${R.easyFb ? `<button class="btn primary" id="fbEasy" style="width:100%;margin-top:10px;padding:16px;font-size:1.02rem;background:#1877f2">📘 ${R.fb.connected ? 'এক চাপে Facebook আবার সংযোগ' : 'এক চাপে Facebook সংযোগ'}</button>
        <p class="muted small" style="margin-top:6px">এক চাপে: Facebook-এ লগইন করে Continue দিন, পেজটা টিক দিন, ব্যস। টোকেন নিজে থেকেই বসে যাবে। ফেসবুক পাসওয়ার্ড বদলালে শুধু এই বাটনটা আবার চাপবেন।</p>` : ''}
        <details style="margin-top:10px" ${R.fb.connected || R.easyFb ? '' : 'open'}><summary style="cursor:pointer;font-weight:700">${R.easyFb ? '⚙️ অথবা হাতে টোকেন বসান' : R.fb.connected ? '🔁 নতুন টোকেন বসান' : '🔑 টোকেন বসান'}</summary>
          <label>Page Access Token (অথবা User token)</label><textarea id="fbTok" placeholder="EAAG…" style="min-height:70px"></textarea>
          <label>পেজ ID (না দিলেও চলবে)</label><input id="fbPage" placeholder="যেমন 61550000000000">
          <button class="btn primary" id="fbSave" style="margin-top:10px">🔗 সংযুক্ত করুন</button>
          <ol class="muted small" style="margin:12px 0 0 18px;line-height:1.7"><li>developers.facebook.com → My Apps → একটা Business অ্যাপ বানান</li><li>Tools → Graph API Explorer → অ্যাপ বেছে নিন → "Get Page Access Token"</li><li>অনুমতি দিন: pages_show_list, pages_read_engagement, pages_manage_posts</li><li>পেজ বেছে টোকেন কপি করে এখানে বসান (৬০ দিনের লং-লিভড টোকেন হলে ভালো)</li></ol>
        </details>
      </div>
    </div>
    <div class="card"><h3>📦 স্টকে থাকা প্রোডাক্ট · অটো লিংক <span class="r">উপরেরটা আগে পোস্ট হবে · চাপ দিলে অপশন</span></h3>
      <p class="muted small" style="margin-bottom:10px">ওয়েবসাইটে যে প্রোডাক্ট স্টকে থাকে সেগুলো নিজে এখানে চলে আসে। নতুন করে স্টকে এলে "নতুন" দাগ পায় আর আগে পোস্ট হয়।</p>
      <div class="qgrid">${q.slice(0, 120).map(({ p, s }) => `<div class="qcard ${s < 0 ? 'ex' : ''}" data-qp="${esc(p.id)}"><img loading="lazy" src="${esc(imgUrl(p.image))}" alt="">${c.pin.includes(p.id) ? '<span class="flag" style="background:var(--gold);color:#000">📌 পরেরটা</span>' : s < 0 ? '<span class="flag" style="background:#64748b">বাদ</span>' : R.fresh[p.id] && (R.last[p.id] || 0) < R.fresh[p.id] ? '<span class="flag">✨ নতুন স্টক</span>' : ''}<b>${esc(pname(p))}</b><small class="muted">${money(p.price)} · ${DAYS_AGO(R.last[p.id])}</small></div>`).join('') || empty('📦', 'স্টকে কোনো প্রোডাক্ট নেই')}</div></div>
    <div class="card"><h3>🖼️ রোবটের পোস্টগুলো <span class="r">${R.posts.length}টা</span></h3>
      <div class="posts">${R.posts.map(p => `<div class="post"><a href="../${esc(p.img)}" target="_blank"><img loading="lazy" src="../${esc(p.img)}" alt=""></a><div class="pb"><b>${esc(p.name || p.head)}</b><small class="muted" style="display:block">${tFmt(p.t)} · ${p.by === 'robot' ? '🦾 রোবট' : '👤 ' + esc(String(p.by).split('@')[0])}</small>
        <div>${p.site ? `<span class="tag ${p.hidden ? '' : 't-delivered'}">${p.hidden ? 'সাইটে লুকানো' : '🌐 সাইটে'}</span> ` : ''}${p.fb ? (p.fb.ok ? `<a class="tag t-delivered" target="_blank" href="https://facebook.com/${esc(p.fb.id)}">📘 FB ✓</a>` : `<span class="tag t-rejected" title="${esc(p.fb.err)}">📘 FB ✗</span><small class="muted" style="display:block;margin-top:4px;color:var(--pink)">ফেসবুকে যায়নি: ${esc(String(p.fb.err).slice(0, 220))}</small>`) : ''}</div>
        <div class="row">${p.fb && p.fb.ok ? '' : `<button class="btn sm primary" data-pfb="${esc(p.id)}">📘 ফেসবুকে পোস্ট</button>`}<button class="btn sm" data-pcap="${esc(p.id)}">📋</button>${p.site ? `<button class="btn sm" data-phide="${esc(p.id)}">${p.hidden ? '👁️' : '🙈'}</button>` : ''}<button class="btn sm" data-pdel="${esc(p.id)}">🗑️</button></div></div></div>`).join('') || empty('🖼️', 'এখনো কোনো পোস্টার নেই। "এখনই একটা পোস্ট বানাও" চাপুন।')}</div></div>`;
  };
  MOUNT.robot = v => {
    const R = ST.robot, c = R.cfg;
    const save = async (patch, log) => { const j = await api('robot', { body: { action: 'save', cfg: patch, log } }); R.cfg = j.cfg; return j.cfg; };
    $('#rbOn', v).onclick = async e => {
      const on = !c.on; e.currentTarget.classList.toggle('on', on);
      try { await save({ on }, on ? '🦾 রোবট চালু করা হলো' : '⏸️ রোবট বন্ধ করা হলো'); toast(on ? '🟢 রোবট চালু হলো' : '⏸️ রোবট বন্ধ হলো'); go('robot'); } catch (er) { toast('❌ ' + er.message); }
    };
    $('#rbN', v).onchange = e => $$('[data-ti]', v).forEach(i => i.style.display = +i.dataset.ti < +e.target.value ? '' : 'none');
    $('#rbStyles', v).onclick = e => { const b = e.target.closest('[data-st]'); if (b) b.classList.toggle('on'); };
    $('#rbSave', v).onclick = async e => {
      busy(e.target, true);
      const n = +$('#rbN').value, times = $$('[data-ti]', v).slice(0, n).map(i => i.value).filter(Boolean);
      try {
        await save({ perDay: n, times, size: $('#rbSize').value, site: $('#rbSite').checked, fb: $('#rbFb').checked, aiText: $('#rbAiT').checked, aiBg: $('#rbAiB').checked, designer: $('#rbDes').checked,
          styles: $$('#rbStyles .chip.on', v).map(b => b.dataset.st) }, 'রোবটের সেটিং আপডেট');
        toast('✅ সেভ হয়েছে'); go('robot');
      } catch (er) { toast('❌ ' + er.message); busy(e.target, false); }
    };
    const postNow = async (btn, pid) => {
      busy(btn, true);
      try {
        const { job } = await api('robot', { body: { action: 'plan', pid } });
        if (job.style === 'designer') await designJob(job);
        const url = await renderJob(job);
        busy(btn, false); publishModal(url, job, () => go('robot'));
      } catch (er) { toast('❌ ' + er.message, 4000); busy(btn, false); }
    };
    $('#rbNow', v).onclick = e => postNow(e.target);
    const fs = $('#fbSave', v); if (fs) fs.onclick = async e => {
      const token = $('#fbTok').value.trim(); if (token.length < 30) return toast('টোকেনটা পুরো কপি করে বসান');
      busy(e.target, true);
      try { const j = await api('robot', { body: { action: 'fb', token, page: $('#fbPage').value.trim() } }); toast('✅ সংযুক্ত: ' + j.name, 4000); go('robot'); } catch (er) { toast('❌ ' + er.message, 5000); busy(e.target, false); }
    };
    const fe = $('#fbEasy', v); if (fe) fe.onclick = async e => {
      busy(e.target, true);
      try {
        const j = await api('fb/start');
        // the app opens Facebook in the phone's browser; when the owner comes back, show the new state
        document.addEventListener('visibilitychange', function back() { if (!document.hidden) { document.removeEventListener('visibilitychange', back); if (ST.cur === 'robot') go('robot'); } });
        location.href = j.url;
      } catch (er) { toast('❌ ' + er.message, 6000); busy(e.target, false); }
    };
    const ft = $('#fbTest', v); if (ft) ft.onclick = async e => { busy(e.target, true); try { const j = await api('robot', { body: { action: 'fbtest' } }); toast(`✅ ঠিক আছে: ${j.name}${j.fans ? ' · ' + j.fans + ' ফলোয়ার' : ''} · ${fbExp(j.exp)}`, 6000); } catch (er) { toast('❌ ' + er.message, 6000); } busy(e.target, false); go('robot'); };
    const fc = $('#fbClear', v); if (fc) fc.onclick = async () => { if (!confirm('ফেসবুক সংযোগ মুছে ফেলবেন?')) return; await api('robot', { body: { action: 'fbclear' } }); go('robot'); };
    v.addEventListener('click', async e => {
      const qp = e.target.closest('[data-qp]');
      if (qp) {
        const p = ST.products.find(x => x.id === qp.dataset.qp), ex = c.exclude.includes(p.id), pin = c.pin.includes(p.id);
        return modal(`<div class="between"><h3>${esc(pname(p))}</h3><button class="ibtn" data-close>✕</button></div><p class="muted small">${money(p.price)} · ${DAYS_AGO(R.last[p.id])}</p>
          <div class="row" style="margin-top:14px"><button class="btn teal" id="qNow">⚡ এখনই এটার পোস্টার</button><button class="btn" id="qPin">${pin ? '📌 পিন সরান' : '📌 পরের পোস্টে এটা'}</button><button class="btn" id="qEx">${ex ? '↩️ আবার যোগ করুন' : '🚫 রোবট থেকে বাদ'}</button><button class="btn" id="qAi">🤖 AI স্টুডিওতে</button></div>`, el => {
          $('#qNow', el).onclick = ev => { closeModal(); postNow($('#rbNow'), p.id); void ev; };
          $('#qPin', el).onclick = async () => { await save({ pin: pin ? c.pin.filter(x => x !== p.id) : [p.id, ...c.pin] }); closeModal(); go('robot'); };
          $('#qEx', el).onclick = async () => { await save({ exclude: ex ? c.exclude.filter(x => x !== p.id) : [...c.exclude, p.id] }); closeModal(); go('robot'); };
          $('#qAi', el).onclick = () => { closeModal(); go('assistant', p.id); };
        });
      }
      const pf = e.target.closest('[data-pfb]'); if (pf) {
        if (!(R.fb && R.fb.connected)) return fbNeed();
        busy(pf, true); try { await api('robot', { body: { action: 'fbpost', id: pf.dataset.pfb } }); toast('✅ ফেসবুকে পোস্ট হয়েছে'); } catch (er) { toast('❌ ' + er.message, 5000); } return go('robot');
      }
      const cp = e.target.closest('[data-pcap]'); if (cp) { const p = R.posts.find(x => x.id === cp.dataset.pcap); navigator.clipboard && navigator.clipboard.writeText(p.caption || ''); return toast('📋 ক্যাপশন কপি হয়েছে'); }
      const h = e.target.closest('[data-phide]'); if (h) { await api('robot', { body: { action: 'hide', id: h.dataset.phide } }); return go('robot'); }
      const d = e.target.closest('[data-pdel]'); if (d) { if (!confirm('পোস্টারটা তালিকা আর ওয়েবসাইট থেকে মুছবেন? (ফেসবুক থেকে মুছতে হবে ফেসবুকে গিয়ে)')) return; await api('robot', { body: { action: 'del', id: d.dataset.pdel } }); return go('robot'); }
    });
  };

  /* =================== AI POSTER STUDIO =================== */
  const SCENES = [['', 'প্রোডাক্ট অনুযায়ী AI ঠিক করবে'], ['a luxury living room with soft golden evening light and a velvet sofa', 'লাক্সারি লিভিং রুম'], ['a bright minimalist studio with pastel pink and peach paper backdrop and a round podium', 'প্যাস্টেল স্টুডিও'],
    ['a cozy wooden kitchen with a window, morning sunlight and green plants', 'সকালের রান্নাঘর'], ['an outdoor garden with green grass and soft bokeh flowers', 'বাগান'], ['a festive Eid celebration scene with lanterns, crescent moon and warm gold lights', 'ঈদ উৎসব'],
    ['a winter scene with soft snow light, knitted blanket and warm tones', 'শীতের আমেজ'], ['a dark luxury marble surface with dramatic gold rim light', 'ডার্ক লাক্সারি']];
  const AS = { pid: '', style: 'auto', size: 'portrait', n: 3, aiText: true, aiBg: false, scene: '', note: '', out: [] };
  VIEWS.assistant = async arg => {
    if (arg) AS.pid = arg;
    let ai = { on: false, used: 0, limit: 9000 }; try { ai = await api('ai?cuts=1'); AS.cuts = ai.cuts || {}; } catch (e) {}
    AS.ai = ai;
    const stock = ST.products.filter(p => p.stock !== false && p.image && +p.price > 0);
    if (!AS.pid || !ST.products.find(p => p.id === AS.pid)) AS.pid = (stock.find(p => p.featured) || stock[0] || {}).id || '';
    const p = ST.products.find(x => x.id === AS.pid);
    const ST_ = PE().STYLES;
    return `${ai.on ? '' : `<div class="note">🧠 ফ্রি AI (Cloudflare Workers AI) এখনো সাইটের সাথে জোড়া হয়নি, তাই আপাতত তৈরি করা প্রিমিয়াম টেমপ্লেট লেখা দিয়ে পোস্টার হবে। জোড়া লাগলে AI নিজে হেডলাইন, ক্যাপশন আর দৃশ্য বানাবে।</div>`}
    <div class="ais">
      <div>
        <div class="card"><h3>1️⃣ প্রোডাক্ট বেছে নিন</h3>
          <input id="asQ" placeholder="🔎 নাম বা ব্র্যান্ড লিখুন (শুধু স্টকে থাকা)">
          <div class="list" id="asRes" style="max-height:240px;overflow:auto"></div>
          ${p ? `<div class="li" style="margin-top:6px;border-top:1px solid var(--line)"><img class="thumb" src="${esc(imgUrl(p.image))}" alt=""><div class="grow"><b>${esc(pname(p))}</b><small>${esc(p.size || '')} · ${money(p.price)}${+p.old > +p.price ? ' · <s>' + money(p.old) + '</s>' : ''}</small></div><span class="tag t-delivered">বাছাই</span></div>` : ''}
        </div>
        <div class="card"><h3>2️⃣ ডিজাইন স্টাইল</h3>
          <div class="stylepick" id="asSt"><button data-as="auto" class="${AS.style === 'auto' ? 'on' : ''}"><b>✨ AI বেছে নিক</b><small class="muted">AI ডিজাইনার + ভিন্ন স্টাইল</small></button>${Object.entries(ST_).map(([k, v]) => `<button data-as="${k}" class="${AS.style === k ? 'on' : ''}"><b>${v.name}</b><small class="muted">${v.desc}</small></button>`).join('')}</div>
          <div class="fields"><div><label>সাইজ</label><select id="asSize">${Object.entries(PE().SIZES).map(([k, v]) => `<option value="${k}" ${AS.size === k ? 'selected' : ''}>${v[2]}</option>`).join('')}</select></div>
          <div><label>কয়টা ডিজাইন</label><select id="asN">${[1, 2, 3, 4].map(n => `<option ${n === AS.n ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
        </div>
        <div class="card"><h3>3️⃣ AI-কে বলুন</h3>
          <div class="setrow"><div class="grow"><b>🧠 AI হেডলাইন ও ক্যাপশন লিখবে</b><small>বড় ব্র্যান্ডের মতো প্রিমিয়াম বাংলা লেখা</small></div>${sw('asAiT', AS.aiText)}</div>
          <div class="setrow"><div class="grow"><b>🌄 AI দৃশ্য ব্যাকগ্রাউন্ড</b><small>${ai.on ? 'AI একটা দৃশ্য আঁকবে, তার উপর আসল প্রোডাক্ট' : 'AI জোড়া হলে চালু হবে'}</small></div>${sw('asAiB', AS.aiBg && ai.on, ai.on ? '' : 'disabled')}</div>
          <label>দৃশ্য</label><select id="asScene">${SCENES.map(([k, t]) => `<option value="${esc(k)}" ${AS.scene === k ? 'selected' : ''}>${t}</option>`).join('')}</select>
          <label>বিশেষ কিছু বলবেন? (না দিলেও চলবে)</label><input id="asNote" value="${esc(AS.note)}" placeholder="যেমন: শীতের অফার, ফ্রি ডেলিভারি জোর দাও">
          <button class="btn primary wide" id="asGo" style="margin-top:14px">✨ পোস্টার বানাও</button>
          <button class="btn wide oneclick" id="asOne" style="margin-top:8px">⚡ এক ক্লিকে ৪টা প্রিমিয়াম পোস্টার</button>
          <p class="muted small" style="margin-top:6px">এক ক্লিকে: AI লেখা + ${ai.on ? 'AI দৃশ্য + ' : ''}৪টা ভিন্ন স্টাইল। কোনো পোস্টারে দাম থাকবে না।</p>
          <p class="muted small" style="margin-top:8px">ফ্রি AI ক্রেডিট বাকি: ${Math.max(0, Math.round(ai.limit - ai.used)).toLocaleString('en-IN')} / ${ai.limit.toLocaleString('en-IN')}</p>
        </div>
      </div>
      <div><div class="card"><h3>🖼️ ফলাফল <span class="r">পছন্দেরটা পোস্ট বা ডাউনলোড করুন</span></h3><div class="out" id="asOut">${AS.out.length ? '' : empty('🎨', 'বাম পাশে প্রোডাক্ট আর স্টাইল বেছে "পোস্টার বানাও" চাপুন')}</div></div></div>
    </div>`;
  };
  function drawOut(v) {
    const o = $('#asOut', v); if (!o || !AS.out.length) return;
    o.innerHTML = AS.out.map((r, i) => r.url ? `<div class="pv"><img src="${r.url}" alt=""><div class="row"><button class="btn sm primary" data-ap="${i}">📣 পোস্ট</button><a class="btn sm" download="smartpetshop-${esc(r.job.p.id)}-${r.job.style}.jpg" href="${r.url}">⬇️</a><button class="btn sm" data-ae="${i}">✏️ লেখা</button><button class="btn sm" data-ar="${i}" title="আবার">🔄</button></div><p class="muted small" style="padding:0 10px 10px">${esc(PE().STYLES[r.job.style] ? PE().STYLES[r.job.style].name : r.job.style)}${r.job.ai ? ' · 🧠 AI লেখা' : ''}</p></div>`
      : `<div class="pv busy shimmer"><div style="text-align:center"><div class="spark" style="font-size:2rem">✨</div><small class="muted">${r.err ? '❌ ' + esc(r.err) : 'AI ডিজাইন করছে…'}</small></div></div>`).join('');
  }
  async function makeOne(i, style, v) {
    const p = ST.products.find(x => x.id === AS.pid), S = ST.settings;
    try {
      let copy = null;
      if (AS.aiText) { try { copy = await api('ai', { body: { action: 'copy', pid: p.id, note: AS.note } }); } catch (e) {} }
      let bg = '';
      if (style === 'designer') {
        const j0 = { size: AS.size, p: { id: p.id, cat: p.cat || '', image: imgUrl(p.image).replace(/^\.\.\//, '/'), cut: (AS.cuts || {})[p.id] && AS.cuts[p.id].src === p.image && (AS.cuts[p.id].v || 1) >= 2 ? '/' + AS.cuts[p.id].img : '' } };
        if (AS.ai.on) { await designJob(j0, AS.note); AS.ad = AS.ad || []; AS.ad[i] = j0.ad; bg = j0.bg; }
      }
      if (style === 'scene') { try { const b = await api('ai', { body: { action: 'bg', pid: p.id, prompt: AS.scene } }); bg = b.image; } catch (e) { style = 'neon'; } }
      const img = imgUrl(p.image).replace(/^\.\.\//, '/'), cut = (AS.cuts || {})[p.id];
      const job = { style, size: AS.size, bg, ad: style === 'designer' && AS.ad ? AS.ad[i] || {} : undefined, head: copy ? copy.head : pname(p), sub: copy ? copy.sub : (p.brand ? p.brand + ' · ' : '') + '১০০% অরিজিনাল · সারা দেশে ডেলিভারি', tag: copy ? copy.tag : '', feats: copy && copy.feats || [], caption: copy ? copy.caption : `🐾 ${pname(p)}\n✅ ১০০% অরিজিনাল · 🚚 সারা দেশে হোম ডেলিভারি\n💬 দাম ও অফার জানতে ইনবক্স করুন বা ওয়েবসাইটে দেখুন\n🛒 ${SITE}#p=${encodeURIComponent(p.id)}\n📞 ${S.phone || ''}`, ai: copy && copy.ai,
        p: { id: p.id, name: pname(p), brand: p.brand || '', size: p.size || '', cat: p.cat || '', sub: p.sub || '', price: +p.price, old: +p.old || 0, image: img, cut: cut && cut.src === p.image && (cut.v || 1) >= 2 ? '/' + cut.img : '' }, shop: { phone: S.phone || '', site: 'smartpetshopbd.pages.dev' } };
      AS.out[i] = { job, url: await renderJob(job) };
    } catch (e) { AS.out[i] = { err: e.message }; }
    drawOut(v);
  }
  MOUNT.assistant = v => {
    drawOut(v);
    const stock = ST.products.filter(p => p.stock !== false && p.image && +p.price > 0);
    const res = q => { $('#asRes', v).innerHTML = stock.filter(p => !q || (pname(p) + ' ' + (p.brand || '')).toLowerCase().includes(q)).slice(0, 30).map(p => `<div class="li" data-apid="${esc(p.id)}" style="cursor:pointer"><img class="thumb" loading="lazy" src="${esc(imgUrl(p.image))}" alt=""><div class="grow"><b>${esc(pname(p))}</b><small>${esc(p.size || '')} · ${money(p.price)}</small></div></div>`).join('') || '<p class="muted small">কিছু পাওয়া যায়নি</p>'; };
    $('#asQ', v).oninput = e => res(e.target.value.toLowerCase().trim());
    $('#asQ', v).onfocus = e => res(e.target.value.toLowerCase().trim());
    const keep = () => { AS.size = $('#asSize').value; AS.n = +$('#asN').value; AS.aiText = $('#asAiT').checked; AS.aiBg = $('#asAiB').checked; AS.scene = $('#asScene').value; AS.note = $('#asNote').value.trim(); };
    v.addEventListener('click', e => {
      const a = e.target.closest('[data-apid]'); if (a) { keep(); AS.pid = a.dataset.apid; AS.out = []; return go('assistant'); }
      const s = e.target.closest('[data-as]'); if (s) { AS.style = s.dataset.as; $$('#asSt button', v).forEach(b => b.classList.toggle('on', b === s)); if (s.dataset.as === 'scene' && AS.ai.on) $('#asAiB').checked = true; return; }
      const pb = e.target.closest('[data-ap]'); if (pb) { const r = AS.out[+pb.dataset.ap]; return publishModal(r.url, r.job); }
      const rr = e.target.closest('[data-ar]'); if (rr) { const i = +rr.dataset.ar, st = AS.out[i].job.style; AS.out[i] = {}; drawOut(v); return makeOne(i, st, v); }
      const ed = e.target.closest('[data-ae]'); if (ed) {
        const r = AS.out[+ed.dataset.ae];
        return modal(`<div class="between"><h3>✏️ লেখা বদলান</h3><button class="ibtn" data-close>✕</button></div><label>হেডলাইন</label><input id="eH" value="${esc(r.job.head)}"><label>ছোট লাইন</label><input id="eS" value="${esc(r.job.sub || '')}"><label>বাটনের লেখা</label><input id="eT" value="${esc(r.job.tag || '')}" placeholder="অর্ডার করুন →">
          <div class="row end" style="margin-top:14px"><button class="btn" data-close>বাতিল</button><button class="btn primary" id="eGo">✅ আবার আঁকো</button></div>`, el => {
          $('#eGo', el).onclick = async () => { Object.assign(r.job, { head: $('#eH').value.trim(), sub: $('#eS').value.trim(), tag: $('#eT').value.trim() }); r.job.caption = r.job.caption.replace(/^🐾 .*$/m, '🐾 ' + r.job.head); r.url = await renderJob(r.job); closeModal(); drawOut(v); };
        });
      }
    });
    $('#asOne', v).onclick = e => {
      keep(); AS.style = 'auto'; AS.n = 4; AS.aiText = true; AS.aiBg = !!AS.ai.on;
      $$('#asSt button', v).forEach(b => b.classList.toggle('on', b.dataset.as === 'auto')); $('#asN').value = '4'; $('#asAiT').checked = true; if (AS.ai.on) $('#asAiB').checked = true;
      $('#asGo', v).click();
    };
    $('#asGo', v).onclick = async e => {
      keep(); if (!AS.pid) return toast('আগে একটা প্রোডাক্ট বেছে নিন');
      const keys = Object.keys(PE().STYLES).filter(k => k !== 'scene');
      let styles;
      if (AS.style === 'auto') { styles = keys.filter(k => k !== 'designer').sort(() => Math.random() - 0.5).slice(0, AS.n); styles[0] = 'designer'; if (AS.n > 2) styles[1] = 'designer'; if (AS.aiBg && AS.ai.on && AS.n > 3) styles[AS.n - 1] = 'scene'; }
      else styles = Array(AS.n).fill(AS.style === 'scene' && !AS.ai.on ? 'neon' : AS.style);
      if (AS.style !== 'auto' && AS.style !== 'scene' && AS.aiBg && AS.ai.on && AS.n > 1) styles[AS.n - 1] = 'scene';
      AS.out = styles.map(() => ({})); drawOut(v); busy(e.target, true);
      await Promise.all(styles.map((st, i) => makeOne(i, st, v)));
      busy(e.target, false); toast('✨ পোস্টার তৈরি!');
    };
  };

  /* =================== AI CREDIT =================== */
  VIEWS.aicredit = async () => {
    let a = { on: false, used: 0, text: 0, img: 0, limit: 9000 }; try { a = await api('ai'); } catch (e) {}
    const left = Math.max(0, a.limit - a.used), pct = Math.min(100, a.used / a.limit * 100);
    return `<div class="grid g4">${stat('⚡', Math.round(a.used), '২৪ ঘণ্টায় খরচ', '#d946ef')}${stat('💳', Math.round(left), 'এখন বাকি (ফ্রি)', 'var(--teal)')}${stat('📝', a.text, 'AI লেখা', 'var(--vio)')}${stat('🎨', a.img, 'AI ছবি', 'var(--gold)')}</div>
    <div class="card"><h3>🧠 ফ্রি AI ক্রেডিট (২৪ ঘণ্টা) <span class="r">${a.on ? '<span class="tag t-delivered">AI চালু</span>' : '<span class="tag t-rejected">AI জোড়া হয়নি</span>'}</span></h3>
      <div class="meter"><i style="width:${pct}%"></i></div>
      <div class="between" style="margin-top:8px"><small class="muted">${Math.round(a.used).toLocaleString('en-IN')} / ${a.limit.toLocaleString('en-IN')} ক্রেডিট (Cloudflare "Neurons")</small><small class="muted">খরচের ২৪ ঘণ্টা পর ক্রেডিট ফিরে আসে</small></div>
      <div class="robo-steps"><div><b>📝 একটা AI লেখা</b><p class="muted small" style="margin-top:4px">প্রায় ২০-৪০ ক্রেডিট</p></div><div><b>🎨 একটা AI দৃশ্য ছবি</b><p class="muted small" style="margin-top:4px">প্রায় ৭৭ ক্রেডিট</p></div><div><b>🦾 রোবটের এক দিন</b><p class="muted small" style="margin-top:4px">AI ডিজাইনার পোস্টারে ৪টা মিলিয়ে প্রায় ২,০০০ ক্রেডিট, মানে ফ্রি লিমিটের অনেক নিচে</p></div><div><b>🛟 লিমিট শেষ হলে</b><p class="muted small" style="margin-top:4px">টাকা কাটবে না, রোবট নিজে টেমপ্লেট লেখায় চলে যাবে</p></div></div>
    </div>
    ${a.on ? '' : `<div class="note">AI চালু করতে Cloudflare Pages প্রজেক্টের Settings → Bindings-এ একটা "Workers AI" বাইন্ডিং (নাম <b>AI</b>) যোগ করতে হবে। এটা ফ্রি; Claude আপনার কম্পিউটারের Chrome থেকে করে দিতে পারে।</div>`}`;
  };

  /* =================== APP & UPDATES =================== */
  let VER = null, lastCheck = 0;
  const appVer = () => { const m = navigator.userAgent.match(/SPSAdminApp\/([\d.]+)/); return m ? m[1] : null; };
  const newer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) { if ((x[i] || 0) > (y[i] || 0)) return true; if ((x[i] || 0) < (y[i] || 0)) return false; } return false; };
  async function checkUpdate(force) {
    if (!force && Date.now() - lastCheck < 10 * 60e3) return VER; lastCheck = Date.now();
    try { VER = await fetch('/admin/version.json?nc=' + Date.now()).then(r => r.json()); } catch (e) { return VER; }
    const bar = $('#updBar'), av = appVer(), msgs = [];
    if (av && VER.app && newer(VER.app.name, av)) {
      msgs.push(`<b>📲 অ্যাপের নতুন ভার্সন ${esc(VER.app.name)} এসেছে (আপনার ফোনে ${esc(av)})। ${esc((VER.app.notes || [])[0] || '')}</b><a class="btn sm primary" href="${esc(VER.app.url)}">⬇️ আপডেট ডাউনলোড</a><button class="btn sm" data-go="appupdate">কী নতুন?</button>`);
      const k = 'spsb_appnote_' + VER.app.name; if (!localStorage.getItem(k)) { localStorage.setItem(k, '1'); notifyMe('📲 নতুন অ্যাপ আপডেট', `ভার্সন ${VER.app.name} এসেছে, ডাউনলোড করে ইনস্টল করুন`); }
    }
    if (VER.web && newer(VER.web, WEB_BUILD)) msgs.push(`<b>✨ অ্যাডমিন প্যানেলের নতুন আপডেট এসেছে</b><button class="btn sm primary" onclick="location.reload()">🔄 রিফ্রেশ করুন</button>`);
    if (bar) { bar.innerHTML = msgs.join('<span style="flex-basis:100%"></span>'); bar.classList.toggle('hidden', !msgs.length); }
    return VER;
  }
  VIEWS.appupdate = async () => {
    const V = await checkUpdate(true) || {}, av = appVer(), app = V.app || {};
    const outdated = av && app.name && newer(app.name, av);
    const box = (ic, big, lbl, c) => `<div class="stat" style="--c:${c}"><div class="ico">${ic}</div><div class="num">${esc(big)}</div><div class="lbl">${lbl}</div></div>`;
    return `<div class="grid g3">${box('📲', av || 'ব্রাউজার', av ? 'এই ফোনের অ্যাপ ভার্সন' : 'আপনি ব্রাউজারে প্যানেল খুলেছেন', '#38bdf8')}${box('🆕', app.name || '-', 'সর্বশেষ অ্যাপ ভার্সন', '#22c55e')}${box('🌐', WEB_BUILD, 'প্যানেল ভার্সন', 'var(--vio)')}</div>
    <div class="card"><h3>${outdated ? '⚠️ আপনার অ্যাপ পুরনো, আপডেট করুন' : av ? '✅ অ্যাপ আপ-টু-ডেট' : '📲 অ্যান্ড্রয়েড অ্যাপ'}</h3>
      <p class="muted small">Smart Pet Shop Admin অ্যাপ ${esc(app.name || '')}${app.date ? ' · ' + esc(app.date) : ''}। নতুন ভার্সন এলে টিমের সবাই প্যানেলের উপরে নোটিশ আর ফোনে নোটিফিকেশন পাবে।</p>
      <div class="row" style="margin-top:12px"><a class="btn primary" href="${esc(app.url || '#')}">⬇️ APK ডাউনলোড (${esc(app.name || '')})</a><button class="btn" id="auCopy">🔗 লিংক কপি (টিমকে পাঠান)</button></div>
      <ol class="muted small" style="margin:14px 0 0 18px;line-height:1.8"><li>ডাউনলোড হলে ফাইলটা খুলুন</li><li>"Install unknown apps" অনুমতি চাইলে দিন</li><li>"Update" চাপুন, পুরনো লগইন ঠিক থাকবে</li></ol></div>
    <div class="card"><h3>✨ কী নতুন</h3><div class="list">${(app.notes || []).map(n => `<div class="li"><div class="grow"><b style="white-space:normal">• ${esc(n)}</b></div></div>`).join('') || empty('📝', 'তথ্য নেই')}</div></div>`;
  };
  MOUNT.appupdate = v => { $('#auCopy', v).onclick = () => { navigator.clipboard && navigator.clipboard.writeText((VER && VER.app && VER.app.url) || ''); toast('📋 লিংক কপি হয়েছে'); }; };

  window.Ops = { checkUpdate, renderJob, publishModal, fbNeed };
  setTimeout(() => checkUpdate(true), 3000);
})();
