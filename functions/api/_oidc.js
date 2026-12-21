// Verifies the short-lived OIDC token that GitHub Actions issues to this repository's own workflows.
// No shared secret is needed: only a workflow running on main in smartpetshopbd-lab/smartpetshopbd can get a valid token.
const ISS = 'https://token.actions.githubusercontent.com';
export const AUD = 'spsb-robot';
const REPO = 'smartpetshopbd-lab/smartpetshopbd';
const dec = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4)), c => c.charCodeAt(0));
export async function verifyGithub(request) {
  const tok = (request.headers.get('authorization') || '').replace(/^Bearer\s+/i, '');
  const parts = tok.split('.'); if (parts.length !== 3) return null;
  let head, pay; try { head = JSON.parse(new TextDecoder().decode(dec(parts[0]))); pay = JSON.parse(new TextDecoder().decode(dec(parts[1]))); } catch (e) { return null; }
  if (head.alg !== 'RS256') return null;
  const jwks = await fetch(ISS + '/.well-known/jwks', { cf: { cacheTtl: 3600 } }).then(r => r.json()).catch(() => null);
  const k = jwks && (jwks.keys || []).find(x => x.kid === head.kid); if (!k) return null;
  const key = await crypto.subtle.importKey('jwk', { kty: 'RSA', n: k.n, e: k.e, alg: 'RS256', ext: true }, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, dec(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
  const now = Date.now() / 1000;
  if (!ok || pay.iss !== ISS || pay.aud !== AUD || pay.repository !== REPO || pay.ref !== 'refs/heads/main' || !(pay.exp > now) || (pay.nbf && pay.nbf > now + 60)) return null;
  return pay;
}
