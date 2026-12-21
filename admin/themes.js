/* Smart Pet Shop BD — theme studio.
   Loaded in <head> before the page paints, so the chosen look shows at once (no flash).
   A look = colour theme (16, each with a dark/light partner) + card style + background + corners + font + text size + density.
   Saved per device in localStorage 'spsb_look'. Old key 'spsb_theme' (dark/light) is still honoured. */
(function () {
  'use strict';
  // a = [primary, secondary, third, fourth]; s = [bg, bg2, solid card, text, muted]; g = soft glow of the backdrop; on = text on the primary gradient
  const T = {
    aurora:   { n: 'Aurora Plum',     e: '🌌', d: 1, p: 'blossom',  a: ['#ff3d8b', '#f7c64b', '#8b5cff', '#2ee6c1'], s: ['#0c0716', '#140b22', '#1b1029', '#f6eefc', '#a996bd'], g: '#2a1240', on: '#1b0b16' },
    ocean:    { n: 'Midnight Ocean',  e: '🌊', d: 1, p: 'sky',      a: ['#22d3ee', '#60a5fa', '#818cf8', '#34d399'], s: ['#050b18', '#0a1428', '#0f1b33', '#e8f4ff', '#8aa4c4'], g: '#0e2a4a', on: '#03141c' },
    emerald:  { n: 'Emerald Forest',  e: '🌿', d: 1, p: 'mint',     a: ['#10b981', '#facc15', '#22d3ee', '#a3e635'], s: ['#04110c', '#081c14', '#0d251b', '#e9fbf2', '#86b8a1'], g: '#0b3a2a', on: '#03140d' },
    royal:    { n: 'Royal Gold',      e: '👑', d: 1, p: 'latte',    a: ['#e6b450', '#f5e1a4', '#c0843a', '#8fd3b6'], s: ['#0b0906', '#15110b', '#1d1710', '#f8f1e2', '#b5a688'], g: '#2a1f0c', on: '#1a1206' },
    sunset:   { n: 'Sunset Blaze',    e: '🌅', d: 1, p: 'peach',    a: ['#ff6b35', '#ffc145', '#ff3d6e', '#2ec4b6'], s: ['#140806', '#1f0d09', '#28120d', '#fff1ea', '#c49a8a'], g: '#3a140c', on: '#1f0a03' },
    neon:     { n: 'Neon Cyber',      e: '⚡', d: 1, p: 'lavender', a: ['#00f5d4', '#f15bb5', '#9b5de5', '#fee440'], s: ['#07060f', '#0e0c1d', '#141128', '#f3f0ff', '#9d97c4'], g: '#1a0b3a', on: '#02130f' },
    berry:    { n: 'Berry Wine',      e: '🍷', d: 1, p: 'rose',     a: ['#e11d74', '#fda4af', '#a855f7', '#fb923c'], s: ['#12040b', '#1d0812', '#270c19', '#ffeef5', '#c08aa3'], g: '#3d0a22', on: '#ffffff' },
    amoled:   { n: 'AMOLED Black',    e: '🖤', d: 1, p: 'paper',    a: ['#f4f4f5', '#fbbf24', '#a78bfa', '#34d399'], s: ['#000000', '#0a0a0a', '#111111', '#fafafa', '#9ca3af'], g: '#111111', on: '#0a0a0a' },
    blossom:  { n: 'Blossom Pink',    e: '🌸', d: 0, p: 'aurora',   a: ['#ff3d8b', '#f7a531', '#8b5cff', '#14b8a6'], s: ['#fff6f2', '#fdeee8', '#ffffff', '#2a1330', '#8a6a85'], g: '#ffd6e6', on: '#ffffff' },
    sky:      { n: 'Sky Day',         e: '☁️', d: 0, p: 'ocean',    a: ['#2563eb', '#f59e0b', '#7c3aed', '#0d9488'], s: ['#f3f8ff', '#e8f1ff', '#ffffff', '#0f172a', '#64748b'], g: '#cfe2ff', on: '#ffffff' },
    mint:     { n: 'Mint Fresh',      e: '🍃', d: 0, p: 'emerald',  a: ['#059669', '#d97706', '#0891b2', '#65a30d'], s: ['#f2fbf6', '#e5f6ec', '#ffffff', '#0b2a1e', '#5f7d70'], g: '#c9f0dc', on: '#ffffff' },
    latte:    { n: 'Caramel Latte',   e: '☕', d: 0, p: 'royal',    a: ['#b45309', '#d4a373', '#7c2d12', '#4d7c0f'], s: ['#faf6f0', '#f3ebe0', '#fffdf9', '#2b1d10', '#86705a'], g: '#f0dcc0', on: '#ffffff' },
    peach:    { n: 'Peach Sorbet',    e: '🍑', d: 0, p: 'sunset',   a: ['#f97316', '#eab308', '#ec4899', '#0d9488'], s: ['#fff5ee', '#ffeadb', '#ffffff', '#33170a', '#8f6a58'], g: '#ffd9bf', on: '#ffffff' },
    lavender: { n: 'Lavender Dream',  e: '💜', d: 0, p: 'neon',     a: ['#7c3aed', '#ec4899', '#6366f1', '#06b6d4'], s: ['#f7f4ff', '#efe9ff', '#ffffff', '#1e1336', '#7a6c99'], g: '#e1d4ff', on: '#ffffff' },
    rose:     { n: 'Rose Quartz',     e: '🌹', d: 0, p: 'berry',    a: ['#be185d', '#f59e0b', '#9333ea', '#0f766e'], s: ['#fff4f7', '#fde7ee', '#ffffff', '#33101f', '#916577'], g: '#fbcfe0', on: '#ffffff' },
    paper:    { n: 'Paper Minimal',   e: '📄', d: 0, p: 'amoled',   a: ['#111827', '#f59e0b', '#4b5563', '#059669'], s: ['#fafafa', '#f2f2f2', '#ffffff', '#111827', '#6b7280'], g: '#e5e5e5', on: '#ffffff' },
  };
  const LOOKS = { glass: ['কাঁচ (Glass)', 'ঝাপসা কাঁচের কার্ড, প্রিমিয়াম'], solid: ['সলিড', 'পরিষ্কার রঙের কার্ড, দ্রুত'], depth: ['৩D ডেপথ', 'উঁচু হয়ে থাকা কার্ড, ছায়া'], flat: ['মিনিমাল', 'শুধু লাইন, একদম সাদামাটা'] };
  const BGS = { aurora: ['অরোরা আলো', 'চলমান রঙিন আলো ও তারা'], mesh: ['মেশ গ্রেডিয়েন্ট', 'স্থির রঙের মিশেল'], stars: ['তারার আকাশ', 'শুধু ঝিকিমিকি তারা'], plain: ['সাদামাটা', 'এক রঙ, সবচেয়ে দ্রুত'] };
  const SHAPES = { round: ['গোল', 22], soft: ['নরম', 15], sharp: ['ধারালো', 7] };
  const FONTS = {
    classic: ['ক্লাসিক', "'Hind Siliguri','Sora',system-ui,sans-serif", "'Sora','Hind Siliguri',sans-serif", ''],
    rounded: ['গোলগাল', "'Baloo Da 2','Nunito',system-ui,sans-serif", "'Nunito','Baloo Da 2',sans-serif", 'Baloo+Da+2:wght@400;500;600;700;800&family=Nunito:wght@500;700;800'],
    modern: ['মডার্ন', "'Noto Sans Bengali','Inter',system-ui,sans-serif", "'Inter','Noto Sans Bengali',sans-serif", 'Noto+Sans+Bengali:wght@400;500;600;700&family=Inter:wght@500;600;700;800'],
    elegant: ['এলিগ্যান্ট', "'Tiro Bangla','Hind Siliguri',serif", "'Playfair Display','Tiro Bangla',serif", 'Tiro+Bangla&family=Playfair+Display:wght@600;700;800'],
  };
  const SIZES = { s: ['ছোট', 14], m: ['মাঝারি', 15], l: ['বড়', 16.5], xl: ['অনেক বড়', 18] };
  const DEF = { theme: 'aurora', look: 'glass', bg: 'aurora', shape: 'round', font: 'classic', size: 'm', dense: false, auto: false };

  const hex = h => { h = h.replace('#', ''); if (h.length === 3) h = h.replace(/./g, c => c + c); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const rgbs = h => hex(h).join(',');
  const mix = (a, b, k) => { const A = hex(a), B = hex(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * k).toString(16).padStart(2, '0')).join(''); };

  function read() {
    let L = {}; try { L = JSON.parse(localStorage.getItem('spsb_look') || '{}'); } catch (e) {}
    L = Object.assign({}, DEF, L);
    if (!localStorage.getItem('spsb_look') && localStorage.getItem('spsb_theme') === 'light') L.theme = 'blossom';
    if (!T[L.theme]) L.theme = DEF.theme;
    return L;
  }
  function autoTheme(L) { // dark at night (7 PM – 7 AM), light by day: uses the partner of the chosen theme
    if (!L.auto) return L.theme;
    const h = new Date().getHours(), night = h >= 19 || h < 7, t = T[L.theme];
    return (!!t.d === night) ? L.theme : t.p;
  }
  const fontLinks = {};
  function loadFont(f) {
    const q = FONTS[f] && FONTS[f][3]; if (!q || fontLinks[f]) return;
    const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + q + '&display=swap';
    document.head.appendChild(l); fontLinks[f] = l;
  }
  function apply(L) {
    L = L || read();
    const key = autoTheme(L), t = T[key], R = document.documentElement, st = R.style;
    const [bg, bg2, solid, tx, mut] = t.s, [a1, a2, a3, a4] = t.a, dark = !!t.d;
    R.dataset.theme = dark ? 'dark' : 'light'; R.dataset.skin = key; R.dataset.look = L.look; R.dataset.bg = L.bg; R.dataset.shape = L.shape;
    R.classList.toggle('dense', !!L.dense);
    const v = {
      '--bg': bg, '--bg2': bg2, '--solid': solid, '--tx': tx, '--mut': mut,
      '--card': L.look === 'glass' ? (dark ? 'rgba(255,255,255,.055)' : 'rgba(255,255,255,.72)') : solid,
      '--card2': dark ? mix(solid, '#ffffff', 0.06) : (L.look === 'glass' ? '#ffffff' : mix(solid, bg2, 0.6)),
      '--line': dark ? 'rgba(255,255,255,.10)' : `rgba(${rgbs(tx)},.11)`,
      '--pink': a1, '--gold': a2, '--vio': a3, '--teal': a4, '--prgb': rgbs(a1), '--grgb': rgbs(a2), '--vrgb': rgbs(a3), '--on1': t.on, '--glow': t.g,
      '--g1': `linear-gradient(135deg,${a1},${a2})`, '--g2': `linear-gradient(135deg,${a3},${a1})`, '--g3': `linear-gradient(135deg,${a4},${mix(a4, a3, 0.5)})`,
      '--r': SHAPES[L.shape][1] + 'px', '--rs': Math.round(SHAPES[L.shape][1] * 0.64) + 'px',
      '--sh': dark ? '0 30px 60px -30px rgba(0,0,0,.7)' : `0 24px 50px -28px rgba(${rgbs(mix(a1, '#000000', 0.5))},.35)`,
      '--fb': FONTS[L.font][1], '--fh': FONTS[L.font][2], '--fs': SIZES[L.size][1] + 'px',
    };
    for (const k in v) st.setProperty(k, v[k]);
    loadFont(L.font);
    window.SPSB_STAR = dark ? '#ffffff' : a1;
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = bg;
    try { if (window.AndroidApp && AndroidApp.setBar) AndroidApp.setBar(bg, dark); } catch (e) {}
    return L;
  }
  function save(patch) {
    const L = Object.assign(read(), patch || {});
    localStorage.setItem('spsb_look', JSON.stringify(L));
    localStorage.setItem('spsb_theme', T[L.theme].d ? 'dark' : 'light');
    R().classList.add('tswitch'); apply(L); setTimeout(() => R().classList.remove('tswitch'), 450);
    return L;
  }
  const R = () => document.documentElement;
  // moon/sun button: jump to the chosen theme's dark/light partner
  function toggle() { const L = read(); return save({ theme: T[L.theme].p, auto: false }); }

  window.SPSBTheme = { THEMES: T, LOOKS, BGS, SHAPES, FONTS, SIZES, DEF, read, apply, save, toggle, mix };
  apply();
  setInterval(() => { if (read().auto) apply(); }, 10 * 60e3);
})();
