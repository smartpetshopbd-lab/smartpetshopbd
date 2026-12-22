// AI content studio runner (GitHub Actions). Asks the shop whether a post is due (or, with DRAFT=1, makes one draft),
// draws the photo card in headless Chrome with the same code as the admin, and sends it back (published if auto posting is on).
import { execSync } from 'node:child_process';
const SITE = process.env.SITE || 'https://smartpetshopbd.pages.dev', DRAFTS = +(process.env.DRAFTS || 0);
async function oidc() {
  const u = process.env.ACTIONS_ID_TOKEN_REQUEST_URL, t = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!u || !t) throw new Error('OIDC token not available (needs permissions: id-token: write)');
  return (await (await fetch(u + '&audience=spsb-robot', { headers: { Authorization: 'Bearer ' + t } })).json()).value;
}
const call = async (method, q = '', body) => { // a fresh short-lived token for every call
  const r = await fetch(SITE + '/api/content/cron' + q, { method, headers: { Authorization: 'Bearer ' + await oidc(), 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(method + ' ' + r.status + ' ' + JSON.stringify(j)); return j;
};
for (const id of (process.env.DROP || '').split(',').map(x => x.trim()).filter(Boolean)) { try { await call('POST', '', { drop: id }); console.log('dropped:', id); } catch (e) { console.log('not dropped:', id, e.message); } }
for (const id of (process.env.PROOF || '').split(',').map(x => x.trim()).filter(Boolean)) { try { console.log('proofread:', id, (await call('POST', '', { proof: id })).changed); } catch (e) { console.log('not proofread:', id, e.message); } }
if (process.env.REVIEW === 'true') { // print the waiting drafts and save their cards (workflow artifact), nothing is made or published
  const { mkdirSync, writeFileSync } = await import('node:fs'); mkdirSync('cards', { recursive: true });
  for (const p of (await call('GET', '?posts=1')).posts) {
    console.log('draft:', JSON.stringify(p));
    if (p.card) { const r = await fetch(SITE + p.card); if (r.ok) writeFileSync(`cards/${p.id}.jpg`, Buffer.from(await r.arrayBuffer())); }
  }
  process.exit(0);
}
const jobs = [];
for (let i = 0; i < Math.max(1, DRAFTS); i++) {
  const j = await call('GET', DRAFTS ? '?draft=1' : '');
  console.log('plan:', JSON.stringify({ due: j.due, why: j.why, slot: j.slot, title: j.post && j.post.title, topic: j.post && j.post.topic }));
  if (j.due) jobs.push(j);
}
if (!jobs.length) { if (DRAFTS) { try { const l = await call('GET', '?log=1'); console.log('ai:', JSON.stringify(l.ai)); console.log((l.log || []).slice(0, 25).map(x => new Date(x.t).toISOString().slice(11, 19) + ' ' + x.icon + ' ' + x.text).join('\n')); } catch (e) {} } process.exit(0); }
let page, browser;
try {
  execSync('npm i --no-save --no-audit --no-fund playwright@1.49.1 && npx playwright install --with-deps chromium && sudo apt-get install -y -qq fonts-noto-color-emoji >/dev/null', { stdio: 'inherit' });
  const { chromium } = await import('playwright');
  browser = await chromium.launch(); page = await browser.newPage();
  await page.goto(SITE + '/assets/content-render.html?v=2', { waitUntil: 'networkidle' });
} catch (e) { console.error(e); }
let bad = 0;
for (const j of jobs) {
  const p = j.post; let image = '', error = '';
  try { image = await page.evaluate(o => window.renderCard(o), { img: p.img ? SITE + p.img : '', title: p.title, kicker: p.kicker, credit: p.imgCredit === 'AI' ? 'ছবি: AI' : p.imgCredit ? 'ছবি: ' + p.imgCredit : '' }); }
  catch (e) { error = String(e.message || e); bad++; }
  const r = await call('POST', '', { id: p.id, image, error, slot: j.slot, publish: j.publish });
  console.log('card:', JSON.stringify({ id: p.id, status: r.post && r.post.status, fb: r.post && r.post.fb }));
}
if (browser) await browser.close();
if (bad) process.exit(1);
