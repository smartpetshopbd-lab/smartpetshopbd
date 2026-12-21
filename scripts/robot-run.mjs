// Robot runner (GitHub Actions). Asks the shop whether a poster is due, draws it in headless Chrome
// with the shared poster engine, and sends the picture back to be published on the website and Facebook.
import { execSync } from 'node:child_process';

const SITE = process.env.SITE || 'https://smartpetshopbd.pages.dev';
async function oidc() {
  const u = process.env.ACTIONS_ID_TOKEN_REQUEST_URL, t = process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN;
  if (!u || !t) throw new Error('OIDC token not available (needs permissions: id-token: write)');
  const r = await fetch(u + '&audience=spsb-robot', { headers: { Authorization: 'Bearer ' + t } });
  return (await r.json()).value;
}
const tok = await oidc();
const call = async (method, body) => {
  const r = await fetch(SITE + '/api/robot/cron', { method, headers: { Authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(method + ' ' + r.status + ' ' + JSON.stringify(j)); return j;
};
const plan = await call('GET');
console.log('plan:', JSON.stringify({ due: plan.due, why: plan.why, slot: plan.slot, product: plan.job && plan.job.p.name, style: plan.job && plan.job.style }));
if (!plan.due) process.exit(0);

let image, cut, error;
try {
  execSync('npm i --no-save --no-audit --no-fund playwright@1.49.1 && npx playwright install --with-deps chromium && sudo apt-get install -y -qq fonts-noto-color-emoji >/dev/null', { stdio: 'inherit' });
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  page.on('console', m => { if (/cut|worker|fail|error/i.test(m.text())) console.log('page:', m.text()); });
  page.setDefaultTimeout(240000);
  await page.goto(SITE + '/assets/poster-render.html', { waitUntil: 'networkidle' });
  image = await page.evaluate(job => window.renderJob(job), plan.job);
  cut = await page.evaluate(() => window.lastCut);
  console.log('product cut-out:', await page.evaluate(() => window.lastHow), cut ? '(new AI cut-out sent back to be saved)' : '');
  await browser.close();
} catch (e) { error = String(e.message || e); console.error(e); }
const res = await call('POST', { jobId: plan.job.jobId, image, cut, error });
console.log('published:', JSON.stringify(res.post || res));
if (error) process.exit(1);
