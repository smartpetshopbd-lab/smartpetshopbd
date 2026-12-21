// Website chat auto-reply. AI (Cloudflare Workers AI) answers first; when AI is off or today's free
// credits are nearly used up, the "robot" answers from built-in rules + the owner's own Q&A list
// (admin → AI প্রশিক্ষণ, stored in KV ai:train).
import { siteData, addUse, getUse, AI_DAILY, PUBLIC, aiOut } from './_robot.js';

const J = async (env, k, d) => { try { return JSON.parse(await env.DATA.get(k) || 'null') ?? d; } catch (e) { return d; } };
export const TRAIN_DEF = {
  chatOn: true,        // auto-reply on the website chat
  chatAi: true,        // use AI when credits allow (else robot rules only)
  quietMin: 20,        // stay quiet this many minutes after a team member replied by hand
  brand: 'প্রিমিয়াম, উষ্ণ, ভদ্র। সহজ বাংলা। দাম পোস্টারে নয়, চ্যাটে বা ওয়েবসাইটে জানাই।',
  style: '',           // extra headline examples for posters, one per line
  extra: '',           // anything else the AI should know about the shop
  faq: [
    { q: 'আপনারা কি অরিজিনাল প্রোডাক্ট দেন?', a: 'জি, আমাদের সব প্রোডাক্ট ১০০% অরিজিনাল, অথোরাইজড সোর্স থেকে আনা। ✅', k: 'অরিজিনাল, original, আসল, fake, নকল, authentic' },
    { q: 'প্রোডাক্ট হাতে পেয়ে টাকা দেওয়া যাবে?', a: 'জি, ক্যাশ অন ডেলিভারি আছে। প্রোডাক্ট হাতে পেয়ে টাকা দিতে পারবেন। চাইলে বিকাশেও দিতে পারেন।', k: 'ক্যাশ অন, cash on, cod, হাতে পেয়ে' },
    { q: 'প্রোডাক্ট ভাঙা বা ভুল এলে কী হবে?', a: 'ডেলিভারির সময় দেখে নেবেন। ভাঙা বা ভুল প্রোডাক্ট হলে সাথে সাথে আমাদের কল বা মেসেজ করুন, আমরা বদলে দেব।', k: 'ভাঙা, ভুল, ফেরত, return, replace, exchange, বদল' },
  ],
};
export async function getTrain(env) { return Object.assign({}, TRAIN_DEF, await J(env, 'ai:train', {})); }

const tk = n => '৳' + Math.round(+n || 0).toLocaleString('en-IN');
const isBn = s => /[\u0980-\u09FF]/.test(s);
const norm = s => String(s || '').toLowerCase().replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ');
const pname = p => p.name_en || p.name_bn || p.id;

function shopFacts(S) {
  const sh = S.ship || {};
  return [
    `Phone/WhatsApp: ${S.phone || '01993-494578'}`,
    `We are home delivery only: there is no physical shop to visit, never give an address. Orders are delivered to the customer's door anywhere in Bangladesh.`,
    `Open: ${S.hours_bn || 'প্রতিদিন সকাল ১০টা – রাত ১০টা'}`,
    `Delivery all over Bangladesh. Dhaka city ${tk((sh.city || {}).k1 || S.fee_inside || 70)} (${(sh.city || {}).eta || '১-২ দিন'}), Dhaka district ${tk((sh.sub || {}).k1 || 90)} (${(sh.sub || {}).eta || '২-৩ দিন'}), outside Dhaka ${tk((sh.out || {}).k1 || S.fee_outside || 130)} (${(sh.out || {}).eta || '২-৪ দিন'}); +৳20 per extra kg after 1kg.`,
    S.free_delivery ? `Free delivery on orders of ${tk(S.free_delivery)} or more.` : '',
    `Payment: cash on delivery, or bKash ${S.bkash_number || ''} (${S.bkash_kind || 'personal'}, Send Money).`,
    `Order: on the website ${PUBLIC} (add to cart → checkout), or send name, phone and full address here in chat.`,
  ].filter(Boolean).join('\n');
}

