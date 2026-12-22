/* Smart Pet Shop BD — Control Center (admin app). Vanilla JS, no build step. */
'use strict';
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '৳' + Math.round(Number(n) || 0).toLocaleString('en-IN');
const SITE = location.origin + '/';
const OWNER = 'smartpetshopbd77@gmail.com';
const ago = t => { const s = (Date.now() - t) / 1000; if (s < 60) return 'এইমাত্র'; if (s < 3600) return Math.floor(s / 60) + ' মিনিট আগে'; if (s < 86400) return Math.floor(s / 3600) + ' ঘণ্টা আগে'; return Math.floor(s / 86400) + ' দিন আগে'; };
const dhaka = (t = Date.now()) => new Date(t + 6 * 3600e3).toISOString().slice(0, 10);
const fmtT = t => new Date(t).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const pname = p => p ? (p.name_en || p.name_bn || p.id) : '';
const imgUrl = s => !s ? '' : /^https:\/\//.test(s) && !s.startsWith(location.origin) ? '../api/img?u=' + encodeURIComponent(s) : /^https?:/.test(s) ? s : '../' + s.replace(/^\//, '');
const waNum = ph => { let d = String(ph || '').replace(/\D/g, ''); if (d.startsWith('01')) d = '88' + d; return d; };
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const ST = { user: null, cfg: {}, products: [], settings: {}, reviews: [], orders: [], chats: [], expenses: [], team: [], activity: [], posts: [], cur: 'dashboard', health: null };
const STATUS = { new: 'নতুন', confirmed: 'কনফার্ম', shipped: 'পথে আছে', delivered: 'ডেলিভারি হয়েছে', rejected: 'বাতিল/ফেরত' };
const CATS = { food: 'ক্যাট ফুড', treats: 'ট্রিটস', litter: 'লিটার', toys: 'খেলনা', health: 'হেলথ', groom: 'গ্রুমিং', bath: 'বাথ', bowls: 'বাটি', beds: 'বেড', collar: 'কলার', travel: 'ট্রাভেল', scratch: 'স্ক্র্যাচার' };

/* ---------------- api ---------------- */
async function api(path, opt = {}) {
  const r = await fetch('/api/' + path, { method: opt.body ? 'POST' : 'GET', credentials: 'same-origin', headers: opt.body ? { 'content-type': 'application/json' } : {}, body: opt.body ? JSON.stringify(opt.body) : undefined });
  let j = {}; try { j = await r.json(); } catch (e) {}
  if (r.status === 401 && path !== 'me') { showLogin(); throw new Error('আবার লগইন করুন'); }
  if (!r.ok || j.ok === false) throw new Error(j.error || ('HTTP ' + r.status));
  return j;
}
const store = {
  async get(k, def = []) { try { const j = await api('store?k=' + k); return j.v ?? def; } catch (e) { return def; } },
  async set(k, v, log) { return api('store', { body: { k, v, log } }); }
};
async function loadSite() {
  // revalidate with the server (304 when unchanged) instead of downloading everything again each time
  const [p, s, r] = await Promise.all(['products', 'settings', 'reviews'].map(f => fetch('../data/' + f + '.json', { cache: 'no-cache' }).then(x => x.json()).catch(() => null)));
  ST.products = p || []; ST.settings = s || {}; ST.reviews = r || [];
}
async function saveSite(which, note, images = []) {
  const files = {};
  for (const w of which) files['data/' + w + '.json'] = JSON.stringify(ST[w], null, w === 'products' ? 0 : 1);
  if (which.includes('products')) files['data/products.json'] = '[\n' + ST.products.map(x => JSON.stringify(x)).join(',\n') + '\n]';
  await api('save', { body: { files, images, note } });
  toast('✅ সেভ হয়েছে · সাইটে ১-২ মিনিটে দেখাবে');
}

/* ---------------- ui helpers ---------------- */
const haptic = (ms = 10) => { if (localStorage.getItem('spsb_haptic') === '0') return; try { if (window.AndroidApp && AndroidApp.vibrate) AndroidApp.vibrate(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} };
document.addEventListener('click', e => { if (e.target.closest('.btn,.dock button,.tile,.seg,.chip,[data-go]')) haptic(6); }, true);
let tt;
function toast(m, ms = 2600) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), ms); }
function modal(html, onMount) { $('#modalBody').innerHTML = html; $('#modal').classList.remove('hidden'); onMount && onMount($('#modalBody')); }
function closeModal() { $('#modal').classList.add('hidden'); $('#modalBody').innerHTML = ''; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });
function sheet(html) { $('#sheetBody').innerHTML = html; $('#sheet').classList.remove('hidden'); }
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet' || e.target.closest('[data-go]')) $('#sheet').classList.add('hidden'); });
function busy(btn, on) { if (!btn) return; btn.disabled = on; if (on) { btn.dataset.t = btn.innerHTML; btn.innerHTML = '⏳ অপেক্ষা করুন…'; } else if (btn.dataset.t) btn.innerHTML = btn.dataset.t; }
function countUp(root = document) {
  $$('[data-count]', root).forEach(el => {
    const end = Number(el.dataset.count) || 0, pre = el.dataset.pre || '', t0 = performance.now();
    const step = now => { const k = Math.min(1, (now - t0) / 900), v = end * (1 - Math.pow(1 - k, 3)); el.textContent = pre + Math.round(v).toLocaleString('en-IN'); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  });
}
const stat = (ico, num, lbl, c = 'var(--pink)', pre = '', delta = '') => `<div class="stat" style="--c:${c}"><div class="ico">${ico}</div>${delta}<div class="num" data-count="${num}" data-pre="${pre}">${pre}0</div><div class="lbl">${lbl}</div></div>`;
const empty = (ico, txt) => `<div class="empty"><div>${ico}</div>${txt}</div>`;
const sw = (id, on, extra = '') => `<label class="switch"><input type="checkbox" id="${id}" ${on ? 'checked' : ''} ${extra}><span></span></label>`;
function lineChart(series, labels, h = 180) {
  const w = 640, pad = 24, max = Math.max(1, ...series.flatMap(s => s.vals));
  const x = i => pad + i * (w - pad * 2) / Math.max(1, labels.length - 1), y = v => h - pad - v / max * (h - pad * 2);
  let g = '';
  for (let i = 0; i <= 3; i++) { const yy = pad + i * (h - pad * 2) / 3; g += `<line x1="${pad}" x2="${w - pad}" y1="${yy}" y2="${yy}" stroke="currentColor" opacity=".08"/>`; }
  const paths = series.map((s, k) => {
    const pts = s.vals.map((v, i) => `${x(i)},${y(v)}`).join(' ');
    return `<defs><linearGradient id="lg${k}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:${s.color}" stop-opacity=".35"/><stop offset="1" style="stop-color:${s.color}" stop-opacity="0"/></linearGradient></defs>
      <polygon points="${x(0)},${h - pad} ${pts} ${x(s.vals.length - 1)},${h - pad}" fill="url(#lg${k})"/>
      <polyline class="ln" points="${pts}" style="stroke:${s.color}"/>` + s.vals.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" style="fill:${s.color}"><title>${labels[i]}: ${v}</title></circle>`).join('');
  }).join('');
  const lb = labels.map((l, i) => (labels.length <= 14 || i % Math.ceil(labels.length / 10) === 0) ? `<text x="${x(i)}" y="${h - 4}" font-size="10" text-anchor="middle" fill="currentColor" opacity=".5">${l}</text>` : '').join('');
  return `<div class="chart"><svg viewBox="0 0 ${w} ${h}">${g}${paths}${lb}</svg></div><div class="legend">${series.map(s => `<span><i style="background:${s.color}"></i>${s.name}</span>`).join('')}</div>`;
}
function donut(parts, center, sub) {
  const tot = parts.reduce((a, p) => a + p.v, 0) || 1; let off = 0;
  const arcs = parts.map(p => { const len = p.v / tot * 100; const s = `<circle r="15.9" cx="20" cy="20" fill="none" style="stroke:${p.c}" stroke-width="5" stroke-dasharray="${len} ${100 - len}" stroke-dashoffset="${-off}" pathLength="100"/>`; off += len; return s; }).join('');
  return `<div class="donut"><div class="gauge" style="width:150px;height:150px"><svg viewBox="0 0 40 40" width="150" height="150"><circle r="15.9" cx="20" cy="20" fill="none" stroke="currentColor" opacity=".08" stroke-width="5"/>${arcs}</svg><b style="font-size:1.5rem;flex-direction:column">${center}<small style="font-size:.7rem;color:var(--mut);font-family:inherit">${sub}</small></b></div>
    <div style="flex:1;min-width:180px">${parts.map(p => `<div class="between" style="padding:5px 0"><span><i style="display:inline-block;width:10px;height:10px;border-radius:3px;background:${p.c};margin-right:8px"></i>${p.l}</span><b>${p.v}</b></div>`).join('')}</div></div>`;
}
function resizeImage(file, max = 1000, q = .85) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = () => { const im = new Image(); im.onload = () => {
      const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
      c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
      const url = c.toDataURL('image/webp', q); res({ url, b64: url.split(',')[1] });
    }; im.onerror = rej; im.src = fr.result; };
    fr.onerror = rej; fr.readAsDataURL(file);
  });
}
const slug = s => String(s || 'img').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'img';

/* ---------------- sections registry ---------------- */
const SECTIONS = [
  ['মূল', [
    ['dashboard', '◈', 'ড্যাশবোর্ড', 'আজকের সব খবর এক জায়গায়', 'linear-gradient(135deg,#ff3d8b,#f7c64b)'],
    ['orders', '🛒', 'অর্ডার', 'কল করে কনফার্ম, তারপর ডেলিভারি টিক', 'linear-gradient(135deg,#4aa8ff,#8b5cff)'],
    ['sales', '💹', 'সেল রিপোর্ট', 'মোট কত টাকা বিক্রি হলো', 'linear-gradient(135deg,#f7c64b,#2ee6c1)'],
    ['chat', '💬', 'লাইভ চ্যাট', 'সাইটের কাস্টমারের সাথে কথা', 'linear-gradient(135deg,#2ee6c1,#4aa8ff)'],
    ['board', '🗂️', 'অর্ডার বোর্ড', 'টেনে এনে স্ট্যাটাস বদলান', 'linear-gradient(135deg,#8b5cff,#ff3d8b)'],
    ['customers', '👥', 'কাস্টমার', 'কে কত কিনেছে', 'linear-gradient(135deg,#ff7a59,#ff3d8b)'],
  ]],
  ['ব্যবসা', [
    ['profit', '📈', 'লাভ-ক্ষতি', 'আয়, খরচ আর লাভ', 'linear-gradient(135deg,#2ee6c1,#a3e635)'],
    ['steadfast', '🚚', 'Steadfast কুরিয়ার', 'পার্সেল পাঠানো ও ট্র্যাকিং', 'linear-gradient(135deg,#22d3ee,#2563eb)'],
    ['products', '📦', 'প্রোডাক্ট', 'দাম, স্টক, ছবি', 'linear-gradient(135deg,#f472b6,#a855f7)'],
    ['reviews', '⭐', 'রিভিউ', 'কাস্টমারের রিভিউ', 'linear-gradient(135deg,#fb923c,#f43f5e)'],
    ['tools', '🧰', 'বিজনেস টুলস', 'হিসাব, মেসেজ, দাম আপডেট', 'linear-gradient(135deg,#fbbf24,#f97316)'],
  ]],
  ['মার্কেটিং', [
    ['report', '📊', 'রিপোর্ট ও লাইভ', 'কে, কখন, কী দেখছে', 'linear-gradient(135deg,#60a5fa,#22d3ee)'],
    ['seo', '🔍', 'SEO', 'Google-এ কেমন দেখায়', 'linear-gradient(135deg,#6366f1,#3b82f6)'],
    ['banners', '🖼️', 'ছবি ও ব্যানার', 'হোমপেজের অফার ব্যানার', 'linear-gradient(135deg,#f97316,#ef4444)'],
    ['fbposts', '📣', 'ফেসবুক পোস্ট', 'পোস্টের লেখা ও ছবি', 'linear-gradient(135deg,#3b82f6,#1d4ed8)'],
    ['studio', '🎨', 'ডিজাইন ও ভিডিও স্টুডিও', 'পোস্টার মেকার ও এডিটর', 'linear-gradient(135deg,#38bdf8,#6366f1)'],
  ]],
  ['AI ও রোবট', [
    ['robot', '🦾', 'রোবট', 'প্রতিদিন ৩-৪টা অটো পোস্টার', 'linear-gradient(135deg,#14b8a6,#10b981)'],
    ['content', '📰', 'AI কনটেন্ট স্টুডিও', 'ভাইরাল গল্প ও তথ্য পোস্ট, AI নিজে রিসার্চ করে', 'linear-gradient(135deg,#f97316,#db2777)'],
    ['assistant', '🤖', 'AI পোস্টার স্টুডিও', 'প্রোডাক্ট বেছে AI দিয়ে পোস্টার', 'linear-gradient(135deg,#a3e635,#22c55e)'],
    ['training', '🎓', 'AI প্রশিক্ষণ', 'চ্যাটের উত্তর আর পোস্টারের স্টাইল শেখান', 'linear-gradient(135deg,#f59e0b,#ec4899)'],
    ['aicredit', '🧠', 'AI ক্রেডিট', '২৪ ঘণ্টার ফ্রি ক্রেডিটের হিসাব', 'linear-gradient(135deg,#d946ef,#ec4899)'],
  ]],
  ['সিস্টেম', [
    ['health', '💓', 'হেলথ ও স্পিড', 'সাইট ঠিক চলছে কিনা', 'linear-gradient(135deg,#c084fc,#7c3aed)'],
    ['activity', '🕒', 'অ্যাক্টিভিটি', 'কে কখন কী করেছে', 'linear-gradient(135deg,#22c55e,#15803d)'],
    ['team', '🛡️', 'টিম ও রোল', 'কে ঢুকতে পারবে', 'linear-gradient(135deg,#a855f7,#ec4899)'],
    ['notify', '🔔', 'নোটিফিকেশন', 'নতুন অর্ডারের অ্যালার্ট', 'linear-gradient(135deg,#facc15,#f97316)'],
    ['appupdate', '📲', 'অ্যাপ ও আপডেট', 'নতুন ভার্সন ডাউনলোড', 'linear-gradient(135deg,#38bdf8,#22c55e)'],
    ['applock', '🔒', 'অ্যাপ লক', 'PIN আর ফিঙ্গারপ্রিন্ট', 'linear-gradient(135deg,#64748b,#334155)'],
    ['themes', '🎨', 'থিম স্টুডিও', 'অ্যাপের রং, স্টাইল ও ফন্ট বদলান', 'linear-gradient(135deg,#f472b6,#22d3ee)'],
    ['settings', '⚙️', 'সেটিংস', 'দোকানের তথ্য ও থিম', 'linear-gradient(135deg,#ef4444,#be185d)'],
  ]],
];
const SEC = {}; SECTIONS.forEach(([g, list]) => list.forEach(([id, ic, t, sub, grad, soon]) => SEC[id] = { id, ic, t, sub, grad, soon, g }));
const GRP_IC = { 'মূল': '🏠', 'ব্যবসা': '💼', 'মার্কেটিং': '📣', 'AI ও রোবট': '🤖', 'সিস্টেম': '⚙️' };
// Section bar: one tab per group, and under it every section of that group, so each section is one tap away.
function drawSecBar(id) {
  const bar = $('#secBar'); if (!bar) return; const g = SEC[id].g;
  bar.innerHTML = `<div class="sgrp">${SECTIONS.map(([gn, list]) => `<button class="${gn === g ? 'on' : ''}" data-sg="${esc(gn)}"><i>${GRP_IC[gn] || '•'}</i>${gn}</button>`).join('')}</div>
    <div class="ssec">${(SECTIONS.find(x => x[0] === g) || [, []])[1].map(([sid, ic, t]) => `<button class="${sid === id ? 'on' : ''}" data-go="${sid}"><i>${ic}</i>${t}</button>`).join('')}</div>`;
  const on = $('.ssec .on', bar); if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
}
document.addEventListener('click', e => { const b = e.target.closest('[data-sg]'); if (!b) return; const list = (SECTIONS.find(x => x[0] === b.dataset.sg) || [, []])[1]; if (list[0]) go(list[0][0]); });

function buildNav() {
  $('#sideNav').innerHTML = SECTIONS.map(([g, list]) => `<div class="ngrp">${g}</div>` + list.map(([id, ic, t, , , soon]) =>
    `<button class="nlink" data-go="${id}"><span class="ic">${ic}</span>${t}${soon ? '<span class="soon">শীঘ্রই</span>' : ''}<span class="badge hidden" data-badge="${id}"></span></button>`).join('')).join('');
  const u = ST.user;
  $('#meBox').innerHTML = `${u.picture ? `<img src="${esc(u.picture)}" alt="" referrerpolicy="no-referrer">` : `<span class="av">${esc((u.name || 'A')[0])}</span>`}<div><b>${esc(u.name || u.email)}</b><small>${esc(u.email)} · ${({ owner: 'মালিক', manager: 'ম্যানেজার', staff: 'স্টাফ', viewer: 'শুধু দেখা' })[u.role] || u.role}</small></div><button class="ibtn" id="logoutBtn" title="লগআউট">⏻</button>`;
}
function tilesHTML() {
  return SECTIONS.map(([g, list]) => `<div class="ngrp" style="margin:18px 4px 10px">${g}</div><div class="tiles">` + list.map(([id, ic, t, , grad, soon]) =>
    `<button class="tile" data-go="${id}"><div class="ic" style="--tg:${grad}">${ic}</div><b>${t}</b>${soon ? '<span class="soon">শীঘ্রই</span>' : ''}</button>`).join('') + '</div>').join('');
}

