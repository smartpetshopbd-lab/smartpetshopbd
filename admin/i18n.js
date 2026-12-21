/* Smart Pet Shop BD admin — English / Bangla switch.
   The panel is written in Bangla; in English mode (the default for a first visit) every Bangla piece of text on screen
   is swapped for its English version as it appears. Translations come from admin/i18n-en.json (made by hand); anything
   not in it (for example a new message) is translated once by the shop's AI and kept on the server for everyone. */
(function () {
  const KEY = 'spsb_lang';
  const LANG = localStorage.getItem(KEY) || 'en';
  document.documentElement.lang = LANG;
  window.SPSB_LANG = LANG;
  const btn = () => document.getElementById('langBtn');
  document.addEventListener('click', e => { if (e.target.closest('#langBtn')) { localStorage.setItem(KEY, LANG === 'en' ? 'bn' : 'en'); location.reload(); } });
  if (LANG !== 'en') return;

  // a "run" = Bangla words with the spaces, digits and punctuation between them; numbers become {0}, {1} … in the key
  const RUN = /[\u0980-\u09FF](?:[\u0980-\u09FF A-Za-z0-9০-৯,.;:!?।’()\-–—\/%+&৳#@\u00a0]*[\u0980-\u09FF।?!])?/g;
  const HAS = /[\u0980-\u09FF]/;
  const BD = '০১২৩৪৫৬৭৮৯';
  const toAscii = s => s.replace(/[০-৯]/g, d => BD.indexOf(d));
  let DICT = {};
  try { DICT = JSON.parse(localStorage.getItem('spsb_i18n_ai') || '{}'); } catch (e) {}
  const missing = new Set(); const seenMiss = window.SPSB_MISS = new Set();
  function tr(run) {
    const nums = []; const key = run.replace(/\s+/g, ' ').trim().replace(/[0-9০-৯][0-9০-৯,.]*/g, m => '{' + (nums.push(toAscii(m)) - 1) + '}');
    const t = DICT[key];
    if (t == null) { if (key.length > 1) { missing.add(key); seenMiss.add(key); } return null; }
    return t.replace(/\{(\d+)\}/g, (m, i) => nums[+i] != null ? nums[+i] : m);
  }
  const translate = str => str.replace(RUN, r => { const t = tr(r); return t == null ? r : t; });

  const SKIP = 'script,style,textarea,[contenteditable],[data-noi18n],.msgs,code,pre';
  const orig = new WeakMap(); // text node -> its Bangla text
  function doText(n) {
    const p = n.parentElement; if (!p || p.closest(SKIP)) return;
    if (p.tagName === 'OPTION' && !p.hasAttribute('value')) return; // the shown text is its value
    let src = orig.get(n);
    if (src == null || (n.data !== src.en)) { if (!HAS.test(n.data)) return; src = { bn: n.data, en: '' }; }
    const en = translate(src.bn); src.en = en; orig.set(n, src);
    if (n.data !== en) n.data = en;
  }
  const ATTRS = ['placeholder', 'title', 'aria-label'];
  function doEl(el) {
    if (el.closest && el.closest(SKIP)) return;
    for (const a of ATTRS) { const v = el.getAttribute && el.getAttribute(a); if (v && HAS.test(v)) el.setAttribute(a, translate(v)); }
    if (el.tagName === 'INPUT' && (el.type === 'button' || el.type === 'submit') && HAS.test(el.value)) el.value = translate(el.value);
  }
  function walk(root) {
    if (root.nodeType === 3) return doText(root);
    if (root.nodeType !== 1) return;
    doEl(root);
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) doText(n); else doEl(n); }
  }
  let pend = new Set(), sched = false;
  const flush = () => { sched = false; const list = [...pend]; pend = new Set(); list.forEach(walk); askAI(); };
  const queue = n => { pend.add(n); if (!sched) { sched = true; requestAnimationFrame(flush); } };
  const mo = new MutationObserver(ms => ms.forEach(m => {
    if (m.type === 'characterData') queue(m.target);
    else if (m.type === 'attributes') queue(m.target);
    else m.addedNodes.forEach(queue);
  }));
  // native dialogs
  const wrap = f => msg => f(typeof msg === 'string' ? translate(msg) : msg);
  window.alert = wrap(window.alert.bind(window)); window.confirm = wrap(window.confirm.bind(window));
  const _prompt = window.prompt.bind(window); window.prompt = (m, d) => _prompt(typeof m === 'string' ? translate(m) : m, d);

  // texts the hand-made list does not have: ask the server (AI, cached for everyone), a few at a time
  let asking = false, aiTimer = null;
  function askAI() {
    if (asking || !missing.size) return; clearTimeout(aiTimer);
    aiTimer = setTimeout(async () => {
      if (!window.SPSB || !window.SPSB.ST.user) return; // only after sign-in
      const list = [...missing].slice(0, 40); list.forEach(k => missing.delete(k)); asking = true;
      try {
        const r = await fetch('/api/i18n', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ t: list }) }).then(x => x.json());
        if (r && r.map) { Object.assign(DICT, r.map); saveAI(r.map); walk(document.body); }
      } catch (e) {}
      asking = false; if (missing.size) askAI();
    }, 1200);
  }
  function saveAI(add) { try { const m = JSON.parse(localStorage.getItem('spsb_i18n_ai') || '{}'); Object.assign(m, add); localStorage.setItem('spsb_i18n_ai', JSON.stringify(m)); } catch (e) {} }

  const start = () => { walk(document.body); mo.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS }); };
  // hand-made translations first, then what the server's AI already translated
  Promise.all([
    fetch('/admin/i18n-en.json?v=1').then(r => r.json()).catch(() => ({})),
    fetch('/api/i18n').then(r => r.json()).then(j => j.map || {}).catch(() => ({})),
  ]).then(([hand, ai]) => { saveAI(ai); DICT = Object.assign({}, DICT, ai, hand); if (document.body) walk(document.body); askAI(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  window.SPSB_T = s => typeof s === 'string' ? translate(s) : s;
})();
