/* Smart Pet Shop BD – shop logic shared by the storefront:
   Steadfast-zone delivery charges by district/thana, coupons, on-site checkout with bKash,
   order tracking, wishlist and recently viewed.
   Loaded before the page's inline script; it only reads the page globals (S, P, cart, cust, items…) when called. */

/* ---------- delivery zones & charges ---------- */
const GEO = { d: [], ready: false };
const ZN = { city: 'ঢাকা সিটি', sub: 'ঢাকা জেলার উপজেলা', out: 'ঢাকার বাইরে' };
const ZN_EN = { city: 'Dhaka city', sub: 'Dhaka sub-area', out: 'Outside Dhaka' };
// Steadfast-style rates (Dec 2026): ≤0.5kg h, ≤1kg k1, +x per kg after 1kg; parcel weight = 0.2kg packing + items. Admin can override in settings.ship.
const SHIP_DEF = { city: { h: 70, k1: 70, x: 20, eta: '১-২ দিন' }, sub: { h: 90, k1: 90, x: 20, eta: '২-৩ দিন' }, out: { h: 110, k1: 130, x: 20, eta: '২-৪ দিন' } };
const shipCfg = z => Object.assign({}, SHIP_DEF[z] || SHIP_DEF.out, (S.ship && S.ship[z]) || {});
function pWeight(p) {
  if (+p.weight > 0) return +p.weight;
  const s = String(p.size || '').toLowerCase().replace(',', '.'); let m;
  if ((m = s.match(/([\d.]+)\s*kg/))) return +m[1];
  if ((m = s.match(/([\d.]+)\s*(g|gm|gram|grams|ml)\b/))) return m[1] / 1000;
  if ((m = s.match(/([\d.]+)\s*(l|ltr|liter|litre)\b/))) return m[1] * 0.6;
  return 0.3;
}
const cartWeight = () => { const it = items(); return it.length ? 0.2 + it.reduce((a, x) => a + pWeight(x.p) * x.q, 0) : 0; };
function shipCharge(z, w) { const c = shipCfg(z); if (w <= 0.5) return +c.h; return +c.k1 + Math.ceil(Math.max(0, w - 1) - 1e-9) * +c.x; }
function zoneOf(dist, upz) { const d = GEO.d.find(r => r[0] === dist); if (!d) return null; const u = d[3].find(r => r[0] === upz); return (u && u[2]) || d[2]; }
const zone = () => zoneOf(cust.dist, cust.upz);
const freeShip = () => { const s = subtotal(), fr = +S.free_delivery || 0; return fr > 0 && s >= fr && (S.free_zone !== 'city' || zone() === 'city'); };
// delivery fee for the current cart; 0 when free or when no district is picked yet (feeKnown() tells which)
const feeKnown = () => !!zone() || freeShip();
function shipFee() { if (!subtotal() || freeShip()) return 0; const z = zone(); return z ? shipCharge(z, cartWeight()) : 0; }

/* ---------- coupons (admin → settings.coupons) ---------- */
function couponObj(code) {
  code = String(code ?? cust.coupon ?? '').trim().toUpperCase(); if (!code) return null;
  const c = (S.coupons || []).find(x => x.on !== false && String(x.code || '').toUpperCase() === code);
  if (!c) return null; if (c.exp && Date.now() > new Date(c.exp + 'T23:59:59').getTime()) return null; return c;
}
function disc() { const c = couponObj(); if (!c) return 0; const s = subtotal(); if (c.min && s < +c.min) return 0;
  return Math.min(s, Math.round(c.type === 'flat' ? +c.val : s * (+c.val) / 100)); }
const grand = () => Math.max(0, subtotal() - disc() + shipFee());

/* ---------- geo data ---------- */
// District list. A product opened straight from a link (e.g. Facebook) can draw its picker before this arrives,
// so every picker already on the page is filled in when it loads; a failed load is retried.
function geoFill() { document.querySelectorAll('select[data-loc="dist"]').forEach(s => { s.innerHTML = distOptions(cust.dist); });
  document.querySelectorAll('select[data-loc="upz"]').forEach(s => { s.innerHTML = upzOptions(cust.dist, cust.upz); }); }
