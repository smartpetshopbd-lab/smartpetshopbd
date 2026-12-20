// Starts Google sign-in as a normal page redirect (fallback link; the login screen normally uses /api/auth/prepare).
// ?app=<code> means the Android app started it: the session is parked under that code for /api/auth/claim.
import { googleOn } from '../_util.js';
import { begin, stateCookie } from './_flow.js';
export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  if (!googleOn(env)) return Response.redirect(new URL('/admin/?login_error=config', url).toString(), 303);
  const b = await begin(env, url.origin, url.searchParams.get('app'));
  return new Response(null, { status: 303, headers: { location: b.url, 'cache-control': 'no-store', 'set-cookie': stateCookie(b) } });
}