/* ---------------- router ---------------- */
function go(id, arg) {
  if (!SEC[id]) id = 'dashboard';
  ST.cur = id; ST.arg = arg;
  if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
  $$('[data-go]').forEach(b => b.classList.toggle('on', b.dataset.go === id));
  $('#pageTitle').textContent = SEC[id].t; $('#pageSub').textContent = SEC[id].sub; drawSecBar(id);
  const hero = `<div class="phero" style="--tg:${SEC[id].grad}"><div class="ic">${SEC[id].ic}</div><div class="grow"><small>${GRP_IC[SEC[id].g] || ''} ${SEC[id].g}</small><h1>${SEC[id].t}</h1><p>${SEC[id].sub}</p></div></div>`;
  const v = $('#view'), snap = id === 'dashboard' && localStorage.getItem('spsb_dash_' + (window.SPSB_LANG || 'bn'));
  v.innerHTML = snap ? `<div class="page">${snap}</div>` : '<div class="grid g3"><div class="skel"></div><div class="skel"></div><div class="skel"></div></div>';
  window.scrollTo({ top: 0, behavior: 'smooth' });
  Promise.resolve(id === 'dashboard' ? VIEWS[id](arg) : (ST.siteP || Promise.resolve()).then(() => VIEWS[id](arg))).then(html => { if (ST.cur !== id) return; if (typeof html === 'string') { v.innerHTML = `<div class="page">${id === 'dashboard' ? '' : hero}${html}</div>`; if (id === 'dashboard') try { localStorage.setItem('spsb_dash_' + (window.SPSB_LANG || 'bn'), html.replace(/data-count="(\d+)" data-pre="([^"]*)">[^<]*</g, (m, n, pre) => `data-count="${n}" data-pre="${pre}">${pre}${(+n).toLocaleString('en-IN')}<`)); } catch (e) {} } countUp(v); (MOUNT[id] || (() => {}))(v, arg); })
    .catch(e => { v.innerHTML = `<div class="card">${empty('😿', 'লোড করা গেল না: ' + esc(e.message))}</div>`; });
}
document.addEventListener('click', e => {
  const g = e.target.closest('[data-go]'); if (g && !g.closest('#modal')) { e.preventDefault(); go(g.dataset.go, g.dataset.arg); }
  if (e.target.closest('#logoutBtn')) logout();
});
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h && h !== ST.cur && SEC[h]) go(h); });

/* ---------------- shared order helpers ---------------- */
async function loadOrders() { ST.orders = await store.get('orders', []); return ST.orders; }
async function saveOrders(log) { await store.set('orders', ST.orders, log); }
// Changes one order on top of the latest list from the server, so a new website order that arrived meanwhile is never lost.
async function updateOrder(id, fn, log) {
  const fresh = await store.get('orders', null); if (!Array.isArray(fresh)) throw new Error('অর্ডার লোড হলো না');
  const o = fresh.find(x => x.id === id); if (!o) throw new Error('অর্ডারটা পাওয়া যায়নি');
  fn(o); await store.set('orders', fresh, log); ST.orders = fresh; return o;
}
function setStatus(o, s) {
  if (o.status === s) return;
  o.status = s; o.u = Date.now();
  if (s === 'confirmed' && !o.confirmedAt) o.confirmedAt = Date.now();
  if (s === 'delivered') o.deliveredAt = Date.now();
  (o.log = o.log || []).push({ s, t: Date.now(), by: (ST.user && (ST.user.name || ST.user.email)) || '' });
}
async function quickStatus(id, s, btn) {
  busy(btn, true);
  try { const o = await updateOrder(id, o => setStatus(o, s), `অর্ডার ${id}: ${STATUS[s]}`); toast(s === 'delivered' ? '📦 ডেলিভারি সম্পন্ন হিসেবে রাখা হলো' : '✅ ' + STATUS[s]); go(ST.cur); if (s === 'confirmed') setTimeout(() => confirmMsg(o), 350); if (s === 'delivered' && window.SPSBClock) SPSBClock.confetti(); }
  catch (e) { toast('❌ ' + e.message); busy(btn, false); }
}
const orderAddr = o => [o.addr, o.upz, o.dist].filter(Boolean).join(', ');
/* ---- confirmation message to the customer after "confirmed" ---- */
const SMS_DEF = 'প্রিয় {name}, আপনার অর্ডার {id} কনফার্ম হয়েছে। মোট ৳{total}। শীঘ্রই ডেলিভারি হবে। ধন্যবাদ, Smart Pet Shop BD {shop}';
const smsFill = (t, o) => String(t || SMS_DEF).replace(/\{(\w+)\}/g, (m, k) => ({ name: (o.name || 'গ্রাহক').split(' ')[0], id: o.id, total: o.total, shop: (ST.settings && ST.settings.phone) || '', items: (o.items || []).map(x => x.name).join(', ').slice(0, 60) }[k] ?? m));
async function smsCfg(force) { if (!ST.sms || force) { try { ST.sms = await api('sms'); } catch (e) { ST.sms = { ready: false, tpl: SMS_DEF }; } } return ST.sms; }
async function confirmMsg(o) {
  if (!o || !o.phone) return;
  const c = await smsCfg();
  if (c.ready && c.auto) { // automatic SMS from the server
    try { await api('sms', { body: { action: 'send', id: o.id } }); toast('📱 কাস্টমারকে কনফার্মেশন SMS পাঠানো হয়েছে', 4000); return; }
    catch (e) { toast('⚠️ SMS যায়নি: ' + e.message, 6000); }
  }
  const txt = smsFill(c.tpl, o), ph = String(o.phone).replace(/\D/g, '').replace(/^88/, ''), wa = (ph.startsWith('0') ? '88' + ph : ph);
  modal(`<div class="between"><h3>📱 কাস্টমারকে কনফার্মেশন পাঠান</h3><button class="ibtn" data-close>✕</button></div>
   <p class="muted small" style="margin:8px 0">${c.ready ? 'অটো SMS বন্ধ আছে।' : 'অটো SMS এখনো চালু হয়নি (সেটিংস → 📱 কাস্টমার SMS)।'} এক চাপে নিজের ফোন থেকে পাঠাতে পারেন:</p>
   <textarea id="cmTxt" style="min-height:110px">${esc(txt)}</textarea>
   <div class="row" style="margin-top:10px"><a class="btn primary" id="cmSms" href="#">💬 SMS পাঠান</a><a class="btn teal" id="cmWa" target="_blank" rel="noopener" href="#">WhatsApp</a>${c.ready ? '<button class="btn" id="cmAuto">📡 সার্ভার থেকে SMS</button>' : '<button class="btn" id="cmSet">⚙️ অটো SMS চালু করুন</button>'}<span class="sp"></span><button class="btn" data-close>পরে</button></div>`, el => {
    const t = () => $('#cmTxt', el).value;
    $('#cmSms', el).onclick = e => { e.currentTarget.href = 'sms:' + ph + '?body=' + encodeURIComponent(t()); };
    $('#cmWa', el).onclick = e => { e.currentTarget.href = 'https://wa.me/' + wa + '?text=' + encodeURIComponent(t()); };
    const au = $('#cmAuto', el); if (au) au.onclick = async () => { busy(au, true); try { await api('sms', { body: { action: 'send', id: o.id } }); toast('📱 SMS পাঠানো হয়েছে'); closeModal(); } catch (e) { toast('❌ ' + e.message, 5000); busy(au, false); } };
    const st = $('#cmSet', el); if (st) st.onclick = () => { closeModal(); go('settings'); setTimeout(() => { const k = $('#smsCard'); k && k.scrollIntoView({ behavior: 'smooth' }); }, 400); };
  });
}
function smsCardHtml(c) {
  const own = ST.user && ['owner', 'manager'].includes(ST.user.role);
  return `<h3>📱 কাস্টমার SMS <span class="r">${c.ready ? '✅ চালু' : 'এখনো সেট করা হয়নি'}</span></h3>
   <p class="muted small" style="margin:0 0 10px">অর্ডার "কনফার্ম" করলেই কাস্টমারের নম্বরে নিজে থেকে SMS চলে যাবে। এর জন্য যেকোনো বাংলাদেশি SMS কোম্পানিতে (যেমন bulksmsbd.net) অ্যাকাউন্ট খুলে টাকা রিচার্জ করে API key আর Sender ID এখানে বসান। প্রতি SMS সাধারণত ৩০-৫০ পয়সা।</p>
   <div class="fields"><div><label>SMS কোম্পানি</label><select id="smP"><option value="bulksmsbd" ${c.provider !== 'custom' ? 'selected' : ''}>BulkSMSBD (bulksmsbd.net)</option><option value="custom" ${c.provider === 'custom' ? 'selected' : ''}>অন্য কোম্পানি (লিংক দিয়ে)</option></select></div>
    <div data-smp="bulksmsbd"><label>API key ${c.hasKey ? '(সেভ করা আছে, বদলাতে নতুনটা লিখুন)' : ''}</label><input id="smK" type="password" autocomplete="off" placeholder="${c.hasKey ? '••••••••' : 'API key'}"></div>
    <div data-smp="bulksmsbd"><label>Sender ID</label><input id="smS" value="${esc(c.sender || '')}" placeholder="যেমন 8809617XXXXXX"></div>
    <div data-smp="custom" class="full"><label>পাঠানোর লিংক ({number} আর {message} সহ)</label><input id="smU" value="${esc(c.url || '')}" placeholder="https://.../send?api_key=XXX&to={number}&text={message}"></div>
    <div class="full"><label>মেসেজ ({name} {id} {total} {shop} বসবে নিজে থেকে)</label><textarea id="smT" style="min-height:80px">${esc(c.tpl || SMS_DEF)}</textarea></div></div>
   <div class="setrow"><div class="grow"><b>কনফার্ম করলেই অটো SMS</b><small>বন্ধ রাখলে কনফার্মের পর এক চাপে নিজে পাঠানোর অপশন আসবে</small></div>${sw('smA', c.auto !== false)}</div>
   <div class="row" style="margin-top:10px">${own ? '<button class="btn primary" id="smSave">💾 সেভ</button>' : '<span class="muted small">শুধু মালিক/ম্যানেজার বদলাতে পারবেন</span>'}<input id="smTo" placeholder="পরীক্ষার নম্বর 01…" inputmode="tel" style="max-width:170px"><button class="btn" id="smTest">📨 পরীক্ষা SMS</button></div>`;
}
async function mountSms() {
  const box = $('#smsCard'); if (!box) return;
  const c = await smsCfg(true); box.innerHTML = smsCardHtml(c);
  const vis = () => $$('[data-smp]', box).forEach(x => x.style.display = x.dataset.smp === $('#smP', box).value ? '' : 'none'); vis(); $('#smP', box).onchange = vis;
  const sv = $('#smSave', box); if (sv) sv.onclick = async e => { busy(e.target, true);
    try { const j = await api('sms', { body: { action: 'save', provider: $('#smP', box).value, key: $('#smK', box).value, sender: $('#smS', box).value, url: $('#smU', box).value, tpl: $('#smT', box).value, auto: $('#smA', box).checked } });
      toast(j.ready ? '✅ SMS চালু হয়েছে' : '💾 সেভ হয়েছে, তবে API key/Sender ID বা লিংক এখনো পুরো হয়নি', 5000); mountSms(); } catch (er) { toast('❌ ' + er.message, 5000); busy(e.target, false); } };
  $('#smTest', box).onclick = async e => { const to = $('#smTo', box).value.trim(); if (!to) return toast('পরীক্ষার জন্য একটা নম্বর লিখুন'); busy(e.target, true);
    try { await api('sms', { body: { action: 'test', phone: to } }); toast('✅ পরীক্ষা SMS পাঠানো হয়েছে'); } catch (er) { toast('❌ ' + er.message, 6000); } busy(e.target, false); };
}
const isToday = t => dhaka(t) === dhaka();
function customersFromOrders() {
  const m = {};
  for (const o of ST.orders) {
    const k = (o.phone || '').replace(/\D/g, '').slice(-11) || ('x' + o.name);
    if (!k || k === 'x' || k === 'xundefined') continue;
    const c = m[k] = m[k] || { key: k, name: o.name, phone: o.phone, addr: o.addr, orders: 0, spent: 0, last: 0, delivered: 0 };
    c.orders++; if (o.status === 'delivered') { c.spent += o.total || 0; c.delivered++; }
    if (o.t > c.last) { c.last = o.t; c.name = o.name || c.name; c.addr = o.addr || c.addr; }
  }
  return Object.values(m).sort((a, b) => b.spent - a.spent || b.orders - a.orders);
}
function orderRow(o) {
  return `<div class="li" data-order="${esc(o.id)}" style="cursor:pointer"><div class="ic" style="width:44px;height:44px;border-radius:14px;display:grid;place-items:center;background:var(--card2);font-size:1.2rem">${o.via === 'manual' ? '✍️' : o.via === 'messenger' ? '💬' : o.via === 'whatsapp' ? '🟢' : '🌐'}</div>
    <div class="grow"><b>${esc(o.name || 'নাম নেই')} · ${esc(o.id)}</b><small>${esc(o.items.map(x => x.name || pname(x)).join(', ')).slice(0, 90)}</small><small> · ${ago(o.t)}</small>
      ${o.phone || o.addr ? `<small class="oaddr">${o.phone ? '📞 ' + esc(o.phone) : ''}${orderAddr(o) ? ' · 📍 ' + esc(orderAddr(o)).slice(0, 110) : ''}</small>` : ''}
      <div class="oqa">${o.status === 'new' ? `${o.phone ? `<a class="btn sm" href="tel:${esc(o.phone)}" data-qa>📞 কল</a>` : ''}<button class="btn sm teal" data-qs="confirmed" data-qid="${esc(o.id)}">✅ কনফার্ম</button><button class="btn sm" data-qs="rejected" data-qid="${esc(o.id)}">✕</button>`
        : o.status === 'confirmed' || o.status === 'shipped' ? `<button class="btn sm primary" data-qs="delivered" data-qid="${esc(o.id)}">📦 ডেলিভারি হয়েছে ✔</button>` : ''}</div></div>
    <div style="text-align:right"><div class="price">${money(o.total)}</div><span class="tag t-${o.status}">${STATUS[o.status] || o.status}</span>${o.pay ? `<div><span class="tag" style="margin-top:4px;background:${o.paid ? 'rgba(46,230,193,.15)' : 'rgba(226,19,110,.15)'}">${o.paid ? '✓ পেইড' : o.pay.mode === 'cod' || o.pay.mode === 'later' ? 'COD' : 'bKash যাচাই'}</span></div>` : ''}</div></div>`;
}
document.addEventListener('click', e => {
  const q = e.target.closest('[data-qs]'); if (q) { e.stopPropagation(); if (q.dataset.qs === 'rejected' && !confirm('অর্ডারটা বাতিল করবেন?')) return; return quickStatus(q.dataset.qid, q.dataset.qs, q); }
  if (e.target.closest('[data-qa]')) return;
  const r = e.target.closest('[data-order]'); if (r) openOrder(r.dataset.order);
});

function invoiceHTML(o) {
  const S = ST.settings;
  return `<div style="font-family:Arial,sans-serif;padding:30px;max-width:700px;margin:auto;color:#000">
  <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:3px solid #e83e7a;padding-bottom:12px"><div><h2 style="margin:0">SMART PET SHOP BD</h2><div>${esc(S.address_en || '')}<br>${esc(S.phone || '')}</div></div><div style="text-align:right"><h3 style="margin:0">INVOICE</h3><div>${esc(o.id)}<br>${fmtT(o.t)}</div></div></div>
  <p style="margin:14px 0"><b>Customer:</b> ${esc(o.name || '')} · ${esc(o.phone || '')}<br><b>Address:</b> ${esc([o.addr, o.upz, o.dist].filter(Boolean).join(', '))}</p>
  <table style="width:100%;border-collapse:collapse" border="1" cellpadding="6"><tr style="background:#f5f5f5"><th align="left">Item</th><th>Qty</th><th align="right">Price</th><th align="right">Total</th></tr>
  ${o.items.map(x => `<tr><td>${esc(x.name)}${x.size ? ' (' + esc(x.size) + ')' : ''}</td><td align="center">${x.q}</td><td align="right">${x.price}</td><td align="right">${x.price * x.q}</td></tr>`).join('')}
  <tr><td colspan="3" align="right">Subtotal</td><td align="right">${o.subtotal}</td></tr><tr><td colspan="3" align="right">Delivery</td><td align="right">${o.fee}</td></tr>
  ${o.discount ? `<tr><td colspan="3" align="right">Coupon ${esc(o.coupon || '')}</td><td align="right">-${o.discount}</td></tr>` : ''}<tr><td colspan="3" align="right"><b>Total</b></td><td align="right"><b>৳${o.total}</b></td></tr>
  ${o.paid ? `<tr><td colspan="3" align="right">Paid by bKash${o.pay && o.pay.trx ? ' (' + esc(o.pay.trx) + ')' : ''}</td><td align="right">-${o.paid}</td></tr>` : ''}<tr><td colspan="3" align="right"><b>Due (Cash on delivery)</b></td><td align="right"><b>৳${Math.max(0, o.total - (o.paid || 0))}</b></td></tr></table>
  <p style="margin-top:20px;text-align:center">Thank you for shopping with Smart Pet Shop BD! 🐾 ${esc(SITE)}</p></div>`;
}
function printInvoices(list) {
  let pa = $('#printArea'); if (!pa) { pa = document.createElement('div'); pa.id = 'printArea'; document.body.appendChild(pa); }
  pa.innerHTML = list.map(o => invoiceHTML(o)).join('<div style="page-break-after:always"></div>');
  setTimeout(() => { print(); }, 100);
}

// Big step tracker on the order: New -> confirmed by phone -> on the way -> delivered
function stepper(o) {
  const steps = [['new', '🆕', 'অর্ডার এসেছে'], ['confirmed', '📞', 'কল করে কনফার্ম'], ['shipped', '🚚', 'পথে আছে'], ['delivered', '📦', 'ডেলিভারি সম্পন্ন']];
  const idx = o.status === 'rejected' ? -1 : steps.findIndex(x => x[0] === o.status);
  const act = o.status === 'new' ? `<button class="btn teal" data-step="confirmed">📞 কল করে কনফার্ম হয়েছে ✅</button><button class="btn" data-step="rejected">✕ বাতিল</button>`
    : o.status === 'confirmed' ? `<button class="btn" data-step="shipped">🚚 পাঠানো হয়েছে</button><button class="btn primary" data-step="delivered">📦 ডেলিভারি সম্পন্ন ✔</button>`
    : o.status === 'shipped' ? `<button class="btn primary" data-step="delivered">📦 ডেলিভারি সম্পন্ন ✔</button><button class="btn" data-step="rejected">↩️ ফেরত এসেছে</button>` : '';
  return `<div class="ostep">${steps.map(([k, ic, t], i) => `<div class="${i <= idx ? 'on' : ''} ${i === idx ? 'cur' : ''}"><i>${i < idx || o.status === 'delivered' ? '✓' : ic}</i><small>${t}</small></div>`).join('')}</div>
    ${o.status === 'rejected' ? '<p class="note" style="margin:8px 0">❌ এই অর্ডারটা বাতিল/ফেরত হিসেবে রাখা আছে</p>' : ''}
    ${act ? `<div class="row" style="margin:10px 0 4px">${act}</div>` : ''}`;
}
function openOrder(id) {
  const o = ST.orders.find(x => x.id === id); if (!o) return;
  modal(`<div class="between"><h3>অর্ডার ${esc(o.id)}</h3><button class="ibtn" data-close>✕</button></div>
  <p class="muted small">${fmtT(o.t)} · ${o.via === 'manual' ? 'ম্যানুয়াল' : o.via === 'whatsapp' ? 'WhatsApp' : o.via === 'messenger' ? 'Messenger' : 'ওয়েবসাইট চেকআউট'} · ${o.zone ? { city: 'ঢাকা সিটি', sub: 'ঢাকা সাব-এরিয়া', out: 'ঢাকার বাইরে' }[o.zone] : o.area === 'out' ? 'ঢাকার বাইরে' : 'ঢাকার ভিতরে'}${o.dist ? ' · 📍 ' + esc([o.upz, o.dist].filter(Boolean).join(', ')) : ''}${o.weight ? ' · ⚖️ ' + o.weight + ' kg' : ''}${o.coupon ? ' · 🎟️ ' + esc(o.coupon) + ' (−' + money(o.discount) + ')' : ''}</p>
  ${stepper(o)}
  ${o.pay && o.pay.mode !== 'cod' ? `<div class="note ${o.paid ? 'info' : ''}" style="margin:10px 0;${o.paid ? '' : 'border-color:#e2136e55;background:rgba(226,19,110,.08)'}"><b>💳 bKash:</b> ${o.pay.mode === 'cod' || o.pay.mode === 'later' ? 'ক্যাশ অন ডেলিভারি (পণ্য হাতে পেয়ে টাকা দেবে)' : `${o.pay.mode === 'fee' ? 'শুধু ডেলিভারি চার্জ' : 'পুরো টাকা'} · <b>${money(o.pay.amount)}</b> · প্রেরক ${esc(o.pay.sender || '')} · TrxID <b style="letter-spacing:.05em">${esc(o.pay.trx || '')}</b>${o.pay.trxDup ? ' · ⚠️ এই TrxID আগেও একটা অর্ডারে এসেছে!' : ''}`}
   <div class="setrow" style="margin-top:6px"><div class="grow"><b>পেমেন্ট পেয়েছি (bKash অ্যাপে মিলিয়ে দেখে চালু করুন)</b><small>চালু করলে ইনভয়েস আর Steadfast COD থেকে এই টাকা বাদ যাবে</small></div>${sw('oPaid', !!o.paid)}</div>
   <div class="fields"><div><label>কত টাকা পেয়েছেন</label><input id="oPaidAmt" type="number" value="${o.paid || o.pay.amount || 0}"></div></div></div>` : ''}
  <div class="fields" style="margin-top:8px">
   <div><label>নাম</label><input id="oName" value="${esc(o.name || '')}"></div>
   <div><label>ফোন</label><input id="oPhone" value="${esc(o.phone || '')}"></div>
   <div class="full"><label>ঠিকানা</label><textarea id="oAddr">${esc(o.addr || '')}</textarea></div>
   <div><label>স্ট্যাটাস</label><select id="oStatus">${Object.entries(STATUS).map(([k, v]) => `<option value="${k}" ${o.status === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
   <div><label>ডেলিভারি চার্জ</label><input id="oFee" type="number" value="${o.fee || 0}"></div>
   <div class="full"><label>নোট</label><input id="oNote" value="${esc(o.note || '')}"></div>
  </div>
  <div class="card" style="margin:14px 0;padding:12px"><div class="list">${o.items.map(x => `<div class="li"><div class="grow"><b>${esc(x.name)}</b><small>${esc(x.size || '')} · ${money(x.price)} × ${x.q}</small></div><b>${money(x.price * x.q)}</b></div>`).join('')}
   <div class="li"><div class="grow"><b>মোট</b></div><b class="price" id="oTot">${money(o.total)}</b></div></div></div>
  ${(o.log || []).length ? `<div class="otl">${o.log.map(l => `<div><i class="tag t-${l.s}">${STATUS[l.s] || l.s}</i><small>${fmtT(l.t)}${l.by ? ' · ' + esc(l.by) : ''}</small></div>`).join('')}</div>` : ''}
  ${o.courier ? `<p class="note info">🚚 Steadfast: ${esc(o.courier.cid || '')} · ট্র্যাকিং ${esc(o.courier.tracking || '')} · ${esc(o.courier.status || '')}</p>` : ''}
  <div class="row">
   <button class="btn primary" id="oSave">💾 সেভ</button>
   ${o.phone ? `<a class="btn" target="_blank" href="https://wa.me/${waNum(o.phone)}?text=${encodeURIComponent(`আসসালামু আলাইকুম ${o.name || ''}, Smart Pet Shop BD থেকে বলছি। আপনার অর্ডার ${o.id} (মোট ${money(o.total)}) কনফার্ম করতে চাই।`)}">🟢 WhatsApp</a><a class="btn" href="tel:${esc(o.phone)}">📞 কল</a>` : ''}
   <button class="btn" id="oPrint">🧾 ইনভয়েস</button>
   ${o.courier ? '' : '<button class="btn teal" id="oSF">🚚 Steadfast-এ পাঠান</button>'}
   <span class="sp"></span><button class="btn danger" id="oDel">🗑️</button>
  </div>`, el => {
    $('#oSave', el).onclick = async e => {
      busy(e.target, true);
      const old = o.status, ns = $('#oStatus').value;
      const v = { name: $('#oName').value.trim(), phone: $('#oPhone').value.trim(), addr: $('#oAddr').value.trim(), fee: Number($('#oFee').value) || 0, note: $('#oNote').value };
      const paid = $('#oPaid') ? ($('#oPaid').checked ? (Number($('#oPaidAmt').value) || 0) : 0) : null;
      try {
        const x2 = await updateOrder(o.id, x => { Object.assign(x, v); x.total = x.subtotal - (x.discount || 0) + x.fee; setStatus(x, ns); if (paid !== null) x.paid = paid; }, `অর্ডার ${o.id} আপডেট${old !== ns ? ': ' + STATUS[ns] : ''}`);
        toast('✅ অর্ডার সেভ হয়েছে'); closeModal(); go(ST.cur); if (old !== 'confirmed' && ns === 'confirmed') setTimeout(() => confirmMsg(x2), 350);
      } catch (er) { toast('❌ ' + er.message); busy(e.target, false); }
    };
    $('#oPrint', el).onclick = () => printInvoices([o]);
    $$('[data-step]', el).forEach(b => b.onclick = async () => { if (b.dataset.step === 'rejected' && !confirm('অর্ডারটা বাতিল করবেন?')) return; await quickStatus(o.id, b.dataset.step, b); closeModal(); });
    $('#oDel', el).onclick = async () => { if (!confirm('অর্ডারটা মুছে ফেলবেন?')) return; const fresh = await store.get('orders', null); if (!Array.isArray(fresh)) return toast('❌ লোড হলো না'); ST.orders = fresh.filter(x => x.id !== o.id); await saveOrders('অর্ডার মুছা হলো ' + o.id); closeModal(); go(ST.cur); };
    const sf = $('#oSF', el); if (sf) sf.onclick = () => sendSteadfast(o, sf);
  });
}
async function sendSteadfast(o, btn) {
  if (!o.phone || !o.addr) return toast('আগে ফোন আর ঠিকানা লিখে সেভ করুন');
  const cod = Math.max(0, o.total - (o.paid || 0)); if (!confirm(`${o.id} অর্ডারটা Steadfast-এ পাঠাবেন? (COD ${money(cod)})`)) return;
  busy(btn, true);
  try {
    const j = await api('steadfast', { body: { action: 'create', order: { ...o, cod, addr: [o.addr, o.upz, o.dist].filter(Boolean).join(', ') } } });
    const c = j.data.consignment || {};
    o.courier = { cid: c.consignment_id, tracking: c.tracking_code, status: c.status || 'in_review', t: Date.now() };
    if (o.status === 'new' || o.status === 'confirmed') o.status = 'shipped';
    await saveOrders(); toast('✅ Steadfast-এ পাঠানো হয়েছে'); closeModal(); go(ST.cur);
  } catch (e) { toast(/keys not set/.test(e.message) ? '⚠️ Steadfast-এর API Key এখনো বসানো হয়নি' : '❌ ' + e.message, 4000); busy(btn, false); }
}
function newOrderModal() {
  const cart = [];
  modal(`<div class="between"><h3>✍️ নতুন অর্ডার</h3><button class="ibtn" data-close>✕</button></div>
  <p class="muted small">Messenger, WhatsApp বা ফোনে আসা অর্ডার এখানে লিখে রাখুন।</p>
  <label>প্রোডাক্ট খুঁজে যোগ করুন</label><input id="noQ" placeholder="নাম বা ব্র্যান্ড লিখুন…"><div id="noRes" class="list"></div>
  <div class="card" style="margin:12px 0;padding:10px"><div id="noCart" class="list"></div></div>
  <div class="fields"><div><label>কাস্টমারের নাম</label><input id="noName"></div><div><label>ফোন</label><input id="noPhone" inputmode="tel"></div>
  <div class="full"><label>ঠিকানা</label><textarea id="noAddr"></textarea></div>
  <div><label>এলাকা</label><select id="noArea"><option value="in">ঢাকার ভিতরে</option><option value="out">ঢাকার বাইরে</option></select></div>
  <div><label>কোথা থেকে</label><select id="noVia"><option value="messenger">Messenger</option><option value="whatsapp">WhatsApp</option><option value="manual">ফোন/দোকান</option></select></div></div>
  <div class="between" style="margin-top:16px"><b id="noTot">মোট ৳0</b><button class="btn primary" id="noSave">✅ অর্ডার সেভ</button></div>`, el => {
    const S = ST.settings;
    const fee = () => { const s = cart.reduce((a, x) => a + x.price * x.q, 0); if (!s) return 0; if (S.free_delivery && s >= S.free_delivery) return 0; return $('#noArea').value === 'out' ? (S.fee_outside || 130) : (S.fee_inside || 70); };
    const draw = () => {
      $('#noCart').innerHTML = cart.length ? cart.map((x, i) => `<div class="li"><div class="grow"><b>${esc(x.name)}</b><small>${money(x.price)}</small></div><input type="number" min="1" value="${x.q}" data-q="${i}" style="width:70px"><button class="ibtn" data-rm="${i}">✕</button></div>`).join('') : '<p class="muted small">কোনো প্রোডাক্ট যোগ হয়নি</p>';
      const s = cart.reduce((a, x) => a + x.price * x.q, 0); $('#noTot').textContent = `মোট ${money(s + fee())} (ডেলিভারি ${money(fee())})`;
    };
    draw();
    $('#noQ').oninput = e => { const q = e.target.value.toLowerCase().trim(); $('#noRes').innerHTML = q.length < 2 ? '' : ST.products.filter(p => (pname(p) + ' ' + p.brand).toLowerCase().includes(q)).slice(0, 6).map(p => `<div class="li" data-add="${esc(p.id)}" style="cursor:pointer"><img class="thumb" src="${esc(imgUrl(p.image))}" alt=""><div class="grow"><b>${esc(pname(p))}</b><small>${esc(p.size || '')} · ${money(p.price)}</small></div><span>＋</span></div>`).join(''); };
    el.addEventListener('click', e => {
      const a = e.target.closest('[data-add]'); if (a) { const p = ST.products.find(x => x.id === a.dataset.add); const ex = cart.find(x => x.id === p.id); ex ? ex.q++ : cart.push({ id: p.id, name: pname(p), size: p.size || '', price: p.price, q: 1 }); $('#noQ').value = ''; $('#noRes').innerHTML = ''; draw(); }
      const r = e.target.closest('[data-rm]'); if (r) { cart.splice(+r.dataset.rm, 1); draw(); }
    });
    el.addEventListener('change', e => { const q = e.target.closest('[data-q]'); if (q) { cart[+q.dataset.q].q = Math.max(1, +q.value || 1); draw(); } if (e.target.id === 'noArea') draw(); });
    $('#noSave').onclick = async e => {
      if (!cart.length) return toast('অন্তত একটা প্রোডাক্ট যোগ করুন');
      busy(e.target, true);
      const sub = cart.reduce((a, x) => a + x.price * x.q, 0), f = fee();
      const o = { id: 'SP-' + Date.now().toString(36).toUpperCase().slice(-5) + 'M', t: Date.now(), status: 'confirmed', via: $('#noVia').value, items: cart, subtotal: sub, fee: f, total: sub + f, area: $('#noArea').value, name: $('#noName').value.trim(), phone: $('#noPhone').value.trim(), addr: $('#noAddr').value.trim(), note: '' };
      await loadOrders(); ST.orders.unshift(o);
      try { await saveOrders(`ম্যানুয়াল অর্ডার যোগ: ${o.id} · ${money(o.total)}`); toast('✅ অর্ডার যোগ হয়েছে'); closeModal(); go('orders'); } catch (er) { toast('❌ ' + er.message); busy(e.target, false); }
    };
  });
}

/* ================= VIEWS ================= */
const VIEWS = {}, MOUNT = {};

VIEWS.dashboard = async () => {
  const [st] = await Promise.all([api('stats?days=14').catch(() => ({ days: [] })), loadOrders(), ST.siteP, store.get('activity', []).then(a => ST.activity = a), store.get('chats', []).then(c => ST.chats = c)]);
  const td = ST.orders.filter(o => isToday(o.t)), d = st.days || [], t = d[d.length - 1] || {}, y = d[d.length - 2] || {};
  const delta = (a, b) => { if (!b) return a ? '<span class="delta">নতুন</span>' : ''; const p = Math.round((a - b) / b * 100); return `<span class="delta ${p < 0 ? 'down' : ''}">${p >= 0 ? '▲' : '▼'}${Math.abs(p)}%</span>`; };
  const cnt = s => ST.orders.filter(o => o.status === s).length;
  const low = ST.products.filter(p => p.stock !== false && p.low).length, out = ST.products.filter(p => p.stock === false).length;
  const unread = ST.chats.reduce((a, c) => a + (c.unread || 0), 0);
  const hr = new Date(Date.now() + 6 * 3600e3).getUTCHours();
  const hi = hr < 12 ? 'শুভ সকাল' : hr < 17 ? 'শুভ দুপুর' : hr < 20 ? 'শুভ সন্ধ্যা' : 'শুভ রাত্রি';
  const del = ST.orders.filter(o => o.status === 'delivered');
  return `<div class="hero"><span class="paw">🐾</span><h1>${hi}, ${esc((ST.user.name || '').split(' ')[0] || 'বস')} 👋</h1>
   <p>আজ ${td.length}টা অর্ডার এসেছে, কনফার্ম করার বাকি ${cnt('new')}টা। সাইটে আজ ${t.visitors || 0} জন ভিজিটর।</p>
   <div class="qa"><button class="btn primary" id="dNew">＋ নতুন অর্ডার</button><button class="btn" data-go="orders">🛒 অর্ডার দেখুন</button><button class="btn" data-go="studio">🎨 পোস্টার বানান</button><button class="btn" data-go="products">📦 দাম/স্টক</button></div></div>
  <div id="dSetup"></div>
  <div class="grid g4">
   ${stat('🛍️', td.length, 'আজকের অর্ডার', 'var(--blue)')}
   ${stat('💰', td.reduce((a, o) => a + (o.status === 'rejected' ? 0 : o.total), 0), 'আজকের বিক্রি', 'var(--gold)', '৳')}
   ${stat('⏳', cnt('new'), 'কনফার্ম বাকি', 'var(--pink)')}
   ${stat('💬', unread, 'নতুন মেসেজ', 'var(--teal)')}
   ${stat('👀', t.visitors || 0, 'আজকের ভিজিটর', 'var(--vio)', '', delta(t.visitors || 0, y.visitors || 0))}
   ${stat('📄', t.views || 0, 'পেজ ভিউ', 'var(--blue)', '', delta(t.views || 0, y.views || 0))}
   ${stat('🛒', t.carts || 0, 'কার্টে যোগ', 'var(--gold)', '', delta(t.carts || 0, y.carts || 0))}
   ${stat('📲', t.orderClicks || 0, 'অর্ডার ক্লিক', 'var(--pink)', '', delta(t.orderClicks || 0, y.orderClicks || 0))}
  </div>
  <div class="grid g2">
   <div class="card"><h3>📈 গত ১৪ দিনের ভিজিট <span class="r">ভিজিটর ও পেজ ভিউ</span></h3>${lineChart([{ name: 'পেজ ভিউ', color: 'var(--gold)', vals: d.map(x => x.views || 0) }, { name: 'ভিজিটর', color: 'var(--pink)', vals: d.map(x => x.visitors || 0) }], d.map(x => x.day.slice(8) + '/' + x.day.slice(5, 7)))}</div>
   <div class="card"><h3>🍩 অর্ডারের অবস্থা</h3>${donut([{ l: '🆕 নতুন', v: cnt('new'), c: 'var(--blue)' }, { l: '✅ কনফার্ম', v: cnt('confirmed'), c: 'var(--gold)' }, { l: '🚚 পথে', v: cnt('shipped'), c: 'var(--vio)' }, { l: '📦 ডেলিভারি', v: del.length, c: 'var(--teal)' }, { l: '❌ বাতিল', v: cnt('rejected'), c: '#ff5a6e' }], ST.orders.length ? Math.round(del.length / Math.max(1, ST.orders.length - cnt('new')) * 100) + '%' : '0', 'ডেলিভারি সফল')}</div>
  </div>
  <div class="grid g2">
   <div class="card"><h3>🧾 সাম্প্রতিক অর্ডার <a class="r" data-go="orders" href="#">সব দেখুন →</a></h3><div class="list">${ST.orders.slice(0, 5).map(orderRow).join('') || empty('🛒', 'এখনো কোনো অর্ডার নেই')}</div></div>
   <div class="card"><h3>⚡ সর্বশেষ অ্যাক্টিভিটি <a class="r" data-go="activity" href="#">সব →</a></h3><div class="list">${ST.activity.slice(0, 6).map(a => `<div class="li"><div class="grow"><b style="white-space:normal">${esc(a.text)}</b><small>${esc(a.who)} · ${ago(a.t)}</small></div></div>`).join('') || empty('🌙', 'গত কিছুক্ষণে কোনো অ্যাক্টিভিটি নেই')}</div></div>
  </div>
  <div class="grid g3">
   <div class="card"><h3>📦 স্টক সতর্কতা</h3><div class="between"><span>মোট প্রোডাক্ট</span><b>${ST.products.length}</b></div><div class="between"><span>স্টক কম</span><b style="color:var(--gold)">${low}</b></div><div class="between"><span>স্টক নেই</span><b style="color:var(--red)">${out}</b></div><button class="btn sm" style="margin-top:12px" data-go="products">ঠিক করুন →</button></div>
   <div class="card"><h3>🦾 রোবট ও AI</h3><p class="muted small" id="dRobot">প্রতিদিন ৩-৪টা প্রিমিয়াম পোস্টার নিজে বানিয়ে ওয়েবসাইট আর ফেসবুকে পোস্ট করে।</p><div class="row" style="margin-top:12px"><button class="btn sm" data-go="robot">🦾 রোবট</button><button class="btn sm" data-go="assistant">🤖 AI পোস্টার</button></div></div>
   <div class="card"><h3>📲 অ্যাপ হিসেবে রাখুন</h3><p class="muted small">ফোনে Chrome মেনু (⋮) → "Add to Home screen / Install app" চাপলে এটা অ্যাপের মতো চলবে। APK-ও আছে।</p><button class="btn sm" style="margin-top:12px" id="dInstall">ইনস্টল করুন</button></div>
  </div>
  <div class="card"><h3>✨ সব সেকশন</h3>${tilesHTML()}</div>`;
};
MOUNT.dashboard = v => { $('#dNew', v).onclick = newOrderModal; $('#dInstall', v).onclick = installApp; setupCard(); };
// "Shop setup" checklist: shows what is still not connected, with one tap to the right place. Hides itself when all is done.
async function setupCard() {
  const box = $('#dSetup'); if (!box) return;
  if (+localStorage.spsb_setup_hide > Date.now()) return;
  const [h, rb] = await Promise.all([ST.health ? Promise.resolve(ST.health) : api('health').then(x => ST.health = x).catch(() => ({})), api('robot').catch(() => null)]);
  const S = ST.settings || {};
  const items = [
    ['📘', 'ফেসবুক পেজ সংযুক্ত', !!(rb && rb.fb && rb.fb.connected), 'robot', 'পোস্টার আর কনটেন্ট পেজে যাওয়ার জন্য'],
    ['🚚', 'Steadfast কুরিয়ার', !!h.steadfast, 'steadfast', 'এক চাপে পার্সেল বুকিং ও ট্র্যাকিং'],
    ['📱', 'কাস্টমার SMS', !!h.sms, 'settings#smsCard', 'অর্ডার কনফার্ম হলে অটো মেসেজ'],
    ['💳', 'bKash নম্বর', !!S.bkash_number, 'settings', 'কাস্টমার অগ্রিম পেমেন্ট পাঠাবে'],
    ['💬', 'Messenger লিংক', !!S.messenger, 'settings', 'সাইটের Messenger বাটনের জন্য'],
    ['🛡️', 'অর্ডারের স্থায়ী ব্যাকআপ', !!h.db, '', 'প্রতিটা অর্ডারের কপি আলাদা ডেটাবেসে'],
    ['📰', 'কনটেন্ট স্টুডিও অটো পোস্ট', !!h.contentOn, 'content', 'ড্রাফট দেখে পছন্দ হলে চালু করুন']];
  const done = items.filter(x => x[2]).length; if (done === items.length) return;
  box.innerHTML = `<div class="card setup"><h3>🧭 শপ সেটআপ <span class="r">${done}/${items.length} সম্পূর্ণ <button class="btn sm ghost" id="suHide" title="৩ দিনের জন্য লুকান">✕</button></span></h3>
   <div class="su-bar"><i style="width:${Math.round(done / items.length * 100)}%"></i></div>
   <div class="su-list">${items.map(([ic, t, ok, to, sub]) => `<${to && !ok ? 'button' : 'div'} class="su-i ${ok ? 'ok' : ''}" ${to && !ok ? `data-su="${to}"` : ''}><span class="su-ic">${ok ? '✅' : ic}</span><span class="grow"><b>${t}</b><small>${ok ? 'চালু আছে' : sub}</small></span>${to && !ok ? '<span class="su-go">সেট করুন →</span>' : ''}</${to && !ok ? 'button' : 'div'}>`).join('')}</div></div>`;
  $('#suHide', box).onclick = () => { localStorage.spsb_setup_hide = Date.now() + 3 * 864e5; box.innerHTML = ''; };
  box.onclick = e => { const b = e.target.closest('[data-su]'); if (!b) return; const [sec, anchor] = b.dataset.su.split('#'); go(sec); if (anchor) setTimeout(() => { const k = document.getElementById(anchor); k && k.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 500); };
}

VIEWS.orders = async () => { await loadOrders();
  const sum = f => ST.orders.filter(f).reduce((a, o) => a + (o.total || 0), 0), cnt = s => ST.orders.filter(o => o.status === s).length;
  return `<div class="grid g4" style="margin-bottom:14px">${stat('🆕', cnt('new'), 'কল করে কনফার্ম বাকি', 'var(--blue)')}${stat('🚚', cnt('confirmed') + cnt('shipped'), 'ডেলিভারির অপেক্ষায়', 'var(--vio)')}${stat('📦', cnt('delivered'), 'ডেলিভারি সম্পন্ন', 'var(--teal)')}${stat('💰', sum(o => o.status === 'delivered'), 'মোট সেল (ডেলিভারি হওয়া)', 'var(--gold)', '৳')}</div>
  <div class="note info" style="margin-bottom:12px">ওয়েবসাইটে কেউ অর্ডার করলে এখানে নাম, ফোন আর ঠিকানাসহ চলে আসে। 📞 কল করে কথা বলে <b>✅ কনফার্ম</b> চাপুন, পণ্য পৌঁছালে <b>📦 ডেলিভারি হয়েছে</b> চাপুন। পুরো হিসাব <a data-go="sales" href="#" style="text-decoration:underline">💹 সেল রিপোর্টে</a>।</div>
  <div class="row" style="margin-bottom:12px"><input id="oq" placeholder="🔎 নাম, ফোন বা অর্ডার নম্বর…" style="flex:1;min-width:200px"><button class="btn primary" id="oNew">＋ নতুন অর্ডার</button><button class="btn" id="oPrintAll">🧾 কনফার্মগুলোর ইনভয়েস</button></div>
  <div class="chips" id="ochips">${[['all', 'সব'], ...Object.entries(STATUS)].map(([k, v]) => `<button class="chip ${k === 'all' ? 'on' : ''}" data-f="${k}">${v} <b>${k === 'all' ? ST.orders.length : ST.orders.filter(o => o.status === k).length}</b></button>`).join('')}</div>
  <div class="card"><div class="list" id="olist"></div></div>`; };
MOUNT.orders = v => {
  let f = 'all';
  const draw = () => { const q = $('#oq').value.toLowerCase(); const l = ST.orders.filter(o => (f === 'all' || o.status === f) && (!q || (o.id + o.name + o.phone + o.items.map(x => x.name).join()).toLowerCase().includes(q))); $('#olist').innerHTML = l.slice(0, 200).map(orderRow).join('') || empty('📭', 'এই ফিল্টারে কোনো অর্ডার নেই। সাইটে কেউ WhatsApp/Messenger-এ অর্ডার চাপলে এখানে চলে আসবে।'); };
  draw(); $('#oq').oninput = draw;
  $('#ochips').onclick = e => { const c = e.target.closest('[data-f]'); if (!c) return; f = c.dataset.f; $$('.chip', v).forEach(x => x.classList.toggle('on', x === c)); draw(); };
  $('#oNew').onclick = newOrderModal;
  $('#oPrintAll').onclick = () => { const l = ST.orders.filter(o => o.status === 'confirmed'); l.length ? printInvoices(l) : toast('কোনো কনফার্ম অর্ডার নেই'); };
};

VIEWS.board = async () => { await loadOrders(); return `<p class="muted small" style="margin-bottom:12px">কার্ড টেনে অন্য কলামে ছাড়ুন, স্ট্যাটাস নিজে বদলে যাবে। ফোনে কার্ডে চাপ দিয়ে বদলান।</p><div class="kan">${Object.entries(STATUS).map(([k, v]) => `<div class="kcol" data-col="${k}"><h4><span>${v}</span><span class="tag t-${k}">${ST.orders.filter(o => o.status === k).length}</span></h4>${ST.orders.filter(o => o.status === k).slice(0, 60).map(o => `<div class="kcard" draggable="true" data-kid="${esc(o.id)}"><b>${esc(o.name || o.id)}</b><small>${esc(o.id)} · ${money(o.total)}</small><small>${ago(o.t)}</small></div>`).join('')}</div>`).join('')}</div>`; };
MOUNT.board = v => {
  let drag = null;
  v.addEventListener('dragstart', e => { const c = e.target.closest('[data-kid]'); if (c) { drag = c.dataset.kid; e.dataTransfer.setData('text', drag); } });
  $$('.kcol', v).forEach(col => {
    col.addEventListener('dragover', e => { e.preventDefault(); col.classList.add('over'); });
    col.addEventListener('dragleave', () => col.classList.remove('over'));
    col.addEventListener('drop', async e => { e.preventDefault(); col.classList.remove('over'); const o = ST.orders.find(x => x.id === drag); if (!o || o.status === col.dataset.col) return; try { await updateOrder(o.id, x => setStatus(x, col.dataset.col), `অর্ডার ${o.id}: ${STATUS[col.dataset.col]}`); toast('✅ ' + STATUS[col.dataset.col]); go('board'); } catch (er) { toast('❌ ' + er.message); } });
  });
  v.addEventListener('click', e => { const c = e.target.closest('[data-kid]'); if (c) openOrder(c.dataset.kid); });
};

VIEWS.customers = async () => { await loadOrders(); const cs = customersFromOrders(); ST._cs = cs;
  return `<div class="grid g3">${stat('👥', cs.length, 'মোট কাস্টমার', 'var(--pink)')}${stat('🔁', cs.filter(c => c.orders > 1).length, 'বারবার কেনেন', 'var(--teal)')}${stat('💎', cs[0] ? cs[0].spent : 0, 'সেরা কাস্টমারের কেনা', 'var(--gold)', '৳')}</div>
  <input id="cq" placeholder="🔎 নাম বা ফোন…" style="margin-bottom:12px"><div class="card scrollx"><table class="tbl"><thead><tr><th>কাস্টমার</th><th>ফোন</th><th>অর্ডার</th><th>মোট কেনা</th><th>শেষ অর্ডার</th><th></th></tr></thead><tbody id="ctb"></tbody></table></div>`; };
MOUNT.customers = () => { const draw = () => { const q = $('#cq').value.toLowerCase(); $('#ctb').innerHTML = ST._cs.filter(c => !q || (c.name + c.phone).toLowerCase().includes(q)).slice(0, 300).map(c => `<tr><td><b>${esc(c.name || '—')}</b><br><small class="muted">${esc((c.addr || '').slice(0, 50))}</small></td><td>${esc(c.phone || '')}</td><td>${c.orders}</td><td class="price">${money(c.spent)}</td><td>${ago(c.last)}</td><td>${c.phone ? `<a class="btn sm" target="_blank" href="https://wa.me/${waNum(c.phone)}">🟢</a>` : ''}</td></tr>`).join('') || `<tr><td colspan="6">${empty('👥', 'অর্ডার এলে কাস্টমার তালিকা নিজে তৈরি হবে')}</td></tr>`; }; draw(); $('#cq').oninput = draw; };

VIEWS.chat = async () => { ST.chats = await store.get('chats', []);
  return `<div class="note ok" style="margin-bottom:10px">🤖 কাস্টমার মেসেজ দিলে AI নিজে সাথে সাথে উত্তর দেয়। AI ক্রেডিট শেষ হলে রোবট নিজের শেখা উত্তর দেয়। আপনি হাতে উত্তর দিলে AI কিছুক্ষণ চুপ থাকে। কী উত্তর দেবে শেখাতে <a href="#" data-go="training" style="text-decoration:underline">🎓 AI প্রশিক্ষণ</a>।</div><div class="note info">🌐 সাইটের নিচে ডান কোণে একটা চ্যাট বাবল আছে। কাস্টমার সেখানে লিখলে মেসেজ এখানে আসবে, আর আপনার উত্তর সাথে সাথে তার স্ক্রিনে দেখাবে। Messenger-এর মেসেজের জন্য <a href="https://business.facebook.com/latest/inbox" target="_blank" style="text-decoration:underline">Meta Inbox ↗</a></div>
  <div class="chatwrap"><div class="card"><h3>💬 কথোপকথন</h3><div class="list" style="overflow:auto">${ST.chats.map(c => `<div class="li" data-cid="${esc(c.cid)}" style="cursor:pointer"><span class="av" style="width:40px;height:40px;border-radius:50%;background:var(--g2);display:grid;place-items:center">👤</span><div class="grow"><b>${esc(c.name || 'ভিজিটর')} ${c.unread ? `<span class="tag" style="background:var(--pink);color:#fff">${c.unread}</span>` : ''}</b><small data-noi18n>${esc((c.msgs[c.msgs.length - 1] || {}).text || '').slice(0, 40)}</small></div><small>${ago(c.t)}</small></div>`).join('') || empty('💬', 'এখনো কোনো মেসেজ আসেনি')}</div></div>
  <div class="card" id="cthread">${empty('👈', 'বাম পাশ থেকে একটা কথোপকথন বেছে নিন')}</div></div>`; };
MOUNT.chat = v => {
  const open = cid => {
    const c = ST.chats.find(x => x.cid === cid); if (!c) return; ST._cid = cid;
    $('#cthread').innerHTML = `<div class="between"><h3>${esc(c.name || 'ভিজিটর')} <small class="muted">${esc(c.phone || '')}</small></h3>${c.phone ? `<a class="btn sm" target="_blank" href="https://wa.me/${waNum(c.phone)}">🟢 WhatsApp</a>` : ''}</div>
     <div class="msgs" id="msgs">${c.msgs.map(m => `<div class="msg ${m.from}">${m.bot ? `<b class="botl">${m.bot === 'ai' ? '🧠 AI উত্তর' : '🦾 রোবট উত্তর'}</b>` : ''}${esc(m.text)}<small>${fmtT(m.t)}</small></div>`).join('')}</div>
     <div class="row" style="margin-top:10px"><input id="rtext" placeholder="উত্তর লিখুন…" style="flex:1"><button class="btn primary" id="rsend">পাঠান ➤</button></div>
     <div class="chips" style="margin-top:8px">${['জি, স্টকে আছে ✅', 'ঢাকার ভিতরে ডেলিভারি ৭০ টাকা, ১-২ দিনে পৌঁছাবে 🚚', 'আপনার নাম, ফোন নম্বর আর পুরো ঠিকানা দিন প্লিজ 🙏', 'ধন্যবাদ! অর্ডার কনফার্ম হয়েছে 💖'].map(q => `<button class="chip" data-quick="${esc(q)}">${esc(q.slice(0, 26))}…</button>`).join('')}</div>`;
    const m = $('#msgs'); m.scrollTop = m.scrollHeight;
    const send = async () => { const t = $('#rtext').value.trim(); if (!t) return; $('#rtext').value = ''; c.msgs.push({ t: Date.now(), from: 'shop', text: t }); open(cid); try { await api('chat', { body: { reply: t, cid } }); } catch (e) { toast('❌ ' + e.message); } };
    $('#rsend').onclick = send; $('#rtext').onkeydown = e => { if (e.key === 'Enter') send(); };
    $$('[data-quick]').forEach(b => b.onclick = () => { $('#rtext').value = b.dataset.quick; $('#rtext').focus(); });
    if (c.unread) { c.unread = 0; store.set('chats', ST.chats).catch(() => {}); }
  };
  v.addEventListener('click', e => { const c = e.target.closest('[data-cid]'); if (c) open(c.dataset.cid); });
  if (ST.chats[0] && innerWidth > 860) open(ST.chats[0].cid);
};

VIEWS.profit = async () => {
  await loadOrders(); ST.expenses = await store.get('expenses', []);
  const mon = ST.arg || dhaka().slice(0, 7);
  const inMon = t => dhaka(t).slice(0, 7) === mon;
  const del = ST.orders.filter(o => o.status === 'delivered' && inMon(o.t));
  const rev = del.reduce((a, o) => a + o.subtotal, 0), fees = del.reduce((a, o) => a + (o.fee || 0), 0);
  let cogs = 0, unknown = 0;
  del.forEach(o => o.items.forEach(x => { const p = ST.products.find(y => y.id === x.id); if (p && p.cost) cogs += p.cost * x.q; else unknown += x.price * x.q; }));
  const exps = ST.expenses.filter(x => (x.date || '').slice(0, 7) === mon), exp = exps.reduce((a, x) => a + Number(x.amount || 0), 0);
  const profit = rev - cogs - exp;
  const months = [...new Set([dhaka().slice(0, 7), ...ST.orders.map(o => dhaka(o.t).slice(0, 7)), ...ST.expenses.map(x => (x.date || '').slice(0, 7))])].filter(Boolean).sort().reverse();
  return `<div class="row" style="margin-bottom:14px"><label style="margin:0">মাস</label><select id="pm" style="width:auto">${months.map(m => `<option ${m === mon ? 'selected' : ''}>${m}</option>`).join('')}</select><span class="sp"></span><button class="btn primary" id="addExp">＋ খরচ যোগ</button></div>
  <div class="grid g4">${stat('💵', rev, 'বিক্রি (ডেলিভারি হওয়া)', 'var(--teal)', '৳')}${stat('📦', cogs, 'প্রোডাক্টের কেনা দাম', 'var(--blue)', '৳')}${stat('🧾', exp, 'অন্যান্য খরচ', '#ff5a6e', '৳')}${stat(profit >= 0 ? '📈' : '📉', Math.abs(profit), profit >= 0 ? 'আনুমানিক লাভ' : 'ক্ষতি', profit >= 0 ? 'var(--gold)' : '#ff5a6e', '৳')}</div>
  ${unknown ? `<div class="note">⚠️ ${money(unknown)} টাকার বিক্রির প্রোডাক্টে "কেনা দাম" দেওয়া নেই, তাই লাভ পুরো ঠিক নয়। প্রোডাক্ট এডিট করে "কেনা দাম" বসান।</div>` : ''}
  <div class="grid g2"><div class="card"><h3>🚚 ডেলিভারি চার্জ আদায়</h3><div class="num" style="font-size:1.6rem">${money(fees)}</div><p class="muted small">${del.length}টা অর্ডার ডেলিভারি হয়েছে এই মাসে</p></div>
  <div class="card"><h3>🧾 এই মাসের খরচ</h3><div class="list">${exps.map(x => `<div class="li"><div class="grow"><b>${esc(x.title)}</b><small>${esc(x.date)} · ${esc(x.cat || '')}</small></div><b>${money(x.amount)}</b><button class="ibtn" data-dexp="${esc(x.id)}">✕</button></div>`).join('') || empty('🧾', 'কোনো খরচ লেখা নেই')}</div></div></div>`;
};
MOUNT.profit = v => {
  $('#pm').onchange = e => go('profit', e.target.value);
  $('#addExp').onclick = () => modal(`<h3>＋ খরচ যোগ</h3><div class="fields"><div class="full"><label>কীসের খরচ</label><input id="eT" placeholder="যেমন: দোকান ভাড়া, Facebook বুস্ট"></div><div><label>টাকা</label><input id="eA" type="number"></div><div><label>তারিখ</label><input id="eD" type="date" value="${dhaka()}"></div><div class="full"><label>ধরন</label><select id="eC"><option>ভাড়া</option><option>বিজ্ঞাপন</option><option>বেতন</option><option>প্যাকেজিং</option><option>কুরিয়ার</option><option>অন্যান্য</option></select></div></div><div class="row end" style="margin-top:14px"><button class="btn" data-close>বাতিল</button><button class="btn primary" id="eS">সেভ</button></div>`, () => {
    $('#eS').onclick = async () => { const a = Number($('#eA').value); if (!a || !$('#eT').value.trim()) return toast('নাম আর টাকা দিন'); ST.expenses.unshift({ id: uid(), title: $('#eT').value.trim(), amount: a, date: $('#eD').value, cat: $('#eC').value }); await store.set('expenses', ST.expenses, 'খরচ যোগ: ' + $('#eT').value + ' ' + money(a)); closeModal(); go('profit', $('#eD').value.slice(0, 7)); };
  });
  v.addEventListener('click', async e => { const d = e.target.closest('[data-dexp]'); if (d && confirm('মুছবেন?')) { ST.expenses = ST.expenses.filter(x => x.id !== d.dataset.dexp); await store.set('expenses', ST.expenses); go('profit', ST.arg); } });
};

VIEWS.steadfast = async () => {
  await loadOrders(); const h = ST.health || (ST.health = await api('health').catch(() => ({})));
  const sent = ST.orders.filter(o => o.courier), ready = ST.orders.filter(o => !o.courier && o.status === 'confirmed');
  const own = ST.user && ['owner', 'manager'].includes(ST.user.role);
  const keyForm = `<div class="fields" style="margin-top:10px"><div><label>API Key</label><input id="sfK" type="password" autocomplete="off" placeholder="Steadfast API Key"></div><div><label>Secret Key</label><input id="sfS" type="password" autocomplete="off" placeholder="Steadfast Secret Key"></div></div>
   <div class="row" style="margin-top:10px">${own ? '<button class="btn primary" id="sfSave">🔗 সংযুক্ত করুন</button>' : '<span class="muted small">শুধু মালিক/ম্যানেজার বসাতে পারবেন</span>'}<a class="btn" href="https://steadfast.com.bd/login" target="_blank">Steadfast প্যানেল খুলুন ↗</a></div>`;
  return `${h.steadfast ? `<details class="note info"><summary>✅ Steadfast সংযুক্ত আছে। <span class="muted small">(key বদলাতে চাপুন)</span></summary>${keyForm}</details>` : `<div class="card" style="border:1px solid rgba(var(--prgb),.35)"><h3>🔗 Steadfast সংযুক্ত করুন <span class="r tag">২ মিনিটের কাজ</span></h3>
   <ol class="muted small" style="margin:0 0 4px 18px;line-height:1.8"><li>নিচের বাটন দিয়ে Steadfast প্যানেলে লগইন করুন</li><li>বাম মেনু থেকে <b>API</b> সেকশনে যান, <b>API Key</b> আর <b>Secret Key</b> কপি করুন</li><li>এখানে দুটো বসিয়ে "সংযুক্ত করুন" চাপুন। key ঠিক কিনা সাথে সাথে পরীক্ষা হবে, key সার্ভারে গোপন থাকে</li></ol>${keyForm}</div>`}
  <div class="grid g3">${stat('📦', ready.length, 'পাঠানোর জন্য রেডি', 'var(--gold)')}${stat('🚚', sent.filter(o => o.status === 'shipped').length, 'পথে আছে', 'var(--vio)')}${stat('✅', sent.filter(o => o.status === 'delivered').length, 'ডেলিভারি হয়েছে', 'var(--teal)')}</div>
  <div class="row" style="margin-bottom:14px"><button class="btn teal" id="sfBal">💳 ব্যালেন্স দেখুন</button><button class="btn" id="sfSync">🔄 সব স্ট্যাটাস আপডেট</button><a class="btn" href="https://steadfast.com.bd/login" target="_blank">Steadfast প্যানেল ↗</a></div>
  <div class="grid g2"><div class="card"><h3>📦 পাঠানোর জন্য রেডি (কনফার্ম)</h3><div class="list">${ready.map(o => `<div class="li"><div class="grow"><b>${esc(o.name || o.id)}</b><small>${esc(o.id)} · ${money(o.total)} · ${esc((o.addr || '').slice(0, 40))}</small></div><button class="btn sm teal" data-sf="${esc(o.id)}">পাঠান</button></div>`).join('') || empty('📭', 'কনফার্ম করা অর্ডার নেই')}</div></div>
  <div class="card"><h3>🚚 পাঠানো পার্সেল</h3><div class="list">${sent.map(o => `<div class="li"><div class="grow"><b>${esc(o.name || o.id)}</b><small>CID ${esc(o.courier.cid || '-')} · ${esc(o.courier.tracking || '')}</small></div><span class="tag">${esc(o.courier.status || '')}</span>${o.courier.tracking ? `<a class="btn sm" target="_blank" href="https://steadfast.com.bd/t/${esc(o.courier.tracking)}">ট্র্যাক</a>` : ''}</div>`).join('') || empty('🚚', 'এখনো কিছু পাঠানো হয়নি')}</div></div></div>`;
};
MOUNT.steadfast = v => {
  const sv = $('#sfSave', v); if (sv) sv.onclick = async e => { busy(e.target, true);
    try { const j = await api('steadfast', { body: { action: 'save', key: $('#sfK', v).value, secret: $('#sfS', v).value } }); toast(j.ready ? '✅ Steadfast সংযুক্ত হলো' + (j.balance != null ? ' · ব্যালেন্স ' + money(j.balance) : '') : 'Steadfast key মুছে ফেলা হলো', 5000); ST.health = null; go('steadfast'); }
    catch (er) { toast('❌ ' + er.message, 7000); busy(e.target, false); } };
  v.addEventListener('click', e => { const b = e.target.closest('[data-sf]'); if (b) sendSteadfast(ST.orders.find(o => o.id === b.dataset.sf), b); });
  $('#sfBal').onclick = async e => { busy(e.target, true); try { const j = await api('steadfast', { body: { action: 'balance' } }); toast('💳 ব্যালেন্স: ' + money(j.data.current_balance)); } catch (er) { toast('❌ ' + er.message); } busy(e.target, false); };
  $('#sfSync').onclick = async e => {
    busy(e.target, true); let n = 0;
    for (const o of ST.orders.filter(o => o.courier && !['delivered', 'cancelled'].includes(o.courier.status))) {
      try { const j = await api('steadfast', { body: { action: 'status', invoice: o.id } }); const s = j.data.delivery_status; if (s) { o.courier.status = s; if (s === 'delivered' || s === 'partial_delivered') o.status = 'delivered'; if (s === 'cancelled') o.status = 'rejected'; n++; } } catch (er) { toast('❌ ' + er.message); break; }
    }
    if (n) await saveOrders('Steadfast স্ট্যাটাস আপডেট'); busy(e.target, false); toast(`✅ ${n}টা আপডেট হয়েছে`); go('steadfast');
  };
};

/* ---- products ---- */
VIEWS.products = () => {
  const cats = [...new Set(ST.products.map(p => p.cat))];
  return `<div class="row" style="margin-bottom:12px"><input id="pq" placeholder="🔎 নাম, ব্র্যান্ড বা সাইজ লিখে খুঁজুন…" style="flex:1;min-width:200px"><button class="btn primary" id="pNew">＋ নতুন প্রোডাক্ট</button></div>
  <div class="chips" id="pcat"><button class="chip on" data-c="">সব</button>${cats.map(c => `<button class="chip" data-c="${c}">${CATS[c] || c}</button>`).join('')}</div>
  <div class="chips" id="pst"><button class="chip on" data-s="">সব স্টক</button><button class="chip" data-s="in">স্টকে আছে</button><button class="chip" data-s="low">স্টক কম</button><button class="chip" data-s="out">স্টক নেই</button><button class="chip" data-s="nocost">কেনা দাম নেই</button></div>
  <p class="muted small" id="pcount" style="margin-bottom:10px"></p><div class="pgrid" id="pgrid"></div><div style="text-align:center;margin-top:16px"><button class="btn hidden" id="pMore">আরও দেখুন</button></div>`;
};
const stockOf = p => p.stock === false ? 'out' : p.low ? 'low' : 'in';
MOUNT.products = v => {
  let c = '', s = '', lim = 40;
  const list = () => { const q = $('#pq').value.toLowerCase(); return ST.products.filter(p => (!c || p.cat === c) && (!s || (s === 'nocost' ? !p.cost : stockOf(p) === s)) && (!q || (pname(p) + ' ' + p.name_bn + ' ' + p.brand + ' ' + p.size).toLowerCase().includes(q))); };
  const draw = () => { const l = list(); $('#pcount').textContent = `${l.length}টা প্রোডাক্ট · In / Low / Out চাপলে সাথে সাথে স্টক বদলে সেভ হয়, কার্ডে চাপলে সব এডিট করা যায়`;
    $('#pgrid').innerHTML = l.slice(0, lim).map(p => `<div class="pcard" data-pid="${esc(p.id)}"><div class="pim" style="background-image:url('${esc(imgUrl(p.image))}')">${p.featured ? '<span class="tag t-confirmed">★ ফিচারড</span>' : ''}</div><div class="pb"><small class="muted">${esc(p.brand || '')} · ${esc(p.size || '')}</small><b>${esc(pname(p))}</b><div class="price">${money(p.price)}${p.old > p.price ? `<s>${money(p.old)}</s>` : ''}</div>
      <div class="seg">${['in', 'low', 'out'].map(k => `<button data-s="${k}" class="${stockOf(p) === k ? 'on' : ''}" data-stk="${esc(p.id)}">${{ in: 'In', low: 'Low', out: 'Out' }[k]}</button>`).join('')}</div></div></div>`).join('') || empty('📦', 'কিছু পাওয়া যায়নি');
    $('#pMore').classList.toggle('hidden', l.length <= lim); };
  draw();
  $('#pq').oninput = () => { lim = 40; draw(); };
  $('#pcat').onclick = e => { const b = e.target.closest('[data-c]'); if (!b) return; c = b.dataset.c; $$('#pcat .chip').forEach(x => x.classList.toggle('on', x === b)); lim = 40; draw(); };
  $('#pst').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; s = b.dataset.s; $$('#pst .chip').forEach(x => x.classList.toggle('on', x === b)); lim = 40; draw(); };
  $('#pMore').onclick = () => { lim += 40; draw(); };
  $('#pNew').onclick = () => editProduct(null);
  $('#pgrid').addEventListener('click', async e => {
    const k = e.target.closest('[data-stk]');
    if (k) { e.stopPropagation(); const p = ST.products.find(x => x.id === k.dataset.stk); const st = k.dataset.s; p.stock = st !== 'out'; p.low = st === 'low'; draw(); try { await saveSite(['products'], `স্টক: ${pname(p)} → ${st}`); } catch (er) { toast('❌ ' + er.message); } return; }
    const card = e.target.closest('[data-pid]'); if (card) editProduct(card.dataset.pid);
  });
};
function editProduct(id) {
  const isNew = !id; const p = isNew ? { id: '', cat: 'food', sub: '', brand: '', name_bn: '', name_en: '', desc_bn: '', desc_en: '', size: '', price: 0, old: 0, cost: 0, image: '', stock: true, low: false, qty: 0, pop: 0, featured: false } : { ...ST.products.find(x => x.id === id) };
  let newImg = null;
  modal(`<div class="between"><h3>${isNew ? '＋ নতুন প্রোডাক্ট' : '✏️ প্রোডাক্ট এডিট'}</h3><button class="ibtn" data-close>✕</button></div>
  <div class="fields"><div class="full"><div class="imgdrop" id="pImg" style="background-image:url('${esc(imgUrl(p.image))}')">${p.image ? '' : '📷 ছবি দিতে চাপুন'}<input type="file" accept="image/*" id="pFile"></div></div>
  <div class="full"><label>নাম (English)</label><input id="f_name_en" value="${esc(p.name_en)}"></div>
  <div class="full"><label>নাম (বাংলা)</label><input id="f_name_bn" value="${esc(p.name_bn)}"></div>
  <div><label>ব্র্যান্ড</label><input id="f_brand" value="${esc(p.brand)}" list="brandList"><datalist id="brandList">${[...new Set(ST.products.map(x => x.brand))].map(b => `<option>${esc(b)}</option>`).join('')}</datalist></div>
  <div><label>সাইজ/ওজন</label><input id="f_size" value="${esc(p.size)}"></div>
  <div><label>ক্যাটাগরি</label><select id="f_cat">${Object.entries(CATS).map(([k, vv]) => `<option value="${k}" ${p.cat === k ? 'selected' : ''}>${vv}</option>`).join('')}</select></div>
  <div><label>সাব-ক্যাটাগরি</label><input id="f_sub" value="${esc(p.sub)}" list="subList"><datalist id="subList">${[...new Set(ST.products.map(x => x.sub))].map(b => `<option>${esc(b)}</option>`).join('')}</datalist></div>
  <div><label>বিক্রয় মূল্য (৳)</label><input id="f_price" type="number" value="${p.price || 0}"></div>
  <div><label>আগের দাম (কেটে দেখাবে)</label><input id="f_old" type="number" value="${p.old || 0}"></div>
  <div><label>কেনা দাম (লাভ হিসাবের জন্য, সাইটে দেখায় না)</label><input id="f_cost" type="number" value="${p.cost || 0}"></div>
  <div><label>স্টক সংখ্যা</label><input id="f_qty" type="number" value="${p.qty || 0}"></div>
  <div><label>ওজন কেজিতে (ডেলিভারি চার্জের জন্য, খালি = সাইজ দেখে নিজে বুঝবে)</label><input id="f_weight" type="number" step="0.05" value="${p.weight || ''}" placeholder="যেমন 1.5"></div>
  <div class="full"><label>বিবরণ (English)</label><textarea id="f_desc_en">${esc(p.desc_en)}</textarea></div>
  <div class="full"><label>বিবরণ (বাংলা)</label><textarea id="f_desc_bn">${esc(p.desc_bn)}</textarea></div></div>
  <div class="setrow"><div class="grow">স্টকে আছে</div>${sw('f_stock', p.stock !== false)}</div>
  <div class="setrow"><div class="grow">স্টক কম দেখাবে</div>${sw('f_low', !!p.low)}</div>
  <div class="setrow"><div class="grow">হোমপেজে ফিচারড</div>${sw('f_featured', !!p.featured)}</div>
  <div class="row" style="margin-top:14px">${isNew ? '' : '<button class="btn danger" id="pDel">🗑️ মুছুন</button><button class="btn" id="pPoster">🎨 পোস্টার</button>'}<span class="sp"></span><button class="btn" data-close>বাতিল</button><button class="btn primary" id="pSave">💾 সেভ করুন</button></div>`, el => {
    $('#pFile').onchange = async e => { const f = e.target.files[0]; if (!f) return; newImg = await resizeImage(f, 1000); $('#pImg').style.backgroundImage = `url(${newImg.url})`; $('#pImg').firstChild.textContent = ''; };
    $('#pSave').onclick = async e => {
      for (const k of ['name_en', 'name_bn', 'brand', 'size', 'cat', 'sub', 'desc_en', 'desc_bn']) p[k] = $('#f_' + k).value.trim();
      for (const k of ['price', 'old', 'cost', 'qty', 'weight']) p[k] = Number($('#f_' + k).value) || 0; if (!p.weight) delete p.weight;
      p.stock = $('#f_stock').checked; p.low = $('#f_low').checked; p.featured = $('#f_featured').checked;
      if (!p.name_en && !p.name_bn) return toast('নাম দিন'); if (!p.price) return toast('দাম দিন');
      busy(e.target, true);
      const images = [];
      if (isNew) { let b = slug(p.name_en || p.brand) + (p.size ? '-' + slug(p.size) : ''), i = 2, base = b; while (ST.products.some(x => x.id === b)) b = base + '-' + i++; p.id = b; }
      if (newImg) { const path = `images/u/${slug(p.id)}-${Date.now().toString(36)}.webp`; images.push({ path, b64: newImg.b64 }); p.image = path; }
      if (isNew) ST.products.unshift(p); else Object.assign(ST.products.find(x => x.id === id), p);
      try { await saveSite(['products'], (isNew ? 'নতুন প্রোডাক্ট: ' : 'প্রোডাক্ট এডিট: ') + pname(p), images); closeModal(); go('products'); } catch (er) { toast('❌ ' + er.message); busy(e.target, false); }
    };
    if (!isNew) {
      $('#pDel').onclick = async () => { if (!confirm('প্রোডাক্টটা সাইট থেকে মুছে যাবে। নিশ্চিত?')) return; ST.products = ST.products.filter(x => x.id !== id); await saveSite(['products'], 'প্রোডাক্ট মুছা: ' + pname(p)); closeModal(); go('products'); };
      $('#pPoster').onclick = () => { closeModal(); go('studio', id); };
    }
  });
}

/* ---- reviews ---- */
VIEWS.reviews = () => `<div class="row" style="margin-bottom:14px"><p class="muted" style="flex:1">এখানে যোগ করা রিভিউ সাইটের "Reviews" অংশে দেখাবে। কাস্টমারের মেসেজের স্ক্রিনশটও দিতে পারেন।</p><button class="btn primary" id="rNew">＋ রিভিউ যোগ</button></div>
  <div class="pgrid">${ST.reviews.map((r, i) => `<div class="pcard" data-ri="${i}" style="cursor:pointer">${r.image ? `<div class="pim" style="background-image:url('${esc(imgUrl(r.image))}')"></div>` : ''}<div class="pb"><div style="color:var(--gold)">${'★'.repeat(r.stars || 5)}</div><p class="small" style="margin:6px 0">${esc(r.text_bn || r.text_en || '')}</p><b>${esc(r.name || 'Happy Customer')}</b></div></div>`).join('') || `<div class="card" style="grid-column:1/-1">${empty('⭐', 'এখনো কোনো রিভিউ নেই')}</div>`}</div>`;
MOUNT.reviews = v => {
  const edit = i => { const r = i == null ? { name: '', stars: 5, text_bn: '', text_en: '', image: '' } : { ...ST.reviews[i] }; let im = null;
    modal(`<div class="between"><h3>⭐ রিভিউ</h3><button class="ibtn" data-close>✕</button></div><div class="imgdrop" id="rImg" style="background-image:url('${esc(imgUrl(r.image))}');aspect-ratio:2">${r.image ? '' : '📷 স্ক্রিনশট/ছবি (ঐচ্ছিক)'}<input type="file" accept="image/*" id="rFile"></div>
     <div class="fields"><div><label>নাম</label><input id="rN" value="${esc(r.name)}"></div><div><label>স্টার</label><select id="rS">${[5, 4, 3].map(n => `<option ${r.stars == n ? 'selected' : ''}>${n}</option>`).join('')}</select></div>
     <div class="full"><label>রিভিউ (বাংলা)</label><textarea id="rB">${esc(r.text_bn)}</textarea></div><div class="full"><label>রিভিউ (English)</label><textarea id="rE">${esc(r.text_en)}</textarea></div></div>
     <div class="row" style="margin-top:14px">${i == null ? '' : '<button class="btn danger" id="rDel">🗑️</button>'}<span class="sp"></span><button class="btn primary" id="rSave">💾 সেভ</button></div>`, () => {
      $('#rFile').onchange = async e => { im = await resizeImage(e.target.files[0], 1100); $('#rImg').style.backgroundImage = `url(${im.url})`; };
      $('#rSave').onclick = async e => { busy(e.target, true); Object.assign(r, { name: $('#rN').value.trim(), stars: +$('#rS').value, text_bn: $('#rB').value.trim(), text_en: $('#rE').value.trim() }); const images = [];
        if (im) { r.image = `images/u/review-${Date.now().toString(36)}.webp`; images.push({ path: r.image, b64: im.b64 }); }
        i == null ? ST.reviews.unshift(r) : ST.reviews[i] = r; try { await saveSite(['reviews'], 'রিভিউ আপডেট', images); closeModal(); go('reviews'); } catch (er) { toast('❌ ' + er.message); busy(e.target, false); } };
      const d = $('#rDel'); if (d) d.onclick = async () => { ST.reviews.splice(i, 1); await saveSite(['reviews'], 'রিভিউ মুছা'); closeModal(); go('reviews'); };
    }); };
  $('#rNew').onclick = () => edit(null);
  v.addEventListener('click', e => { const c = e.target.closest('[data-ri]'); if (c) edit(+c.dataset.ri); });
};

/* ---- tools ---- */
VIEWS.tools = () => { const S = ST.settings; return `<div class="grid g2">
  <div class="card"><h3>🚚 ডেলিভারি চার্জ হিসাব</h3><div class="fields"><div><label>প্রোডাক্টের দাম</label><input id="tSub" type="number" value="1000"></div><div><label>এলাকা</label><select id="tArea"><option value="in">ঢাকার ভিতরে</option><option value="out">ঢাকার বাইরে</option></select></div></div><p class="num" id="tOut" style="font-size:1.3rem;margin-top:12px"></p></div>
  <div class="card"><h3>🏷️ ছাড় / লাভ ক্যালকুলেটর</h3><div class="fields"><div><label>কেনা দাম</label><input id="cC" type="number" value="500"></div><div><label>বিক্রয় মূল্য</label><input id="cP" type="number" value="650"></div><div><label>ছাড় %</label><input id="cD" type="number" value="0"></div></div><p id="cOut" style="margin-top:12px;font-weight:700"></p></div>
  <div class="card"><h3>📈 একসাথে দাম বদলান</h3><p class="muted small">একটা ব্র্যান্ড বা ক্যাটাগরির সব প্রোডাক্টের দাম % হিসেবে বাড়ান/কমান।</p><div class="fields"><div><label>ব্র্যান্ড</label><select id="bB"><option value="">সব ব্র্যান্ড</option>${[...new Set(ST.products.map(p => p.brand))].sort().map(b => `<option>${esc(b)}</option>`).join('')}</select></div><div><label>ক্যাটাগরি</label><select id="bC"><option value="">সব</option>${Object.entries(CATS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div><div><label>% (কমাতে মাইনাস)</label><input id="bP" type="number" value="5"></div><div><label>রাউন্ড</label><select id="bR"><option value="10">১০ টাকায়</option><option value="5">৫ টাকায়</option><option value="1">১ টাকায়</option></select></div></div><button class="btn primary" id="bGo" style="margin-top:12px">প্রিভিউ ও সেভ</button></div>
  <div class="card"><h3>💬 রেডি মেসেজ (কপি করুন)</h3><div class="list">${[
    ['অর্ডার কনফার্ম', `আসসালামু আলাইকুম! Smart Pet Shop BD-তে অর্ডারের জন্য ধন্যবাদ 💖 আপনার অর্ডার কনফার্ম হয়েছে। ঢাকার ভিতরে ১-২ দিন, বাইরে ২-৪ দিনে পৌঁছে যাবে।`],
    ['bKash পেমেন্ট', `bKash-এ পেমেন্ট করতে ${S.phone || ''} নম্বরে Send Money করে শেষ ৪ ডিজিট জানান। ধন্যবাদ 🙏`],
    ['ডেলিভারি হয়েছে', `আপনার পার্সেল ডেলিভারি হয়েছে 🎉 বিড়ালটার কেমন লাগলো জানাবেন, আর একটা রিভিউ দিলে খুব খুশি হব ⭐`],
    ['স্টক নেই', `দুঃখিত, এই প্রোডাক্টটা এই মুহূর্তে স্টকে নেই। খুব শীঘ্রই আসবে, এলেই আপনাকে জানাব 🐾`],
    ['সাইটের লিংক', `আমাদের সব প্রোডাক্ট আর দাম দেখুন: ${SITE}`]].map(([t, m]) => `<div class="li"><div class="grow"><b>${t}</b><small style="white-space:normal">${esc(m)}</small></div><button class="btn sm" data-copy="${esc(m)}">কপি</button></div>`).join('')}</div></div>
  </div>`; };
MOUNT.tools = v => {
  const S = ST.settings;
  const d = () => { const s = +$('#tSub').value || 0, f = S.free_delivery && s >= S.free_delivery ? 0 : $('#tArea').value === 'out' ? S.fee_outside : S.fee_inside; $('#tOut').textContent = `ডেলিভারি ${money(f)} · মোট ${money(s + f)}`; };
  const c = () => { const C = +$('#cC').value || 0, P = +$('#cP').value || 0, D = +$('#cD').value || 0, np = P * (1 - D / 100), pr = np - C; $('#cOut').innerHTML = `ছাড়ের পর দাম ${money(np)} · লাভ <span style="color:${pr >= 0 ? 'var(--teal)' : 'var(--red)'}">${money(pr)} (${C ? Math.round(pr / C * 100) : 0}%)</span>`; };
  d(); c(); ['tSub', 'tArea'].forEach(i => $('#' + i).oninput = d); ['cC', 'cP', 'cD'].forEach(i => $('#' + i).oninput = c);
  v.addEventListener('click', e => { const b = e.target.closest('[data-copy]'); if (b) { navigator.clipboard.writeText(b.dataset.copy); toast('📋 কপি হয়েছে'); } });
  $('#bGo').onclick = async () => {
    const B = $('#bB').value, C = $('#bC').value, P = +$('#bP').value || 0, R = +$('#bR').value;
    const l = ST.products.filter(p => (!B || p.brand === B) && (!C || p.cat === C)); if (!l.length || !P) return toast('কিছু মিলেনি');
    if (!confirm(`${l.length}টা প্রোডাক্টের দাম ${P > 0 ? '+' : ''}${P}% বদলাবে। উদাহরণ: ${pname(l[0])} ${money(l[0].price)} → ${money(Math.round(l[0].price * (1 + P / 100) / R) * R)}। সেভ করবেন?`)) return;
    l.forEach(p => p.price = Math.max(R, Math.round(p.price * (1 + P / 100) / R) * R));
    try { await saveSite(['products'], `একসাথে দাম বদল ${P}% (${B || 'সব'} / ${CATS[C] || 'সব'}) ${l.length}টা`); } catch (er) { toast('❌ ' + er.message); }
  };
};

/* ---- report ---- */
VIEWS.report = async () => {
  const days = +(ST.arg || 7); const st = await api('stats?days=' + days).catch(() => ({ days: [] })); const d = st.days || [];
  const sum = k => d.reduce((a, x) => a + (x[k] || 0), 0), V = sum('visitors');
  const src = {}, dev = {}, top = {}; d.forEach(x => { for (const [k, n] of Object.entries(x.src || {})) src[k] = (src[k] || 0) + n; for (const [k, n] of Object.entries(x.dev || {})) dev[k] = (dev[k] || 0) + n; for (const [k, n] of Object.entries(x.top || {})) top[k] = (top[k] || 0) + n; });
  const bars = (o, map = k => k) => { const e = Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 8), m = Math.max(1, ...e.map(x => x[1])); return e.map(([k, n]) => `<div style="margin:8px 0"><div class="between small"><span>${esc(map(k))}</span><b>${n}</b></div><div class="bar"><i style="width:${n / m * 100}%"></i></div></div>`).join('') || '<p class="muted small">এখনো ডেটা নেই</p>'; };
  const live = st.live, on = live && Date.now() - live.t < 5 * 60e3;
  return `<div class="card" style="background:linear-gradient(120deg,rgba(46,230,193,.15),rgba(74,168,255,.12))"><div class="between"><h3>🟢 লাইভ — এখন</h3><span class="pill ${on ? 'live' : 'off'}"><i></i>${on ? 'কেউ সাইটে আছেন' : 'এই মুহূর্তে কেউ নেই'}</span></div>${live ? `<p class="muted">শেষ ভিজিট ${ago(live.t)} · পেজ <b>${esc(live.page)}</b> · এসেছেন <b>${esc(live.src)}</b> থেকে</p>` : '<p class="muted">সাইটে কেউ এলেই এখানে দেখাবে।</p>'}</div>
  <div class="chips">${[[1, 'আজ'], [7, '৭ দিন'], [30, '৩০ দিন'], [90, '৯০ দিন']].map(([n, l]) => `<button class="chip ${n === days ? 'on' : ''}" data-go="report" data-arg="${n}">${l}</button>`).join('')}<a class="chip" href="https://dash.cloudflare.com/" target="_blank">Cloudflare Analytics ↗</a></div>
  <div class="grid g4">${stat('👤', V, 'ভিজিটর', 'var(--pink)')}${stat('📄', sum('views'), 'পেজ ভিউ', 'var(--gold)')}${stat('👀', sum('productViews'), 'প্রোডাক্ট দেখা', 'var(--vio)')}${stat('🛒', sum('carts'), 'কার্টে যোগ', 'var(--teal)')}${stat('📲', sum('orderClicks'), 'অর্ডার ক্লিক', 'var(--blue)')}${stat('⏱️', V ? Math.round(sum('time') / V) : 0, 'গড় সময় (সেকেন্ড)', '#ff7a59')}${stat('🎯', V ? Math.round(sum('orderClicks') / V * 1000) / 10 : 0, 'অর্ডার রেট % ×', '#a3e635')}${stat('📅', days, 'দিনের রিপোর্ট', '#64748b')}</div>
  <div class="card"><h3>📈 দিনভিত্তিক</h3>${lineChart([{ name: 'ভিজিটর', color: 'var(--pink)', vals: d.map(x => x.visitors || 0) }, { name: 'কার্ট', color: 'var(--teal)', vals: d.map(x => x.carts || 0) }, { name: 'অর্ডার ক্লিক', color: 'var(--gold)', vals: d.map(x => x.orderClicks || 0) }], d.map(x => x.day.slice(8) + '/' + x.day.slice(5, 7)))}</div>
  <div class="grid g3"><div class="card"><h3>🌍 কোথা থেকে এসেছে</h3>${bars(src, k => ({ direct: 'সরাসরি', facebook: 'Facebook', google: 'Google', messenger: 'Messenger', instagram: 'Instagram' })[k] || k)}</div><div class="card"><h3>📱 ডিভাইস</h3>${bars(dev, k => k === 'mobile' ? '📱 মোবাইল' : '💻 কম্পিউটার')}</div><div class="card"><h3>🔥 সবচেয়ে বেশি দেখা প্রোডাক্ট</h3>${bars(top, k => pname(ST.products.find(p => p.id === k)) || k)}</div></div>`;
};

/* ---- SEO ---- */
function seoScore(p) {
  let s = 0; const tips = [];
  const n = pname(p); if (n.length >= 15 && n.length <= 70) s += 20; else tips.push('নাম ১৫-৭০ অক্ষরের মধ্যে রাখুন');
  if (p.name_bn) s += 15; else tips.push('বাংলা নাম দিন (বাংলায় সার্চ ধরবে)');
  if ((p.desc_en || '').length >= 120) s += 20; else tips.push('ইংরেজি বিবরণ অন্তত ১২০ অক্ষর');
  if ((p.desc_bn || '').length >= 60) s += 15; else tips.push('বাংলা বিবরণ দিন');
  if (p.image) s += 15; else tips.push('ছবি দিন');
  if (p.brand) s += 8; else tips.push('ব্র্যান্ড দিন');
  if (p.size) s += 7; else tips.push('সাইজ/ওজন দিন');
  return { s, tips };
}
VIEWS.seo = () => {
  const sc = ST.products.map(p => ({ p, ...seoScore(p) })), avg = Math.round(sc.reduce((a, x) => a + x.s, 0) / Math.max(1, sc.length));
  const good = sc.filter(x => x.s >= 80).length, ok = sc.filter(x => x.s >= 50 && x.s < 80).length, weak = sc.length - good - ok;
  const col = avg >= 80 ? 'var(--teal)' : avg >= 50 ? 'var(--gold)' : '#ff5a6e';
  ST._seo = sc.sort((a, b) => a.s - b.s);
  return `<div class="grid g2"><div class="card" style="text-align:center"><div class="gauge"><svg viewBox="0 0 40 40" width="170" height="170"><circle r="15.9" cx="20" cy="20" fill="none" stroke="currentColor" opacity=".08" stroke-width="4"/><circle r="15.9" cx="20" cy="20" fill="none" style="stroke:${col}" stroke-width="4" stroke-linecap="round" pathLength="100" stroke-dasharray="${avg} 100"/></svg><b data-count="${avg}">0</b></div><h3 style="justify-content:center;margin-top:8px">সামগ্রিক SEO স্কোর</h3><p class="muted small">সবুজ = ভালো, হলুদ = আরও ভালো হতে পারে, লাল = ঠিক করুন</p>
   <div class="row" style="justify-content:center;margin-top:10px"><span class="tag t-delivered">✓ ${good} ভালো</span><span class="tag t-confirmed">• ${ok} মোটামুটি</span><span class="tag t-rejected">! ${weak} দুর্বল</span></div></div>
   <div class="card"><h3>🧭 Google টুলস</h3><div class="list">
    <a class="li" target="_blank" href="https://search.google.com/search-console?resource_id=${encodeURIComponent(SITE)}"><span>🔎</span><div class="grow"><b>Google Search Console</b><small>কোন সার্চে সাইট দেখাচ্ছে, কত ক্লিক</small></div>↗</a>
    <a class="li" target="_blank" href="https://pagespeed.web.dev/analysis?url=${encodeURIComponent(SITE)}"><span>⚡</span><div class="grow"><b>স্পিড টেস্ট (PageSpeed)</b><small>মোবাইলে সাইট কত দ্রুত</small></div>↗</a>
    <a class="li" target="_blank" href="https://search.google.com/test/rich-results?url=${encodeURIComponent(SITE)}"><span>⭐</span><div class="grow"><b>Rich Results টেস্ট</b><small>Google-এ স্টার/দাম দেখাবে কিনা</small></div>↗</a>
    <a class="li" target="_blank" href="${SITE}sitemap.xml"><span>🗺️</span><div class="grow"><b>Sitemap</b><small>Search Console-এ জমা দেওয়ার লিংক</small></div>↗</a>
    <a class="li" target="_blank" href="https://www.google.com/search?q=site:${encodeURIComponent(location.host)}"><span>📇</span><div class="grow"><b>Google-এ কতগুলো পেজ আছে</b><small>site: সার্চ</small></div>↗</a></div></div></div>
  <div class="chips" id="seoF"><button class="chip on" data-f="weak">দুর্বলগুলো আগে</button><button class="chip" data-f="all">সব</button></div>
  <div class="card"><div class="list" id="seoL"></div></div>`;
};
MOUNT.seo = v => {
  let f = 'weak';
  const draw = () => $('#seoL').innerHTML = ST._seo.filter(x => f === 'all' || x.s < 80).slice(0, 120).map(x => `<div class="li" data-seo="${esc(x.p.id)}" style="cursor:pointer"><span class="tag" style="min-width:42px;text-align:center;background:${x.s >= 80 ? 'rgba(46,230,193,.15)' : x.s >= 50 ? 'rgba(247,198,75,.16)' : 'rgba(255,90,110,.15)'}">${x.s}</span><div class="grow"><b>${esc(pname(x.p))}</b><small>${esc(x.tips.slice(0, 2).join(' · ') || 'সব ঠিক আছে ✅')}</small></div>›</div>`).join('') || empty('🏆', 'সব প্রোডাক্টের SEO ভালো!');
  draw();
  $('#seoF').onclick = e => { const b = e.target.closest('[data-f]'); if (!b) return; f = b.dataset.f; $$('#seoF .chip').forEach(x => x.classList.toggle('on', x === b)); draw(); };
  v.addEventListener('click', e => { const r = e.target.closest('[data-seo]'); if (r) editProduct(r.dataset.seo); });
};

/* ---- banners ---- */
VIEWS.banners = () => {
  const B = ST.settings.banners = ST.settings.banners || [];
  return `<div class="note info">🖼️ এই ব্যানারগুলো সাইটের হোমপেজে উপরের অংশের ঠিক নিচে স্লাইডার হিসেবে দেখাবে। যেটা "চালু" থাকবে শুধু সেটাই দেখাবে।</div>
  <div class="row" style="margin-bottom:14px"><button class="btn primary" id="bAdd">＋ নতুন ব্যানার</button><button class="btn" id="bLogo">🏷️ লোগো/শেয়ার ছবি</button><span class="sp"></span><button class="btn teal" id="bSave">💾 সব সেভ করুন</button></div>
  <div id="bList">${B.map((b, i) => `<div class="card"><div class="between"><h3>ব্যানার ${i + 1}</h3><div class="row">${sw('bon' + i, b.on !== false, `data-bi="${i}" data-k="on"`)}<button class="ibtn" data-bdel="${i}">🗑️</button></div></div>
    <div class="fields"><div class="full"><div class="imgdrop" style="aspect-ratio:3;background-size:cover;background-image:url('${esc(imgUrl(b.image))}')">${b.image ? '' : '📷 ব্যানারের ছবি দিন (চওড়া ছবি ভালো)'}<input type="file" accept="image/*" data-bimg="${i}"></div></div>
    ${[['small', 'ছোট লেখা (উপরে)', 'যেমন: ❄️ Winter Sale 2026'], ['big', 'বড় হেডলাইন', 'যেমন: শীতের অফার'], ['hl', 'রঙিন হেডলাইন', 'যেমন: ২০% পর্যন্ত ছাড়'], ['btn', 'বাটনের লেখা', 'যেমন: এখনই কিনুন'], ['link', 'বাটনের লিংক', '#shop বা প্রোডাক্ট লিংক'], ['desc', 'ছোট বিবরণ', '']].map(([k, l, ph]) => `<div class="${k === 'desc' ? 'full' : ''}"><label>${l}</label><input data-bi="${i}" data-k="${k}" value="${esc(b[k] || '')}" placeholder="${ph}"></div>`).join('')}</div></div>`).join('') || `<div class="card">${empty('🖼️', 'কোনো ব্যানার নেই। "নতুন ব্যানার" চাপুন।')}</div>`}</div>`;
};
MOUNT.banners = v => {
  const B = ST.settings.banners, imgs = [];
  v.addEventListener('input', e => { const t = e.target; if (t.dataset.bi == null || t.type === 'file') return; B[+t.dataset.bi][t.dataset.k] = t.type === 'checkbox' ? t.checked : t.value; });
  v.addEventListener('change', async e => { const t = e.target; if (t.dataset.bimg == null) return; const im = await resizeImage(t.files[0], 1600, .82); const path = `images/u/banner-${Date.now().toString(36)}.webp`; imgs.push({ path, b64: im.b64 }); B[+t.dataset.bimg].image = path; t.parentElement.style.backgroundImage = `url(${im.url})`; t.parentElement.firstChild.textContent = ''; });
  v.addEventListener('click', e => { const d = e.target.closest('[data-bdel]'); if (d && confirm('ব্যানার মুছবেন?')) { B.splice(+d.dataset.bdel, 1); go('banners'); } });
  $('#bAdd').onclick = () => { B.push({ on: true, small: '', big: '', hl: '', btn: 'এখনই কিনুন', link: '#shop', desc: '', image: '' }); go('banners'); };
  $('#bSave').onclick = async e => { busy(e.target, true); try { await saveSite(['settings'], 'ব্যানার আপডেট', imgs.splice(0)); } catch (er) { toast('❌ ' + er.message); } busy(e.target, false); };
  $('#bLogo').onclick = () => toast('লোগো আর শেয়ার ছবি বদলাতে চাইলে Claude-কে বলুন, সাইটের ফাইলে বসিয়ে দেবে', 4000);
};

/* ---- facebook posts ---- */
const CAPS = [
  p => `🐾 ${pname(p)}${p.size ? ' (' + p.size + ')' : ''}\n\n💖 আপনার আদরের বিড়ালের জন্য সেরা পছন্দ!\n💬 দাম ও অফার জানতে ইনবক্স করুন\n✅ ১০০% অরিজিনাল\n🚚 সারা বাংলাদেশে হোম ডেলিভারি · ক্যাশ অন ডেলিভারি\n\n📩 অর্ডার করতে ইনবক্স করুন বা ওয়েবসাইট থেকে অর্ডার করুন 👇\n${SITE}#p=${p.id}\n📞 ${ST.settings.phone || ''}\n\n#SmartPetShopBD #CatFood #CatLoversBD #PetShopDhaka`,
  p => `🔥 অফার অ্যালার্ট! 🔥\n\n${pname(p)}\n${p.old > p.price ? `🎉 এখন ${Math.round((1 - p.price / p.old) * 100)}% ছাড় চলছে!` : '✨ এখন স্টকে আছে'}\n💬 দাম জানতে ইনবক্স করুন\n\nস্টক সীমিত, তাই দেরি না করে আজই অর্ডার করুন! 🏃‍♀️\n🛒 ${SITE}#p=${p.id}\n\n#SmartPetShopBD #Offer #PetShopBD #CatFoodBD`,
  p => `😺 বিড়াল খুশি তো আপনিও খুশি!\n\n${p.brand ? p.brand + '-এর ' : ''}${pname(p)} এখন Smart Pet Shop BD-তে।\n${(p.desc_bn || p.desc_en || '').split('\n')[0].slice(0, 140)}\n\n💬 দাম জানতে ইনবক্স করুন | 🚚 ঢাকায় ১-২ দিনে ডেলিভারি\n👉 ${SITE}#p=${p.id}\n\n#SmartPetShopBD #CatCare #PetLoversBangladesh`,
];
VIEWS.fbposts = async () => { ST.posts = await store.get('posts', []);
  return `<div class="grid g2"><div class="card"><h3>✨ প্রোডাক্ট থেকে পোস্ট বানান</h3><label>প্রোডাক্ট</label><input id="fpQ" placeholder="🔎 খুঁজুন…" list="fpList"><datalist id="fpList">${ST.products.map(p => `<option value="${esc(pname(p))}">`).join('')}</datalist>
   <label>স্টাইল</label><div class="chips" id="fpS"><button class="chip on" data-s="0">💖 সাধারণ</button><button class="chip" data-s="1">🔥 অফার</button><button class="chip" data-s="2">😺 গল্প</button><button class="chip" data-s="r">🎲 র‍্যান্ডম প্রোডাক্ট</button></div>
   <label>পোস্টের লেখা</label><textarea id="fpT" style="min-height:240px"></textarea>
   <div class="row" style="margin-top:12px"><button class="btn primary" id="fpCopy">📋 কপি করুন</button><button class="btn" id="fpPoster">🎨 পোস্টার বানান</button><button class="btn" id="fpSave">💾 ড্রাফট সেভ</button><a class="btn vio" id="fpOpen" target="_blank" href="${esc(ST.settings.facebook || 'https://www.facebook.com/')}">📘 ফেসবুক খুলুন</a></div>
   <p class="muted small" style="margin-top:10px">লেখা কপি করে ফেসবুক পেজে পেস্ট করুন, আর স্টুডিও থেকে বানানো পোস্টার ছবি হিসেবে দিন। অটো পোস্ট "রোবট ও ফেসবুক" সংযুক্ত হলে চালু হবে।</p></div>
   <div class="card"><h3>🗂️ সেভ করা পোস্ট</h3><div class="list" id="fpL">${ST.posts.map((x, i) => `<div class="li"><div class="grow"><b>${esc(x.title)}</b><small>${ago(x.t)} · ${x.done ? '✅ পোস্ট হয়েছে' : '📝 ড্রাফট'}</small></div><button class="btn sm" data-fpu="${i}">খুলুন</button><button class="btn sm" data-fpd="${i}">${x.done ? '↩️' : '✅'}</button><button class="ibtn" data-fpx="${i}">✕</button></div>`).join('') || empty('📝', 'কোনো ড্রাফট নেই')}</div></div></div>`; };
MOUNT.fbposts = v => {
  let p = ST.products.find(x => x.featured) || ST.products[0], s = 0;
  const gen = () => { if (p) $('#fpT').value = CAPS[s](p); };
  gen();
  $('#fpQ').onchange = e => { const f = ST.products.find(x => pname(x) === e.target.value); if (f) { p = f; gen(); } };
  $('#fpS').onclick = e => { const b = e.target.closest('[data-s]'); if (!b) return; if (b.dataset.s === 'r') { const l = ST.products.filter(x => x.stock !== false); p = l[Math.floor(Math.random() * l.length)]; $('#fpQ').value = pname(p); } else { s = +b.dataset.s; $$('#fpS .chip').forEach(x => x.classList.toggle('on', x === b)); } gen(); };
  $('#fpCopy').onclick = () => { navigator.clipboard.writeText($('#fpT').value); toast('📋 কপি হয়েছে, এখন ফেসবুকে পেস্ট করুন'); };
  $('#fpPoster').onclick = () => go('studio', p && p.id);
  $('#fpSave').onclick = async () => { ST.posts.unshift({ t: Date.now(), title: pname(p), text: $('#fpT').value, pid: p && p.id }); await store.set('posts', ST.posts.slice(0, 200), 'ফেসবুক পোস্ট ড্রাফট: ' + pname(p)); go('fbposts'); };
  v.addEventListener('click', async e => {
    const u = e.target.closest('[data-fpu]'); if (u) { const x = ST.posts[+u.dataset.fpu]; $('#fpT').value = x.text; p = ST.products.find(y => y.id === x.pid) || p; }
    const d = e.target.closest('[data-fpd]'); if (d) { const x = ST.posts[+d.dataset.fpd]; x.done = !x.done; await store.set('posts', ST.posts); go('fbposts'); }
    const r = e.target.closest('[data-fpx]'); if (r) { ST.posts.splice(+r.dataset.fpx, 1); await store.set('posts', ST.posts); go('fbposts'); }
  });
};

/* ---- studio (implemented in studio.js) ---- */
VIEWS.studio = arg => window.Studio ? window.Studio.view(arg) : '<div class="card">লোড হচ্ছে…</div>';
MOUNT.studio = (v, arg) => window.Studio && window.Studio.mount(v, arg);

/* ---- health ---- */
VIEWS.health = async () => { const h = ST.health = await api('health').catch(e => ({ checks: [], error: e.message }));
  const rb = await api('robot').catch(() => null);
  const okAll = (h.checks || []).every(c => c.status === 200), avg = Math.round((h.checks || []).reduce((a, c) => a + c.ms, 0) / Math.max(1, (h.checks || []).length));
  return `<div class="grid g4">${stat(okAll ? '💚' : '💔', (h.checks || []).filter(c => c.status === 200).length, 'পেজ ঠিক আছে / ' + (h.checks || []).length, okAll ? 'var(--teal)' : '#ff5a6e')}${stat('⚡', avg, 'গড় লোড সময় (ms)', 'var(--gold)')}${stat('📦', ST.products.length, 'প্রোডাক্ট', 'var(--vio)')}${stat('🖼️', ST.products.filter(p => !p.image).length, 'ছবি ছাড়া প্রোডাক্ট', '#ff5a6e')}</div>
  <div class="grid g2"><div class="card"><h3>🩺 সাইট চেক <button class="btn sm r" data-go="health">🔄 আবার চেক</button></h3><table class="tbl"><tr><th>পেজ</th><th>অবস্থা</th><th>সময়</th><th>সাইজ</th></tr>${(h.checks || []).map(c => `<tr><td>${esc(c.p)}</td><td>${c.status === 200 ? '<span class="tag t-delivered">ঠিক আছে</span>' : `<span class="tag t-rejected">${c.status}</span>`}</td><td>${c.ms} ms</td><td>${c.kb ?? '-'} KB</td></tr>`).join('')}</table></div>
  <div class="card"><h3>🔌 সংযোগ</h3>${[['💾 ডেটা সেভ (KV)', h.kv], ['🔐 Google লগইন', h.google], ['🚚 Steadfast কুরিয়ার', h.steadfast], ['🤖 AI (Cloudflare Workers AI)', !!(rb && rb.ai && rb.ai.on)], ['📘 ফেসবুক পেজ', !!(rb && rb.fb && rb.fb.connected)], ['🦾 রোবট অটো পোস্ট', !!(rb && rb.cfg && rb.cfg.on)]].map(([l, on]) => `<div class="setrow"><div class="grow">${l}</div><span class="tag ${on ? 't-delivered' : 't-rejected'}">${on ? 'চালু' : /রোবট/.test(l) ? 'বন্ধ' : 'সংযুক্ত নয়'}</span></div>`).join('')}
  <a class="btn wide" style="margin-top:12px" target="_blank" href="https://pagespeed.web.dev/analysis?url=${encodeURIComponent(SITE)}">⚡ পুরো স্পিড টেস্ট (Google)</a></div></div>`; };

/* ---- activity ---- */
VIEWS.activity = async () => { ST.activity = await store.get('activity', []);
  const kinds = { all: 'সব', order: '🛒 অর্ডার', site: '🌐 সাইট', login: '🔐 লগইন', chat: '💬 চ্যাট', courier: '🚚 কুরিয়ার', security: '⚠️ নিরাপত্তা' };
  return `<div class="chips" id="acF">${Object.entries(kinds).map(([k, l]) => `<button class="chip ${k === 'all' ? 'on' : ''}" data-k="${k}">${l}</button>`).join('')}</div><div class="card"><div class="list" id="acL"></div></div>`; };
MOUNT.activity = () => { let k = 'all'; const ic = { order: '🛒', site: '🌐', login: '🔐', chat: '💬', courier: '🚚', security: '⚠️' };
  const draw = () => $('#acL').innerHTML = ST.activity.filter(a => k === 'all' || a.kind === k).map(a => `<div class="li"><span style="font-size:1.3rem">${ic[a.kind] || '⚙️'}</span><div class="grow"><b style="white-space:normal">${esc(a.text)}</b><small>${esc(a.who)} · ${fmtT(a.t)}</small></div></div>`).join('') || empty('🕒', 'কিছু নেই');
  draw(); $('#acF').onclick = e => { const b = e.target.closest('[data-k]'); if (!b) return; k = b.dataset.k; $$('#acF .chip').forEach(x => x.classList.toggle('on', x === b)); draw(); }; };

/* ---- team ---- */
const ROLES = { manager: 'ম্যানেজার (সব, টিম ছাড়া)', staff: 'স্টাফ (অর্ডার, প্রোডাক্ট)', viewer: 'শুধু দেখতে পারবে' };
VIEWS.team = async () => { ST.team = await store.get('team', []);
  return `<div class="note info">🛡️ লগইন শুধু Google দিয়ে। মালিকের অ্যাকাউন্ট <b>${OWNER}</b> সবসময় ঢুকতে পারবে। অন্য কাউকে ঢুকতে দিতে চাইলে তার Gmail এখানে যোগ করুন।</div>
  <div class="card"><div class="list"><div class="li"><span class="av" style="width:42px;height:42px;border-radius:50%;background:var(--g1);display:grid;place-items:center">👑</span><div class="grow"><b>${OWNER}</b><small>মালিক · সব অনুমতি</small></div></div>
  ${ST.team.map((m, i) => `<div class="li"><span class="av" style="width:42px;height:42px;border-radius:50%;background:var(--g2);display:grid;place-items:center">👤</span><div class="grow"><b>${esc(m.email)}</b><small>${esc(m.name || '')}</small></div><select data-tr="${i}" style="width:auto">${Object.entries(ROLES).map(([k, l]) => `<option value="${k}" ${m.role === k ? 'selected' : ''}>${l}</option>`).join('')}</select>${sw('ta' + i, m.active !== false, `data-ta="${i}"`)}<button class="ibtn" data-tx="${i}">✕</button></div>`).join('')}</div></div>
  ${ST.user.role === 'owner' ? `<div class="card"><h3>＋ নতুন সদস্য</h3><div class="fields"><div><label>Gmail</label><input id="tmE" type="email" placeholder="example@gmail.com"></div><div><label>নাম</label><input id="tmN"></div><div class="full"><label>রোল</label><select id="tmR">${Object.entries(ROLES).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></div></div><button class="btn primary" id="tmAdd" style="margin-top:12px">যোগ করুন</button></div>` : '<p class="muted">শুধু মালিক টিম বদলাতে পারবেন।</p>'}`; };
MOUNT.team = v => {
  const save = async log => { try { await store.set('team', ST.team, log); toast('✅ সেভ হয়েছে'); } catch (e) { toast('❌ ' + e.message); } go('team'); };
  const a = $('#tmAdd'); if (a) a.onclick = () => { const e = $('#tmE').value.trim().toLowerCase(); if (!/^[^@\s]+@[^@\s]+\.[a-z]+$/.test(e) || e === OWNER) return toast('সঠিক Gmail দিন'); if (ST.team.some(m => m.email === e)) return toast('আগেই আছে'); ST.team.push({ email: e, name: $('#tmN').value.trim(), role: $('#tmR').value, active: true }); save('টিমে যোগ: ' + e); };
  v.addEventListener('change', e => { const r = e.target.dataset.tr, ac = e.target.dataset.ta; if (r != null) { ST.team[+r].role = e.target.value; save('রোল বদল: ' + ST.team[+r].email); } if (ac != null) { ST.team[+ac].active = e.target.checked; save((e.target.checked ? 'চালু: ' : 'বন্ধ: ') + ST.team[+ac].email); } });
  v.addEventListener('click', e => { const x = e.target.closest('[data-tx]'); if (x && confirm('সরিয়ে দেবেন?')) { const m = ST.team.splice(+x.dataset.tx, 1)[0]; save('টিম থেকে সরানো: ' + m.email); } });
};

/* ---- notifications ---- */
const NKEY = 'spsb_notify';
VIEWS.notify = () => { const n = JSON.parse(localStorage.getItem(NKEY) || '{"orders":true,"chats":true,"sound":true}'); const perm = 'Notification' in window ? Notification.permission : 'unsupported';
  return `<div class="card"><h3>🔔 এই ফোন/কম্পিউটারে অ্যালার্ট</h3>
  <div class="setrow"><div class="grow"><b>ব্রাউজার অনুমতি</b><small>${perm === 'granted' ? '✅ দেওয়া আছে' : perm === 'denied' ? '❌ বন্ধ, ব্রাউজার সেটিংস থেকে চালু করুন' : 'এখনো দেওয়া হয়নি'}</small></div>${perm !== 'granted' && perm !== 'unsupported' ? '<button class="btn primary sm" id="nPerm">অনুমতি দিন</button>' : ''}</div>
  <div class="setrow"><div class="grow"><b>নতুন অর্ডার</b><small>সাইট থেকে অর্ডার এলে অ্যালার্ট</small></div>${sw('nO', n.orders)}</div>
  <div class="setrow"><div class="grow"><b>নতুন চ্যাট মেসেজ</b><small>সাইট চ্যাটে কেউ লিখলে</small></div>${sw('nC', n.chats)}</div>
  <div class="setrow"><div class="grow"><b>শব্দ</b><small>অ্যালার্টের সাথে টুং শব্দ</small></div>${sw('nS', n.sound)}</div>
  <button class="btn" id="nTest" style="margin-top:12px">🔔 টেস্ট অ্যালার্ট</button></div>
  <div class="note info">প্যানেল বা অ্যাপ খোলা থাকলে প্রতি ২০ সেকেন্ডে নতুন অর্ডার/মেসেজ দেখে নেয়।</div>
  <div class="card"><h3>🕘 সাম্প্রতিক অ্যালার্ট</h3><div class="list">${(ST.nlog || []).map(x => `<div class="li"><div class="grow"><b>${esc(x.title)}</b><small>${ago(x.t)}</small></div></div>`).join('') || empty('🔕', 'এই সেশনে কোনো অ্যালার্ট আসেনি')}</div></div>`; };
MOUNT.notify = () => {
  const save = () => localStorage.setItem(NKEY, JSON.stringify({ orders: $('#nO').checked, chats: $('#nC').checked, sound: $('#nS').checked }));
  ['nO', 'nC', 'nS'].forEach(i => $('#' + i).onchange = save);
  const p = $('#nPerm'); if (p) p.onclick = () => Notification.requestPermission().then(() => go('notify'));
  $('#nTest').onclick = () => notifyMe('🐾 টেস্ট অ্যালার্ট', 'নোটিফিকেশন ঠিকমতো কাজ করছে!');
};
function beep() { try { const a = new AudioContext(), o = a.createOscillator(), g = a.createGain(); o.connect(g); g.connect(a.destination); o.frequency.value = 880; g.gain.setValueAtTime(.2, a.currentTime); g.gain.exponentialRampToValueAtTime(.001, a.currentTime + .5); o.start(); o.stop(a.currentTime + .5); } catch (e) {} }
function notifyMe(title, body) {
  const n = JSON.parse(localStorage.getItem(NKEY) || '{"orders":true,"chats":true,"sound":true}');
  (ST.nlog = ST.nlog || []).unshift({ t: Date.now(), title: title + ' · ' + body }); toast(title + ' · ' + body, 4000); if (n.sound) beep();
  if (window.AndroidApp && AndroidApp.notify) { try { AndroidApp.notify(title, body); } catch (e) {} }
  else if ('Notification' in window && Notification.permission === 'granted') {
    navigator.serviceWorker && navigator.serviceWorker.ready ? navigator.serviceWorker.ready.then(r => r.showNotification(title, { body, icon: '../assets/icon-192.png', badge: '../assets/icon-192.png', tag: 'spsb' })).catch(() => new Notification(title, { body })) : new Notification(title, { body });
  }
}
let lastSeen = null;
async function poll() {
  if (document.hidden || !ST.user) return;
  try {
    const n = JSON.parse(localStorage.getItem(NKEY) || '{"orders":true,"chats":true,"sound":true}');
    const [o, c] = await Promise.all([store.get('orders', []), store.get('chats', [])]);
    const newO = o.filter(x => x.status === 'new').length, unread = c.reduce((a, x) => a + (x.unread || 0), 0);
    if (lastSeen) {
      const fresh = o.filter(x => x.t > lastSeen.t && !lastSeen.ids.has(x.id));
      if (n.orders && fresh.length) notifyMe('🛒 নতুন অর্ডার!', `${fresh[0].name || 'কাস্টমার'} · ${money(fresh[0].total)}`);
      if (n.chats && unread > lastSeen.unread) notifyMe('💬 নতুন মেসেজ', 'সাইট চ্যাটে কেউ লিখেছে');
    }
    lastSeen = { t: Math.max(0, ...o.map(x => x.t)), ids: new Set(o.slice(0, 50).map(x => x.id)), unread };
    ST.orders = o; ST.chats = c;
    const setB = (id, v) => { const b = $(`[data-badge="${id}"]`); if (b) { b.textContent = v; b.classList.toggle('hidden', !v); } };
    setB('orders', newO); setB('chat', unread);
    $('#bellN').textContent = newO + unread; $('#bellN').classList.toggle('hidden', !(newO + unread));
    $('#livePill').classList.remove('off');
    if (window.Ops) window.Ops.checkUpdate();
  } catch (e) { $('#livePill').classList.add('off'); }
}

/* ---- app lock ---- */
const LKEY = 'spsb_lock';
const sha = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('spsb' + s)))].map(b => b.toString(16).padStart(2, '0')).join('');
VIEWS.applock = () => { const L = JSON.parse(localStorage.getItem(LKEY) || '{}');
  return `<div class="card"><h3>🔒 অ্যাপ লক</h3><p class="muted small">ফোন হারালে বা অন্য কেউ হাতে নিলে যেন প্যানেল খুলতে না পারে। লক শুধু এই ডিভাইসে কাজ করে।</p>
  <div class="setrow"><div class="grow"><b>PIN লক</b><small>${L.pin ? '✅ চালু আছে' : 'বন্ধ'}</small></div><button class="btn sm ${L.pin ? 'danger' : 'primary'}" id="lkPin">${L.pin ? 'বন্ধ করুন' : '৪ সংখ্যার PIN সেট করুন'}</button></div>
  <div class="setrow"><div class="grow"><b>ফিঙ্গারপ্রিন্ট / ফোন লক</b><small>${L.cred ? '✅ চালু আছে' : 'PIN চালু থাকলে যোগ করা যাবে'}</small></div><button class="btn sm" id="lkBio" ${L.pin ? '' : 'disabled'}>${L.cred ? 'বন্ধ করুন' : 'চালু করুন'}</button></div>
  <div class="setrow"><div class="grow"><b>কখন লক হবে</b><small>অ্যাপ বন্ধ করে আবার খুললে, বা ৫ মিনিট অন্য অ্যাপে থাকলে</small></div></div></div>`; };
MOUNT.applock = () => {
  const L = JSON.parse(localStorage.getItem(LKEY) || '{}'), save = () => localStorage.setItem(LKEY, JSON.stringify(L));
  $('#lkPin').onclick = async () => { if (L.pin) { delete L.pin; delete L.cred; save(); toast('🔓 লক বন্ধ'); return go('applock'); } const a = prompt('নতুন ৪ সংখ্যার PIN দিন'); if (!/^\d{4}$/.test(a || '')) return toast('৪টা সংখ্যা দিন'); if (prompt('আবার একই PIN দিন') !== a) return toast('PIN মেলেনি'); L.pin = await sha(a); save(); sessionStorage.setItem('spsb_unlocked', '1'); toast('🔒 PIN লক চালু'); go('applock'); };
  $('#lkBio').onclick = async () => {
    if (L.cred) { delete L.cred; save(); return go('applock'); }
    if (hasNativeBio()) { // Android app: the phone's own fingerprint / face / screen-lock prompt
      const r = await nativeBio('ফিঙ্গারপ্রিন্ট চালু করতে আঙুল দিন');
      if (r === 'ok') { L.cred = 'native'; save(); toast('👆 ফিঙ্গারপ্রিন্ট চালু'); return go('applock'); }
      return toast(r === 'none' ? 'ফোনে আগে Settings থেকে ফিঙ্গারপ্রিন্ট বা স্ক্রিন লক যোগ করুন' : 'ফিঙ্গারপ্রিন্ট চালু হয়নি, আবার চেষ্টা করুন', 4000);
    }
    if (/SPSAdminApp/.test(navigator.userAgent)) return modal(`<h3>📲 অ্যাপটা আপডেট করুন</h3><p style="margin:10px 0">এই পুরনো অ্যাপে ফিঙ্গারপ্রিন্ট চলে না। নতুন অ্যাপ (১.৬ বা পরের) ইনস্টল করলে ফোনের ইন-ডিসপ্লে ফিঙ্গারপ্রিন্ট দিয়েই লক খুলবে।</p><div class="row end"><button class="btn" data-close>পরে</button><button class="btn primary" onclick="closeModal();go('appupdate')">📲 আপডেট</button></div>`);
    try { const c = await navigator.credentials.create({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), rp: { name: 'Smart Pet Shop Admin' }, user: { id: crypto.getRandomValues(new Uint8Array(16)), name: ST.user.email, displayName: ST.user.name || 'Admin' }, pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }], authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required' }, timeout: 60000 } });
      L.cred = btoa(String.fromCharCode(...new Uint8Array(c.rawId))); save(); toast('👆 ফিঙ্গারপ্রিন্ট চালু'); go('applock'); } catch (e) { toast('এই ডিভাইসে ফিঙ্গারপ্রিন্ট চালু করা গেল না'); }
  };
};
const hasNativeBio = () => { try { return !!(window.AndroidApp && AndroidApp.canBiometric && AndroidApp.canBiometric()); } catch (e) { return false; } };
const nativeBio = title => new Promise(res => { const t = setTimeout(() => res('timeout'), 90000); window.spsbBioCb = r => { clearTimeout(t); window.spsbBioCb = null; res(r); }; try { AndroidApp.biometric(title || ''); } catch (e) { clearTimeout(t); res('error'); } });
function needLock() { const L = JSON.parse(localStorage.getItem(LKEY) || '{}'); return L.pin && !sessionStorage.getItem('spsb_unlocked'); }
function showLock() {
  const L = JSON.parse(localStorage.getItem(LKEY) || '{}'); let pin = '';
  $('#lock').classList.remove('hidden');
  $('#keypad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button data-k="${k}">${k}</button>`).join('');
  const dots = () => $$('#pinDots i').forEach((d, i) => d.classList.toggle('on', i < pin.length));
  const ok = () => { sessionStorage.setItem('spsb_unlocked', '1'); $('#lock').classList.add('hidden'); };
  $('#keypad').onclick = async e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; pin = k === '⌫' ? pin.slice(0, -1) : (pin + k).slice(0, 4); dots();
    if (pin.length === 4) { if (await sha(pin) === L.pin) ok(); else { $('#pinDots').classList.add('shake'); setTimeout(() => { $('#pinDots').classList.remove('shake'); pin = ''; dots(); }, 420); } } };
  $('#bioBtn').classList.toggle('hidden', !L.cred || (L.cred === 'native' && !hasNativeBio()));
  const bio = async () => { if (L.cred === 'native') { if (hasNativeBio() && await nativeBio('লক খুলতে আঙুল দিন') === 'ok') ok(); return; } try { await navigator.credentials.get({ publicKey: { challenge: crypto.getRandomValues(new Uint8Array(32)), allowCredentials: [{ type: 'public-key', id: Uint8Array.from(atob(L.cred), c => c.charCodeAt(0)) }], userVerification: 'required', timeout: 60000 } }); ok(); } catch (e) {} };
  $('#bioBtn').onclick = bio; if (L.cred) bio(); dots();
}
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => { if (document.hidden) hiddenAt = Date.now(); else { if (hiddenAt && Date.now() - hiddenAt > 5 * 60e3 && JSON.parse(localStorage.getItem(LKEY) || '{}').pin) { sessionStorage.removeItem('spsb_unlocked'); showLock(); } poll(); } });

/* ---- settings ---- */
VIEWS.settings = () => { const S = ST.settings; const F = [['phone', 'ফোন নম্বর'], ['whatsapp', 'WhatsApp নম্বর (8801… ফরম্যাটে)'], ['messenger', 'Messenger ইউজারনেম (m.me/ এর পরের অংশ)'], ['facebook', 'ফেসবুক পেজের লিংক'], ['email', 'ইমেইল'], ['address_bn', 'ঠিকানা (বাংলা)'], ['address_en', 'ঠিকানা (English)'], ['hours_bn', 'খোলার সময় (বাংলা)'], ['hours_en', 'খোলার সময় (English)'], ['free_delivery', 'কত টাকার উপরে ফ্রি ডেলিভারি (০ = বন্ধ)', 1]];
  return `<div class="card"><h3>🏪 দোকানের তথ্য <span class="r">সাইটে সব জায়গায় এটাই দেখাবে</span></h3><div class="fields">${F.map(([k, l, n]) => `<div><label>${l}</label><input data-sk="${k}" ${n ? 'type="number"' : ''} value="${esc(S[k] ?? '')}"></div>`).join('')}</div><button class="btn primary" id="sSave" style="margin-top:14px">💾 সেভ করুন</button></div>
  ${shopSetCard(S)}
  <div class="card" id="smsCard"><h3>📱 কাস্টমার SMS</h3><p class="muted small">লোড হচ্ছে…</p></div>
  <div class="card"><h3>🎨 থিম ও লুক</h3><div class="setrow"><div class="grow"><b>থিম স্টুডিও</b><small>১৬টা রঙের থিম, কার্ড স্টাইল, ব্যাকগ্রাউন্ড, ফন্ট ও লেখার সাইজ</small></div><button class="btn sm primary" data-go="themes">🎨 খুলুন</button></div><div class="setrow"><div class="grow"><b>ডার্ক মোড</b><small>রাতে চোখে আরাম</small></div>${sw('sDark', document.documentElement.dataset.theme !== 'light')}</div>
  <div class="setrow"><div class="grow"><b>অ্যানিমেশন কম</b><small>পুরনো ফোনে দ্রুত চলবে</small></div>${sw('sCalm', localStorage.getItem('spsb_calm') === '1')}</div>
  <div class="setrow"><div class="grow"><b>অ্যাপ ইনস্টল</b><small>হোম স্ক্রিনে আইকন হিসেবে রাখুন</small></div><button class="btn sm" id="sInst">ইনস্টল</button></div>
  <div class="setrow"><div class="grow"><b>লগআউট</b><small>${esc(ST.user.email)}</small></div><button class="btn sm danger" id="sOut">লগআউট</button></div></div>`; };
/* ---- delivery, bKash, coupons, notice bar (used by the website checkout) ---- */
const ZONES = [['city', '🏙️ ঢাকা সিটি (সব থানা)', 70, 70, 20, '১-২ দিন'], ['sub', '🏘️ ঢাকা জেলার উপজেলা (সাভার/আশুলিয়া, কেরাণীগঞ্জ, ধামরাই, দোহার, নবাবগঞ্জ)', 90, 90, 20, '২-৩ দিন'], ['out', '📦 ঢাকার বাইরে (গাজীপুর, নারায়ণগঞ্জসহ বাকি সব জেলা/উপজেলা/গ্রাম)', 110, 130, 20, '২-৪ দিন']];
function shopSetCard(S) {
  const sh = S.ship || {}, C = S.coupons || [];
  const sel = (id, v, opts) => `<select id="${id}">${opts.map(([k, l]) => `<option value="${k}" ${v === k ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
  return `<div class="card"><h3>🚚 ডেলিভারি চার্জ (Steadfast) <span class="r">চেকআউটে কাস্টমার জেলা/থানা বাছলে এই হিসাবে চার্জ দেখাবে</span></h3>
   <p class="muted small">রেট Steadfast কুরিয়ারের মতো: ১ কেজির পর প্রতি কেজিতে বাড়তি, পার্সেলের প্যাকিং ০.২ কেজি ধরা হয়। দরকার হলে এখানে বদলান।</p>
   ${ZONES.map(([z, l, h, k1, x, eta]) => { const c = sh[z] || {}; return `<div style="margin-top:12px"><b>${l}</b><div class="fields" style="margin-top:6px"><div><label>৫০০ গ্রাম পর্যন্ত ৳</label><input type="number" data-ship="${z}.h" value="${c.h ?? h}"></div><div><label>১ কেজি পর্যন্ত ৳</label><input type="number" data-ship="${z}.k1" value="${c.k1 ?? k1}"></div><div><label>প্রতি বাড়তি কেজি ৳</label><input type="number" data-ship="${z}.x" value="${c.x ?? x}"></div><div><label>ডেলিভারি সময়</label><input data-ship="${z}.eta" value="${esc(c.eta ?? eta)}"></div></div></div>`; }).join('')}
   <div class="fields" style="margin-top:12px"><div><label>ফ্রি ডেলিভারি কোথায়</label>${sel('sFreeZone', S.free_zone || 'all', [['all', 'সব জায়গায়'], ['city', 'শুধু ঢাকা সিটিতে']])}</div></div></div>
  <div class="card"><h3>💳 bKash পেমেন্ট <span class="r">সাইটের চেকআউটে এই নম্বর দেখাবে</span></h3><div class="fields">
   <div><label>bKash নম্বর</label><input id="sBk" value="${esc(S.bkash_number || S.phone || '')}" inputmode="tel"></div>
   <div><label>নম্বরের ধরন</label>${sel('sBkKind', S.bkash_kind || 'personal', [['personal', 'পার্সোনাল (Send Money)'], ['agent', 'এজেন্ট (Cash Out)'], ['merchant', 'মার্চেন্ট (Payment)']])}</div>
   <div><label>কাস্টমার কত টাকা আগে দেবে</label>${sel('sPayMode', S.pay_mode || 'cod', [['cod', 'ক্যাশ অন ডেলিভারি, চাইলে bKash-এ আগে দিতে পারবে'], ['choice', 'COD + শুধু ডেলিভারি চার্জ আগে + পুরো টাকা আগে'], ['full', 'পুরো টাকা অগ্রিম বাধ্যতামূলক'], ['fee', 'ডেলিভারি চার্জ অগ্রিম বাধ্যতামূলক']])}</div></div>
</div>
  <div class="card"><h3>📣 নোটিশ বার <span class="r">সাইটের একদম উপরে চলমান লেখা</span></h3>
   <div class="fields"><div class="full"><label>লেখা</label><input id="sNotice" value="${esc(S.notice || '')}" placeholder="যেমন: 🎁 ১০০০ টাকার বেশি অর্ডারে ফ্রি ডেলিভারি · কুপন WELCOME10 দিলে ১০% ছাড়"></div></div>
   <div class="setrow"><div class="grow"><b>নোটিশ বার চালু</b></div>${sw('sNoticeOn', S.notice_on !== false)}</div></div>
  <div class="card"><h3>🎟️ কুপন কোড <span class="r">চেকআউটে কাস্টমার এই কোড দিলে ছাড় পাবে</span></h3><div id="cpList">${C.map((c, i) => cpRow(c, i)).join('')}</div>
   <div class="row" style="margin-top:10px"><button class="btn" id="cpAdd">＋ নতুন কুপন</button><span class="sp"></span><button class="btn primary" id="shSave">💾 ডেলিভারি, পেমেন্ট ও অফার সেভ করুন</button></div></div>`;
}
function cpRow(c, i) { return `<div class="fields" data-cp="${i}" style="border-top:1px solid var(--line);padding-top:10px;margin-top:10px"><div><label>কোড</label><input data-cpk="code" value="${esc(c.code || '')}" style="text-transform:uppercase"></div>
  <div><label>ধরন</label><select data-cpk="type"><option value="pct" ${c.type !== 'flat' ? 'selected' : ''}>% ছাড়</option><option value="flat" ${c.type === 'flat' ? 'selected' : ''}>৳ ছাড়</option></select></div>
  <div><label>ছাড়ের পরিমাণ</label><input type="number" data-cpk="val" value="${c.val || 0}"></div><div><label>সর্বনিম্ন কেনাকাটা ৳</label><input type="number" data-cpk="min" value="${c.min || 0}"></div>
  <div><label>শেষ তারিখ (ঐচ্ছিক)</label><input type="date" data-cpk="exp" value="${esc(c.exp || '')}"></div><div style="display:flex;align-items:end;gap:10px"><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" data-cpk="on" ${c.on !== false ? 'checked' : ''}> চালু</label><button class="ibtn" data-cpdel="${i}">🗑️</button></div></div>`; }
function mountShopSet() {
  const S = ST.settings;
  const readCp = () => $$('[data-cp]').map(r => { const g = k => r.querySelector(`[data-cpk="${k}"]`); return { code: g('code').value.trim().toUpperCase(), type: g('type').value, val: Number(g('val').value) || 0, min: Number(g('min').value) || 0, exp: g('exp').value, on: g('on').checked }; });
  $('#cpAdd').onclick = () => { const L = readCp(); L.push({ code: '', type: 'pct', val: 10, min: 0, on: true }); $('#cpList').innerHTML = L.map(cpRow).join(''); };
  $('#cpList').onclick = e => { const b = e.target.closest('[data-cpdel]'); if (!b) return; const L = readCp(); L.splice(+b.dataset.cpdel, 1); $('#cpList').innerHTML = L.map(cpRow).join(''); };
  $('#shSave').onclick = async e => {
    const ship = {}; $$('[data-ship]').forEach(i => { const [z, k] = i.dataset.ship.split('.'); (ship[z] = ship[z] || {})[k] = k === 'eta' ? i.value.trim() : Number(i.value) || 0; });
    Object.assign(S, { ship, free_zone: $('#sFreeZone').value, bkash_number: $('#sBk').value.trim(), bkash_kind: $('#sBkKind').value, pay_mode: $('#sPayMode').value,
      notice: $('#sNotice').value.trim(), notice_on: $('#sNoticeOn').checked, coupons: readCp().filter(c => c.code && c.val > 0) });
    busy(e.target, true); try { await saveSite(['settings'], 'ডেলিভারি/পেমেন্ট/অফার আপডেট'); } catch (er) { toast('❌ ' + er.message); } busy(e.target, false);
  };
}
MOUNT.settings = () => {
  mountShopSet(); mountSms();
  $('#sSave').onclick = async e => { $$('[data-sk]').forEach(i => ST.settings[i.dataset.sk] = i.type === 'number' ? Number(i.value) || 0 : i.value.trim()); busy(e.target, true); try { await saveSite(['settings'], 'দোকানের তথ্য আপডেট'); } catch (er) { toast('❌ ' + er.message); } busy(e.target, false); };
  $('#sDark').onchange = e => setTheme(e.target.checked ? 'dark' : 'light');
  $('#sCalm').onchange = e => { localStorage.setItem('spsb_calm', e.target.checked ? '1' : '0'); toast('পরের বার খুললে কাজ করবে'); };
  $('#sInst').onclick = installApp; $('#sOut').onclick = logout;
};
function setTheme(t) { if ((document.documentElement.dataset.theme === 'light') !== (t === 'light')) SPSBTheme.toggle(); }
$('#themeBtn').onclick = () => { SPSBTheme.toggle(); haptic(8); if (ST.cur === 'themes') syncThemes(); };

/* ---- theme studio ---- */
function syncThemes() { // mark the chosen options without redrawing the page (keeps the scroll position)
  const L = SPSBTheme.read();
  $$('#view [data-th]').forEach(b => b.classList.toggle('on', b.dataset.th === L.theme));
  $$('#view [data-seg]').forEach(g => $$('[data-v]', g).forEach(b => b.classList.toggle('on', String(L[g.dataset.seg]) === b.dataset.v)));
  const a = $('#thAuto'); if (a) a.checked = !!L.auto; const d = $('#thDense'); if (d) d.checked = !!L.dense;
}
function themeCard(k, t, on) {
  const [bg, bg2, solid, tx] = t.s, [a1, a2, a3, a4] = t.a;
  return `<button class="thc ${on ? 'on' : ''}" data-th="${k}" data-noi18n><div class="pv" style="background:radial-gradient(120px 80px at 90% 0%,${a1}44,transparent 70%),linear-gradient(160deg,${bg},${bg2})"><i class="b1" style="background:${tx};opacity:.85"></i><i class="b2" style="background:${tx}"></i><span class="btnp" style="background:linear-gradient(135deg,${a1},${a2})"></span><span class="dots"><b style="background:${a1}"></b><b style="background:${a2}"></b><b style="background:${a3}"></b><b style="background:${a4}"></b></span></div><div class="nm">${t.e} ${t.n}<small>${t.d ? 'Dark' : 'Light'}</small></div><span class="ck">✓</span></button>`;
}
VIEWS.themes = () => {
  const T = SPSBTheme, L = T.read();
  const segs = (key, map, fmt) => `<div class="segs" data-seg="${key}">${Object.entries(map).map(([k, v]) => `<button class="seg ${String(L[key]) === k ? 'on' : ''}" data-v="${k}">${fmt(v, k)}</button>`).join('')}</div>`;
  const dk = Object.entries(T.THEMES).filter(([, t]) => t.d), lt = Object.entries(T.THEMES).filter(([, t]) => !t.d);
  return `<div class="hero"><h1>🎨 থিম স্টুডিও</h1><p>অ্যাপ আর অ্যাডমিন প্যানেলের রং, কার্ডের স্টাইল, ব্যাকগ্রাউন্ড, কোণা, ফন্ট আর লেখার সাইজ নিজের মতো করে নিন। চাপ দিলেই সাথে সাথে বদলে যায়, এই ফোন/কম্পিউটারে মনে থাকে।</p><div class="qa"><button class="btn primary" id="thRand">🎲 সারপ্রাইজ থিম</button><button class="btn" id="thReset">↺ আগের মতো (Aurora)</button></div><span class="paw">🎨</span></div>
  <div class="card"><h3>🌙 ডার্ক থিম <span class="r">${dk.length}টা</span></h3><div class="thgal">${dk.map(([k, t]) => themeCard(k, t, L.theme === k)).join('')}</div></div>
  <div class="card"><h3>☀️ লাইট থিম <span class="r">${lt.length}টা</span></h3><div class="thgal">${lt.map(([k, t]) => themeCard(k, t, L.theme === k)).join('')}</div></div>
  <div class="grid g2">
   <div class="card"><h3>🪟 কার্ডের স্টাইল</h3>${segs('look', T.LOOKS, v => `${v[0]}<small>${v[1]}</small>`)}
    <h3 style="margin-top:18px">🌌 ব্যাকগ্রাউন্ড</h3>${segs('bg', T.BGS, v => `${v[0]}<small>${v[1]}</small>`)}</div>
   <div class="card"><h3>🔠 ফন্ট</h3>${segs('font', T.FONTS, (v, k) => `<span style="font-family:${v[1].replace(/"/g, "'")}">${v[0]} · Aa অআ</span>`)}
    <h3 style="margin-top:18px">🔍 লেখার সাইজ</h3>${segs('size', T.SIZES, v => v[0])}
    <h3 style="margin-top:18px">⬜ কোণা</h3>${segs('shape', T.SHAPES, v => v[0])}</div>
  </div>
  <div class="card"><h3>⚙️ আরও</h3>
   <div class="setrow"><div class="grow"><b>সময় দেখে অটো ডার্ক/লাইট</b><small>সন্ধ্যা ৭টা থেকে সকাল ৭টা ডার্ক, দিনে লাইট (বাছাই করা থিমের জোড়া)</small></div>${sw('thAuto', L.auto)}</div>
   <div class="setrow"><div class="grow"><b>কমপ্যাক্ট লেআউট</b><small>এক স্ক্রিনে বেশি তথ্য, ছোট ফাঁকা জায়গা</small></div>${sw('thDense', L.dense)}</div>
   <div class="setrow"><div class="grow"><b>🕒 ভাসমান ঘড়ি</b><small>বাংলাদেশের সঠিক সময় (সার্ভারের সাথে মেলানো), টেনে যেকোনো জায়গায় রাখা যায়, চাপলে তারিখ ও বঙ্গাব্দ</small></div>${sw('thClock', !window.SPSBClock || SPSBClock.isOn())}</div>
   <div class="setrow"><div class="grow"><b>🙈 প্রাইভেসি মোড</b><small>সব টাকার অঙ্ক ঝাপসা থাকবে (কাউকে ফোন দেখানোর সময় কাজে লাগে)</small></div>${sw('thPriv', document.documentElement.classList.contains('privacy'))}</div>
   <div class="setrow"><div class="grow"><b>কম্পন (Haptic)</b><small>বাটন চাপলে ফোন হালকা কাঁপবে</small></div>${sw('thHap', localStorage.getItem('spsb_haptic') !== '0')}</div>
   <div class="setrow"><div class="grow"><b>অ্যানিমেশন কম</b><small>পুরনো ফোনে দ্রুত চলবে</small></div>${sw('thCalm', localStorage.getItem('spsb_calm') === '1')}</div></div>`;
};
MOUNT.themes = () => {
  const v = $('#view'), T = SPSBTheme;
  const set = patch => { T.save(patch); haptic(10); syncThemes(); };
  v.querySelectorAll('[data-th]').forEach(b => b.onclick = () => set({ theme: b.dataset.th, auto: false }));
  v.querySelectorAll('[data-seg]').forEach(g => g.onclick = e => { const b = e.target.closest('[data-v]'); if (b) set({ [g.dataset.seg]: b.dataset.v }); });
  $('#thAuto').onchange = e => set({ auto: e.target.checked });
  $('#thClock').onchange = e => window.SPSBClock && SPSBClock.show(e.target.checked);
  $('#thPriv').onchange = e => window.SPSBClock && SPSBClock.privacy(e.target.checked);
  $('#thDense').onchange = e => set({ dense: e.target.checked });
  $('#thHap').onchange = e => { localStorage.setItem('spsb_haptic', e.target.checked ? '1' : '0'); haptic(20); };
  $('#thCalm').onchange = e => { localStorage.setItem('spsb_calm', e.target.checked ? '1' : '0'); document.body.classList.toggle('calm', e.target.checked); };
  $('#thRand').onclick = () => { const ks = Object.keys(T.THEMES), looks = Object.keys(T.LOOKS), bgs = Object.keys(T.BGS); const r = a => a[Math.floor(Math.random() * a.length)]; set({ theme: r(ks), look: r(looks), bg: r(bgs.slice(0, 3)), auto: false }); };
  $('#thReset').onclick = () => set(Object.assign({}, T.DEF));
};
let deferredInstall = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferredInstall = e; });
function installApp() { if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; } else modal(`<h3>📲 অ্যাপ হিসেবে রাখুন</h3><p style="margin:10px 0">অ্যান্ড্রয়েড: Chrome-এ উপরের ⋮ মেনু → <b>Install app</b> বা <b>Add to Home screen</b>।<br>আইফোন: Safari-তে শেয়ার → <b>Add to Home Screen</b>।<br><br>আলাদা APK ফাইলও আছে, Claude লিংক দিয়েছে।</p><button class="btn primary" data-close>ঠিক আছে</button>`); }

/* ---------------- global search + misc ---------------- */
$('#gsearch').addEventListener('keydown', async e => {
  if (e.key !== 'Enter') return; const q = e.target.value.trim().toLowerCase(); if (!q) return;
  const sec = Object.values(SEC).find(s => s.t.toLowerCase().includes(q) || s.id.includes(q)); if (sec) return go(sec.id);
  await loadOrders(); const o = ST.orders.find(x => (x.id + ' ' + x.phone + ' ' + x.name).toLowerCase().includes(q)); if (o) return openOrder(o.id);
  const p = ST.products.find(x => (pname(x) + ' ' + x.brand).toLowerCase().includes(q)); if (p) return editProduct(p.id);
  toast('কিছু পাওয়া যায়নি');
});
$('#orbBtn').onclick = () => { sheet(`<h2 style="margin-bottom:4px">✨ সব সেকশন</h2><p class="muted small">যেকোনো জায়গায় যান</p><button class="btn wide" id="shSearch" style="margin-top:10px;justify-content:flex-start">⌕ অর্ডার, ফোন, প্রোডাক্ট বা থিম খুঁজুন…</button>${tilesHTML()}`); const b = $('#shSearch'); if (b) b.onclick = () => { $('#sheet').classList.add('hidden'); window.openCmd && openCmd(); }; };
$('#mBrand').onclick = () => go('dashboard');
$('#bellBtn').onclick = () => go(ST.orders.some(o => o.status === 'new') ? 'orders' : ST.chats.some(c => c.unread) ? 'chat' : 'notify');
$('#fab').onclick = () => sheet(`<h2>＋ দ্রুত কাজ</h2><div class="tiles" style="margin-top:14px">
  <button class="tile" id="qO"><div class="ic">🛒</div><b>নতুন অর্ডার</b></button><button class="tile" data-go="products"><div class="ic">📦</div><b>প্রোডাক্ট</b></button>
  <button class="tile" data-go="studio"><div class="ic">🎨</div><b>পোস্টার</b></button><button class="tile" data-go="fbposts"><div class="ic">📣</div><b>ফেসবুক পোস্ট</b></button>
  <button class="tile" data-go="profit"><div class="ic">🧾</div><b>খরচ লিখুন</b></button><button class="tile" data-go="chat"><div class="ic">💬</div><b>চ্যাট</b></button></div>`) || setTimeout(() => { const q = $('#qO'); if (q) q.onclick = () => { $('#sheet').classList.add('hidden'); newOrderModal(); }; });

/* stars canvas */
(function stars() {
  const c = $('#stars'), x = c.getContext('2d'); let W, H, P = [];
  const rs = () => { W = c.width = innerWidth; H = c.height = innerHeight; P = Array.from({ length: Math.min(90, W / 12) }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.4 + .2, v: Math.random() * .25 + .05, a: Math.random() })); };
  rs(); addEventListener('resize', rs);
  if (localStorage.getItem('spsb_calm') === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const f = () => { x.clearRect(0, 0, W, H); for (const p of P) { p.y -= p.v; p.a += .02; if (p.y < 0) { p.y = H; p.x = Math.random() * W; } x.globalAlpha = .3 + Math.sin(p.a) * .3; x.fillStyle = window.SPSB_STAR || '#fff'; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill(); } requestAnimationFrame(f); };
  f();
})();


/* ---------------- Android app bridge (native SPS Admin app) ---------------- */
if (window.AndroidApp) {
  const save = (name, href) => fetch(href).then(r => r.blob()).then(b => { const fr = new FileReader(); fr.onload = () => { AndroidApp.saveBase64(name || 'smartpetshop-file', b.type || 'application/octet-stream', String(fr.result).split(',')[1]); toast('⬇️ ফোনের Download ফোল্ডারে সেভ হয়েছে'); }; fr.readAsDataURL(b); });
  const oc = HTMLAnchorElement.prototype.click;
  HTMLAnchorElement.prototype.click = function () { if (this.download && /^(data|blob):/.test(this.href)) return save(this.download, this.href); return oc.call(this); };
  document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[download]'); if (a && /^(data|blob):/.test(a.href)) { e.preventDefault(); save(a.download, a.href); } }, true);
  window.print = () => AndroidApp.print();
}

/* ---------------- auth ---------------- */
function showLogin() {
  $('#app').classList.add('hidden'); $('#login').classList.remove('hidden');
  const cfg = ST.cfg;
  const le = new URLSearchParams(location.search).get('login_error');
  if (le) { $('#lerr').textContent = le === 'notallowed' ? `এই অ্যাকাউন্টের অনুমতি নেই। ${OWNER} দিয়ে ঢুকুন।` : le === 'nosession' ? 'সার্ভারের ডেটা সেটিং (KV) চালু নেই, তাই লগইন রাখা যাচ্ছে না।' : 'লগইন হলো না, আবার চেষ্টা করুন (' + le + ')'; history.replaceState(null, '', location.pathname + location.hash); }
  if (cfg.google) {
    $('#pwbox').classList.add('hidden');
    const app = !!window.AndroidApp || /SPSAdminApp/.test(navigator.userAgent);
    $('#gbox').innerHTML = `<a class="gbtn" href="/api/auth/start"><span class="gic"><svg viewBox="0 0 48 48" width="22" height="22"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.6 13.3l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.4 5.7c4.3-4 6.9-9.9 6.9-17.1z"/><path fill="#FBBC05" d="M10.5 28.5c-.5-1.4-.8-2.9-.8-4.5s.3-3.1.8-4.5l-7.9-6.2C.9 16.6 0 20.2 0 24s.9 7.4 2.6 10.7l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.4-5.7c-2.1 1.4-4.8 2.2-8.5 2.2-6.3 0-11.6-4.2-13.5-10l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg></span>Google দিয়ে ঢুকুন</a>`;
    $('#gbox a').onclick = async e => {
      e.preventDefault();
      const a = e.currentTarget; if (a.classList.contains('busy')) return;
      a.classList.add('busy'); $('#lerr').textContent = '⏳ Google খুলছে…';
      let code = '';
      if (app) { // the app opens Google in the phone's browser and then collects the session with this one-time code
        code = [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('');
        localStorage.setItem('spsb_handoff', JSON.stringify({ code, t: Date.now() }));
      }
      let url = '/api/auth/start' + (code ? '?app=' + code : '');
      try { const j = await fetch('/api/auth/prepare', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ app: code }) }).then(r => r.json()); if (j.ok && j.url) url = j.url; } catch (err) {}
      location.href = url;
      // If nothing happens (some phones), offer a direct link the user can tap.
      setTimeout(() => {
        a.classList.remove('busy');
        $('#lerr').innerHTML = (app ? 'ব্রাউজারে লগইন শেষ করে এই অ্যাপে ফিরে আসুন।<br>' : '') + `Google খুলছে না? <a href="${esc(url)}" style="color:#ffd76a;text-decoration:underline;font-weight:700">এখানে চাপুন</a>`;
      }, 4000);
    };
    if (app) claimLogin();
  } else {
    $('#gbox').innerHTML = '<button class="btn wide" disabled style="opacity:.6">🔐 Google দিয়ে লগইন (সেটআপ বাকি)</button>';
    $('#pwbox').classList.remove('hidden');
  }
}
// Android app: after sign-in in the browser, pick up the session parked under our one-time code.
let claimTimer;
async function claimLogin() {
  let h; try { h = JSON.parse(localStorage.getItem('spsb_handoff') || 'null'); } catch (e) {}
  if (!h || Date.now() - h.t > 10 * 60e3) { localStorage.removeItem('spsb_handoff'); return; }
  try {
    const j = await fetch('/api/auth/claim', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: h.code }) }).then(r => r.json());
    if (j.ok) { localStorage.removeItem('spsb_handoff'); clearTimeout(claimTimer); toast('✅ লগইন হয়েছে'); location.replace('/admin/'); return; }
  } catch (e) {}
  clearTimeout(claimTimer); claimTimer = setTimeout(claimLogin, 2500);
}
window.spsbClaim = () => { if (!$('#login').classList.contains('hidden')) claimLogin(); };
document.addEventListener('visibilitychange', () => { if (!document.hidden) window.spsbClaim(); });
async function onGoogle(resp) {
  $('#lerr').textContent = '⏳ লগইন হচ্ছে…';
  try { const r = await fetch('/api/auth/google', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ credential: resp.credential }) }); const j = await r.json();
    if (!j.ok) { $('#lerr').textContent = j.error === 'not allowed' ? `${j.email} অ্যাকাউন্টের অনুমতি নেই। ${OWNER} দিয়ে ঢুকুন।` : 'লগইন হলো না, আবার চেষ্টা করুন'; if (window.google) google.accounts.id.disableAutoSelect(); return; }
    ST.user = j.user; $('#lerr').textContent = ''; start();
  } catch (e) { $('#lerr').textContent = 'নেটওয়ার্ক সমস্যা'; }
}
$('#pwBtn').onclick = async () => { const r = await fetch('/api/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: $('#pw').value }) }); const j = await r.json().catch(() => ({})); if (j.ok) { ST.user = j.user; start(); } else $('#lerr').textContent = 'পাসওয়ার্ড ভুল'; };
$('#pw').onkeydown = e => { if (e.key === 'Enter') $('#pwBtn').click(); };
async function logout() { await fetch('/api/logout', { method: 'POST' }); if (window.google && google.accounts) google.accounts.id.disableAutoSelect(); sessionStorage.removeItem('spsb_unlocked'); location.reload(); }
let polling;
async function start() {
  $('#login').classList.add('hidden');
  ST.siteP = loadSite(); // views wait for it themselves, so the dashboard can start loading at the same time
  buildNav(); $('#app').classList.remove('hidden');
  if (needLock()) showLock();
  go(location.hash.slice(1) || 'dashboard');
  clearInterval(polling); setTimeout(poll, 6000); polling = setInterval(poll, 20000);
}
(async function boot() {
  setTheme(localStorage.getItem('spsb_theme') || 'dark');
  if (localStorage.getItem('spsb_calm') === '1') document.body.classList.add('calm');
  const [cfg, me] = await Promise.all([fetch('/api/config').then(r => r.json()).catch(() => ({})), fetch('/api/me', { credentials: 'same-origin' }).then(r => r.ok ? r.json() : null).catch(() => null)]);
  ST.cfg = cfg;
  if (me && me.ok) { ST.user = me.user; start(); } else showLogin();
})();
window.SPSB = { ST, api, store, saveSite, toast, modal, closeModal, busy, esc, money, pname, imgUrl, resizeImage, slug, go, SITE };