function geoLoad(n) { fetch('/data/bd-geo.json').then(r => { if (!r.ok) throw 0; return r.json(); }).then(j => { GEO.d = j.d || []; GEO.ready = true; geoFill(); try { syncCart(); } catch (e) {} })
  .catch(() => { if (n < 4) setTimeout(() => geoLoad(n + 1), 1500 * (n + 1)); }); }
geoLoad(0);
document.addEventListener('focusin', e => { if (e.target.dataset && e.target.dataset.loc && !GEO.ready) geoLoad(3); });
function distOptions(sel) { return `<option value="">জেলা বেছে নিন</option>` + GEO.d.map(r => `<option value="${esc(r[0])}" ${r[0] === sel ? 'selected' : ''}>${esc(r[1])} · ${esc(r[0])}</option>`).join(''); }
function upzOptions(dist, sel) { const d = GEO.d.find(r => r[0] === dist); if (!d) return `<option value="">আগে জেলা বেছে নিন</option>`;
  const city = d[3].filter(u => u[2] === 'city'), rest = d[3].filter(u => u[2] !== 'city');
  const o = u => `<option value="${esc(u[0])}" ${u[0] === sel ? 'selected' : ''}>${esc(u[1])} · ${esc(u[0])}</option>`;
  return `<option value="">থানা / উপজেলা</option>` + (city.length ? `<optgroup label="ঢাকা সিটি (থানা)">${city.map(o).join('')}</optgroup><optgroup label="ঢাকা জেলার উপজেলা">${rest.map(o).join('')}</optgroup>` : rest.map(o).join('')); }
