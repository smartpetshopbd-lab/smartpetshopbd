// Serves images uploaded from the admin panel (stored in KV).
export async function onRequestGet({ env, params }) {
  if (!env.DATA) return new Response('Not found', { status: 404 });
  const { value, metadata } = await env.DATA.getWithMetadata('img:images/u/' + params.name, { type: 'arrayBuffer' });
  if (!value) return new Response('Not found', { status: 404 });
  return new Response(value, { headers: { 'content-type': (metadata && metadata.type) || 'image/webp', 'cache-control': 'public, max-age=31536000, immutable' } });
}
