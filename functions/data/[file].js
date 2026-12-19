// Serves admin-edited data from KV when present, otherwise the static file from the repo.
export async function onRequestGet({ request, env, params }) {
  const key = 'data/' + params.file;
  if (env.DATA && /^(products|reviews|settings)\.json$/.test(params.file)) {
    const v = await env.DATA.get(key);
    if (v) return new Response(v, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-cache' } });
  }
  return env.ASSETS.fetch(request);
}