const distBn = d => (GEO.d.find(r => r[0] === d) || [, d])[1] || d || '';
const upzBn = (d, u) => { const r = GEO.d.find(x => x[0] === d); const x = r && r[3].find(y => y[0] === u); return x ? x[1] : u || ''; };
// delivery location picker used in the cart and at checkout
// p = the product being viewed: its charge is shown as if it were in the cart (it usually is not yet)
function locBlock(id, p) {
  const z = zone(), c = z && shipCfg(z), add = p && !cart[p.id] ? p : null;
  const w = add ? (items().length ? cartWeight() : 0.2) + pWeight(add) : cartWeight();
  const sub = subtotal() + (add ? +add.price || 0 : 0), fr = +S.free_delivery || 0;
  const free = fr > 0 && sub >= fr && (S.free_zone !== 'city' || z === 'city'), fee = !z || !sub ? 0 : free ? 0 : shipCharge(z, w);
  return `<div class="loc" id="${id}"><div class="loc-r"><select data-loc="dist" aria-label="District">${distOptions(cust.dist)}</select><select data-loc="upz" aria-label="Thana / Upazila">${upzOptions(cust.dist, cust.upz)}</select></div>
   <div class="loc-i">${z ? `<span class="zb z-${z}">${ZN[z]}</span><span>🚚 ${free ? '<b>ফ্রি ডেলিভারি</b>' : `চার্জ <b>${money(fee)}</b>`} · ${esc(c.eta)}</span><small>আনুমানিক ওজন ${w < 1 ? Math.round(w * 1000) + ' g' : w.toFixed(1) + ' kg'} · Steadfast Courier</small>` : `<span>📍 জেলা ও থানা বেছে নিলে ডেলিভারি চার্জ দেখাবে</span>`}</div></div>`;
}
document.addEventListener('change', e => {
  const k = e.target.dataset.loc; if (!k) return;
  if (k === 'dist') { cust.dist = e.target.value; cust.upz = ''; } else cust.upz = e.target.value;
  const z = zone(); area = z === 'out' ? 'out' : 'in'; localStorage.setItem('spsArea', area);
  localStorage.setItem('spsCust', JSON.stringify(cust));
  if ($('#drawer').classList.contains('open')) drawCart();
  if ($('#co').classList.contains('open')) coDraw();
  if ($('#modal').classList.contains('page')) { const m = location.hash.match(/^#p=(.+)/), st = $('#mbox').scrollTop; if (m) { openP(decodeURIComponent(m[1]), true); $('#mbox').scrollTop = st; } }
});

/* ---------- checkout ---------- */
const BK = () => ({ num: S.bkash_number || S.phone || '', kind: S.bkash_kind || 'personal' });
const BK_ACT = { personal: 'Send Money', agent: 'Cash Out', merchant: 'Payment' };
let coStep = 1, coPay = null, coBusy = false, coDone = null;
const okPhone = v => /^01[3-9]\d{8}$/.test(String(v || '').replace(/[\s-]/g, '').replace(/^\+?88/, ''));
const normPhone = v => String(v || '').replace(/[\s-]/g, '').replace(/^\+?88/, '');
function payAmount() { const m = coPay || defPay(); return m === 'fee' ? (shipFee() || 0) : m === 'full' ? grand() : 0; }
function defPay() { const m = S.pay_mode || 'cod'; return m === 'fee' ? 'fee' : m === 'full' ? 'full' : 'cod'; }
function payOptions() { const m = S.pay_mode || 'cod', o = [];
  if (m !== 'full' && m !== 'fee') o.push(['cod', '💵 ক্যাশ অন ডেলিভারি', 'পণ্য হাতে পেয়ে ডেলিভারিম্যানকে টাকা দেবেন']);
  if (m === 'fee' || m === 'choice') o.push(['fee', 'শুধু ডেলিভারি চার্জ bKash-এ আগে', 'বাকি টাকা পণ্য হাতে পেয়ে']);
  if (m !== 'fee') o.push(['full', 'bKash-এ আগেই পেমেন্ট', 'Send Money করে TrxID দিন, অর্ডার দ্রুত কনফার্ম হবে']);
  return o; }
function openCheckout() {
  if (!items().length) return;
  coStep = 1; coDone = null; coPay = coPay || defPay();
  $('#drawer').classList.remove('open'); $('#modal').classList.remove('open');
  $('#toast').classList.remove('on'); $('#co').classList.add('open'); $('#ov').classList.add('open'); document.body.style.overflow = 'hidden'; coDraw();
}
function closeCheckout() { $('#co').classList.remove('open'); $('#ov').classList.remove('open'); document.body.style.overflow = ''; }
function coSummary() {
  const d = disc(), f = shipFee();
  return `<div class="co-sum"><div class="co-items">${items().map(x => `<div><img src="${esc(x.p.image || 'assets/logo-sm.webp')}" alt=""><span>${esc(name(x.p))}${x.p.size ? ` <small>${esc(x.p.size)}</small>` : ''}</span><b>${x.q} × ${money(x.p.price)}</b></div>`).join('')}</div>
   <div class="sum"><div><span>পণ্যের দাম (${count()}টি)</span><b>${money(subtotal())}</b></div>${d ? `<div class="dsc"><span>কুপন ${esc(couponObj().code)}</span><b>−${money(d)}</b></div>` : ''}
   <div><span>ডেলিভারি${zone() ? ' · ' + ZN[zone()] : ''}</span><b>${feeKnown() ? (f ? money(f) : 'ফ্রি') : '—'}</b></div><div class="tot"><span>সর্বমোট</span><span>${money(grand())}</span></div></div></div>`;
}
function coDraw() {
  const box = $('#cobox'); if (!box) return;
  if (coDone) return coSuccess();
  if (!items().length) { closeCheckout(); return; }
  const steps = ['ঠিকানা', 'পেমেন্ট', 'কনফার্ম'];
  const head = `<div class="co-h"><button class="x" data-coclose aria-label="Close">×</button><h3>চেকআউট</h3><div class="co-st">${steps.map((s, i) => `<span class="${i + 1 < coStep ? 'done' : i + 1 === coStep ? 'on' : ''}"><i>${i + 1 < coStep ? '✓' : i + 1}</i>${s}</span>`).join('<em></em>')}</div></div>`;
  let body = '';
  if (coStep === 1) {
    body = `<div class="co-grid"><div class="co-main"><h4>📦 ডেলিভারির তথ্য</h4><div class="frm">
     <label for="xn">আপনার নাম *</label><input id="xn" data-c="name" value="${esc(cust.name || '')}" placeholder="পুরো নাম" autocomplete="name">
     <label for="xp">মোবাইল নম্বর *</label><input id="xp" data-c="phone" value="${esc(cust.phone || '')}" placeholder="01XXXXXXXXX" inputmode="tel" autocomplete="tel">
     <label>জেলা ও থানা/উপজেলা *</label>${locBlock('xloc')}
     <label for="xa">পুরো ঠিকানা *</label><textarea id="xa" data-c="addr" rows="2" placeholder="বাসা/ফ্ল্যাট, রোড, এলাকা, কাছের ল্যান্ডমার্ক" autocomplete="street-address">${esc(cust.addr || '')}</textarea>
     <label for="xno">নোট (ঐচ্ছিক)</label><input id="xno" data-c="note" value="${esc(cust.note || '')}" placeholder="যেমন: সন্ধ্যার পর ডেলিভারি দিন">
     <p class="co-err" id="xerr"></p></div></div><aside>${coSummary()}</aside></div>
     <div class="co-f"><button class="btn b-ghost" data-coclose>← কার্টে ফিরুন</button><button class="btn b-gold" data-conext>পেমেন্টে যান →</button></div>`;
  } else if (coStep === 2) {
    const b = BK(), amt = payAmount(), opts = payOptions();
    body = `<div class="co-grid"><div class="co-main"><h4>💳 পেমেন্ট পদ্ধতি</h4>
     ${opts.length > 1 ? `<div class="pm">${opts.map(([k, t, s]) => `<button data-pay="${k}" class="${coPay === k ? 'on' : ''}"><i></i><span><b>${t}</b><small>${s}</small></span></button>`).join('')}</div>` : ''}
     ${coPay === 'cod' ? `<div class="bk later"><p>👍 অর্ডার দিন। আমরা কল/WhatsApp করে কনফার্ম করব। পণ্য হাতে পেয়ে ডেলিভারিম্যানকে <b>${money(grand())}</b> দেবেন।</p></div>` : `
     <div class="bk"><div class="bk-h"><span class="bk-logo">bKash</span><div><small>${BK_ACT[b.kind]} করুন এই নম্বরে</small><b class="bk-n">${esc(b.num)}</b></div><button class="bk-cp" data-copy="${esc(b.num)}">কপি</button></div>
      <div class="bk-amt"><span>পাঠাতে হবে</span><b>${money(amt)}</b>${coPay === 'fee' ? `<small>বাকি ${money(grand() - amt)} পণ্য হাতে পেয়ে দেবেন</small>` : ''}</div>
      <ol><li>bKash অ্যাপ খুলুন বা *247# ডায়াল করুন</li><li><b>"${BK_ACT[b.kind]}"</b> বেছে নিন, নম্বর দিন <b>${esc(b.num)}</b></li><li>টাকার পরিমাণ <b>${money(amt)}</b>, রেফারেন্সে আপনার মোবাইল নম্বর</li><li>পেমেন্টের পর নিচে আপনার bKash নম্বর আর <b>TrxID</b> লিখুন</li></ol></div>
     <div class="frm"><label for="xs">যে নম্বর থেকে পাঠিয়েছেন *</label><input id="xs" value="${esc(cust.paysender || cust.phone || '')}" placeholder="01XXXXXXXXX" inputmode="tel">
      <label for="xt">bKash TrxID *</label><input id="xt" value="" placeholder="যেমন: 9A7B6C5D4E" autocapitalize="characters" style="text-transform:uppercase;letter-spacing:.08em"></div>`}
     <p class="co-err" id="xerr"></p></div><aside>${coSummary()}<div class="co-ship"><b>${esc(cust.name || '')}</b> · ${esc(cust.phone || '')}<br>${esc(cust.addr || '')}, ${esc(upzBn(cust.dist, cust.upz))}, ${esc(distBn(cust.dist))}</div></aside></div>
     <div class="co-f"><button class="btn b-ghost" data-coback>← ফিরে যান</button><button class="btn b-gold" data-coplace ${coBusy ? 'disabled' : ''}>${coBusy ? 'পাঠানো হচ্ছে…' : `✓ অর্ডার কনফার্ম করুন`}</button></div>`;
  }
  box.innerHTML = head + `<div class="co-b">${body}</div>`;
}
function coErr(m) { const e = $('#xerr'); if (e) { e.textContent = m; e.classList.remove('shake'); void e.offsetWidth; e.classList.add('shake'); } }
async function coPlace() {
  if (coBusy) return;
  const pay = { mode: coPay || 'full', kind: BK().kind, to: BK().num, amount: payAmount() };
  if (pay.mode !== 'cod') {
    pay.sender = normPhone($('#xs').value); pay.trx = String($('#xt').value || '').trim().toUpperCase().replace(/\s/g, '');
    if (!okPhone(pay.sender)) return coErr('যে bKash নম্বর থেকে পাঠিয়েছেন সেটা ঠিকভাবে লিখুন');
    if (!/^[A-Z0-9]{8,12}$/.test(pay.trx)) return coErr('সঠিক TrxID লিখুন (bKash মেসেজে ১০ অক্ষরের কোড)');
    cust.paysender = pay.sender; localStorage.setItem('spsCust', JSON.stringify(cust));
  }
  coBusy = true; coDraw();
  const it = items(), sig = btoa(unescape(encodeURIComponent(it.map(x => x.p.id + 'x' + x.q).join('|') + '|' + cust.phone + '|' + (pay.trx || '')))).slice(0, 64);
  const body = { via: 'website', items: it.map(x => ({ id: x.p.id, name: name(x.p), size: x.p.size || '', price: x.p.price, q: x.q })), fee: shipFee(), area, zone: zone(), dist: cust.dist, upz: cust.upz,
    name: cust.name, phone: normPhone(cust.phone), addr: cust.addr, note: cust.note, coupon: couponObj() ? couponObj().code : '', discount: disc(), weight: +cartWeight().toFixed(2), pay, sig };
  let j = null; try { j = await (await fetch('/api/order', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })).json(); } catch (e) {}
  coBusy = false;
  if (!j || !j.ok) { // never lose the order: offer to send the whole order on WhatsApp in one tap
    coDraw(); coErr('অর্ডার এই মুহূর্তে সার্ভারে পাঠানো গেল না। নিচের সবুজ বাটনে চাপ দিলে পুরো অর্ডারটা WhatsApp-এ আমাদের কাছে চলে আসবে।');
    const e = $('#xerr'); if (e && S.whatsapp) {
      const t = orderText() + `\nName: ${cust.name || ''}\nPhone: ${normPhone(cust.phone)}\nAddress: ${cust.addr || ''}, ${upzBn(cust.dist, cust.upz)}, ${distBn(cust.dist)}` + (pay.trx ? `\nbKash TrxID: ${pay.trx} (${money(pay.amount)})` : '\nPayment: Cash on delivery');
      const a = document.createElement('a'); a.className = 'btn b-wa full'; a.target = '_blank'; a.rel = 'noopener'; a.style.marginTop = '10px';
      a.href = waLink(t); a.textContent = '✅ WhatsApp-এ অর্ডার পাঠান'; e.after(a);
    }
    return;
  }
  coDone = { id: j.id, total: j.total ?? grand(), text: orderText() + `\nOrder ID: ${j.id}` + (pay.trx ? `\nbKash TrxID: ${pay.trx} (${money(pay.amount)})` : ''), phone: normPhone(cust.phone), pay };
  const my = JSON.parse(localStorage.getItem('spsOrders') || '[]'); my.unshift({ id: j.id, phone: coDone.phone, t: Date.now(), total: coDone.total }); localStorage.setItem('spsOrders', JSON.stringify(my.slice(0, 10)));
  cart = {}; saveCart(); cust.coupon = ''; localStorage.setItem('spsCust', JSON.stringify(cust)); syncCart(); coSuccess(); confetti();
}
function coSuccess() {
  const d = coDone;
  $('#cobox').innerHTML = `<div class="co-ok"><button class="x" data-coclose aria-label="Close">×</button><div class="ok-ic">✓</div><h3>ধন্যবাদ! অর্ডার পেয়েছি 🎉</h3>
   <p>আপনার অর্ডার নম্বর</p><div class="oid">${esc(d.id)} <button data-copy="${esc(d.id)}">কপি</button></div>
   <p class="muted">${d.pay.mode === 'cod' ? 'আমরা শীঘ্রই কল/WhatsApp করে অর্ডার কনফার্ম করব। পণ্য হাতে পেয়ে টাকা দেবেন।' : 'আমরা bKash পেমেন্ট মিলিয়ে দেখে অর্ডার কনফার্ম করব।'} অর্ডারের অবস্থা যেকোনো সময় "অর্ডার ট্র্যাক" থেকে দেখতে পারবেন।</p>
   <div class="ok-b"><a class="btn b-wa" target="_blank" rel="noopener" href="${waLink(d.text)}"><svg class="i"><use href="#i-wa"/></svg>WhatsApp-এ জানান</a><button class="btn b-dark" data-track="${esc(d.id)}">📍 অর্ডার ট্র্যাক</button></div>
   <button class="btn b-ghost" data-coclose style="margin-top:6px">কেনাকাটা চালিয়ে যান</button></div>`;
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const c = document.createElement('canvas'); c.className = 'cfx'; document.body.appendChild(c); const x = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight;
  const cols = ['#e7bf62', '#e6427d', '#22c35e', '#ff93b8', '#c9952b', '#fff']; const ps = Array.from({ length: 140 }, () => ({ x: innerWidth / 2, y: innerHeight * .45, vx: (Math.random() - .5) * 16, vy: -Math.random() * 15 - 4, s: 4 + Math.random() * 6, c: cols[Math.random() * 6 | 0], r: Math.random() * 6, vr: (Math.random() - .5) * .3 }));
  let n = 0; const f = () => { x.clearRect(0, 0, c.width, c.height); ps.forEach(p => { p.x += p.vx; p.y += p.vy; p.vy += .45; p.vx *= .99; p.r += p.vr; x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 3, p.s, p.s / 1.6); x.restore(); }); if (++n < 150) requestAnimationFrame(f); else c.remove(); }; f();
}