// Finds the products a message is asking about (simple word overlap on name/brand/size).
function findProducts(products, text, n = 5) {
  const words = norm(text).split(/\s+/).filter(w => w.length > 2 && !['the', 'and', 'for', 'cat', 'food', 'price', 'koto', 'dam', 'ache', 'ase', 'আছে', 'দাম', 'কত', 'কি', 'এর'].includes(w));
  if (!words.length) return [];
  return products.map(p => {
    const hay = norm([p.name_en, p.name_bn, p.brand, p.size, p.cat].join(' '));
    let s = 0; for (const w of words) if (hay.includes(w)) s += w.length > 4 ? 2 : 1;
    return { p, s };
  }).filter(x => x.s >= 2).sort((a, b) => b.s - a.s || (a.p.stock === false) - (b.p.stock === false))
    .filter((x, i, arr) => x.s >= arr[0].s * 0.7).slice(0, n).map(x => x.p);
}
const prodLine = p => `${pname(p)}${p.size ? ' ' + p.size : ''}: ${tk(p.price)}${+p.old > +p.price ? ` (আগে ${tk(p.old)})` : ''}${p.stock === false ? ' — এখন স্টকে নেই' : ''} · ${PUBLIC}/#p=${encodeURIComponent(p.id)}`;

/* ---------------- robot (rule-based) ---------------- */
const RULES = [
  { k: /(ডেলিভারি চার্জ|delivery charge|charge koto|চার্জ|shipping|ডেলিভারি ফি|delivery fee)/i, a: S => {
    const sh = S.ship || {};
    return `🚚 ডেলিভারি চার্জ: ঢাকা সিটি ${tk((sh.city || {}).k1 || 70)}, ঢাকা জেলার অন্য এলাকা ${tk((sh.sub || {}).k1 || 90)}, ঢাকার বাইরে ${tk((sh.out || {}).k1 || 130)}। ১ কেজির বেশি হলে প্রতি কেজিতে +৳২০।${S.free_delivery ? ` ${tk(S.free_delivery)}+ অর্ডারে ডেলিভারি ফ্রি! 🎁` : ''}`; } },
  { k: /(কত দিন|কতদিন|কবে পাব|কবে পাবো|how long|delivery time|kobe|koto din|পৌঁছাবে)/i, a: S => `⏱️ ঢাকা সিটিতে সাধারণত ${(S.ship && S.ship.city && S.ship.city.eta) || '১-২ দিন'}, ঢাকার বাইরে ${(S.ship && S.ship.out && S.ship.out.eta) || '২-৪ দিন'} লাগে।` },
  { k: /(বিকাশ|bkash|payment|পেমেন্ট|টাকা কিভাবে|টাকা দিব|cash on|ক্যাশ)/i, a: S => `💳 ক্যাশ অন ডেলিভারি আছে, প্রোডাক্ট হাতে পেয়ে টাকা দেবেন। চাইলে বিকাশেও (${S.bkash_number || S.phone}, Send Money) দিতে পারেন।` },
  { k: /(ঠিকানা|address|location|কোথায়|কোথায়|dokan|দোকান|shop kothay)/i, a: S => `🏠 আমরা শুধু হোম ডেলিভারি করি, সরাসরি দোকান নেই। ঢাকা ও সারা বাংলাদেশে আপনার ঠিকানায় পৌঁছে দিই, ক্যাশ অন ডেলিভারি। অর্ডার নেওয়া হয় ${S.hours_bn || 'প্রতিদিন সকাল ১০টা – রাত ১০টা'}।` },
  { k: /(খোলা|বন্ধ|open|close|সময়|সময়|hours)/i, a: S => `🕙 আমরা ${S.hours_bn || 'প্রতিদিন সকাল ১০টা – রাত ১০টা'} খোলা থাকি।` },
  { k: /(অর্ডার করব|অর্ডার করতে|order korbo|how to order|অর্ডার কিভাবে|order dibo|নিতে চাই|কিনতে চাই)/i, a: () => `🛒 ওয়েবসাইটে প্রোডাক্ট কার্টে যোগ করে অর্ডার করতে পারেন: ${PUBLIC}\nঅথবা এখানেই আপনার নাম, ফোন নম্বর আর পুরো ঠিকানা লিখে দিন, আমরা কল করে কনফার্ম করব। ✅` },
  { k: /(ফোন নম্বর|phone|number|কল|whatsapp|হোয়াটসঅ্যাপ)/i, a: S => `📞 কল বা WhatsApp: ${S.phone || '01993-494578'}` },
  { k: /^(hi|hello|hey|salam|assalamu|আসসালামু|সালাম|হ্যালো|হাই)/i, a: () => 'ওয়ালাইকুম আসসালাম! 😊 Smart Pet Shop BD-তে স্বাগতম। কোন প্রোডাক্ট খুঁজছেন বা কী জানতে চান লিখুন।' },
  { k: /(ধন্যবাদ|thanks|thank you|thx|ok thanks)/i, a: () => 'আপনাকেও ধন্যবাদ! 🐾 আর কিছু লাগলে জানাবেন।' },
];
export function robotReply(text, S, products, train) {
  const t = String(text || '');
  const nt = norm(t);
  // owner's own Q&A first
  for (const f of train.faq || []) {
    const keys = String(f.k || '').split(/[,،\n]/).map(x => norm(x).trim()).filter(Boolean);
    if (keys.some(k => nt.includes(k))) return f.a;
  }
  const out = [];
  for (const r of RULES) if (r.k.test(t)) { out.push(r.a(S)); if (out.length >= 2) break; }
  const ps = findProducts(products, t, 3);
  if (ps.length && (/(দাম|price|koto|কত|stock|স্টক|আছে|ase|available)/i.test(t) || !out.length)) out.unshift('🐾 এগুলো দেখুন:\n' + ps.map(prodLine).join('\n'));
  if (out.length) return out.join('\n\n');
  return `ধন্যবাদ মেসেজের জন্য! 🙏 আমাদের টিম কিছুক্ষণের মধ্যেই উত্তর দেবে। জরুরি হলে কল করুন ${S.phone || '01993-494578'}।`;
}

