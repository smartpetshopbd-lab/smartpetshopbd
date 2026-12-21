/* AI content studio: the AI researches and writes viral, fact-checked story posts about cats and animals.
   Shows a live work log (what it picked, which sources it read, the fact-check), drafts and posted posts. */
(() => {
  const KINDS = { day: '📅 দিবস', story: '🐾 বিখ্যাত বিড়াল', myth: '🌙 রহস্য ও লোককথা', science: '🔬 বিড়ালের আচরণ', fun: '😹 মজা ও মিম', animal: '🐶 বিখ্যাত প্রাণী' };
  const ST2 = { draft: ['📝 ড্রাফট', ''], posted: ['🚀 পোস্ট হয়েছে', 't-delivered'], failed: ['❌ যায়নি', 't-rejected'] };
  const tm = t => new Date(t).toLocaleString('bn-BD', { timeZone: 'Asia/Dhaka', hour: 'numeric', minute: '2-digit', day: 'numeric', month: 'short' });
  const tOnly = t => new Date(t).toLocaleTimeString('bn-BD', { timeZone: 'Asia/Dhaka', hour: 'numeric', minute: '2-digit' });
  let C = null, timer = null; const tried = new Set();
  const load = async () => (C = await api('content'));
  const logHtml = L => L.length ? L.map(x => `<div class="clog"><i>${esc(x.icon)}</i><div><span>${esc(x.text)}</span>${x.url ? ` <a href="${esc(x.url)}" target="_blank" rel="noopener">উৎস ↗</a>` : ''}<small>${tOnly(x.t)} · ${ago(x.t)}</small></div></div>`).join('')
    : '<p class="muted small">এখনো কোনো কাজ হয়নি। "✨ নতুন পোস্ট বানাও" চাপলে এখানে প্রতিটা ধাপ লাইভ দেখাবে।</p>';
  const postCard = p => `<div class="cpost" data-cp="${esc(p.id)}">
     <div class="cimg">${p.card ? `<img loading="lazy" src="..${esc(p.card)}" alt="">` : `<div class="cph"><span>🎨</span><small>কার্ড বানানো হচ্ছে…</small></div>`}<span class="tag ${ST2[p.status] ? ST2[p.status][1] : ''}">${ST2[p.status] ? ST2[p.status][0] : esc(p.status)}</span></div>
     <div class="cb"><small class="muted">${esc(p.kindBn || '')} · ${tm(p.t)}</small><b>${esc(String(p.title).replace('|', ' '))}</b>
      <small class="muted">${p.check && p.check.score ? '✅ ফ্যাক্ট-চেক ' + p.check.score + '/10 · ' : '✅ ফ্যাক্ট-চেক পাস · '}${(p.facts || []).filter(f => f.ok).length}টা তথ্য উৎসের সাথে মিলেছে</small>
      <div class="row" style="margin-top:8px"><button class="btn sm" data-cv="${esc(p.id)}">👁️ দেখুন</button>${p.status !== 'posted' ? `<button class="btn sm primary" data-cpost="${esc(p.id)}" ${p.card ? '' : 'disabled'}>🚀 পোস্ট</button>` : p.fb && p.fb.id ? `<a class="btn sm" target="_blank" href="https://facebook.com/${esc(p.fb.id)}">📘 দেখুন</a>` : ''}<button class="btn sm" data-cdel="${esc(p.id)}">🗑️</button></div></div></div>`;

  VIEWS.content = async () => {
    await load();
    if (C.noDb) return `<div class="card"><h3>📰 AI কনটেন্ট স্টুডিও</h3><p class="muted">ডাটাবেস (D1) সংযুক্ত নেই।</p></div>`;
    const c = C.cfg, slots = c.times.slice(0, c.perDay), drafts = C.posts.filter(p => p.status === 'draft'), posted = C.posts.filter(p => p.status === 'posted');
    return `<div class="rbhero ${c.on ? '' : 'off'} cshero">
      <div class="cbrain">🧠</div>
      <div><h2 style="margin-bottom:4px">${c.on ? 'AI কনটেন্ট স্টুডিও চালু 🟢' : 'AI কনটেন্ট স্টুডিও (অটো পোস্ট বন্ধ) ⏸️'}</h2>
       <p class="muted">AI নিজে বিষয় খোঁজে, Wikipedia থেকে তথ্য পড়ে, গল্পের মতো ভাইরাল বাংলা পোস্ট লেখে, আরেকটা AI দিয়ে ফ্যাক্ট-চেক করায়, তারপর ফটো কার্ড বানিয়ে ${c.on ? `প্রতিদিন ${c.perDay}টা পোস্ট ফেসবুকে দেয়।` : 'ড্রাফট রাখে। অটো পোস্ট চালু করলে প্রতিদিন নিজে পোস্ট দেবে।'}</p>
       <div class="slots">${slots.map(s => `<div class="slot ${C.done[s] ? 'done' : ''}"><b>🕒 ${s}</b><small>${C.done[s] ? (C.done[s].ok ? '✅ পোস্ট হয়েছে' : '⚠️ হয়নি') : c.on ? 'অপেক্ষায়' : 'বন্ধ'}</small></div>`).join('')}
        <div class="slot"><b>${C.today ? '🎉 আজ' : '📅 পরের দিবস'}</b><small>${esc((C.today || C.nextDay || {}).bn || '')}${C.today ? '' : C.nextDay ? ' · ' + esc(C.nextDay.d.split('-').reverse().join('/')) : ''}</small></div></div></div>
      <div style="text-align:center"><div class="bigsw ${c.on ? 'on' : ''}" id="csOn" role="switch" aria-checked="${c.on}"><i>${c.on ? 'ON' : 'OFF'}</i></div><small class="muted">অটো পোস্ট</small></div></div>
     <div class="grid g3">${stat('📝', drafts.length, 'ড্রাফট (দেখে পোস্ট করুন)', 'var(--gold)')}${stat('🚀', posted.length, 'পোস্ট হয়েছে', 'var(--teal)')}${stat('🧠', C.ai.used, 'আজকের AI ক্রেডিট (১০,০০০-এর মধ্যে)', 'var(--vio)')}</div>
     <div class="grid g2">
      <div class="card"><h3>🔴 লাইভ কাজের খাতা <span class="r">AI এখন কী করছে</span></h3><div class="clogs" id="csLog">${logHtml(C.log)}</div></div>
      <div class="card"><h3>✨ নতুন পোস্ট</h3>
       <label>কোন ধরনের পোস্ট</label><select id="csKind"><option value="">AI নিজে বাছবে (সবচেয়ে ভালো)</option>${Object.entries(KINDS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select>
       <button class="btn primary" id="csMake" style="width:100%;margin-top:10px;padding:14px">✨ নতুন পোস্ট বানাও</button>
       <p class="muted small" style="margin-top:6px">১-২ মিনিট লাগে। বিষয় বাছা থেকে ফ্যাক্ট-চেক পর্যন্ত প্রতিটা ধাপ বাঁ পাশের খাতায় দেখা যাবে।</p>
       <h3 style="margin-top:18px">⚙️ সেটিং</h3>
       <div class="fields"><div><label>দিনে কয়টা পোস্ট</label><select id="csN">${[1, 2, 3].map(n => `<option ${n === c.perDay ? 'selected' : ''}>${n}</option>`).join('')}</select></div></div>
       <label>পোস্টের সময় (ঢাকা)</label><div class="row">${[0, 1, 2].map(i => `<input type="time" data-cti="${i}" value="${c.times[i]}" style="width:auto">`).join('')}</div>
       <label>কোন কোন বিষয়ে পোস্ট হবে</label><div class="chips" id="csKinds">${Object.entries(KINDS).map(([k, v]) => `<button class="chip ${c.kinds.includes(k) ? 'on' : ''}" data-ck="${k}">${v}</button>`).join('')}</div>
       <div class="setrow"><div class="grow"><b>📘 ফেসবুক পেজে পোস্ট</b><small>অটো পোস্ট চালু থাকলে নির্দিষ্ট সময়ে পেজে যাবে</small></div>${sw('csFb', c.fb)}</div>
       <button class="btn" id="csSave" style="margin-top:10px">💾 সেটিং সেভ</button></div></div>
     <div class="card"><h3>📰 পোস্টগুলো <span class="r">${C.posts.length}টা</span></h3><div class="cposts">${C.posts.map(postCard).join('') || empty('📰', 'এখনো কোনো পোস্ট নেই। "✨ নতুন পোস্ট বানাও" চাপুন।')}</div></div>`;
  };
  // admin-made drafts get their photo card drawn here in the browser
  async function ensureCards() {
    if (!window.SPSBCard) return;
    let made = 0;
    for (const p of C.posts.filter(p => !p.card && p.status === 'draft' && !tried.has(p.id)).slice(0, 3)) {
      tried.add(p.id);
      try {
        const cv = document.createElement('canvas');
        await SPSBCard.render(cv, { img: p.img ? '..' + p.img : '', title: p.title, kicker: p.kicker, credit: p.imgCredit === 'AI' ? 'ছবি: AI' : p.imgCredit ? 'ছবি: ' + p.imgCredit : '', logo: '../assets/logo-sm.webp' });
        await api('content', { body: { action: 'card', id: p.id, image: cv.toDataURL('image/jpeg', 0.92) } }); made++;
      } catch (e) { console.warn('card', e); }
    }
    return made;
  }
  function view(p) {
    modal(`<div class="between"><h3>${esc(p.kindBn || '')} · ${esc(String(p.title).replace('|', ' '))}</h3><button class="ibtn" data-close>✕</button></div>
     <div class="grid g2" style="margin-top:10px">${p.card ? `<img src="..${esc(p.card)}" style="width:100%;border-radius:16px" alt="">` : '<div class="cph" style="min-height:300px"><span>🎨</span></div>'}
      <div><label>কার্ডের শিরোনাম (দুই অংশ | দিয়ে আলাদা)</label><input id="cvT" value="${esc(p.title)}">
       <label>ফেসবুক ক্যাপশন</label><textarea id="cvC" style="min-height:260px">${esc(p.caption)}</textarea>
       <div class="note info" style="margin-top:10px"><b>🔎 কোথা থেকে তথ্য নেওয়া:</b><br>${(p.sources || []).map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)} ↗</a>`).join('<br>')}
        <br><b style="display:block;margin-top:8px">✅ যাচাই করা তথ্য:</b>${(p.facts || []).map(f => `<div class="small" style="margin-top:4px">${f.ok ? '✅' : '⚠️'} ${esc(f.bn)}<br><i class="muted">"${esc(f.quote)}"</i></div>`).join('')}
        ${p.check ? `<div class="small" style="margin-top:6px">🧪 দ্বিতীয় AI-এর ফ্যাক্ট-চেক: ${p.check.ok ? 'পাস' : 'সমস্যা'}${p.check.score ? ' · ' + p.check.score + '/10' : ''}${(p.check.problems || []).length ? ' · ' + esc(p.check.problems.join('; ')) : ''}</div>` : ''}</div>
       <div class="row" style="margin-top:12px"><button class="btn" id="cvSave">💾 সেভ</button>${p.status !== 'posted' ? `<button class="btn primary" id="cvPost" ${p.card ? '' : 'disabled'}>🚀 ফেসবুকে পোস্ট</button>` : ''}<button class="btn" id="cvCopy">📋 কপি</button>${p.card ? `<a class="btn" download="story-${esc(p.id)}.jpg" href="..${esc(p.card)}">⬇️</a>` : ''}</div></div></div>`, el => {
      $('#cvCopy', el).onclick = () => { navigator.clipboard && navigator.clipboard.writeText($('#cvC', el).value); toast('📋 কপি হয়েছে'); };
      $('#cvSave', el).onclick = async e => { busy(e.target, true); const tChanged = $('#cvT', el).value !== p.title;
        try { await api('content', { body: { action: 'edit', id: p.id, title: $('#cvT', el).value, caption: $('#cvC', el).value, resetCard: tChanged } }); toast('✅ সেভ হয়েছে' + (tChanged ? ', কার্ড নতুন করে বানানো হচ্ছে' : '')); closeModal(); go('content'); } catch (er) { toast('❌ ' + er.message); busy(e.target, false); } };
      const pb = $('#cvPost', el); if (pb) pb.onclick = () => postIt(p.id, pb);
    });
  }
  async function postIt(id, btn) {
    if (!confirm('এই পোস্টটা এখনই ফেসবুক পেজে যাবে। ঠিক আছে?')) return;
    busy(btn, true);
    try { await api('content', { body: { action: 'post', id } }); toast('🚀 ফেসবুকে পোস্ট হয়েছে', 4000); closeModal(); go('content'); }
    catch (e) { toast('❌ ' + e.message, 6000); busy(btn, false); }
  }
  MOUNT.content = v => {
    if (!C || C.noDb) return;
    clearInterval(timer);
    timer = setInterval(async () => { if (ST.cur !== 'content') return clearInterval(timer); try { const j = await api('content'); C = j; const l = $('#csLog'); if (l) l.innerHTML = logHtml(j.log); } catch (e) {} }, 15000);
    ensureCards().then(n => { if (n && ST.cur === 'content') go('content'); });
    $('#csOn', v).onclick = async e => {
      const on = !C.cfg.on;
      if (on && !confirm('অটো পোস্ট চালু করলে AI প্রতিদিন নির্দিষ্ট সময়ে নিজে ফেসবুক পেজে পোস্ট করবে। চালু করবেন?')) return;
      e.currentTarget.classList.toggle('on', on);
      try { await api('content', { body: { action: 'save', cfg: { ...C.cfg, on } } }); toast(on ? '🟢 অটো পোস্ট চালু হলো' : '⏸️ অটো পোস্ট বন্ধ হলো'); go('content'); } catch (er) { toast('❌ ' + er.message); }
    };
    $('#csKinds', v).onclick = e => { const b = e.target.closest('[data-ck]'); if (b) b.classList.toggle('on'); };
    $('#csSave', v).onclick = async e => {
      busy(e.target, true);
      const cfg = { ...C.cfg, perDay: +$('#csN', v).value, times: $$('[data-cti]', v).map(i => i.value), kinds: $$('#csKinds .chip.on', v).map(b => b.dataset.ck), fb: $('#csFb', v).checked };
      try { await api('content', { body: { action: 'save', cfg } }); toast('✅ সেভ হয়েছে'); go('content'); } catch (er) { toast('❌ ' + er.message); busy(e.target, false); }
    };
    $('#csMake', v).onclick = async e => {
      const btn = e.target; busy(btn, true); btn.textContent = '🧠 AI কাজ করছে… খাতায় দেখুন';
      const poll = setInterval(async () => { try { const j = await api('content'); const l = $('#csLog'); if (l) l.innerHTML = logHtml(j.log); } catch (er) {} }, 4000);
      try { await api('content', { body: { action: 'make', kind: $('#csKind', v).value } }); toast('📝 নতুন ড্রাফট তৈরি!', 4000); go('content'); }
      catch (er) { toast('❌ ' + er.message, 6000); busy(btn, false); btn.textContent = '✨ নতুন পোস্ট বানাও'; }
      clearInterval(poll);
    };
    v.onclick = e => {
      const vb = e.target.closest('[data-cv]'); if (vb) { const p = C.posts.find(x => x.id === vb.dataset.cv); return p && view(p); }
      const pb = e.target.closest('[data-cpost]'); if (pb) return postIt(pb.dataset.cpost, pb);
      const db = e.target.closest('[data-cdel]'); if (db) { if (!confirm('পোস্টটা মুছে দেবেন?')) return; return api('content', { body: { action: 'del', id: db.dataset.cdel } }).then(() => { toast('🗑️ মুছে দেওয়া হলো'); go('content'); }).catch(er => toast('❌ ' + er.message)); }
    };
  };
})();