/* ---------- order tracking ---------- */
const TSTEP = [['new', 'অর্ডার পেয়েছি', '📝'], ['confirmed', 'কনফার্ম হয়েছে', '✅'], ['shipped', 'কুরিয়ারে পথে', '🚚'], ['delivered', 'ডেলিভারি হয়েছে', '🎉']];
function openTrack(id) {
  closeAll(); const my = JSON.parse(localStorage.getItem('spsOrders') || '[]'), last = my.find(o => o.id === id) || my[0] || {};
  $('#mbox').innerHTML = `<button class="x" data-close aria-label="Close">×</button><div class="trk"><span class="k">Order tracking</span><h3>অর্ডার ট্র্যাক করুন</h3><p class="muted">অর্ডার নম্বর আর যে মোবাইল নম্বর দিয়ে অর্ডার করেছেন সেটা লিখুন।</p>
   <form id="tform" class="frm"><label for="tid">অর্ডার নম্বর</label><input id="tid" placeholder="SP-XXXXXX" value="${esc(id || last.id || '')}" style="text-transform:uppercase"><label for="tph">মোবাইল নম্বর</label><input id="tph" inputmode="tel" placeholder="01XXXXXXXXX" value="${esc(last.phone || cust.phone || '')}"><button class="btn b-gold" type="submit">ট্র্যাক করুন</button></form>
   ${my.length ? `<div class="my"><small>আপনার সাম্প্রতিক অর্ডার:</small>${my.slice(0, 5).map(o => `<button data-tfill="${esc(o.id)}" data-tph="${esc(o.phone)}">${esc(o.id)}</button>`).join('')}</div>` : ''}<div id="tres"></div></div>`;
  $('#mbox').classList.add('mtrk'); $('#modal').classList.add('open'); $('#ov').classList.add('open'); document.body.style.overflow = 'hidden';
  $('#tform').onsubmit = async e => { e.preventDefault(); await doTrack(); };
  if (id && (last.phone || cust.phone)) doTrack();
}
async function doTrack() {
  const id = $('#tid').value.trim().toUpperCase(), ph = normPhone($('#tph').value), r = $('#tres');
  if (!id || !okPhone(ph)) { r.innerHTML = `<p class="co-err">অর্ডার নম্বর আর সঠিক মোবাইল নম্বর দিন</p>`; return; }
  r.innerHTML = `<p class="muted" style="margin-top:14px">খোঁজা হচ্ছে…</p>`;
  let j = null; try { j = await (await fetch('/api/order?id=' + encodeURIComponent(id) + '&phone=' + encodeURIComponent(ph))).json(); } catch (e) {}
  if (!j || !j.ok) { r.innerHTML = `<p class="co-err">এই নম্বরে কোনো অর্ডার পাওয়া যায়নি। নম্বর ঠিক আছে কিনা দেখুন, অথবা WhatsApp-এ জিজ্ঞেস করুন।</p>`; return; }
  const o = j.order, rej = o.status === 'rejected', idx = TSTEP.findIndex(s => s[0] === o.status);
  r.innerHTML = `<div class="tl ${rej ? 'rej' : ''}">${rej ? `<div class="on"><i>✕</i><span><b>অর্ডারটি বাতিল/ফেরত হয়েছে</b><small>বিস্তারিত জানতে WhatsApp করুন</small></span></div>` :
    TSTEP.map((s, i) => `<div class="${i <= idx ? 'on' : ''}"><i>${i <= idx ? s[2] : ''}</i><span><b>${s[1]}</b>${i === idx ? `<small>${new Date(o.u || o.t).toLocaleString('bn-BD', { dateStyle: 'medium', timeStyle: 'short' })}</small>` : ''}</span></div>`).join('')}</div>
   <div class="tinfo"><div><span>মোট</span><b>${money(o.total)}</b></div><div><span>পেমেন্ট</span><b>${o.paid ? 'পরিশোধিত ✓' : o.pay === 'cod' || o.pay === 'later' || !o.pay ? 'ক্যাশ অন ডেলিভারি' : 'যাচাই চলছে'}</b></div>${o.tracking ? `<div><span>Steadfast</span><a href="https://steadfast.com.bd/t/${encodeURIComponent(o.tracking)}" target="_blank" rel="noopener"><b>${esc(o.tracking)} ↗</b></a></div>` : ''}</div>
   <p class="muted" style="font-size:.8rem">${esc(o.items.join(', '))}</p>`;
}