/* ---------------- AI ---------------- */
const CHAT_MODELS = ['@cf/meta/llama-3.3-70b-instruct-fp8-fast', '@cf/google/gemma-4-26b-a4b-it', '@cf/mistralai/mistral-small-3.1-24b-instruct'];
async function aiReply(env, c, S, products, train) {
  const last = c.msgs.slice(-8);
  const lastText = last.filter(m => m.from === 'customer').slice(-2).map(m => m.text).join(' ');
  const ps = findProducts(products, lastText, 6);
  const faq = (train.faq || []).slice(0, 25).map(f => `Q: ${f.q}\nA: ${f.a}`).join('\n');
  const sys = `You are the friendly customer-support assistant of Smart Pet Shop BD, an online pet shop (mostly cat products) in Dhaka, Bangladesh with home delivery only (no walk-in shop), chatting on the shop's website.
Reply in the customer's language: Bangla (Bengali script) if they write Bangla or Banglish, English if they write English. Keep it short: 1-4 sentences, warm and polite, a single emoji at most.
Only use the facts below. Never invent prices, stock, discounts or policies. If you don't know, say a team member will reply soon and give the phone number. Don't give medical diagnoses; for a sick pet, suggest seeing a vet.
For an order, ask for name, phone and full address, or point to the website. Product links are fine.
SHOP FACTS:
${shopFacts(S)}
${train.extra ? 'MORE FROM THE OWNER:\n' + String(train.extra).slice(0, 1500) + '\n' : ''}${faq ? 'COMMON QUESTIONS:\n' + faq + '\n' : ''}${ps.length ? 'MATCHING PRODUCTS (price, stock, link):\n' + ps.map(prodLine).join('\n') : 'No product matched the message; ask which product they mean if needed.'}`;
  const messages = [{ role: 'system', content: sys }].concat(last.map(m => ({ role: m.from === 'customer' ? 'user' : 'assistant', content: String(m.text).slice(0, 600) })));
  for (const m of CHAT_MODELS) {
    try {
      const r = await env.AI.run(m, { messages, max_tokens: 260, temperature: 0.4 });
      const out = String(aiOut(r) || '').replace(/^"|"$/g, '').trim();
      const u = r.usage || {}; await addUse(env, ((u.prompt_tokens || 900) * 31371 + (u.completion_tokens || 120) * 50560) / 1e6, 'chat');
      if (out.length > 1) return out.slice(0, 900);
    } catch (e) { /* next model */ }
  }
  return '';
}

// Returns {text, bot} or null when the bot should stay quiet.
export async function autoReply(env, request, c) {
  const train = await getTrain(env);
  if (!train.chatOn) return null;
  const lastHuman = [...c.msgs].reverse().find(m => m.from === 'shop' && !m.bot);
  if (lastHuman && Date.now() - lastHuman.t < (train.quietMin || 20) * 60e3) return null;
  const [products, S] = await Promise.all([siteData(env, request, 'products.json'), siteData(env, request, 'settings.json')]);
  const P = Array.isArray(products) ? products : [], SS = S || {};
  const text = c.msgs[c.msgs.length - 1].text;
  if (env.AI && train.chatAi !== false) {
    const use = await getUse(env);
    if (use.n < AI_DAILY * 0.95) { const a = await aiReply(env, c, SS, P, train); if (a) return { text: a, bot: 'ai' }; }
  }
  return { text: robotReply(text, SS, P, train), bot: 'robot' };
}
