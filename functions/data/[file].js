// Serves admin-edited data from KV when present, otherwise the static file from the repo.
export async function onRequestGet({ request, env, params }) {
  const key = 'data/' + params.file;
  if (env.DATA && /^(products|reviews|settings)\.json$/.test(params.file)) {
    let v = await env.DATA.get(key);
    if (v && params.file === 'settings.json') { // older saved settings still had the FB search link and no Messenger name
      try { const S = JSON.parse(v); let ch = false;
        if (!S.facebook || /facebook\.com\/search/.test(S.facebook)) { S.facebook = 'https://www.facebook.com/smartpetshopbd'; ch = true; }
        if (!S.messenger) { S.messenger = 'smartpetshopbd'; ch = true; }
        if (ch) v = JSON.stringify(S); } catch (e) {}
    }
    if (v) return new Response(v, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-cache' } });
  }
  return env.ASSETS.fetch(request);
}