/* ---------- wishlist & recently viewed ---------- */
let wish = []; try { wish = JSON.parse(localStorage.getItem('spsWish') || '[]'); } catch (e) {}
let recent = []; try { recent = JSON.parse(localStorage.getItem('spsRecent') || '[]'); } catch (e) {}
const wished = id => wish.includes(id);
const wishBtn = p => `<button class="wish ${wished(p.id) ? 'on' : ''}" data-wish="${esc(p.id)}" aria-label="Save to wishlist">${wished(p.id) ? '♥' : '♡'}</button>`;
function syncWish() { const n = wish.filter(id => P.some(p => p.id === id)).length; const c = $('#cnt3'); if (c) { c.textContent = n; c.classList.toggle('on', n > 0); }
  $$('[data-wish]').forEach(b => { const on = wished(b.dataset.wish); b.classList.toggle('on', on); b.textContent = on ? '♥' : '♡'; }); }
function openWish() {
  closeAll(); const L = wish.map(id => P.find(p => p.id === id)).filter(Boolean);
  $('#mbox').innerHTML = `<button class="x" data-close aria-label="Close">×</button><div class="trk wl"><span class="k">Wishlist</span><h3>পছন্দের তালিকা ♥</h3>${L.length ? `<div class="grid">${L.map(card).join('')}</div>` : `<p class="muted" style="margin:10px 0 20px">এখনও কিছু সেভ করেননি। প্রোডাক্টের ছবিতে ♡ চাপলে এখানে জমা থাকবে।</p>`}</div>`;
  $('#mbox').classList.add('mtrk'); $('#modal').classList.add('open'); $('#ov').classList.add('open'); document.body.style.overflow = 'hidden'; $$('#mbox .rv').forEach(e => e.classList.add('in'));
}
function pushRecent(id) { recent = [id, ...recent.filter(x => x !== id)].slice(0, 12); localStorage.setItem('spsRecent', JSON.stringify(recent)); }
function renderRecent() { const sec = $('#recent'); if (!sec) return; const L = recent.map(id => P.find(p => p.id === id)).filter(Boolean).slice(0, 10);
  sec.hidden = L.length < 2; if (L.length >= 2) { $('#rrail').innerHTML = L.map(card).join(''); try { observe(); } catch (e) {} } }

