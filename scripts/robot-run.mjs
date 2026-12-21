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
// GitHub OIDC tokens only live a few minutes and a poster can take longer (cut-out, AI scenes, drawing): ask for a new one per call
const call = async (method, body) => {
  const tok = await oidc();
  const r = await fetch(SITE + '/api/robot/cron', { method, headers: { Authorization: 'Bearer ' + tok, 'content-type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(method + ' ' + r.status + ' ' + JSON.stringify(j)); return j;
};
const plan = await call('GET');
console.log('plan:', JSON.stringify({ due: plan.due, why: plan.why, slot: plan.slot, product: plan.job && plan.job.p.name, style: plan.job && plan.job.style }));
if (!plan.due) process.exit(0);

let image, cut, cutBy, error, style, why;
// No saved cut-out yet: make a clean one here with rembg (BiRefNet) before drawing, instead of the in-browser model.
if (!plan.job.p.cut) {
  try {
    const { writeFileSync, readFileSync } = await import('node:fs');
    const img0 = plan.job.p.image.includes('/api/img?u=') ? plan.job.p.image + '&hd=1' : plan.job.p.image; // HD copy of outside photos
    const url = /^https?:/.test(img0) ? img0 : SITE + img0;
    writeFileSync('/tmp/prod.img', Buffer.from(await (await fetch(url)).arrayBuffer()));
    execSync('pip install -q "rembg[cpu]" pillow && python3 scripts/cut.py /tmp/prod.img /tmp/prod-cut.png', { stdio: 'inherit' });
    cut = 'data:image/png;base64,' + readFileSync('/tmp/prod-cut.png').toString('base64'); cutBy = 'server';
    plan.job.p.cut = cut;
  } catch (e) { console.error('server cut-out failed, the poster engine will try in the browser', e.message); }
}
try {
  execSync('npm i --no-save --no-audit --no-fund playwright@1.49.1 && npx playwright install --with-deps chromium && sudo apt-get install -y -qq fonts-noto-color-emoji >/dev/null', { stdio: 'inherit' });
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.goto(SITE + '/assets/poster-render.html?v=6', { waitUntil: 'networkidle' });
  if (plan.job.design) { // AI designer: art director + 2 AI scenes -> 2 drafts -> a vision model picks the better one
    try {
      const colors = await page.evaluate(job => window.colorsOf(job), plan.job);
      const d = await call('POST', { action: 'design', jobId: plan.job.jobId, colors });
      const drafts = [];
      for (const v of d.variants || []) {
        try {
          const img = await page.evaluate(job => window.renderJob(job), { ...plan.job, style: 'designer', ad: v.ad, bg: v.bg || '' });
          drafts.push({ img, prev: await page.evaluate(() => window.preview()), ad: v.ad });
        } catch (e) { console.error('draft failed', e.message); }
      }
      console.log('drafts:', drafts.length, JSON.stringify((d.variants || []).map(v => ({ layout: v.ad.layout, mood: v.ad.mood, bg: !!v.bg, scene: v.ad.scene }))));
      if (drafts.length) {
        let best = 0;
        if (drafts.length > 1) { try { const j = await call('POST', { action: 'judge', jobId: plan.job.jobId, previews: drafts.map(x => x.prev) }); best = Math.min(drafts.length - 1, Math.max(0, j.best | 0)); why = j.why; console.log('judge:', JSON.stringify(j)); } catch (e) { console.error('judge failed', e.message); } }
        image = drafts[best].img; style = 'designer';
      }
    } catch (e) { console.error('AI designer failed, drawing the normal poster', e.message); }
  }
  if (!image) image = await page.evaluate(job => window.renderJob({ ...job, style: job.style === 'designer' ? 'designer' : job.style }), plan.job);
  if (!cut) cut = await page.evaluate(() => window.lastCut);
  await browser.close();
} catch (e) { error = String(e.message || e); console.error(e); }
const res = await call('POST', { jobId: plan.job.jobId, image, cut, cutBy, error, style, why });
console.log('published:', JSON.stringify(res.post || res));
if (error) process.exit(1);
