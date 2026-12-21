/* Smart Pet Shop BD admin — AI training section + floating AI credit assistant ("Mitu").
   Loaded after app.js / ops.js; uses their shared helpers (VIEWS, MOUNT, api, esc, toast, go, $ …). */
(function () {
  /* =================== AI TRAINING =================== */
  let TR = null;
  const faqRow = (f, i) => `<div class="faqr" data-fi="${i}">
      <div class="faqh"><b>#${i + 1}</b><span class="sp"></span><button class="ibtn sm" data-fdel="${i}" title="মুছুন">🗑️</button></div>
      <label>কাস্টমার কী জিজ্ঞেস করে</label><input data-f="q" value="${esc(f.q || '')}" placeholder="যেমন: আজকে অর্ডার দিলে কবে পাব?">
      <label>উত্তর (রোবট/AI এভাবে বলবে)</label><textarea data-f="a" style="min-height:64px">${esc(f.a || '')}</textarea>
      <label>চেনার শব্দ, কমা দিয়ে (রোবটের জন্য)</label><input data-f="k" value="${esc(f.k || '')}" placeholder="কবে পাব, kobe pabo, delivery time">
    </div>`;
  VIEWS.training = async () => {
    const j = await api('train'); TR = j.train; TR.faq = TR.faq || [];
    return `<div class="note info">🎓 এখানে যা শেখাবেন, ওয়েবসাইট চ্যাটের AI আর রোবট সেভাবেই উত্তর দেবে। পোস্টারের হেডলাইনও এখানকার উদাহরণ দেখে লিখবে। দোকানের ফোন, ঠিকানা, ডেলিভারি চার্জ, পেমেন্ট আর সব প্রোডাক্টের দাম-স্টক AI নিজেই জানে।</div>
    <div class="ais">
      <div>
        <div class="card"><h3>💬 ওয়েবসাইট চ্যাটে অটো-উত্তর</h3>
          <div class="setrow"><div class="grow"><b>🤖 অটো-উত্তর চালু</b><small>কাস্টমার লিখলেই সাথে সাথে উত্তর যাবে</small></div>${sw('trOn', TR.chatOn)}</div>
          <div class="setrow"><div class="grow"><b>🧠 AI দিয়ে উত্তর</b><small>${j.ai ? 'AI চালু আছে। ক্রেডিট শেষ হলে রোবট নিজে উত্তর দেবে' : 'AI জোড়া না থাকায় এখন রোবট উত্তর দিচ্ছে'}</small></div>${sw('trAi', TR.chatAi)}</div>
          <div class="setrow"><div class="grow"><b>🤫 হাতে উত্তর দিলে AI কত মিনিট চুপ থাকবে</b><small>আপনি নিজে কথা বললে মাঝখানে AI ঢুকবে না</small></div><input id="trQuiet" type="number" min="0" max="240" value="${+TR.quietMin || 0}" style="width:90px"></div>
        </div>
        <div class="card"><h3>🧪 টেস্ট করুন <span class="r">কাস্টমার সেজে প্রশ্ন করুন</span></h3>
          <div class="row"><input id="trQ" placeholder="যেমন: Smartheart 3kg এর দাম কত? ঢাকার বাইরে ডেলিভারি কত দিন?" style="flex:1"><button class="btn primary" id="trTest">জিজ্ঞেস করুন</button></div>
          <div id="trAns" style="margin-top:10px"></div>
        </div>
        <div class="card"><h3>🏪 দোকান সম্পর্কে আরও কিছু <span class="r">AI মনে রাখবে</span></h3>
          <textarea id="trExtra" style="min-height:120px" placeholder="যেমন: শুক্রবার বিকেল ৩টা থেকে খোলা। পার্কিং আছে। কুকুরের খাবারও অর্ডারে আনিয়ে দেই।">${esc(TR.extra || '')}</textarea>
          <label>কথা বলার ধরন</label><input id="trBrand" value="${esc(TR.brand || '')}">
          <label>পোস্টারের হেডলাইনের উদাহরণ (প্রতি লাইনে একটা)</label><textarea id="trStyle" style="min-height:90px" placeholder="প্রতিটা বাটিতে ভরপুর পুষ্টি&#10;আসল টুনার স্বাদ, প্রতিদিন">${esc(TR.style || '')}</textarea>
        </div>
      </div>
      <div>
        <div class="card"><h3>❓ সাধারণ প্রশ্ন-উত্তর <span class="r">${TR.faq.length}টা</span></h3>
          <p class="muted small" style="margin-bottom:8px">কাস্টমাররা প্রায়ই যা জিজ্ঞেস করে, তার উত্তর লিখে রাখুন। AI ক্রেডিট শেষ হলেও রোবট "চেনার শব্দ" মিলিয়ে এই উত্তর দেবে।</p>
          <div id="trFaq">${TR.faq.map(faqRow).join('')}</div>
          <div class="row" style="margin-top:10px"><button class="btn" id="trAdd">＋ নতুন প্রশ্ন</button><span class="sp"></span><button class="btn" id="trIdeas">💡 আরও উদাহরণ</button></div>
        </div>
        <button class="btn primary wide" id="trSave">💾 সব সেভ করুন</button>
      </div>
    </div>`;
  };
  const IDEAS = [
    { q: 'আজকে অর্ডার দিলে কবে পাব?', a: 'ঢাকা সিটিতে সাধারণত ১-২ দিন, ঢাকার বাইরে ২-৪ দিনে পৌঁছে যায়। 🚚', k: 'কবে পাব, কবে পাবো, kobe pabo, কতদিন' },
    { q: 'বিড়ালছানার জন্য কোন খাবার ভালো?', a: 'বিড়ালছানার জন্য "Kitten" লেখা খাবার নিন, যেমন Reflex Plus Kitten বা Royal Canin Kitten। বয়স আর ওজন জানালে আমরা ঠিকটা বেছে দেব। 🐱', k: 'kitten, ছানা, বাচ্চা বিড়াল, বাচ্চার খাবার' },
    { q: 'দোকানে এসে কেনা যাবে?', a: 'আমরা শুধু হোম ডেলিভারি করি, সরাসরি দোকান নেই। অর্ডার দিলে আপনার ঠিকানায় পৌঁছে দেব, প্রোডাক্ট হাতে পেয়ে টাকা দেবেন।', k: 'দোকানে আসা, এসে নিব, shop visit, সরাসরি' },
    { q: 'হোলসেল বা বেশি নিলে ছাড় আছে?', a: 'বেশি পরিমাণে নিলে বিশেষ দাম দিতে পারি। কোন প্রোডাক্ট কতটা লাগবে লিখুন, আমাদের টিম জানাবে।', k: 'হোলসেল, wholesale, পাইকারি, বেশি নিলে' },
  ];
  function readForm(v) {
    const faq = $$('.faqr', v).map(r => ({ q: $('[data-f=q]', r).value.trim(), a: $('[data-f=a]', r).value.trim(), k: $('[data-f=k]', r).value.trim() }));
    return { chatOn: $('#trOn').checked, chatAi: $('#trAi').checked, quietMin: +$('#trQuiet').value || 0, extra: $('#trExtra').value, brand: $('#trBrand').value, style: $('#trStyle').value, faq };
  }
  MOUNT.training = v => {
    const redraw = () => { $('#trFaq', v).innerHTML = TR.faq.map(faqRow).join(''); };
    v.addEventListener('click', e => {
      const d = e.target.closest('[data-fdel]'); if (d) { TR = Object.assign(TR, readForm(v)); TR.faq.splice(+d.dataset.fdel, 1); redraw(); }
    });
    $('#trAdd', v).onclick = () => { TR = Object.assign(TR, readForm(v)); TR.faq.push({ q: '', a: '', k: '' }); redraw(); const l = $$('.faqr', v).pop(); l && l.scrollIntoView({ behavior: 'smooth', block: 'center' }); };
    $('#trIdeas', v).onclick = () => { TR = Object.assign(TR, readForm(v)); const have = new Set(TR.faq.map(f => f.q)); IDEAS.forEach(f => have.has(f.q) || TR.faq.push({ ...f })); redraw(); toast('💡 উদাহরণ যোগ হয়েছে, দরকার হলে বদলে সেভ করুন'); };
    $('#trSave', v).onclick = async e => {
      busy(e.target, true);
      try { const j = await api('train', { body: { action: 'save', train: readForm(v) } }); TR = j.train; toast('✅ AI নতুন করে শিখে নিয়েছে'); } catch (err) { toast('❌ ' + err.message); }
      busy(e.target, false);
    };
    $('#trTest', v).onclick = async e => {
      const q = $('#trQ').value.trim(); if (!q) return toast('একটা প্রশ্ন লিখুন');
      busy(e.target, true); $('#trAns').innerHTML = '<div class="skel" style="height:70px"></div>';
      try {
        const j = await api('train', { body: { action: 'test', q } });
        const main = j.reply;
        $('#trAns').innerHTML = `${main ? `<div class="msg shop" style="max-width:100%"><b class="botl">${main.bot === 'ai' ? '🧠 AI এভাবে উত্তর দেবে' : '🦾 রোবট এভাবে উত্তর দেবে'}</b>${esc(main.text)}</div>` : '<p class="muted small">অটো-উত্তর এখন বন্ধ</p>'}
          ${main && main.bot === 'ai' ? `<details style="margin-top:8px"><summary class="muted small">ক্রেডিট শেষ হলে রোবট যা বলবে</summary><div class="msg shop" style="max-width:100%;margin-top:6px">${esc(j.robot)}</div></details>` : ''}`;
        window.AIGirl && window.AIGirl.refresh();
      } catch (err) { $('#trAns').innerHTML = '<p class="muted small">❌ ' + esc(err.message) + '</p>'; }
      busy(e.target, false);
    };
  };

  /* =================== FLOATING AI CREDIT ASSISTANT =================== */
  const GIRL = `<svg viewBox="0 0 100 100" class="gsvg" aria-hidden="true">
    <defs><linearGradient id="gHair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a2a5e"/><stop offset="1" stop-color="#2a1338"/></linearGradient>
      <linearGradient id="gSkin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2cf"/><stop offset="1" stop-color="#f6c3a6"/></linearGradient>
      <linearGradient id="gTop" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff3d8b"/><stop offset="1" stop-color="#8b5cff"/></linearGradient></defs>
    <g class="g-body"><path d="M22 100 Q24 76 50 74 Q76 76 78 100Z" fill="url(#gTop)"/><path d="M44 74 L50 82 L56 74" fill="#ffe2cf"/></g>
    <g class="g-head">
      <path class="g-hairback" d="M24 50 Q20 22 50 18 Q80 22 76 50 Q78 70 70 78 L30 78 Q22 70 24 50Z" fill="url(#gHair)"/>
      <ellipse cx="50" cy="50" rx="21" ry="23" fill="url(#gSkin)"/>
      <path d="M28 46 Q30 24 50 23 Q72 24 72 46 Q64 34 52 33 Q44 40 28 46Z" fill="url(#gHair)"/>
      <g class="g-eyes"><ellipse cx="42" cy="51" rx="3.2" ry="4" fill="#2a1338"/><ellipse cx="58" cy="51" rx="3.2" ry="4" fill="#2a1338"/><circle cx="43.2" cy="49.6" r="1.1" fill="#fff"/><circle cx="59.2" cy="49.6" r="1.1" fill="#fff"/></g>
      <ellipse cx="36" cy="58" rx="3.6" ry="2.2" fill="#ff8fb3" opacity=".55"/><ellipse cx="64" cy="58" rx="3.6" ry="2.2" fill="#ff8fb3" opacity=".55"/>
      <path class="g-mouth" d="M45 61 Q50 65.5 55 61" stroke="#c2456f" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M27 50 Q26 30 50 28 Q74 30 73 50" stroke="#f7c64b" stroke-width="3" fill="none"/>
      <rect x="22" y="46" width="8" height="13" rx="4" fill="#f7c64b"/><rect x="70" y="46" width="8" height="13" rx="4" fill="#f7c64b"/>
      <path d="M74 58 Q74 68 62 68" stroke="#f7c64b" stroke-width="2" fill="none"/><circle cx="61" cy="68" r="2.4" fill="#2ee6c1" class="g-mic"/>
      <g class="g-bow"><path d="M60 24 l9 -6 l1 10z M60 24 l-2 -10 l9 4z" fill="#ff3d8b"/><circle cx="61" cy="23" r="2.2" fill="#ffd1e3"/></g>
    </g>
    <g class="g-spark"><path d="M86 18 l2 5 l5 2 l-5 2 l-2 5 l-2 -5 l-5 -2 l5 -2z" fill="#f7c64b"/></g>
  </svg>`;
  let A = null, timer = null;
  const fmtK = n => n >= 1000 ? (n / 1000).toFixed(n >= 9950 ? 0 : 1) + 'k' : String(Math.round(n));
  const bn = n => Math.round(n).toLocaleString('en-IN');
  function level(left, limit) { const p = left / limit; return p > 0.5 ? 'ok' : p > 0.2 ? 'mid' : 'low'; }
  function draw() {
    const el = document.getElementById('aiGirl'); if (!el || !A) return;
    const left = Math.max(0, A.limit - A.used), p = Math.max(0, Math.min(1, left / A.limit)), lv = A.on ? level(left, A.limit) : 'off';
    el.dataset.lv = lv;
    el.style.setProperty('--p', (p * 100).toFixed(1));
    el.querySelector('.gnum').textContent = A.on ? fmtK(left) : 'বন্ধ';
    el.title = A.on ? `আজ AI ক্রেডিট বাকি ${bn(left)} / ${bn(A.limit)}` : 'AI এখনো জোড়া হয়নি';
    const pop = document.getElementById('aiPop'); if (pop && !pop.classList.contains('hidden')) pop.innerHTML = popHTML();
  }
  function resetIn() { const now = new Date(), r = new Date(now); r.setUTCHours(24, 0, 0, 0); const m = Math.round((r - now) / 60e3); return `${Math.floor(m / 60)} ঘণ্টা ${m % 60} মিনিট`; }
  function popHTML() {
    const left = Math.max(0, A.limit - A.used), pct = Math.min(100, A.used / A.limit * 100), lv = A.on ? level(left, A.limit) : 'off';
    const msg = { ok: '✅ আজকের জন্য যথেষ্ট ক্রেডিট আছে', mid: '🙂 অর্ধেকের কম বাকি, তবু চলবে', low: '⚠️ ক্রেডিট কম! শেষ হলে রোবট নিজে টেমপ্লেট দিয়ে কাজ চালাবে, টাকা কাটবে না', off: '🔌 AI এখনো জোড়া হয়নি, রোবট টেমপ্লেট দিয়ে চলছে' }[lv];
    return `<div class="between"><b>🧠 আমি মিতু, আপনার AI সহকারী</b><button class="ibtn sm" data-aiclose>✕</button></div>
      <div class="apnum"><b>${A.on ? bn(left) : '—'}</b><small>/ ${bn(A.limit)} আজ বাকি</small></div>
      <div class="meter"><i style="width:${pct}%"></i></div>
      <p class="aplv ${lv}">${msg}</p>
      <div class="apgrid"><div><b>${A.text || 0}</b><small>📝 লেখা</small></div><div><b>${A.img || 0}</b><small>🎨 ছবি</small></div><div><b>${A.chat || 0}</b><small>💬 চ্যাট উত্তর</small></div></div>
      <p class="muted small">আবার ফ্রি ${bn(A.limit)} আসবে ${resetIn()} পর (সকাল ৬টায়)</p>
      <div class="row" style="margin-top:8px"><button class="btn sm primary" data-go="assistant">✨ পোস্টার বানাও</button><button class="btn sm" data-go="training">🎓 শেখাও</button><button class="btn sm" data-go="aicredit">বিস্তারিত</button></div>`;
  }
  async function refresh() {
    try { const a = await api('ai'); A = a; draw(); } catch (e) {}
  }
  function mountGirl() {
    if (document.getElementById('aiGirl')) return;
    document.getElementById('app').insertAdjacentHTML('beforeend', `<button id="aiGirl" class="aigirl" aria-label="AI ক্রেডিট"><span class="gring"></span><span class="gface">${GIRL}</span><span class="gnum">…</span></button><div id="aiPop" class="aipop glass hidden"></div>`);
    const el = document.getElementById('aiGirl'), pop = document.getElementById('aiPop');
    el.onclick = () => { if (!A) return; pop.innerHTML = popHTML(); pop.classList.toggle('hidden'); };
    pop.addEventListener('click', e => { if (e.target.closest('[data-aiclose]') || e.target.closest('[data-go]')) pop.classList.add('hidden'); });
    document.addEventListener('click', e => { if (!pop.classList.contains('hidden') && !e.target.closest('#aiPop') && !e.target.closest('#aiGirl')) pop.classList.add('hidden'); });
    refresh(); clearInterval(timer); timer = setInterval(refresh, 45000);
    // refresh right after any AI work in the admin
    const orig = window.api; if (typeof orig === 'function' && !orig._aiw) { const w = async (path, o) => { const r = await orig(path, o); if (o && o.body && /^(ai|robot|train)/.test(path)) setTimeout(refresh, 600); return r; }; w._aiw = true; try { api = w; } catch (e) {} }
  }
  // wait until the user is signed in and the app is visible
  const iv = setInterval(() => { const app = document.getElementById('app'); if (app && !app.classList.contains('hidden') && window.SPSB && window.SPSB.ST.user) { clearInterval(iv); mountGirl(); } }, 700);
  window.AIGirl = { refresh };
})();