/* ---------- announcement bar (admin → settings.notice) ---------- */
function renderNotice() {
  const t = String(S.notice || '').trim(), key = 'spsNoticeX:' + t; let bar = $('#nbar');
  if (!t || S.notice_on === false || sessionStorage.getItem(key)) { if (bar) bar.remove(); document.documentElement.classList.remove('has-nb'); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'nbar'; document.body.prepend(bar); }
  bar.innerHTML = `<div class="nb-t"><span>${esc(t)}</span><span aria-hidden="true">${esc(t)}</span></div><button aria-label="Close">×</button>`;
  bar.querySelector('button').onclick = () => { sessionStorage.setItem(key, '1'); renderNotice(); };
  document.documentElement.classList.add('has-nb');
}

/* ---------- events ---------- */
document.addEventListener('click', e => {
  const t = e.target; let el;
  if ((el = t.closest('[data-wish]'))) { e.preventDefault(); e.stopPropagation(); const id = el.dataset.wish; wish = wished(id) ? wish.filter(x => x !== id) : [id, ...wish]; localStorage.setItem('spsWish', JSON.stringify(wish)); syncWish(); if (wished(id)) { el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); } return; }
  if (t.closest('[data-checkout]')) { e.preventDefault(); e.stopPropagation(); openCheckout(); return; }
  if ((el = t.closest('[data-buynow]'))) { e.preventDefault(); e.stopPropagation(); const id = el.dataset.buynow; if (!cart[id]) setQty(id, 1); openCheckout(); return; }
  if (t.closest('[data-coclose]')) { e.preventDefault(); const done = coDone; closeCheckout(); if (!done && items().length) openCart(); coDone = null; return; }
  if (t.closest('[data-conext]')) {
    ['name', 'phone', 'addr', 'note'].forEach(k => { const i = $(`#cobox [data-c="${k}"]`); if (i) cust[k] = i.value.trim(); }); localStorage.setItem('spsCust', JSON.stringify(cust));
    if ((cust.name || '').length < 2) return coErr('আপনার নাম লিখুন');
    if (!okPhone(cust.phone)) return coErr('সঠিক মোবাইল নম্বর দিন (01XXXXXXXXX)');
    if (!cust.dist || !cust.upz) return coErr('জেলা ও থানা/উপজেলা বেছে নিন');
    if ((cust.addr || '').length < 6) return coErr('পুরো ঠিকানা লিখুন (বাসা, রোড, এলাকা)');
    coStep = 2; coDraw(); $('#cobox').scrollTop = 0; return;
  }
  if (t.closest('[data-coback]')) { coStep = 1; coDraw(); return; }
  if ((el = t.closest('[data-pay]'))) { coPay = el.dataset.pay; coDraw(); return; }
  if (t.closest('[data-coplace]')) { coPlace(); return; }
  if ((el = t.closest('[data-copy]'))) { e.preventDefault(); navigator.clipboard && navigator.clipboard.writeText(el.dataset.copy); const o = el.textContent; el.textContent = '✓ কপি হয়েছে'; setTimeout(() => el.textContent = o, 1400); return; }
  if ((el = t.closest('[data-track]'))) { e.preventDefault(); closeCheckout(); coDone = null; openTrack(el.dataset.track || ''); return; }
  if ((el = t.closest('[data-tfill]'))) { $('#tid').value = el.dataset.tfill; $('#tph').value = el.dataset.tph; doTrack(); return; }
  if (t.closest('[data-wishlist]')) { e.preventDefault(); openWish(); return; }
  if (t.closest('[data-coupon]')) { const i = $('#cpn'), c = (i.value || '').trim().toUpperCase(), o = couponObj(c);
    if (!c) { cust.coupon = ''; } else if (!o) { cust.coupon = ''; localStorage.setItem('spsCust', JSON.stringify(cust)); drawCart(); const m = $('#cpm'); if (m) { m.textContent = 'এই কুপন কোডটি সঠিক নয় বা মেয়াদ শেষ'; m.className = 'cpm bad'; } return; }
    else if (o.min && subtotal() < +o.min) { const m = $('#cpm'); if (m) { m.textContent = `এই কুপন ${money(o.min)}-এর বেশি কেনাকাটায় চলবে`; m.className = 'cpm bad'; } return; }
    else cust.coupon = o.code; localStorage.setItem('spsCust', JSON.stringify(cust)); drawCart(); return; }
}, true);
$('#ov') && $('#ov').addEventListener('click', () => { if ($('#co').classList.contains('open')) { closeCheckout(); coDone = null; } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#co').classList.contains('open')) { closeCheckout(); coDone = null; } });
document.addEventListener('input', e => { const k = e.target.dataset.c; if (!k || !e.target.closest('#cobox')) return; cust[k] = e.target.value; localStorage.setItem('spsCust', JSON.stringify(cust)); });
