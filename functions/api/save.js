import { json, checkPass } from './_util.js';
const OK_JSON = /^data\/(products|reviews|settings)\.json$/;
const OK_IMG = /^images\/(products|reviews)\/[a-z0-9._-]{1,80}\.(webp|jpg|jpeg|png)$/;
const utf8b64 = s => { const b = new TextEncoder().encode(s); let x = ''; for (let i = 0; i < b.length; i += 0x8000) x += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(x); };
export async function onRequestPost({ request, env }) {
  let body; try { body = await request.json(); } catch (e) { return json({ ok: false, error: 'bad json' }, 400); }
  if (!checkPass(env, body.password)) { await new Promise(r => setTimeout(r, 800)); return json({ ok: false, error: 'wrong password' }, 401); }
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPO) return json({ ok: false, error: 'GITHUB_TOKEN / GITHUB_REPO not set' }, 500);
  const files = [];
  for (const [path, text] of Object.entries(body.files || {})) {
    if (!OK_JSON.test(path)) return json({ ok: false, error: 'path not allowed: ' + path }, 400);
    JSON.parse(text);
    files.push({ path, b64: utf8b64(text) });
  }
  for (const im of body.images || []) {
    if (!OK_IMG.test(im.path)) return json({ ok: false, error: 'image path not allowed: ' + im.path }, 400);
    if ((im.b64 || '').length > 3_000_000) return json({ ok: false, error: 'image too large' }, 400);
    files.push({ path: im.path, b64: im.b64 });
  }
  if (!files.length) return json({ ok: false, error: 'nothing to save' }, 400);
  const repo = env.GITHUB_REPO, br = env.GITHUB_BRANCH || 'main';
  const gh = async (p, m = 'GET', d) => {
    const r = await fetch(`https://api.github.com/repos/${repo}/${p}`, { method: m, headers: { authorization: 'Bearer ' + env.GITHUB_TOKEN, accept: 'application/vnd.github+json', 'user-agent': 'smartpetshop-admin', 'content-type': 'application/json' }, body: d ? JSON.stringify(d) : undefined });
    const j = await r.json(); if (!r.ok) throw new Error(`${p}: ${r.status} ${j.message || ''}`); return j;
  };
  try {
    const ref = await gh(`git/ref/heads/${br}`);
    const head = ref.object.sha;
    const commit = await gh(`git/commits/${head}`);
    const tree = [];
    for (const f of files) { const b = await gh('git/blobs', 'POST', { content: f.b64, encoding: 'base64' }); tree.push({ path: f.path, mode: '100644', type: 'blob', sha: b.sha }); }
    const nt = await gh('git/trees', 'POST', { base_tree: commit.tree.sha, tree });
    const nc = await gh('git/commits', 'POST', { message: body.message || 'Update from admin panel', tree: nt.sha, parents: [head] });
    await gh(`git/refs/heads/${br}`, 'PATCH', { sha: nc.sha });
    return json({ ok: true, commit: nc.sha });
  } catch (e) { return json({ ok: false, error: String(e.message || e) }, 502); }
}
